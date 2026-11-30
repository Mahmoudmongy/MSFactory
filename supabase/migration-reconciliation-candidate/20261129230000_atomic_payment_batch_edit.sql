-- Replace a posted receipt/payment voucher atomically, including all split
-- cash-account legs, journal entries, allocations and invoice paid balances.
-- Original payments, allocations and journal entries remain in the ledgers;
-- edits create linked reversal entries before posting the replacement batch.
CREATE OR REPLACE FUNCTION private.update_payment_batch_screen_internal(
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
  v_key text;
  v_new_batch_key text;
  v_status integer;
  v_body text;
  v_first public.payments%ROWTYPE;
  v_new_kind text;
  v_new_contact_id integer;
  v_payment_ids integer[];
  v_entry_ids integer[];
  v_entry_id integer;
  v_reversal_id integer;
  v_old_invoice_ids integer[];
  v_new_invoice_ids integer[];
  v_affected_invoice_ids integer[];
  v_new_payment_ids integer[];
  v_snapshot jsonb;
  v_create_payload jsonb;
  v_created jsonb;
  v_response jsonb;
  v_alloc jsonb;
  v_leg record;
  v_invoice public.invoices%ROWTYPE;
  v_invoice_id integer;
  v_amount numeric(18,4);
  v_remaining numeric(18,4);
  v_available numeric(18,4);
  v_leg_used numeric(18,4);
  v_take numeric(18,4);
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
    RAISE EXCEPTION 'A stable payment-edit idempotency key is required' USING ERRCODE='22023';
  END IF;

  INSERT INTO public.idempotency_keys(key,endpoint,response_status,response_body,created_at,company_id)
  VALUES(v_key,'payment.batch.update',0,'',now(),p_company_id)
  ON CONFLICT(company_id,key) DO NOTHING;
  SELECT response_status,response_body INTO v_status,v_body
  FROM public.idempotency_keys
  WHERE company_id=p_company_id AND key=v_key
  FOR UPDATE;
  IF EXISTS (
    SELECT 1 FROM public.idempotency_keys
    WHERE company_id=p_company_id AND key=v_key AND endpoint<>'payment.batch.update'
  ) THEN
    RAISE EXCEPTION 'Payment edit idempotency key is already used by another operation'
      USING ERRCODE='23505';
  END IF;
  IF v_status>0 THEN
    RETURN v_body::jsonb;
  END IF;

  SELECT * INTO v_first
  FROM public.payments
  WHERE id=p_payment_id AND company_id=p_company_id
  FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Payment not found' USING ERRCODE='P0002';
  END IF;

  IF v_first.batch_key IS NULL THEN
    v_payment_ids := ARRAY[p_payment_id];
  ELSE
    PERFORM 1
    FROM public.payments
    WHERE company_id=p_company_id AND batch_key=v_first.batch_key
    ORDER BY id
    FOR UPDATE;
    SELECT array_agg(id ORDER BY id) INTO v_payment_ids
    FROM public.payments
    WHERE company_id=p_company_id AND batch_key=v_first.batch_key;
  END IF;
  IF COALESCE(cardinality(v_payment_ids),0)=0 THEN
    RAISE EXCEPTION 'Payment batch not found' USING ERRCODE='P0002';
  END IF;

  IF EXISTS (
    SELECT 1 FROM public.payments
    WHERE company_id=p_company_id AND id=ANY(v_payment_ids)
      AND (reversed_at IS NOT NULL OR reversal_journal_id IS NOT NULL)
  ) THEN
    RAISE EXCEPTION 'A reversed payment voucher cannot be edited' USING ERRCODE='55000';
  END IF;
  -- Protect every leg when any payment row in the logical voucher has
  -- current local-file or legacy Manager.io import provenance.
  IF EXISTS (
    SELECT 1
    FROM public.payments p
    WHERE p.company_id=p_company_id AND p.id=ANY(v_payment_ids)
      AND (
        p.batch_key LIKE 'manager-import:%'
        OR private.is_manager_imported_record(p_company_id,'payment',p.id)
      )
  ) THEN
    RAISE EXCEPTION 'Manager.io-imported payments are protected from editing'
      USING ERRCODE='55000';
  END IF;
  IF EXISTS (
    SELECT 1 FROM public.payments
    WHERE company_id=p_company_id AND id=ANY(v_payment_ids)
      AND (kind<>v_first.kind OR contact_id<>v_first.contact_id)
  ) THEN
    RAISE EXCEPTION 'Payment batch contains inconsistent document legs' USING ERRCODE='55000';
  END IF;
  IF EXISTS (
    SELECT 1 FROM public.payment_allocations
    WHERE company_id=p_company_id AND payment_id=ANY(v_payment_ids)
      AND (reversed_at IS NOT NULL OR reversal_journal_id IS NOT NULL)
  ) THEN
    RAISE EXCEPTION 'Payment batch contains reversed allocations and requires reconciliation'
      USING ERRCODE='55000';
  END IF;

  SELECT array_agg(journal_entry_id ORDER BY id) INTO v_entry_ids
  FROM public.payments
  WHERE company_id=p_company_id AND id=ANY(v_payment_ids);
  IF COALESCE(cardinality(v_entry_ids),0)<>cardinality(v_payment_ids)
     OR EXISTS (
       SELECT 1
       FROM public.payments p
       LEFT JOIN public.journal_entries je
         ON je.id=p.journal_entry_id AND je.company_id=p.company_id
       WHERE p.company_id=p_company_id AND p.id=ANY(v_payment_ids)
         AND (
           je.id IS NULL OR je.source_type<>'payment' OR je.source_id<>p.id
           OR je.reversed_by_entry_id IS NOT NULL OR je.reverses_entry_id IS NOT NULL
         )
     ) THEN
    RAISE EXCEPTION 'Original payment journal entries are unavailable or not replaceable'
      USING ERRCODE='55000';
  END IF;
  IF EXISTS (
    SELECT 1
    FROM public.journal_entries je
    JOIN public.fiscal_periods fp
      ON fp.id=je.period_id AND fp.company_id=je.company_id
    WHERE je.company_id=p_company_id AND je.id=ANY(v_entry_ids)
      AND fp.status<>'open'
  ) THEN
    RAISE EXCEPTION 'A payment in a closed accounting period cannot be edited'
      USING ERRCODE='55000';
  END IF;

  SELECT array_agg(DISTINCT invoice_id) INTO v_old_invoice_ids
  FROM public.payment_allocations
  WHERE company_id=p_company_id AND payment_id=ANY(v_payment_ids);

  SELECT jsonb_agg(
    jsonb_build_object(
      'payment',to_jsonb(p),
      'journal',to_jsonb(je),
      'journal_lines',COALESCE((
        SELECT jsonb_agg(to_jsonb(jl) ORDER BY jl.id)
        FROM public.journal_lines jl
        WHERE jl.company_id=p_company_id AND jl.entry_id=je.id
      ),'[]'::jsonb),
      'allocations',COALESCE((
        SELECT jsonb_agg(to_jsonb(pa) ORDER BY pa.id)
        FROM public.payment_allocations pa
        WHERE pa.company_id=p_company_id AND pa.payment_id=p.id
      ),'[]'::jsonb)
    ) ORDER BY p.id
  ) INTO v_snapshot
  FROM public.payments p
  JOIN public.journal_entries je
    ON je.id=p.journal_entry_id AND je.company_id=p.company_id
  WHERE p.company_id=p_company_id AND p.id=ANY(v_payment_ids);

  -- Reverse each original payment entry in place. Keep the original payment,
  -- allocation and journal rows permanently available for audit and retries.
  FOREACH v_entry_id IN ARRAY v_entry_ids
  LOOP
    INSERT INTO public.journal_entries(
      company_id,entry_date,period_id,reference,memo,source_type,source_id,
      reverses_entry_id,created_by_id,created_at
    )
    SELECT
      je.company_id,je.entry_date,je.period_id,je.reference,
      'عكس القيد '||je.id||' — تعديل سند '||v_first.number,
      'reversal',je.id,je.id,je.created_by_id,now()
    FROM public.journal_entries je
    WHERE je.company_id=p_company_id AND je.id=v_entry_id
    RETURNING id INTO v_reversal_id;

    IF v_reversal_id IS NULL THEN
      RAISE EXCEPTION 'Could not create a reversal for payment journal %',v_entry_id
        USING ERRCODE='55000';
    END IF;

    INSERT INTO public.journal_lines(
      company_id,entry_id,account_id,contact_id,description,debit,credit
    )
    SELECT
      jl.company_id,v_reversal_id,jl.account_id,jl.contact_id,
      left('عكس: '||COALESCE(jl.description,''),255),
      jl.credit,jl.debit
    FROM public.journal_lines jl
    WHERE jl.company_id=p_company_id AND jl.entry_id=v_entry_id;

    UPDATE public.journal_entries
    SET reversed_by_entry_id=v_reversal_id
    WHERE company_id=p_company_id AND id=v_entry_id
      AND reversed_by_entry_id IS NULL;
    IF NOT FOUND THEN
      RAISE EXCEPTION 'Payment journal % was reversed concurrently',v_entry_id
        USING ERRCODE='40001';
    END IF;

    UPDATE public.payments
    SET reversed_at=now(),reversal_journal_id=v_reversal_id,updated_at=now()
    WHERE company_id=p_company_id AND id=ANY(v_payment_ids)
      AND journal_entry_id=v_entry_id;

    UPDATE public.payment_allocations pa
    SET reversed_at=now(),reversal_journal_id=v_reversal_id
    FROM public.payments p
    WHERE p.company_id=p_company_id AND p.id=ANY(v_payment_ids)
      AND p.journal_entry_id=v_entry_id
      AND pa.company_id=p.company_id AND pa.payment_id=p.id
      AND pa.reversed_at IS NULL;
  END LOOP;

  -- Recalculate affected invoices from all remaining active allocations
  -- before creating the replacement batch.

  FOREACH v_invoice_id IN ARRAY COALESCE(v_old_invoice_ids,ARRAY[]::integer[])
  LOOP
    UPDATE public.invoices i
    SET amount_paid=COALESCE((
          SELECT sum(pa.amount)
          FROM public.payment_allocations pa
          WHERE pa.company_id=p_company_id AND pa.invoice_id=i.id
            AND pa.reversed_at IS NULL
        ),0),
        status=CASE
          WHEN i.status NOT IN ('issued','partially_paid','paid') THEN i.status
          WHEN COALESCE((
            SELECT sum(pa.amount)
            FROM public.payment_allocations pa
            WHERE pa.company_id=p_company_id AND pa.invoice_id=i.id
              AND pa.reversed_at IS NULL
          ),0)>=i.total AND i.total>0 THEN 'paid'
          WHEN COALESCE((
            SELECT sum(pa.amount)
            FROM public.payment_allocations pa
            WHERE pa.company_id=p_company_id AND pa.invoice_id=i.id
              AND pa.reversed_at IS NULL
          ),0)>0 THEN 'partially_paid'
          ELSE 'issued'
        END,
        updated_at=now()
    WHERE i.company_id=p_company_id AND i.id=v_invoice_id;
  END LOOP;

  v_new_kind := p_payload->>'kind';
  v_new_contact_id := NULLIF(p_payload->>'contact_id','')::integer;
  v_new_batch_key := 'payment-edit:'||md5(v_key);
  v_create_payload := (p_payload-'idempotency_key'-'allocations')
    || jsonb_build_object('idempotency_key',v_new_batch_key);
  v_created := public.create_payment_batch(p_company_id,v_create_payload);
  SELECT array_agg((entry->>'id')::integer ORDER BY ordinality)
  INTO v_new_payment_ids
  FROM jsonb_array_elements(COALESCE(v_created->'payments','[]'::jsonb))
    WITH ORDINALITY AS payment_items(entry,ordinality);
  IF COALESCE(cardinality(v_new_payment_ids),0)=0 THEN
    RAISE EXCEPTION 'Replacement payment batch did not create any payment rows'
      USING ERRCODE='55000';
  END IF;

  -- The batch creator defaults to FIFO settlement. If the editor supplied an
  -- allocations array (including [] for on-account), replace that default
  -- with the exact user-selected invoice allocations.
  IF p_payload ? 'allocations' THEN
    IF jsonb_typeof(p_payload->'allocations') IS DISTINCT FROM 'array' THEN
      RAISE EXCEPTION 'Payment allocations must be an array' USING ERRCODE='22023';
    END IF;
    SELECT array_agg(DISTINCT invoice_id) INTO v_new_invoice_ids
    FROM public.payment_allocations
    WHERE company_id=p_company_id AND payment_id=ANY(v_new_payment_ids);
    SELECT array_agg(DISTINCT invoice_id) INTO v_affected_invoice_ids
    FROM unnest(
      COALESCE(v_old_invoice_ids,ARRAY[]::integer[])
      || COALESCE(v_new_invoice_ids,ARRAY[]::integer[])
    ) AS ids(invoice_id);

    DELETE FROM public.payment_allocations
    WHERE company_id=p_company_id AND payment_id=ANY(v_new_payment_ids);

    FOREACH v_invoice_id IN ARRAY COALESCE(v_affected_invoice_ids,ARRAY[]::integer[])
    LOOP
      UPDATE public.invoices i
      SET amount_paid=COALESCE((
            SELECT sum(pa.amount)
            FROM public.payment_allocations pa
            WHERE pa.company_id=p_company_id AND pa.invoice_id=i.id
              AND pa.reversed_at IS NULL
          ),0),
          status=CASE
            WHEN i.status NOT IN ('issued','partially_paid','paid') THEN i.status
            WHEN COALESCE((
              SELECT sum(pa.amount)
              FROM public.payment_allocations pa
              WHERE pa.company_id=p_company_id AND pa.invoice_id=i.id
                AND pa.reversed_at IS NULL
            ),0)>=i.total AND i.total>0 THEN 'paid'
            WHEN COALESCE((
              SELECT sum(pa.amount)
              FROM public.payment_allocations pa
              WHERE pa.company_id=p_company_id AND pa.invoice_id=i.id
                AND pa.reversed_at IS NULL
            ),0)>0 THEN 'partially_paid'
            ELSE 'issued'
          END,
          updated_at=now()
      WHERE i.company_id=p_company_id AND i.id=v_invoice_id;
    END LOOP;

    FOR v_alloc IN
      SELECT value FROM jsonb_array_elements(p_payload->'allocations')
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
         OR v_invoice.contact_id<>v_new_contact_id
         OR (v_new_kind='receive' AND v_invoice.kind<>'sales')
         OR (v_new_kind='spend' AND v_invoice.kind<>'purchase')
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
        SELECT id,amount
        FROM public.payments
        WHERE company_id=p_company_id AND id=ANY(v_new_payment_ids)
        ORDER BY id
        FOR UPDATE
      LOOP
        SELECT COALESCE(sum(pa.amount),0) INTO v_leg_used
        FROM public.payment_allocations pa
        WHERE pa.company_id=p_company_id AND pa.payment_id=v_leg.id
          AND pa.reversed_at IS NULL;
        v_available := GREATEST(0,v_leg.amount-v_leg_used);
        v_take := LEAST(v_remaining,v_available);
        IF v_take>0 THEN
          INSERT INTO public.payment_allocations(
            payment_id,invoice_id,amount,company_id
          ) VALUES(v_leg.id,v_invoice_id,v_take,p_company_id);
          v_remaining := v_remaining-v_take;
        END IF;
        EXIT WHEN v_remaining<=0;
      END LOOP;
      IF v_remaining>0 THEN
        RAISE EXCEPTION 'Selected invoice allocations exceed the replacement voucher total'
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
  END IF;

  INSERT INTO public.audit_logs(
    action,entity_type,entity_id,summary,payload,user_id,company_id,created_at
  ) VALUES (
    'payment.update','payment',p_payment_id,
    CASE v_first.kind WHEN 'receive' THEN 'تعديل سند قبض ' ELSE 'تعديل سند دفع ' END||v_first.number,
    jsonb_build_object(
      'previous_batch_key',v_first.batch_key,
      'previous_effects',COALESCE(v_snapshot,'[]'::jsonb),
      'replacement_batch_key',v_new_batch_key,
      'replacement_payment_ids',v_new_payment_ids,
      'allocations',COALESCE(p_payload->'allocations','[]'::jsonb)
    )::text,
    v_profile_id,p_company_id,now()
  );

  v_response := v_created || jsonb_build_object(
    'batch_key',v_new_batch_key,'updated',true,'previous_batch_key',v_first.batch_key,
    'kind',v_new_kind,'original_kind',v_first.kind,
    'original_payment_id',p_payment_id
  );
  UPDATE public.idempotency_keys
  SET response_status=201,response_body=v_response::text
  WHERE company_id=p_company_id AND key=v_key;
  RETURN v_response;
END
$$;

REVOKE ALL ON FUNCTION private.update_payment_batch_screen_internal(integer,integer,jsonb)
  FROM PUBLIC,anon,authenticated;

CREATE OR REPLACE FUNCTION public.update_payment_batch(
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
  v_kind text;
  v_original_kind text;
  v_screen text;
  v_original_screen text;
  v_endpoint text;
  v_key text;
  v_status integer;
  v_body text;
  v_cached jsonb;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Authentication required' USING ERRCODE='42501';
  END IF;
  IF NOT private.has_permission(p_company_id,'payment:manage') THEN
    RAISE EXCEPTION 'Payment management permission required' USING ERRCODE='42501';
  END IF;
  v_key:=COALESCE(p_payload->>'idempotency_key','');
  IF length(v_key)<8 OR length(v_key)>80 THEN
    RAISE EXCEPTION 'A stable payment-edit idempotency key is required' USING ERRCODE='22023';
  END IF;

  -- Serialize retries before looking up the original payment row: a successful
  -- edit replaces that row set, so a retry must replay even after old IDs vanish.
  INSERT INTO public.idempotency_keys(key,endpoint,response_status,response_body,created_at,company_id)
  VALUES(v_key,'payment.batch.update',0,'',now(),p_company_id)
  ON CONFLICT(company_id,key) DO NOTHING;
  SELECT endpoint,response_status,response_body
    INTO v_endpoint,v_status,v_body
  FROM public.idempotency_keys
  WHERE company_id=p_company_id AND key=v_key
  FOR UPDATE;
  IF v_endpoint<>'payment.batch.update' THEN
    RAISE EXCEPTION 'Payment edit idempotency key is already used by another operation'
      USING ERRCODE='23505';
  END IF;
  IF v_status>0 THEN
    v_cached:=v_body::jsonb;
    v_kind:=v_cached->>'kind';
    v_screen:=CASE v_kind WHEN 'receive' THEN 'rc' WHEN 'spend' THEN 'py' ELSE NULL END;

    IF v_cached ? 'original_payment_id'
       AND (v_cached->>'original_payment_id')::integer<>p_payment_id THEN
      RAISE EXCEPTION 'Payment edit idempotency key is already bound to another source payment'
        USING ERRCODE='23505';
    END IF;

    -- Replays must retain the source-screen authorization as well as the
    -- replacement-screen authorization. Older cached responses predate
    -- original_kind, so resolve it from the immutable original payment row.
    v_original_kind:=v_cached->>'original_kind';
    IF v_original_kind IS NULL THEN
      SELECT kind INTO v_original_kind
      FROM public.payments
      WHERE id=p_payment_id AND company_id=p_company_id;
      IF NOT FOUND THEN
        RAISE EXCEPTION 'Original payment is unavailable for retry authorization'
          USING ERRCODE='42501';
      END IF;
    END IF;
    v_original_screen:=CASE v_original_kind
      WHEN 'receive' THEN 'rc' WHEN 'spend' THEN 'py' ELSE NULL END;

    IF v_screen IS NULL OR NOT private.has_screen_access(p_company_id,v_screen,'write')
       OR v_original_screen IS NULL
       OR NOT private.has_screen_access(p_company_id,v_original_screen,'write') THEN
      RAISE EXCEPTION 'Write permission for both original and replacement payment screens is required'
        USING ERRCODE='42501';
    END IF;
    RETURN v_cached;
  END IF;

  SELECT kind INTO v_kind
  FROM public.payments
  WHERE id=p_payment_id AND company_id=p_company_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Payment not found' USING ERRCODE='P0002';
  END IF;
  v_screen:=CASE v_kind WHEN 'receive' THEN 'rc' WHEN 'spend' THEN 'py' ELSE NULL END;
  IF v_screen IS NULL OR NOT private.has_screen_access(p_company_id,v_screen,'write') THEN
    RAISE EXCEPTION 'Payment screen write permission is required' USING ERRCODE='42501';
  END IF;
  RETURN private.update_payment_batch_screen_internal(p_company_id,p_payment_id,p_payload);
END
$$;

REVOKE ALL ON FUNCTION public.update_payment_batch(integer,integer,jsonb) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.update_payment_batch(integer,integer,jsonb) TO authenticated;
