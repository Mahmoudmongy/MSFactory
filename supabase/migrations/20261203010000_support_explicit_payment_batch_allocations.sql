CREATE OR REPLACE FUNCTION private.create_payment_batch_screen_internal(p_company_id integer, p_payload jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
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
  v_original_results jsonb;
  v_new_payment_ids integer[];
  v_new_invoice_ids integer[];
  v_affected_invoice_ids integer[];
  v_invoice_id integer;
  v_payment_id integer;
  v_amount numeric(18,4);
  v_remaining numeric(18,4);
  v_take numeric(18,4);
  v_leg_used numeric(18,4);
  v_available numeric(18,4);
  v_allocated numeric(18,4);
  v_invoice public.invoices%ROWTYPE;
  v_leg record;
  v_alloc jsonb;
  v_allocations jsonb;
  v_kind text;
  v_contact_id integer;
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

  -- The child payment creator defaults to FIFO. When the caller supplies an
  -- allocations array (including [] for on-account), replace that default
  -- with the exact allocation choices in the same transaction as the batch.
  IF p_payload ? 'allocations' THEN
    IF jsonb_typeof(p_payload->'allocations') IS DISTINCT FROM 'array' THEN
      RAISE EXCEPTION 'Payment allocations must be an array' USING ERRCODE='22023';
    END IF;
    IF EXISTS (
      SELECT 1
      FROM (
        SELECT NULLIF(value->>'invoice_id','')::integer AS invoice_id
        FROM jsonb_array_elements(p_payload->'allocations')
      ) selected
      GROUP BY invoice_id
      HAVING count(*)>1
    ) THEN
      RAISE EXCEPTION 'An invoice may only appear once in the payment allocation list'
        USING ERRCODE='22023';
    END IF;

    SELECT array_agg((value->>'id')::integer ORDER BY ordinality)
    INTO v_new_payment_ids
    FROM jsonb_array_elements(v_results) WITH ORDINALITY AS created(value,ordinality);

    SELECT array_agg(DISTINCT invoice_id) INTO v_new_invoice_ids
    FROM public.payment_allocations
    WHERE company_id=p_company_id AND payment_id=ANY(v_new_payment_ids);

    DELETE FROM public.payment_allocations
    WHERE company_id=p_company_id AND payment_id=ANY(v_new_payment_ids);

    FOREACH v_invoice_id IN ARRAY COALESCE(v_new_invoice_ids,ARRAY[]::integer[])
    LOOP
      UPDATE public.invoices i
      SET amount_paid=COALESCE((
            SELECT sum(pa.amount) FROM public.payment_allocations pa
            WHERE pa.company_id=p_company_id AND pa.invoice_id=i.id
              AND pa.reversed_at IS NULL
          ),0),
          status=CASE
            WHEN i.status NOT IN ('issued','partially_paid','paid') THEN i.status
            WHEN COALESCE((
              SELECT sum(pa.amount) FROM public.payment_allocations pa
              WHERE pa.company_id=p_company_id AND pa.invoice_id=i.id
                AND pa.reversed_at IS NULL
            ),0)>=i.total AND i.total>0 THEN 'paid'
            WHEN COALESCE((
              SELECT sum(pa.amount) FROM public.payment_allocations pa
              WHERE pa.company_id=p_company_id AND pa.invoice_id=i.id
                AND pa.reversed_at IS NULL
            ),0)>0 THEN 'partially_paid'
            ELSE 'issued'
          END,
          updated_at=now()
      WHERE i.company_id=p_company_id AND i.id=v_invoice_id;
    END LOOP;

    v_kind := p_payload->>'kind';
    v_contact_id := NULLIF(p_payload->>'contact_id','')::integer;
    FOR v_alloc IN SELECT value FROM jsonb_array_elements(p_payload->'allocations')
    LOOP
      v_invoice_id := NULLIF(v_alloc->>'invoice_id','')::integer;
      v_amount := NULLIF(v_alloc->>'amount','')::numeric;
      IF v_invoice_id IS NULL OR v_amount IS NULL OR v_amount<=0 THEN
        RAISE EXCEPTION 'Each payment allocation needs a valid invoice and positive amount'
          USING ERRCODE='22023';
      END IF;
      SELECT * INTO v_invoice
      FROM public.invoices
      WHERE id=v_invoice_id AND company_id=p_company_id
      FOR UPDATE;
      IF NOT FOUND
         OR v_invoice.contact_id<>v_contact_id
         OR (v_kind='receive' AND v_invoice.kind<>'sales')
         OR (v_kind='spend' AND v_invoice.kind<>'purchase')
         OR v_invoice.issue_date>(p_payload->>'date')::date
         OR v_invoice.status NOT IN ('issued','partially_paid','paid') THEN
        RAISE EXCEPTION 'An allocated invoice is invalid for this payment or contact'
          USING ERRCODE='23503';
      END IF;
      IF v_invoice.amount_paid+v_amount>v_invoice.total THEN
        RAISE EXCEPTION 'Payment allocation exceeds the invoice outstanding balance'
          USING ERRCODE='23514';
      END IF;

      v_remaining := v_amount;
      FOR v_leg IN
        SELECT id,amount FROM public.payments
        WHERE company_id=p_company_id AND id=ANY(v_new_payment_ids)
        ORDER BY id FOR UPDATE
      LOOP
        SELECT COALESCE(sum(pa.amount),0) INTO v_leg_used
        FROM public.payment_allocations pa
        WHERE pa.company_id=p_company_id AND pa.payment_id=v_leg.id
          AND pa.reversed_at IS NULL;
        v_available := GREATEST(0,v_leg.amount-v_leg_used);
        v_take := LEAST(v_remaining,v_available);
        IF v_take>0 THEN
          INSERT INTO public.payment_allocations(payment_id,invoice_id,amount,company_id)
          VALUES(v_leg.id,v_invoice_id,v_take,p_company_id);
          v_remaining := v_remaining-v_take;
        END IF;
        EXIT WHEN v_remaining<=0;
      END LOOP;
      IF v_remaining>0 THEN
        RAISE EXCEPTION 'Selected invoice allocations exceed the voucher total'
          USING ERRCODE='23514';
      END IF;

      UPDATE public.invoices
      SET amount_paid=amount_paid+v_amount,
          status=CASE WHEN amount_paid+v_amount>=total AND total>0 THEN 'paid'
                      WHEN amount_paid+v_amount>0 THEN 'partially_paid'
                      ELSE 'issued' END,
          updated_at=now()
      WHERE id=v_invoice_id AND company_id=p_company_id;
    END LOOP;

    -- Return the final allocations, not the FIFO values from the child calls.
    v_original_results := v_results;
    v_results := '[]'::jsonb;
    FOR v_entry IN SELECT value FROM jsonb_array_elements(v_original_results)
    LOOP
      v_payment_id := (v_entry->>'id')::integer;
      SELECT
        COALESCE(jsonb_agg(jsonb_build_object(
          'invoice_id',i.id,'invoice_number',i.number,'amount',pa.amount
        ) ORDER BY i.issue_date,i.id),'[]'::jsonb),
        COALESCE(sum(pa.amount),0)
      INTO v_allocations,v_allocated
      FROM public.payment_allocations pa
      JOIN public.invoices i ON i.id=pa.invoice_id AND i.company_id=pa.company_id
      WHERE pa.company_id=p_company_id AND pa.payment_id=v_payment_id
        AND pa.reversed_at IS NULL;
      v_results := v_results || jsonb_build_array(
        v_entry || jsonb_build_object(
          'allocations',v_allocations,
          'allocated',v_allocated,
          'unallocated',GREATEST(0,(v_entry->>'amount')::numeric-v_allocated),
          'batch_key',v_key
        )
      );
    END LOOP;
  END IF;

  v_response := jsonb_build_object('count',v_index,'payments',v_results,'batch_key',v_key);
  UPDATE public.idempotency_keys
  SET response_status=201,response_body=v_response::text
  WHERE company_id=p_company_id AND key=v_key;
  RETURN v_response;
END
$function$;

REVOKE ALL ON FUNCTION private.create_payment_batch_screen_internal(integer,jsonb) FROM PUBLIC,anon,authenticated;
