
-- Atomic invoice issue: lock draft, move FIFO stock, freeze line costs, post
-- the balanced journal, and audit the event in the same transaction.
CREATE OR REPLACE FUNCTION public.issue_invoice(
  p_company_id integer,
  p_invoice_id integer
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_profile_id integer;
  v_invoice public.invoices%ROWTYPE;
  v_line record;
  v_layer record;
  v_movement_id integer;
  v_item public.items%ROWTYPE;
  v_variant_id integer;
  v_warehouse_id integer;
  v_available numeric(18,4);
  v_remaining numeric(18,4);
  v_take numeric(18,4);
  v_total_cost numeric(18,4);
  v_unit_cost numeric(18,6);
  v_average numeric(18,6);
  v_cost_method text := 'fifo';
  v_manufactured_qty numeric(18,4);
  v_purchased_qty numeric(18,4);
  v_manufactured_cost numeric(18,4);
  v_purchased_cost numeric(18,4);
  v_stock_cost numeric(18,4);
  v_subtotal numeric(18,4);
  v_net numeric(18,4);
  v_tax numeric(18,4);
  v_control_id integer;
  v_vat_id integer;
  v_sales_id integer;
  v_inventory_id integer;
  v_cogs_id integer;
  v_account_id integer;
  v_journal_lines jsonb := '[]'::jsonb;
  v_journal jsonb;
  v_line_count integer := 0;
  v_response jsonb;
  v_existing_journal integer;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Authentication required' USING ERRCODE='42501';
  END IF;
  v_profile_id := private.current_profile_id();
  IF v_profile_id IS NULL OR NOT private.has_permission(p_company_id,'invoice:manage') THEN
    RAISE EXCEPTION 'Invoice management permission required' USING ERRCODE='42501';
  END IF;

  SELECT * INTO v_invoice
  FROM public.invoices
  WHERE id=p_invoice_id AND company_id=p_company_id
  FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Invoice not found' USING ERRCODE='P0002'; END IF;
  IF v_invoice.status IN ('issued','partially_paid','paid') THEN
    RETURN jsonb_build_object('id',v_invoice.id,'number',v_invoice.number,
      'status',v_invoice.status,'journal_entry_id',v_invoice.journal_entry_id,'already_issued',true);
  END IF;
  IF v_invoice.status <> 'draft' OR v_invoice.kind NOT IN ('sales','purchase') THEN
    RAISE EXCEPTION 'Only sales/purchase drafts can be issued' USING ERRCODE='55000';
  END IF;
  IF NOT EXISTS(SELECT 1 FROM public.invoice_lines WHERE invoice_id=p_invoice_id AND company_id=p_company_id) THEN
    RAISE EXCEPTION 'Invoice has no lines' USING ERRCODE='22023';
  END IF;

  INSERT INTO public.fiscal_periods(year,month,status,company_id,created_at,updated_at)
  VALUES(extract(year FROM v_invoice.issue_date)::integer,
         extract(month FROM v_invoice.issue_date)::integer,'open',p_company_id,now(),now())
  ON CONFLICT(company_id,year,month) DO NOTHING;
  IF EXISTS(SELECT 1 FROM public.fiscal_periods
    WHERE company_id=p_company_id AND year=extract(year FROM v_invoice.issue_date)::integer
      AND month=extract(month FROM v_invoice.issue_date)::integer AND status<>'open') THEN
    RAISE EXCEPTION 'The accounting period is closed' USING ERRCODE='55000';
  END IF;

  SELECT id INTO v_control_id FROM public.accounts
  WHERE company_id=p_company_id AND code=CASE WHEN v_invoice.kind='sales' THEN '1100' ELSE '2100' END
    AND is_active AND NOT is_group;
  -- The legacy accounting service intentionally nets input/output VAT
  -- through one control account, so purchases debit the same 2200 account.
  SELECT id INTO v_vat_id FROM public.accounts
  WHERE company_id=p_company_id AND code='2200' AND is_active AND NOT is_group;
  SELECT id INTO v_sales_id FROM public.accounts
  WHERE company_id=p_company_id AND code=CASE WHEN v_invoice.kind='sales' THEN '4100' ELSE '5100' END
    AND is_active AND NOT is_group;
  SELECT id INTO v_inventory_id FROM public.accounts
  WHERE company_id=p_company_id AND code='1200' AND is_active AND NOT is_group;
  SELECT id INTO v_cogs_id FROM public.accounts
  WHERE company_id=p_company_id AND code='5100' AND is_active AND NOT is_group;
  IF v_control_id IS NULL OR v_sales_id IS NULL THEN
    RAISE EXCEPTION 'Required control/revenue account is missing' USING ERRCODE='23503';
  END IF;

  SELECT value INTO v_cost_method FROM public.company_settings
  WHERE company_id=p_company_id AND key='costing_method';
  v_cost_method := COALESCE(v_cost_method,'fifo');
  IF v_cost_method NOT IN ('fifo','weighted_average') THEN v_cost_method := 'fifo'; END IF;

  FOR v_line IN
    SELECT * FROM public.invoice_lines
    WHERE invoice_id=p_invoice_id AND company_id=p_company_id
    ORDER BY id FOR UPDATE
  LOOP
    v_line_count := v_line_count+1;
    v_net := round(v_line.quantity*v_line.unit_price*(1-v_line.discount_rate/100),4);
    v_tax := round(v_line.quantity*v_line.unit_price*(1-v_line.discount_rate/100)*v_line.tax_rate/100,4);
    v_subtotal := v_net;
    v_stock_cost := 0;

    IF v_invoice.kind='sales' THEN
      v_account_id := COALESCE(v_line.account_id,v_sales_id);
      v_journal_lines := v_journal_lines || jsonb_build_array(
        jsonb_build_object('account_id',v_account_id,'debit',0,'credit',v_net,
          'description',v_line.description)
      );
    ELSE
      IF v_line.item_id IS NOT NULL AND EXISTS(
        SELECT 1 FROM public.items i WHERE i.id=v_line.item_id AND i.company_id=p_company_id AND i.track_inventory
      ) THEN
        v_account_id := COALESCE(v_line.account_id,v_inventory_id);
      ELSE
        v_account_id := COALESCE(v_line.account_id,v_sales_id);
      END IF;
      v_journal_lines := v_journal_lines || jsonb_build_array(
        jsonb_build_object('account_id',v_account_id,'debit',v_net,'credit',0,
          'description',v_line.description)
      );
    END IF;

    IF v_line.item_id IS NOT NULL THEN
      SELECT * INTO v_item FROM public.items
      WHERE id=v_line.item_id AND company_id=p_company_id AND is_active FOR UPDATE;
      IF NOT FOUND THEN RAISE EXCEPTION 'Invoice item is unavailable' USING ERRCODE='23503'; END IF;
      IF v_item.track_inventory THEN
        v_variant_id := v_line.variant_id;
        IF v_variant_id IS NULL THEN
          SELECT min(id),count(*) INTO v_variant_id,v_available
          FROM public.item_variants
          WHERE company_id=p_company_id AND item_id=v_item.id AND is_active;
          IF v_available<>1 THEN RAISE EXCEPTION 'Select a colour/size variant for item %',v_item.code USING ERRCODE='22023'; END IF;
        END IF;
        IF NOT EXISTS(SELECT 1 FROM public.item_variants
          WHERE id=v_variant_id AND item_id=v_item.id AND company_id=p_company_id AND is_active) THEN
          RAISE EXCEPTION 'Invoice variant does not belong to its item' USING ERRCODE='23503';
        END IF;
        v_warehouse_id := COALESCE(v_line.warehouse_id,v_item.default_warehouse_id);
        IF v_warehouse_id IS NULL OR NOT EXISTS(SELECT 1 FROM public.warehouses
          WHERE id=v_warehouse_id AND company_id=p_company_id AND is_active AND NOT is_group) THEN
          RAISE EXCEPTION 'A valid leaf warehouse is required for stocked invoice line' USING ERRCODE='22023';
        END IF;

        IF v_invoice.kind='sales' THEN
          SELECT COALESCE(sum(quantity),0) INTO v_available
          FROM public.stock_movements
          WHERE company_id=p_company_id AND item_id=v_item.id AND variant_id=v_variant_id
            AND warehouse_id=v_warehouse_id;
          IF v_available < v_line.quantity THEN
            RAISE EXCEPTION 'Insufficient stock for item % in selected warehouse: available %, requested %',
              v_item.code,v_available,v_line.quantity USING ERRCODE='23514';
          END IF;
          SELECT COALESCE(sum(quantity_remaining),0) INTO v_available
          FROM public.stock_layers
          WHERE company_id=p_company_id AND item_id=v_item.id AND variant_id=v_variant_id;
          IF v_available < v_line.quantity THEN
            RAISE EXCEPTION 'Insufficient FIFO stock for item %',v_item.code USING ERRCODE='23514';
          END IF;

          INSERT INTO public.stock_movements(
            movement_date,kind,item_id,variant_id,warehouse_id,quantity,unit_cost,total_cost,
            source_type,source_id,reference,notes,created_by_id,created_at,company_id
          ) VALUES(v_invoice.issue_date,'issue',v_item.id,v_variant_id,v_warehouse_id,
            -v_line.quantity,0,0,'invoice',p_invoice_id,v_invoice.number,'',
            v_profile_id,now(),p_company_id) RETURNING id INTO v_movement_id;
          v_remaining := v_line.quantity;
          v_total_cost := 0;
          v_manufactured_qty := 0; v_purchased_qty := 0;
          v_manufactured_cost := 0; v_purchased_cost := 0;
          IF v_cost_method='weighted_average' THEN
            SELECT (sum(quantity_remaining*unit_cost)/NULLIF(sum(quantity_remaining),0))::numeric(18,6)
            INTO v_average FROM public.stock_layers
            WHERE company_id=p_company_id AND item_id=v_item.id AND variant_id=v_variant_id
              AND quantity_remaining>0;
          END IF;
          FOR v_layer IN
            SELECT id,quantity_remaining,unit_cost,source_type
            FROM public.stock_layers
            WHERE company_id=p_company_id AND item_id=v_item.id AND variant_id=v_variant_id
              AND quantity_remaining>0
            ORDER BY received_at,id FOR UPDATE
          LOOP
            EXIT WHEN v_remaining<=0;
            v_take := LEAST(v_remaining,v_layer.quantity_remaining);
            v_unit_cost := CASE WHEN v_cost_method='weighted_average' THEN v_average ELSE v_layer.unit_cost END;
            UPDATE public.stock_layers SET quantity_remaining=quantity_remaining-v_take,
              unit_cost=CASE WHEN v_cost_method='weighted_average' AND quantity_remaining-v_take>0
                THEN v_average ELSE unit_cost END
            WHERE id=v_layer.id AND company_id=p_company_id;
            INSERT INTO public.stock_consumptions(movement_id,layer_id,quantity,unit_cost,total_cost,company_id)
            VALUES(v_movement_id,v_layer.id,v_take,v_unit_cost,round(v_take*v_unit_cost,4),p_company_id);
            v_total_cost := v_total_cost+v_take*v_unit_cost;
            IF v_layer.source_type='production_receipt' THEN
              v_manufactured_qty:=v_manufactured_qty+v_take;
              v_manufactured_cost:=v_manufactured_cost+v_take*v_unit_cost;
            ELSE
              v_purchased_qty:=v_purchased_qty+v_take;
              v_purchased_cost:=v_purchased_cost+v_take*v_unit_cost;
            END IF;
            v_remaining:=v_remaining-v_take;
          END LOOP;
          IF v_remaining>0 THEN RAISE EXCEPTION 'FIFO stock changed while issuing invoice' USING ERRCODE='40001'; END IF;
          IF v_cost_method='weighted_average' THEN
            UPDATE public.stock_layers SET unit_cost=v_average
            WHERE company_id=p_company_id AND item_id=v_item.id AND variant_id=v_variant_id
              AND quantity_remaining>0;
          END IF;
          v_total_cost:=round(v_total_cost,4);
          UPDATE public.stock_movements SET total_cost=v_total_cost,unit_cost=CASE WHEN v_line.quantity>0 THEN v_total_cost/v_line.quantity ELSE 0 END
          WHERE id=v_movement_id AND company_id=p_company_id;
          UPDATE public.invoice_lines SET cost_amount=v_total_cost,
            cost_manufactured=round(v_manufactured_cost,4),cost_purchased=round(v_purchased_cost,4),
            quantity_manufactured=v_manufactured_qty,quantity_purchased=v_purchased_qty
          WHERE id=v_line.id AND company_id=p_company_id;
          v_stock_cost:=v_total_cost;
        ELSE
          v_unit_cost:=v_line.unit_price;
          v_total_cost:=round(v_line.quantity*v_unit_cost,4);
          INSERT INTO public.stock_movements(
            movement_date,kind,item_id,variant_id,warehouse_id,quantity,unit_cost,total_cost,
            source_type,source_id,reference,notes,created_by_id,created_at,company_id
          ) VALUES(v_invoice.issue_date,'receipt',v_item.id,v_variant_id,v_warehouse_id,
            v_line.quantity,v_unit_cost,v_total_cost,'invoice',p_invoice_id,v_invoice.number,'',
            v_profile_id,now(),p_company_id);
          INSERT INTO public.stock_layers(
            item_id,variant_id,received_at,quantity_received,quantity_remaining,unit_cost,
            warehouse_id,movement_id,source_type,source_id,created_at,company_id
          ) VALUES(v_item.id,v_variant_id,v_invoice.issue_date,v_line.quantity,v_line.quantity,
            v_unit_cost,v_warehouse_id,currval(pg_get_serial_sequence('public.stock_movements','id')),
            'purchase',p_invoice_id,now(),p_company_id);
        END IF;
      END IF;
    END IF;

    IF v_invoice.kind='sales' AND v_stock_cost>0 AND v_cogs_id IS NOT NULL AND v_inventory_id IS NOT NULL THEN
      v_journal_lines:=v_journal_lines||jsonb_build_array(
        jsonb_build_object('account_id',v_cogs_id,'debit',v_stock_cost,'credit',0,'description','تكلفة مبيعات '||v_invoice.number),
        jsonb_build_object('account_id',v_inventory_id,'debit',0,'credit',v_stock_cost,'description','صرف مخزون '||v_invoice.number)
      );
    END IF;
  END LOOP;

  IF v_invoice.kind='sales' THEN
    v_journal_lines:=v_journal_lines||jsonb_build_array(
      jsonb_build_object('account_id',v_control_id,'debit',v_invoice.total,'credit',0,
        'contact_id',v_invoice.contact_id,'description','فاتورة '||v_invoice.number)
    );
  ELSE
    v_journal_lines:=v_journal_lines||jsonb_build_array(
      jsonb_build_object('account_id',v_control_id,'debit',0,'credit',v_invoice.total,
        'contact_id',v_invoice.contact_id,'description','فاتورة '||v_invoice.number)
    );
  END IF;
  IF v_invoice.tax_total>0 THEN
    IF v_vat_id IS NULL THEN RAISE EXCEPTION 'VAT control account is missing' USING ERRCODE='23503'; END IF;
    v_journal_lines:=v_journal_lines||jsonb_build_array(
      jsonb_build_object('account_id',v_vat_id,
        'debit',CASE WHEN v_invoice.kind='sales' THEN 0 ELSE v_invoice.tax_total END,
        'credit',CASE WHEN v_invoice.kind='sales' THEN v_invoice.tax_total ELSE 0 END,
        'description','ضريبة القيمة المضافة')
    );
  END IF;

  v_journal:=private.post_journal_entry_core(
    p_company_id,v_invoice.issue_date,
    CASE WHEN v_invoice.kind='sales' THEN 'فاتورة بيع ' ELSE 'فاتورة شراء ' END||v_invoice.number,
    v_journal_lines,'invoice-issue:'||p_invoice_id,'invoice',p_invoice_id,NULL,v_invoice.number
  );
  UPDATE public.invoices SET status='issued',issued_at=now(),
    journal_entry_id=(v_journal->>'id')::integer,updated_at=now()
  WHERE id=p_invoice_id AND company_id=p_company_id;

  INSERT INTO public.audit_logs(action,entity_type,entity_id,summary,payload,user_id,company_id,created_at)
  VALUES('invoice.issue','invoice',p_invoice_id,'إصدار الفاتورة '||v_invoice.number,
    jsonb_build_object('kind',v_invoice.kind,'total',v_invoice.total,
      'journal_entry_id',(v_journal->>'id')::integer,'line_count',v_line_count)::text,
    v_profile_id,p_company_id,now());

  RETURN jsonb_build_object('id',p_invoice_id,'number',v_invoice.number,
    'status','issued','journal_entry_id',(v_journal->>'id')::integer,
    'total',v_invoice.total,'line_count',v_line_count);
END
$$;
REVOKE ALL ON FUNCTION public.issue_invoice(integer,integer) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.issue_invoice(integer,integer) TO authenticated;
