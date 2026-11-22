-- Atomic receipt/payment posting with explicit FIFO invoice allocation.
-- Preserve logical split-voucher identity and reversal linkage.
ALTER TABLE public.payments
  ADD COLUMN IF NOT EXISTS batch_key varchar(80),
  ADD COLUMN IF NOT EXISTS reversed_at timestamptz,
  ADD COLUMN IF NOT EXISTS reversal_journal_id integer
    REFERENCES public.journal_entries(id);
CREATE INDEX IF NOT EXISTS ix_payments_company_batch
  ON public.payments(company_id,batch_key) WHERE batch_key IS NOT NULL;

-- All financial side effects (voucher, allocations, invoice balances, journal,
-- idempotency response and audit row) commit or roll back as one transaction.

CREATE OR REPLACE FUNCTION public.create_payment(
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
  v_kind text;
  v_contact_id integer;
  v_payment_date date;
  v_amount numeric(18,4);
  v_remaining numeric(18,4);
  v_applied numeric(18,4);
  v_bank_account_id integer;
  v_control_account_id integer;
  v_preferred_invoice_id integer;
  v_invoice record;
  v_payment_id integer;
  v_number text;
  v_reference text;
  v_key text;
  v_status integer;
  v_body text;
  v_journal_key text;
  v_journal_lines jsonb;
  v_journal jsonb;
  v_allocations jsonb := '[]'::jsonb;
  v_response jsonb;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Authentication required' USING ERRCODE='42501';
  END IF;
  v_profile_id := private.current_profile_id();
  IF v_profile_id IS NULL OR NOT private.has_permission(p_company_id,'payment:manage') THEN
    RAISE EXCEPTION 'Payment management permission required' USING ERRCODE='42501';
  END IF;

  v_kind := p_payload->>'kind';
  IF v_kind IS NULL OR v_kind NOT IN ('receive','spend') THEN
    RAISE EXCEPTION 'Payment kind must be receive or spend' USING ERRCODE='22023';
  END IF;
  v_contact_id := NULLIF(p_payload->>'contact_id','')::integer;
  v_bank_account_id := NULLIF(p_payload->>'bank_account_id','')::integer;
  v_payment_date := NULLIF(p_payload->>'date','')::date;
  v_amount := NULLIF(p_payload->>'amount','')::numeric;
  v_preferred_invoice_id := NULLIF(p_payload->>'invoice_id','')::integer;
  v_reference := left(COALESCE(p_payload->>'reference',''),60);
  v_key := COALESCE(p_payload->>'idempotency_key','');

  IF length(v_key)<8 OR length(v_key)>80 THEN
    RAISE EXCEPTION 'A stable idempotency key of 8 to 80 characters is required' USING ERRCODE='22023';
  END IF;
  IF v_payment_date IS NULL OR v_amount IS NULL OR v_amount<=0 OR v_amount>999999999999 THEN
    RAISE EXCEPTION 'A valid date and positive payment amount are required' USING ERRCODE='22023';
  END IF;
  IF (v_kind='receive' AND NOT (
        private.has_permission(p_company_id,'contact:view')
        OR private.has_permission(p_company_id,'customer:view')))
     OR (v_kind='spend' AND NOT (
        private.has_permission(p_company_id,'contact:view')
        OR private.has_permission(p_company_id,'supplier:view'))) THEN
    RAISE EXCEPTION 'Permission to view this customer/supplier type is required' USING ERRCODE='42501';
  END IF;
  IF v_contact_id IS NULL OR NOT EXISTS (
    SELECT 1 FROM public.contacts c
    WHERE c.id=v_contact_id AND c.company_id=p_company_id AND c.is_active
      AND (c.kind='both' OR (v_kind='receive' AND c.kind='customer')
        OR (v_kind='spend' AND c.kind='supplier'))
  ) THEN
    RAISE EXCEPTION 'Contact is invalid for this payment or belongs to another company' USING ERRCODE='23503';
  END IF;
  IF v_bank_account_id IS NULL OR NOT EXISTS (
    SELECT 1 FROM public.accounts a
    WHERE a.id=v_bank_account_id AND a.company_id=p_company_id
      AND a.is_active AND NOT a.is_group AND a.type='asset'
  ) THEN
    RAISE EXCEPTION 'Cash/bank account is invalid or belongs to another company' USING ERRCODE='23503';
  END IF;

  INSERT INTO public.idempotency_keys(key,endpoint,response_status,response_body,created_at,company_id)
  VALUES(v_key,'payment.create',0,'',now(),p_company_id)
  ON CONFLICT(company_id,key) DO NOTHING;
  SELECT response_status,response_body INTO v_status,v_body
  FROM public.idempotency_keys
  WHERE company_id=p_company_id AND key=v_key
  FOR UPDATE;
  IF EXISTS (
    SELECT 1 FROM public.idempotency_keys
    WHERE company_id=p_company_id AND key=v_key AND endpoint<>'payment.create'
  ) THEN
    RAISE EXCEPTION 'Idempotency key is already reserved by another operation' USING ERRCODE='23505';
  END IF;
  IF v_status>0 THEN
    RETURN v_body::jsonb;
  END IF;

  SELECT a.id INTO v_control_account_id
  FROM public.accounts a
  WHERE a.company_id=p_company_id
    AND a.code=CASE WHEN v_kind='receive' THEN '1100' ELSE '2100' END
    AND a.is_active AND NOT a.is_group;
  IF v_control_account_id IS NULL THEN
    RAISE EXCEPTION 'Customer/supplier control account is missing' USING ERRCODE='23503';
  END IF;

  v_number := private.next_number(
    p_company_id,
    CASE WHEN v_kind='receive' THEN 'payment_receive' ELSE 'payment_spend' END,
    CASE WHEN v_kind='receive' THEN 'RCV' ELSE 'PAY' END,
    5
  );

  INSERT INTO public.payments(
    kind,number,contact_id,date,amount,bank_account_id,reference,
    journal_entry_id,created_by_id,company_id,created_at,updated_at
  ) VALUES (
    v_kind,v_number,v_contact_id,v_payment_date,v_amount,v_bank_account_id,
    v_reference,NULL,v_profile_id,p_company_id,now(),now()
  ) RETURNING id INTO v_payment_id;

  -- A named invoice is allocated first; any remainder follows oldest-first FIFO.
  IF v_preferred_invoice_id IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM public.invoices i
    WHERE i.id=v_preferred_invoice_id AND i.company_id=p_company_id
      AND i.contact_id=v_contact_id
      AND i.kind=CASE WHEN v_kind='receive' THEN 'sales' ELSE 'purchase' END
      AND i.status IN ('issued','partially_paid') AND i.amount_paid<i.total
  ) THEN
    RAISE EXCEPTION 'Preferred invoice is not an open invoice for this contact' USING ERRCODE='22023';
  END IF;

  v_remaining := v_amount;
  FOR v_invoice IN
    SELECT i.id,i.number,i.total,i.amount_paid
    FROM public.invoices i
    WHERE i.company_id=p_company_id AND i.contact_id=v_contact_id
      AND i.kind=CASE WHEN v_kind='receive' THEN 'sales' ELSE 'purchase' END
      AND i.status IN ('issued','partially_paid') AND i.amount_paid<i.total
    ORDER BY CASE WHEN i.id=v_preferred_invoice_id THEN 0 ELSE 1 END,
             i.issue_date,i.id
    FOR UPDATE
  LOOP
    EXIT WHEN v_remaining<=0;
    v_applied := LEAST(v_remaining,v_invoice.total-v_invoice.amount_paid);
    IF v_applied<=0 THEN CONTINUE; END IF;

    UPDATE public.invoices
    SET amount_paid=amount_paid+v_applied,
        status=CASE
          WHEN amount_paid+v_applied>=total THEN 'paid'
          ELSE 'partially_paid'
        END,
        updated_at=now()
    WHERE id=v_invoice.id AND company_id=p_company_id;

    INSERT INTO public.payment_allocations(payment_id,invoice_id,amount,company_id)
    VALUES(v_payment_id,v_invoice.id,v_applied,p_company_id);

    v_allocations := v_allocations || jsonb_build_array(jsonb_build_object(
      'invoice_id',v_invoice.id,'invoice_number',v_invoice.number,'amount',v_applied
    ));
    v_remaining := v_remaining-v_applied;
  END LOOP;

  IF v_kind='receive' THEN
    v_journal_lines := jsonb_build_array(
      jsonb_build_object('account_id',v_bank_account_id,'debit',v_amount,'credit',0,
        'description','قبض نقدية '||v_number),
      jsonb_build_object('account_id',v_control_account_id,'debit',0,'credit',v_amount,
        'contact_id',v_contact_id,'description','سداد من العميل')
    );
  ELSE
    v_journal_lines := jsonb_build_array(
      jsonb_build_object('account_id',v_control_account_id,'debit',v_amount,'credit',0,
        'contact_id',v_contact_id,'description','سداد للمورد'),
      jsonb_build_object('account_id',v_bank_account_id,'debit',0,'credit',v_amount,
        'description','دفع نقدية '||v_number)
    );
  END IF;

  v_journal_key := 'payment-journal:'||md5(v_key);
  v_journal := private.post_journal_entry_core(
    p_company_id,v_payment_date,
    CASE WHEN v_kind='receive' THEN 'سند قبض ' ELSE 'سند دفع ' END||v_number,
    v_journal_lines,v_journal_key,'payment',v_payment_id,NULL,v_number
  );

  UPDATE public.payments SET journal_entry_id=(v_journal->>'id')::integer
  WHERE id=v_payment_id AND company_id=p_company_id;

  INSERT INTO public.audit_logs(
    action,entity_type,entity_id,summary,payload,user_id,company_id,created_at
  ) VALUES (
    'payment.create','payment',v_payment_id,
    CASE WHEN v_kind='receive' THEN 'سند قبض ' ELSE 'سند دفع ' END||v_number,
    jsonb_build_object('kind',v_kind,'amount',v_amount,'contact_id',v_contact_id,
      'bank_account_id',v_bank_account_id,'allocations',v_allocations,
      'unallocated',v_remaining)::text,
    v_profile_id,p_company_id,now()
  );

  v_response := jsonb_build_object(
    'id',v_payment_id,'number',v_number,'kind',v_kind,'amount',v_amount,
    'journal_entry_id',(v_journal->>'id')::integer,
    'allocated',v_amount-v_remaining,'unallocated',v_remaining,
    'allocations',v_allocations
  );
  UPDATE public.idempotency_keys
  SET response_status=201,response_body=v_response::text
  WHERE company_id=p_company_id AND key=v_key;
  RETURN v_response;
