ALTER TABLE public.invoices
  ADD COLUMN reversal_journal_id integer REFERENCES public.journal_entries(id),
  ADD COLUMN voided_at timestamptz,
  ADD COLUMN void_reason text;

CREATE OR REPLACE FUNCTION private.post_journal_entry_core(
  p_company_id integer,
  p_entry_date date,
  p_memo text,
  p_lines jsonb,
  p_idempotency_key text,
  p_source_type text DEFAULT 'manual',
  p_source_id integer DEFAULT NULL,
  p_reverses_entry_id integer DEFAULT NULL,
  p_reference text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $invoice_journal_core$
DECLARE
  v_profile_id integer;
  v_period_id integer;
  v_period_status text;
  v_reference text;
  v_entry_id integer;
  v_line record;
  v_debit numeric := 0;
  v_credit numeric := 0;
  v_response jsonb;
  v_response_status integer;
  v_body text;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Authentication required' USING ERRCODE='42501'; END IF;
  v_profile_id := private.current_profile_id();
  IF v_profile_id IS NULL OR NOT private.is_company_member(p_company_id) THEN
    RAISE EXCEPTION 'Active company membership required' USING ERRCODE='42501';
  END IF;
  IF p_entry_date IS NULL THEN RAISE EXCEPTION 'Entry date is required' USING ERRCODE='22023'; END IF;
  IF length(COALESCE(p_idempotency_key,'')) < 8 OR length(p_idempotency_key) > 128 THEN
    RAISE EXCEPTION 'A stable idempotency key is required' USING ERRCODE='22023';
  END IF;
  IF p_source_type NOT IN ('manual','invoice','payment','production','opening','return','reversal','stock_damage','payment_reversal','invoice_reversal') THEN
    RAISE EXCEPTION 'Unsupported journal source type' USING ERRCODE='22023';
  END IF;
  IF jsonb_typeof(p_lines) <> 'array' OR jsonb_array_length(p_lines) < 2 THEN
    RAISE EXCEPTION 'A journal entry requires at least two lines' USING ERRCODE='22023';
  END IF;

  INSERT INTO public.idempotency_keys(key,endpoint,response_status,response_body,created_at,company_id)
  VALUES(p_idempotency_key,'journal.post',0,'',now(),p_company_id)
  ON CONFLICT(company_id,key) DO NOTHING;
  SELECT response_status,response_body INTO v_response_status,v_body
  FROM public.idempotency_keys
  WHERE company_id=p_company_id AND key=p_idempotency_key
  FOR UPDATE;
  IF EXISTS (
    SELECT 1 FROM public.idempotency_keys
    WHERE company_id=p_company_id AND key=p_idempotency_key AND endpoint <> 'journal.post'
  ) THEN
    RAISE EXCEPTION 'Idempotency key is already reserved by another operation' USING ERRCODE='23505';
  END IF;
  IF v_response_status > 0 THEN RETURN v_body::jsonb; END IF;

  FOR v_line IN
    SELECT * FROM jsonb_to_recordset(p_lines)
      AS x(account_id integer,debit numeric,credit numeric,contact_id integer,description text)
  LOOP
    IF v_line.account_id IS NULL OR COALESCE(v_line.debit,0) < 0 OR COALESCE(v_line.credit,0) < 0
       OR (COALESCE(v_line.debit,0) > 0 AND COALESCE(v_line.credit,0) > 0)
       OR (COALESCE(v_line.debit,0) = 0 AND COALESCE(v_line.credit,0) = 0) THEN
      RAISE EXCEPTION 'Each journal line must have one positive debit or credit' USING ERRCODE='22023';
    END IF;
    IF NOT EXISTS(
      SELECT 1 FROM public.accounts a
      WHERE a.id=v_line.account_id AND a.company_id=p_company_id AND a.is_active AND NOT a.is_group
    ) THEN RAISE EXCEPTION 'Account is invalid or belongs to another company' USING ERRCODE='23503'; END IF;
    IF v_line.contact_id IS NOT NULL AND NOT EXISTS(
      SELECT 1 FROM public.contacts c WHERE c.id=v_line.contact_id AND c.company_id=p_company_id
    ) THEN RAISE EXCEPTION 'Contact is invalid or belongs to another company' USING ERRCODE='23503'; END IF;
    v_debit := v_debit + COALESCE(v_line.debit,0);
    v_credit := v_credit + COALESCE(v_line.credit,0);
  END LOOP;
  IF round(v_debit,2) <= 0 OR round(v_debit,2) <> round(v_credit,2) THEN
    RAISE EXCEPTION 'Journal entry is not balanced' USING ERRCODE='22023';
  END IF;

  INSERT INTO public.fiscal_periods(year,month,status,company_id,created_at,updated_at)
  VALUES(extract(year FROM p_entry_date)::integer,extract(month FROM p_entry_date)::integer,'open',p_company_id,now(),now())
  ON CONFLICT(company_id,year,month) DO NOTHING;
  SELECT id,status INTO v_period_id,v_period_status
  FROM public.fiscal_periods
  WHERE company_id=p_company_id
    AND year=extract(year FROM p_entry_date)::integer
    AND month=extract(month FROM p_entry_date)::integer
  FOR UPDATE;
  IF v_period_status <> 'open' THEN
    RAISE EXCEPTION 'The accounting period is closed' USING ERRCODE='55000';
  END IF;

  v_reference := COALESCE(NULLIF(p_reference,''),private.next_number(p_company_id,'journal_manual','JE',5));
  INSERT INTO public.journal_entries(
    entry_date,reference,memo,source_type,source_id,period_id,created_by_id,
    reverses_entry_id,company_id,created_at
  )
  VALUES(p_entry_date,v_reference,COALESCE(p_memo,''),p_source_type,p_source_id,
    v_period_id,v_profile_id,p_reverses_entry_id,p_company_id,now())
  RETURNING id INTO v_entry_id;

  FOR v_line IN
    SELECT * FROM jsonb_to_recordset(p_lines)
      AS x(account_id integer,debit numeric,credit numeric,contact_id integer,description text)
  LOOP
    INSERT INTO public.journal_lines(
      entry_id,account_id,debit,credit,description,contact_id,company_id
    )
    VALUES(v_entry_id,v_line.account_id,round(COALESCE(v_line.debit,0),2),
      round(COALESCE(v_line.credit,0),2),COALESCE(v_line.description,p_memo,''),v_line.contact_id,p_company_id);
  END LOOP;

  IF p_reverses_entry_id IS NOT NULL THEN
    UPDATE public.journal_entries
    SET reversed_by_entry_id=v_entry_id
    WHERE id=p_reverses_entry_id AND company_id=p_company_id AND reversed_by_entry_id IS NULL;
    IF NOT FOUND THEN RAISE EXCEPTION 'Original journal entry is already reversed or unavailable' USING ERRCODE='55000'; END IF;
  END IF;

  INSERT INTO public.audit_logs(action,entity_type,entity_id,summary,payload,user_id,company_id,created_at)
  VALUES('journal.post','journal_entry',v_entry_id,COALESCE(p_memo,''),
    jsonb_build_object('reference',v_reference,'debit',round(v_debit,2),'credit',round(v_credit,2))::text,
    v_profile_id,p_company_id,now());

  v_response := jsonb_build_object('id',v_entry_id,'reference',v_reference,
    'entry_date',p_entry_date,'debit',round(v_debit,2),'credit',round(v_credit,2));
  UPDATE public.idempotency_keys
  SET response_status=201,response_body=v_response::text
  WHERE company_id=p_company_id AND key=p_idempotency_key;
  RETURN v_response;
END
$invoice_journal_core$;

CREATE OR REPLACE FUNCTION public.void_invoice(
  p_company_id integer,
  p_invoice_id integer,
  p_payload jsonb DEFAULT '{}'::jsonb
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $invoice_void$
DECLARE
  v_profile_id integer;
  v_invoice public.invoices%ROWTYPE;
  v_original public.journal_entries%ROWTYPE;
  v_line record;
  v_item public.items%ROWTYPE;
  v_layer record;
  v_variant_id integer;
  v_warehouse_id integer;
  v_available numeric(18,4);
  v_total_qty numeric(18,4);
  v_total_value numeric(18,4);
  v_average numeric(18,6);
  v_remaining numeric(18,4);
  v_take numeric(18,4);
  v_unit_cost numeric(18,6);
  v_total_cost numeric(18,4);
  v_cost_method text := 'fifo';
  v_movement_id integer;
  v_journal_lines jsonb;
  v_journal jsonb;
  v_reason text;
  v_key text;
  v_status integer;
  v_body text;
  v_movements jsonb := '[]'::jsonb;
  v_response jsonb;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Authentication required' USING ERRCODE='42501';
  END IF;
  v_profile_id := private.current_profile_id();
  IF v_profile_id IS NULL OR NOT private.has_permission(p_company_id,'invoice:manage') OR NOT private.has_permission(p_company_id,'document:delete') THEN
    RAISE EXCEPTION 'Invoice management permission required' USING ERRCODE='42501';
  END IF;

  v_key := 'invoice-void:'||p_invoice_id::text;
  v_reason := left(COALESCE(p_payload->>'reason',''),500);
  INSERT INTO public.idempotency_keys(key,endpoint,response_status,response_body,created_at,company_id)
  VALUES(v_key,'invoice.void',0,'',now(),p_company_id)
  ON CONFLICT(company_id,key) DO NOTHING;
  SELECT response_status,response_body INTO v_status,v_body
  FROM public.idempotency_keys
  WHERE company_id=p_company_id AND key=v_key
  FOR UPDATE;
  IF EXISTS(SELECT 1 FROM public.idempotency_keys
    WHERE company_id=p_company_id AND key=v_key AND endpoint<>'invoice.void') THEN
    RAISE EXCEPTION 'Invoice void idempotency key is already reserved' USING ERRCODE='23505';
  END IF;
  IF v_status>0 THEN RETURN v_body::jsonb; END IF;

  SELECT * INTO v_invoice FROM public.invoices
  WHERE id=p_invoice_id AND company_id=p_company_id
  FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Invoice not found' USING ERRCODE='P0002'; END IF;
  IF v_invoice.status='void' THEN
    RETURN jsonb_build_object('id',v_invoice.id,'number',v_invoice.number,'status','void','already_void',true);
  END IF;
  IF v_invoice.status<>'issued' OR v_invoice.kind NOT IN ('sales','purchase') THEN
    RAISE EXCEPTION 'Only issued sales or purchase invoices can be voided; issued returns require a correcting return' USING ERRCODE='55000';
  END IF;
  IF COALESCE(v_invoice.amount_paid,0)>0 THEN
    RAISE EXCEPTION 'Reverse allocated receipts/payments before voiding this invoice' USING ERRCODE='55000';
  END IF;
  IF EXISTS(
    SELECT 1 FROM public.invoices r
    WHERE r.company_id=p_company_id AND r.return_of_id=p_invoice_id
      AND r.status='issued'
  ) THEN
    RAISE EXCEPTION 'This invoice has an active return; reverse/correct the return before voiding the source invoice' USING ERRCODE='55000';
  END IF;
  IF v_invoice.journal_entry_id IS NULL THEN
    RAISE EXCEPTION 'Issued invoice has no journal entry to reverse' USING ERRCODE='55000';
  END IF;

  SELECT * INTO v_original FROM public.journal_entries
  WHERE id=v_invoice.journal_entry_id AND company_id=p_company_id
  FOR UPDATE;
  IF NOT FOUND OR v_original.reversed_by_entry_id IS NOT NULL THEN
    RAISE EXCEPTION 'Invoice journal is already reversed or unavailable' USING ERRCODE='55000';
  END IF;
  SELECT jsonb_agg(jsonb_build_object(
    'account_id',jl.account_id,'debit',jl.credit,'credit',jl.debit,
    'contact_id',jl.contact_id,'description','عكس: '||COALESCE(jl.description,'')
  ) ORDER BY jl.id)
  INTO v_journal_lines
  FROM public.journal_lines jl
  WHERE jl.entry_id=v_invoice.journal_entry_id AND jl.company_id=p_company_id;
  IF v_journal_lines IS NULL OR jsonb_array_length(v_journal_lines)<2 THEN
    RAISE EXCEPTION 'Invoice journal lines are incomplete' USING ERRCODE='55000';
  END IF;

  v_journal:=private.post_journal_entry_core(
    p_company_id,v_original.entry_date,
    'عكس الفاتورة '||v_invoice.number||CASE WHEN v_reason<>'' THEN ' - '||v_reason ELSE '' END,
    v_journal_lines,'invoice-void-journal:'||v_invoice.id,
    'invoice_reversal',v_invoice.journal_entry_id,v_invoice.journal_entry_id,v_original.reference
  );

  SELECT value INTO v_cost_method FROM public.company_settings
  WHERE company_id=p_company_id AND key='costing_method';
  v_cost_method:=COALESCE(v_cost_method,'fifo');
  IF v_cost_method NOT IN ('fifo','weighted_average') THEN v_cost_method:='fifo'; END IF;

  FOR v_line IN
    SELECT * FROM public.invoice_lines
    WHERE invoice_id=p_invoice_id AND company_id=p_company_id
    ORDER BY id FOR UPDATE
  LOOP
    IF v_line.item_id IS NULL OR COALESCE(v_line.quantity,0)<=0 THEN CONTINUE; END IF;
    SELECT * INTO v_item FROM public.items
    WHERE id=v_line.item_id AND company_id=p_company_id
    FOR UPDATE;
    IF NOT FOUND THEN RAISE EXCEPTION 'Invoice item % is unavailable',v_line.item_id USING ERRCODE='23503'; END IF;
    IF NOT v_item.track_inventory THEN CONTINUE; END IF;

    v_variant_id:=v_line.variant_id;
    IF v_variant_id IS NULL THEN
      SELECT min(id),count(*) INTO v_variant_id,v_available
      FROM public.item_variants
      WHERE company_id=p_company_id AND item_id=v_item.id;
      IF v_available<>1 THEN
        RAISE EXCEPTION 'Cannot resolve historical variant for item %',v_item.code USING ERRCODE='22023';
      END IF;
    END IF;
    IF NOT EXISTS(SELECT 1 FROM public.item_variants
      WHERE id=v_variant_id AND item_id=v_item.id AND company_id=p_company_id) THEN
      RAISE EXCEPTION 'Invoice variant does not belong to its item' USING ERRCODE='23503';
    END IF;
    v_warehouse_id:=COALESCE(v_line.warehouse_id,v_item.default_warehouse_id);
    IF v_warehouse_id IS NULL OR NOT EXISTS(
      SELECT 1 FROM public.warehouses
      WHERE id=v_warehouse_id AND company_id=p_company_id AND NOT is_group
    ) THEN
      RAISE EXCEPTION 'Original invoice warehouse is unavailable' USING ERRCODE='23503';
    END IF;

    IF v_invoice.kind='sales' THEN
      v_total_cost:=round(COALESCE(v_line.cost_amount,0),4);
      v_unit_cost:=CASE WHEN v_line.quantity>0 THEN round(v_total_cost/v_line.quantity,6) ELSE 0 END;
      INSERT INTO public.stock_movements(
        movement_date,kind,item_id,variant_id,warehouse_id,quantity,unit_cost,total_cost,
        source_type,source_id,reference,notes,created_by_id,created_at,company_id
      ) VALUES(v_invoice.issue_date,'adjustment_in',v_item.id,v_variant_id,v_warehouse_id,
        v_line.quantity,v_unit_cost,v_total_cost,'invoice_void',p_invoice_id,
        v_invoice.number,v_reason,v_profile_id,now(),p_company_id)
      RETURNING id INTO v_movement_id;
      INSERT INTO public.stock_layers(
        item_id,variant_id,received_at,quantity_received,quantity_remaining,unit_cost,
        warehouse_id,movement_id,source_type,source_id,created_at,company_id
      ) VALUES(v_item.id,v_variant_id,v_invoice.issue_date,v_line.quantity,v_line.quantity,
        v_unit_cost,v_warehouse_id,v_movement_id,'invoice_void',p_invoice_id,now(),p_company_id);
    ELSE
      -- The source invoice's warehouse must still hold the purchased
      -- quantity. Company-wide stock is not sufficient: goods may have been
      -- transferred to another warehouse after receipt.
      SELECT COALESCE(sum(quantity),0) INTO v_available
      FROM public.stock_movements
      WHERE company_id=p_company_id AND item_id=v_item.id
        AND variant_id=v_variant_id AND warehouse_id=v_warehouse_id;
      IF v_available<v_line.quantity THEN
        RAISE EXCEPTION 'Cannot void purchase invoice: stock available in warehouse %, requested %',
          v_available,v_line.quantity USING ERRCODE='23514';
      END IF;
      -- Reverse only the receipt layers created by this purchase invoice.
      -- If any of those units have already been consumed/transferred, do not
      -- silently consume unrelated stock from another receipt.
      SELECT COALESCE(sum(quantity_remaining),0)
      INTO v_total_qty
      FROM public.stock_layers
      WHERE company_id=p_company_id AND item_id=v_item.id
        AND variant_id=v_variant_id AND warehouse_id=v_warehouse_id
        AND source_type='purchase' AND source_id=p_invoice_id
        AND quantity_remaining>0;
      IF v_total_qty<v_line.quantity THEN
        RAISE EXCEPTION 'Cannot void purchase invoice: its original received stock has already been consumed or transferred' USING ERRCODE='23514';
      END IF;
      v_average:=NULL;
      IF v_cost_method='weighted_average' THEN
        SELECT COALESCE(sum(quantity_remaining),0),
               COALESCE(sum(quantity_remaining*unit_cost),0)
        INTO v_total_qty,v_total_value
        FROM public.stock_layers
        WHERE company_id=p_company_id AND item_id=v_item.id
          AND variant_id=v_variant_id AND quantity_remaining>0;
        IF v_total_qty<=0 THEN
          RAISE EXCEPTION 'Cannot void purchase invoice: weighted-average valuation pool is empty' USING ERRCODE='23514';
        END IF;
        v_average:=v_total_value/v_total_qty;
      END IF;
      INSERT INTO public.stock_movements(
        movement_date,kind,item_id,variant_id,warehouse_id,quantity,unit_cost,total_cost,
        source_type,source_id,reference,notes,created_by_id,created_at,company_id
      ) VALUES(v_invoice.issue_date,'adjustment_out',v_item.id,v_variant_id,v_warehouse_id,
        -v_line.quantity,0,0,'invoice_void',p_invoice_id,
        v_invoice.number,v_reason,v_profile_id,now(),p_company_id)
      RETURNING id INTO v_movement_id;
      v_remaining:=v_line.quantity;
      v_total_cost:=0;
      FOR v_layer IN
        SELECT id,quantity_remaining,unit_cost
        FROM public.stock_layers
        WHERE company_id=p_company_id AND item_id=v_item.id
          AND variant_id=v_variant_id AND warehouse_id=v_warehouse_id
          AND source_type='purchase' AND source_id=p_invoice_id
          AND quantity_remaining>0
        ORDER BY received_at,id
        FOR UPDATE
      LOOP
        EXIT WHEN v_remaining<=0;
        v_take:=LEAST(v_remaining,v_layer.quantity_remaining);
        v_unit_cost:=COALESCE(v_average,v_layer.unit_cost);
        UPDATE public.stock_layers
        SET quantity_remaining=quantity_remaining-v_take,
            unit_cost=CASE WHEN v_cost_method='weighted_average' THEN v_average ELSE unit_cost END
        WHERE id=v_layer.id AND company_id=p_company_id;
        INSERT INTO public.stock_consumptions(movement_id,layer_id,quantity,unit_cost,total_cost,company_id)
        VALUES(v_movement_id,v_layer.id,v_take,v_unit_cost,round(v_take*v_unit_cost,4),p_company_id);
        v_total_cost:=v_total_cost+v_take*v_unit_cost;
        v_remaining:=v_remaining-v_take;
      END LOOP;
      IF v_remaining>0 THEN
        RAISE EXCEPTION 'Stock changed while voiding purchase invoice' USING ERRCODE='40001';
      END IF;
      IF v_cost_method='weighted_average' THEN
        UPDATE public.stock_layers SET unit_cost=v_average
        WHERE company_id=p_company_id AND item_id=v_item.id
          AND variant_id=v_variant_id AND quantity_remaining>0;
      END IF;
      v_total_cost:=round(v_total_cost,4);
      UPDATE public.stock_movements
      SET total_cost=v_total_cost,
          unit_cost=CASE WHEN v_line.quantity>0 THEN round(v_total_cost/v_line.quantity,6) ELSE 0 END
      WHERE id=v_movement_id AND company_id=p_company_id;
    END IF;
    v_movements:=v_movements||jsonb_build_array(v_movement_id);
  END LOOP;

  UPDATE public.invoices
  SET status='void',reversal_journal_id=(v_journal->>'id')::integer,
      voided_at=now(),void_reason=v_reason,updated_at=now()
  WHERE id=p_invoice_id AND company_id=p_company_id;

  INSERT INTO public.audit_logs(action,entity_type,entity_id,summary,payload,user_id,company_id,created_at)
  VALUES('invoice.void','invoice',p_invoice_id,'إلغاء الفاتورة '||v_invoice.number,
    jsonb_build_object('reason',v_reason,'original_journal_id',v_invoice.journal_entry_id,
      'reversal_journal_id',(v_journal->>'id')::integer,'stock_movement_ids',v_movements)::text,
    v_profile_id,p_company_id,now());

  v_response:=jsonb_build_object('id',p_invoice_id,'number',v_invoice.number,
    'status','void','reversal_journal_id',(v_journal->>'id')::integer,
    'stock_movement_ids',v_movements);
  UPDATE public.idempotency_keys SET response_status=201,response_body=v_response::text
  WHERE company_id=p_company_id AND key=v_key;
  RETURN v_response;
END
$invoice_void$;

REVOKE ALL ON FUNCTION public.void_invoice(integer,integer,jsonb) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.void_invoice(integer,integer,jsonb) TO authenticated;
