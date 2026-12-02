-- Safely edit an already-issued purchase invoice by reversing its prior
-- journal and only its original receipt layers, replacing the draft lines,
-- then re-issuing the same invoice within one PostgreSQL transaction.
-- Paid invoices, active returns, moved/consumed source stock and imported
-- Manager.io history remain protected by the existing source reversal guards.

CREATE OR REPLACE FUNCTION private.void_invoice_screen_internal(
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
  IF v_profile_id IS NULL OR NOT private.has_permission(p_company_id,'invoice:manage')
     OR (COALESCE(p_payload->>'operation','void')<>'edit' AND NOT private.has_permission(p_company_id,'document:delete')) THEN
    RAISE EXCEPTION 'Invoice management permission required' USING ERRCODE='42501';
  END IF;

  v_key := CASE WHEN COALESCE(p_payload->>'operation','void')='edit'
    THEN 'invoice-edit-reversal:'||p_invoice_id::text||':'||COALESCE(NULLIF(p_payload->>'idempotency_key',''),md5(COALESCE(p_payload::text,'')))
    ELSE 'invoice-void:'||p_invoice_id::text END;
  v_reason := left(COALESCE(p_payload->>'reason',''),500);
  INSERT INTO public.idempotency_keys(key,endpoint,response_status,response_body,created_at,company_id)
  VALUES(v_key,CASE WHEN COALESCE(p_payload->>'operation','void')='edit' THEN 'invoice.edit.reversal' ELSE 'invoice.void' END,0,'',now(),p_company_id)
  ON CONFLICT(company_id,key) DO NOTHING;
  SELECT response_status,response_body INTO v_status,v_body
  FROM public.idempotency_keys
  WHERE company_id=p_company_id AND key=v_key
  FOR UPDATE;
  IF EXISTS(SELECT 1 FROM public.idempotency_keys
    WHERE company_id=p_company_id AND key=v_key AND endpoint<>CASE WHEN COALESCE(p_payload->>'operation','void')='edit' THEN 'invoice.edit.reversal' ELSE 'invoice.void' END) THEN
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
  IF COALESCE(v_invoice.amount_paid,0)>0 OR EXISTS(
    SELECT 1
    FROM public.payment_allocations pa
    JOIN public.payments payment
      ON payment.id=pa.payment_id AND payment.company_id=pa.company_id
    WHERE pa.company_id=p_company_id AND pa.invoice_id=p_invoice_id
      AND pa.reversed_at IS NULL AND payment.reversed_at IS NULL
  ) THEN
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
    v_journal_lines,CASE WHEN COALESCE(p_payload->>'operation','void')='edit'
      THEN 'invoice-edit-reversal-journal:'||v_invoice.id::text||':'||md5(COALESCE(p_payload->>'idempotency_key',''))
      ELSE 'invoice-void-journal:'||v_invoice.id::text END,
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
  VALUES(CASE WHEN COALESCE(p_payload->>'operation','void')='edit' THEN 'invoice.edit.reversal' ELSE 'invoice.void' END,'invoice',p_invoice_id,
    CASE WHEN COALESCE(p_payload->>'operation','void')='edit' THEN 'عكس أثر الفاتورة قبل التعديل ' ELSE 'إلغاء الفاتورة ' END||v_invoice.number,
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

REVOKE ALL ON FUNCTION private.void_invoice_screen_internal(integer,integer,jsonb) FROM PUBLIC,anon,authenticated;

CREATE OR REPLACE FUNCTION public.update_invoice_draft(
  p_company_id integer,
  p_invoice_id integer,
  p_payload jsonb
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  v_old_kind text;
  v_new_kind text;
  v_old_screen text;
  v_new_screen text;
  v_payload jsonb;
  v_can_edit_imported boolean := false;
  v_old_status text;
  v_operation_key text;
  v_outer_key text;
  v_outer_status integer;
  v_outer_body text;
  v_reversal jsonb;
  v_draft jsonb;
  v_issue jsonb;
  v_response jsonb;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Authentication required' USING ERRCODE='42501';
  END IF;

  SELECT kind,status INTO v_old_kind,v_old_status
  FROM public.invoices
  WHERE id=p_invoice_id AND company_id=p_company_id
  FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Invoice not found' USING ERRCODE='P0002';
  END IF;

  v_new_kind:=COALESCE(NULLIF(p_payload->>'kind',''),v_old_kind);
  v_old_screen:=CASE v_old_kind WHEN 'sales' THEN 'sale' WHEN 'purchase' THEN 'pur' ELSE NULL END;
  v_new_screen:=CASE v_new_kind WHEN 'sales' THEN 'sale' WHEN 'purchase' THEN 'pur' ELSE NULL END;
  IF v_old_screen IS NULL OR v_new_screen IS NULL
     OR NOT private.has_screen_access(p_company_id,v_old_screen,'write')
     OR NOT private.has_screen_access(p_company_id,v_new_screen,'write') THEN
    RAISE EXCEPTION 'Write permission for the source and destination invoice screens is required'
      USING ERRCODE='42501';
  END IF;

  IF EXISTS (
       SELECT 1 FROM public.manager_import_postings invoice_map
       WHERE invoice_map.company_id=p_company_id
         AND invoice_map.record_type='invoice'
         AND invoice_map.record_id=p_invoice_id
     )
     OR EXISTS (
       SELECT 1 FROM public.invoices imported_invoice
       WHERE imported_invoice.id=p_invoice_id
         AND imported_invoice.company_id=p_company_id
         AND COALESCE(imported_invoice.notes,'') LIKE 'مستورد من Manager.io%'
     )
     OR EXISTS (
       SELECT 1
       FROM public.invoices imported_invoice
       JOIN public.journal_entries imported_journal
         ON imported_journal.id=imported_invoice.journal_entry_id
        AND imported_journal.company_id=imported_invoice.company_id
       WHERE imported_invoice.id=p_invoice_id
         AND imported_invoice.company_id=p_company_id
         AND imported_journal.source_type='manager_import'
     ) THEN
    SELECT EXISTS (
      SELECT 1
      FROM public.manager_import_postings invoice_map
      JOIN public.import_jobs job
        ON job.id=invoice_map.job_id AND job.company_id=invoice_map.company_id
      JOIN public.manager_import_postings journal_map
        ON journal_map.job_id=invoice_map.job_id
       AND journal_map.company_id=invoice_map.company_id
       AND journal_map.staging_id=invoice_map.staging_id
       AND journal_map.record_type='journal'
      JOIN public.journal_entries source_journal
        ON source_journal.id=journal_map.record_id
       AND source_journal.company_id=journal_map.company_id
      WHERE invoice_map.company_id=p_company_id
        AND invoice_map.record_type='invoice'
        AND invoice_map.record_id=p_invoice_id
        AND job.source='manager_local_file'
        AND job.status='completed'
        AND source_journal.source_type='manager_import'
        AND v_old_kind='sales' AND v_new_kind='sales'
    ) INTO v_can_edit_imported;

    IF v_can_edit_imported THEN
      RETURN private.update_manager_import_sales_invoice_internal(
        p_company_id,p_invoice_id,
        COALESCE(p_payload,'{}'::jsonb)||jsonb_build_object('kind','sales')
      );
    END IF;

    RAISE EXCEPTION 'Manager.io-imported invoices are protected from editing unless they are eligible imported sales documents'
      USING ERRCODE='55000';
  END IF;

  IF v_old_kind='purchase' AND v_new_kind='purchase' AND v_old_status='issued' THEN
    v_operation_key:=COALESCE(NULLIF(p_payload->>'idempotency_key',''),
      'purchase-invoice-edit:'||p_invoice_id::text||':'||md5(COALESCE(p_payload::text,'')));
    -- Idempotency must cover the entire reversal -> draft update -> re-issue
    -- transaction. Returning only the cached reversal and continuing would
    -- issue the same invoice twice when the client retries after a lost reply.
    v_outer_key:='purchase-invoice-update:'||p_invoice_id::text||':'||md5(v_operation_key);
    INSERT INTO public.idempotency_keys(key,endpoint,response_status,response_body,created_at,company_id)
    VALUES(v_outer_key,'invoice.update',0,'',now(),p_company_id)
    ON CONFLICT(company_id,key) DO NOTHING;
    SELECT response_status,response_body INTO v_outer_status,v_outer_body
    FROM public.idempotency_keys
    WHERE company_id=p_company_id AND key=v_outer_key
    FOR UPDATE;
    IF EXISTS(SELECT 1 FROM public.idempotency_keys
      WHERE company_id=p_company_id AND key=v_outer_key AND endpoint<>'invoice.update') THEN
      RAISE EXCEPTION 'Purchase invoice update idempotency key is already reserved' USING ERRCODE='23505';
    END IF;
    IF v_outer_status>0 THEN RETURN v_outer_body::jsonb; END IF;

    v_reversal:=private.void_invoice_screen_internal(
      p_company_id,p_invoice_id,
      jsonb_build_object('operation','edit','reason','تعديل فاتورة شراء','idempotency_key',v_operation_key)
    );

    -- Clear only the journal-post request cache for the prior issue. The
    -- original journal and its audit event remain immutable and reversed.
    DELETE FROM public.idempotency_keys
    WHERE company_id=p_company_id AND key='invoice-issue:'||p_invoice_id::text
      AND endpoint='journal.post';

    UPDATE public.invoices
    SET status='draft',journal_entry_id=NULL,reversal_journal_id=NULL,
        voided_at=NULL,void_reason=NULL,issued_at=NULL,updated_at=now()
    WHERE id=p_invoice_id AND company_id=p_company_id;

    v_payload:=COALESCE(p_payload,'{}'::jsonb)||jsonb_build_object(
      'kind','purchase','idempotency_key',v_operation_key||':draft'
    );
    v_draft:=private.update_invoice_draft_screen_internal(p_company_id,p_invoice_id,v_payload);
    v_issue:=private.issue_invoice_screen_internal(p_company_id,p_invoice_id);

    SELECT to_jsonb(i)||jsonb_build_object(
      'updated',true,'reversal_journal_id',v_reversal->>'reversal_journal_id',
      'new_journal_entry_id',v_issue->>'journal_entry_id'
    ) INTO v_response
    FROM public.invoices i
    WHERE i.id=p_invoice_id AND i.company_id=p_company_id;
    UPDATE public.idempotency_keys SET response_status=200,response_body=v_response::text
    WHERE company_id=p_company_id AND key=v_outer_key;
    RETURN v_response;
  END IF;

  v_payload:=COALESCE(p_payload,'{}'::jsonb)||jsonb_build_object('kind',v_new_kind);
  RETURN private.update_invoice_draft_screen_internal(p_company_id,p_invoice_id,v_payload);
END
$function$;

REVOKE ALL ON FUNCTION public.update_invoice_draft(integer,integer,jsonb)
  FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.update_invoice_draft(integer,integer,jsonb)
  TO authenticated;