END
$$;

REVOKE ALL ON FUNCTION public.create_payment(integer,jsonb) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.create_payment(integer,jsonb) TO authenticated;


-- A voucher may split its value over more than one cash/bank account. Keep all
-- resulting payment rows, allocations and journals in one outer transaction.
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
  v_payment_id integer;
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
    v_payment_id := (v_child_result->>'id')::integer;
    UPDATE public.payments SET batch_key=v_key
    WHERE id=v_payment_id AND company_id=p_company_id;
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


-- Reverse a payment and release its invoice allocations atomically. A payment
-- is considered reversed when its original journal entry has reversed_by set;
-- no destructive delete or mutable payment status is needed.

CREATE OR REPLACE FUNCTION public.reverse_payment(
  p_company_id integer,
  p_payment_id integer,
  p_payload jsonb
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_profile_id integer;
  v_payment public.payments;
  v_original public.journal_entries;
  v_lines jsonb;
  v_entry_result jsonb;
  v_status integer;
  v_body text;
  v_alloc record;
  v_paid numeric(18,4);
  v_total numeric(18,4);
  v_invoice_status text;
  v_reversal_date date;
  v_reason text;
  v_key text;
  v_batch_key text;
  v_count integer := 0;
  v_reversals jsonb := '[]'::jsonb;
BEGIN
  IF auth.uid() IS NULL OR NOT private.has_permission(p_company_id,'payment:manage') THEN
    RAISE EXCEPTION 'Payment management permission required' USING ERRCODE='42501';
  END IF;
  v_profile_id := private.current_profile_id();
  IF v_profile_id IS NULL THEN RAISE EXCEPTION 'Active profile required' USING ERRCODE='42501'; END IF;
  v_reversal_date := COALESCE(NULLIF(p_payload->>'date','')::date,CURRENT_DATE);
  v_reason := COALESCE(p_payload->>'reason','');
  v_key := COALESCE(NULLIF(p_payload->>'idempotency_key',''),'payment-reverse:'||p_payment_id::text);
  IF length(v_key)<8 OR length(v_key)>100 THEN
    RAISE EXCEPTION 'A stable idempotency key of 8 to 100 characters is required' USING ERRCODE='22023';
  END IF;

  INSERT INTO public.idempotency_keys(key,endpoint,response_status,response_body,created_at,company_id)
  VALUES(v_key,'payment.reverse',0,'',now(),p_company_id)
  ON CONFLICT(company_id,key) DO NOTHING;
  SELECT response_status,response_body INTO v_status,v_body
  FROM public.idempotency_keys WHERE company_id=p_company_id AND key=v_key FOR UPDATE;
  IF EXISTS (SELECT 1 FROM public.idempotency_keys
    WHERE company_id=p_company_id AND key=v_key AND endpoint<>'payment.reverse') THEN
    RAISE EXCEPTION 'Idempotency key is already reserved by another operation' USING ERRCODE='23505';
  END IF;
  IF v_status>0 THEN RETURN v_body::jsonb; END IF;

  SELECT batch_key INTO v_batch_key FROM public.payments
  WHERE id=p_payment_id AND company_id=p_company_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'Payment not found' USING ERRCODE='P0002'; END IF;

  FOR v_payment IN
    SELECT * FROM public.payments
    WHERE company_id=p_company_id
      AND ((v_batch_key IS NOT NULL AND batch_key=v_batch_key)
        OR (v_batch_key IS NULL AND id=p_payment_id))
    ORDER BY id FOR UPDATE
  LOOP
    IF v_payment.reversed_at IS NOT NULL OR v_payment.journal_entry_id IS NULL THEN
      RAISE EXCEPTION 'Payment batch contains an unavailable or already reversed row' USING ERRCODE='55000';
    END IF;
    SELECT * INTO v_original FROM public.journal_entries
    WHERE id=v_payment.journal_entry_id AND company_id=p_company_id FOR UPDATE;
    IF NOT FOUND OR v_original.reversed_by_entry_id IS NOT NULL THEN
      RAISE EXCEPTION 'Payment journal is already reversed or unavailable' USING ERRCODE='55000';
    END IF;
    SELECT jsonb_agg(jsonb_build_object(
      'account_id',l.account_id,'debit',l.credit,'credit',l.debit,
      'contact_id',l.contact_id,'description','عكس سند: '||l.description
    ) ORDER BY l.id)
    INTO v_lines FROM public.journal_lines l
    WHERE l.entry_id=v_original.id AND l.company_id=p_company_id;

    v_entry_result := private.post_journal_entry_core(
      p_company_id,v_reversal_date,
      'عكس سند '||v_payment.number||': '||v_reason,
      v_lines,'payment-reverse:'||md5(v_key||':'||v_payment.id::text),
      'payment_reversal',v_payment.id,v_original.id,NULL
    );

    FOR v_alloc IN
      SELECT invoice_id,amount FROM public.payment_allocations
      WHERE payment_id=v_payment.id AND company_id=p_company_id
      ORDER BY invoice_id FOR UPDATE
    LOOP
      SELECT amount_paid,total INTO v_paid,v_total FROM public.invoices
      WHERE id=v_alloc.invoice_id AND company_id=p_company_id FOR UPDATE;
      IF NOT FOUND OR v_paid < v_alloc.amount THEN
        RAISE EXCEPTION 'Payment allocation is inconsistent with invoice balance' USING ERRCODE='23514';
      END IF;
      v_paid := round(v_paid-v_alloc.amount,4);
      v_invoice_status := CASE
        WHEN v_paid>=v_total AND v_total>0 THEN 'paid'
        WHEN v_paid>0 THEN 'partially_paid'
        ELSE 'issued' END;
      UPDATE public.invoices SET amount_paid=v_paid,status=v_invoice_status,updated_at=now()
      WHERE id=v_alloc.invoice_id AND company_id=p_company_id;
    END LOOP;
    DELETE FROM public.payment_allocations
    WHERE payment_id=v_payment.id AND company_id=p_company_id;
    UPDATE public.payments SET reversed_at=now(),reversal_journal_id=(v_entry_result->>'id')::integer,
      updated_at=now()
    WHERE id=v_payment.id AND company_id=p_company_id;
    INSERT INTO public.audit_logs(action,entity_type,entity_id,summary,payload,user_id,company_id,created_at)
    VALUES('payment.reverse','payment',v_payment.id,'عكس السند '||v_payment.number||': '||v_reason,
      jsonb_build_object('journal_reversal_id',v_entry_result->>'id','batch_key',v_batch_key)::text,
      v_profile_id,p_company_id,now());
    v_reversals := v_reversals || jsonb_build_array(jsonb_build_object(
      'payment_id',v_payment.id,'journal_reversal_id',v_entry_result->>'id'));
    v_count := v_count+1;
  END LOOP;

  v_body := jsonb_build_object('status','reversed','count',v_count,
    'batch_key',v_batch_key,'reversals',v_reversals)::text;
  UPDATE public.idempotency_keys SET response_status=201,response_body=v_body
  WHERE company_id=p_company_id AND key=v_key;
  RETURN v_body::jsonb;
END
$$;
REVOKE ALL ON FUNCTION public.reverse_payment(integer,integer,jsonb) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.reverse_payment(integer,integer,jsonb) TO authenticated;
