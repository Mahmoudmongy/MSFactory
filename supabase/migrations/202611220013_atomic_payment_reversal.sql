-- Preserve split vouchers as one logical document and support safe reversal.
ALTER TABLE public.payments
  ADD COLUMN batch_key varchar(80),
  ADD COLUMN reversed_at timestamptz,
  ADD COLUMN reversal_journal_id integer REFERENCES public.journal_entries(id);

CREATE INDEX ix_payments_company_batch_key
  ON public.payments(company_id,batch_key)
  WHERE batch_key IS NOT NULL;

CREATE OR REPLACE FUNCTION public.create_payment_batch(
  p_company_id integer,
  p_payload jsonb
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_profile_id integer;
  v_key text;
  v_status integer;
  v_body text;
  v_entry jsonb;
  v_child jsonb;
  v_child_result jsonb;
  v_results jsonb := '[]'::jsonb;
  v_index integer := 0;
  v_response jsonb;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Authentication required' USING ERRCODE='42501';
  END IF;
  v_profile_id := private.current_profile_id();
  IF v_profile_id IS NULL OR NOT private.has_permission(p_company_id,'payment:manage') THEN
    RAISE EXCEPTION 'Payment management permission required' USING ERRCODE='42501';
  END IF;

  v_key := COALESCE(p_payload->>'idempotency_key','');
  IF length(v_key)<8 OR length(v_key)>80 THEN
    RAISE EXCEPTION 'A stable batch idempotency key of 8 to 80 characters is required' USING ERRCODE='22023';
  END IF;
  IF jsonb_typeof(p_payload->'accounts') IS DISTINCT FROM 'array'
     OR jsonb_array_length(p_payload->'accounts')=0
     OR jsonb_array_length(p_payload->'accounts')>20 THEN
    RAISE EXCEPTION 'A voucher must contain between 1 and 20 cash-account allocations' USING ERRCODE='22023';
  END IF;

  INSERT INTO public.idempotency_keys(key,endpoint,response_status,response_body,created_at,company_id)
  VALUES(v_key,'payment.batch',0,'',now(),p_company_id)
  ON CONFLICT(company_id,key) DO NOTHING;
  SELECT response_status,response_body INTO v_status,v_body
  FROM public.idempotency_keys
  WHERE company_id=p_company_id AND key=v_key
  FOR UPDATE;
  IF EXISTS (
    SELECT 1 FROM public.idempotency_keys
    WHERE company_id=p_company_id AND key=v_key AND endpoint<>'payment.batch'
  ) THEN
    RAISE EXCEPTION 'Idempotency key is already reserved by another operation' USING ERRCODE='23505';
  END IF;
  IF v_status>0 THEN
    RETURN v_body::jsonb;
  END IF;

  FOR v_entry IN
    SELECT value FROM jsonb_array_elements(p_payload->'accounts')
  LOOP
    IF jsonb_typeof(v_entry) IS DISTINCT FROM 'object' THEN
      RAISE EXCEPTION 'Each cash-account allocation must be an object' USING ERRCODE='22023';
    END IF;
    v_child := (p_payload-'accounts'-'idempotency_key') || jsonb_build_object(
      'bank_account_id',v_entry->'bank_account_id',
      'amount',v_entry->'amount',
      'idempotency_key','payment-batch:'||md5(v_key||':'||v_index::text)
    );
    v_child_result := public.create_payment(p_company_id,v_child);
    UPDATE public.payments SET batch_key=v_key
    WHERE id=(v_child_result->>'id')::integer AND company_id=p_company_id;
    v_results := v_results || jsonb_build_array(v_child_result);
    v_index := v_index+1;
  END LOOP;

  v_response := jsonb_build_object('count',v_index,'payments',v_results);
  UPDATE public.idempotency_keys
  SET response_status=201,response_body=v_response::text
  WHERE company_id=p_company_id AND key=v_key;
  RETURN v_response;
END
$$;

REVOKE ALL ON FUNCTION public.create_payment_batch(integer,jsonb) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.create_payment_batch(integer,jsonb) TO authenticated;


CREATE OR REPLACE FUNCTION public.reverse_payment(
  p_company_id integer,
  p_payment_id integer,
  p_payload jsonb DEFAULT '{}'::jsonb
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_profile_id integer;
  v_first public.payments%ROWTYPE;
  v_payment public.payments%ROWTYPE;
  v_original public.journal_entries%ROWTYPE;
  v_all_count integer;
  v_reversed_count integer;
  v_batch_key text;
  v_idempotency_key text;
  v_status integer;
  v_body text;
  v_reason text;
  v_lines jsonb;
  v_journal jsonb;
  v_alloc record;
  v_invoice public.invoices%ROWTYPE;
  v_new_paid numeric(18,4);
  v_results jsonb := '[]'::jsonb;
  v_response jsonb;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Authentication required' USING ERRCODE='42501';
  END IF;
  v_profile_id := private.current_profile_id();
  IF v_profile_id IS NULL OR NOT private.has_permission(p_company_id,'payment:manage') THEN
    RAISE EXCEPTION 'Payment management permission required' USING ERRCODE='42501';
  END IF;

  SELECT * INTO v_first FROM public.payments
  WHERE id=p_payment_id AND company_id=p_company_id
  FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Payment not found' USING ERRCODE='P0002'; END IF;

  v_batch_key := v_first.batch_key;
  v_idempotency_key := 'payment-reversal:'||md5(COALESCE(v_batch_key,'single:'||p_payment_id::text));
  v_reason := left(COALESCE(p_payload->>'reason',''),500);

  INSERT INTO public.idempotency_keys(key,endpoint,response_status,response_body,created_at,company_id)
  VALUES(v_idempotency_key,'payment.reverse',0,'',now(),p_company_id)
  ON CONFLICT(company_id,key) DO NOTHING;
  SELECT response_status,response_body INTO v_status,v_body
  FROM public.idempotency_keys
  WHERE company_id=p_company_id AND key=v_idempotency_key
  FOR UPDATE;
  IF EXISTS(SELECT 1 FROM public.idempotency_keys
    WHERE company_id=p_company_id AND key=v_idempotency_key AND endpoint<>'payment.reverse') THEN
    RAISE EXCEPTION 'Payment reversal key is already reserved by another operation' USING ERRCODE='23505';
  END IF;
  IF v_status>0 THEN RETURN v_body::jsonb; END IF;

  IF v_batch_key IS NULL THEN
    v_all_count:=1;
    v_reversed_count:=CASE WHEN v_first.reversed_at IS NULL THEN 0 ELSE 1 END;
  ELSE
    SELECT count(*),count(*) FILTER(WHERE reversed_at IS NOT NULL)
    INTO v_all_count,v_reversed_count
    FROM public.payments
    WHERE company_id=p_company_id AND batch_key=v_batch_key;
  END IF;
  IF v_all_count=0 THEN RAISE EXCEPTION 'Payment batch not found' USING ERRCODE='P0002'; END IF;
  IF v_reversed_count=v_all_count THEN
    RETURN jsonb_build_object('id',p_payment_id,'batch_key',v_batch_key,
      'status','reversed','already_reversed',true);
  END IF;
  IF v_reversed_count>0 THEN
    RAISE EXCEPTION 'Payment batch is partially reversed; manual reconciliation is required' USING ERRCODE='55000';
  END IF;

  FOR v_payment IN
    SELECT * FROM public.payments
    WHERE company_id=p_company_id
      AND ((v_batch_key IS NULL AND id=p_payment_id) OR
           (v_batch_key IS NOT NULL AND batch_key=v_batch_key))
    ORDER BY id
    FOR UPDATE
  LOOP
    IF v_payment.journal_entry_id IS NULL THEN
      RAISE EXCEPTION 'Payment % has no journal entry to reverse',v_payment.id USING ERRCODE='55000';
    END IF;
    SELECT * INTO v_original FROM public.journal_entries
    WHERE id=v_payment.journal_entry_id AND company_id=p_company_id
    FOR UPDATE;
    IF NOT FOUND OR v_original.reversed_by_entry_id IS NOT NULL THEN
      RAISE EXCEPTION 'Payment % journal is already reversed or unavailable',v_payment.id USING ERRCODE='55000';
    END IF;

    SELECT jsonb_agg(jsonb_build_object(
      'account_id',jl.account_id,'debit',jl.credit,'credit',jl.debit,
      'contact_id',jl.contact_id,'description','عكس: '||COALESCE(jl.description,'')
    ) ORDER BY jl.id)
    INTO v_lines
    FROM public.journal_lines jl
    WHERE jl.entry_id=v_payment.journal_entry_id AND jl.company_id=p_company_id;
    IF v_lines IS NULL OR jsonb_array_length(v_lines)<2 THEN
      RAISE EXCEPTION 'Payment % journal lines are incomplete',v_payment.id USING ERRCODE='55000';
    END IF;

    v_journal:=private.post_journal_entry_core(
      p_company_id,CURRENT_DATE,
      'عكس سند '||v_payment.number||CASE WHEN v_reason<>'' THEN ' - '||v_reason ELSE '' END,
      v_lines,'payment-reversal-journal:'||v_payment.id,
      'reversal',v_payment.id,v_payment.journal_entry_id,'REV-'||v_payment.number
    );

    FOR v_alloc IN
      SELECT * FROM public.payment_allocations
      WHERE payment_id=v_payment.id AND company_id=p_company_id
      ORDER BY invoice_id,id
      FOR UPDATE
    LOOP
      SELECT * INTO v_invoice FROM public.invoices
      WHERE id=v_alloc.invoice_id AND company_id=p_company_id
      FOR UPDATE;
      IF NOT FOUND THEN
        RAISE EXCEPTION 'Allocated invoice % is unavailable',v_alloc.invoice_id USING ERRCODE='23503';
      END IF;
      IF v_invoice.amount_paid<v_alloc.amount THEN
        RAISE EXCEPTION 'Invoice % paid balance is lower than its payment allocation',v_invoice.id USING ERRCODE='23514';
      END IF;
      v_new_paid:=GREATEST(0,v_invoice.amount_paid-v_alloc.amount);
      UPDATE public.invoices
      SET amount_paid=v_new_paid,
          status=CASE WHEN v_new_paid>=total AND total>0 THEN 'paid'
                      WHEN v_new_paid>0 THEN 'partially_paid'
                      ELSE 'issued' END,
          updated_at=now()
      WHERE id=v_invoice.id AND company_id=p_company_id;
      DELETE FROM public.payment_allocations
      WHERE id=v_alloc.id AND company_id=p_company_id;
    END LOOP;

    UPDATE public.payments
    SET reversed_at=now(),reversal_journal_id=(v_journal->>'id')::integer
    WHERE id=v_payment.id AND company_id=p_company_id;

    INSERT INTO public.audit_logs(action,entity_type,entity_id,summary,payload,user_id,company_id,created_at)
    VALUES('payment.reverse','payment',v_payment.id,'عكس سند '||v_payment.number,
      jsonb_build_object('batch_key',v_batch_key,'reason',v_reason,
        'original_journal_id',v_payment.journal_entry_id,
        'reversal_journal_id',(v_journal->>'id')::integer)::text,
      v_profile_id,p_company_id,now());

    v_results:=v_results||jsonb_build_array(jsonb_build_object(
      'id',v_payment.id,'reversal_journal_id',(v_journal->>'id')::integer
    ));
  END LOOP;

  v_response:=jsonb_build_object('id',p_payment_id,'batch_key',v_batch_key,
    'status','reversed','count',v_all_count,'payments',v_results);
  UPDATE public.idempotency_keys
  SET response_status=201,response_body=v_response::text
  WHERE company_id=p_company_id AND key=v_idempotency_key;
  RETURN v_response;
END
$$;

REVOKE ALL ON FUNCTION public.reverse_payment(integer,integer,jsonb) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.reverse_payment(integer,integer,jsonb) TO authenticated;
