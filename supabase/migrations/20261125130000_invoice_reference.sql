-- Persist the external/reference number displayed on sales, purchase and return forms.
-- Existing records retain an empty reference; no accounting or stock values are changed.
ALTER TABLE public.invoices
  ADD COLUMN IF NOT EXISTS reference text NOT NULL DEFAULT '';

CREATE OR REPLACE FUNCTION private.save_invoice_draft(p_company_id integer, p_invoice_id integer, p_payload jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
  v_profile_id integer;
  v_kind text;
  v_contact_id integer;
  v_issue_date date;
  v_due_date date;
  v_notes text;
  v_currency text;
  v_invoice_id integer;
  v_number text;
  v_line jsonb;
  v_qty numeric(18,4);
  v_price numeric(18,4);
  v_discount numeric(7,4);
  v_tax numeric(7,4);
  v_gross numeric(18,4);
  v_discount_amount numeric(18,4);
  v_tax_amount numeric(18,4);
  v_subtotal numeric(18,4) := 0;
  v_discount_total numeric(18,4) := 0;
  v_tax_total numeric(18,4) := 0;
  v_total numeric(18,4) := 0;
  v_item_id integer;
  v_variant_id integer;
  v_warehouse_id integer;
  v_account_id integer;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Authentication required' USING ERRCODE='42501';
  END IF;
  v_profile_id := private.current_profile_id();
  IF v_profile_id IS NULL OR NOT private.has_permission(p_company_id,'invoice:manage') THEN
    RAISE EXCEPTION 'Invoice management permission required' USING ERRCODE='42501';
  END IF;

  v_kind := p_payload->>'kind';
  IF v_kind NOT IN ('sales','purchase') THEN
    RAISE EXCEPTION 'Only sales and purchase drafts are supported' USING ERRCODE='22023';
  END IF;
  v_contact_id := NULLIF(p_payload->>'contact_id','')::integer;
  v_issue_date := COALESCE(NULLIF(p_payload->>'issue_date','')::date,CURRENT_DATE);
  v_due_date := NULLIF(p_payload->>'due_date','')::date;
  v_notes := COALESCE(p_payload->>'notes','');
  v_currency := upper(COALESCE(NULLIF(p_payload->>'currency',''), 'EGP'));

  IF (v_kind='sales' AND NOT (
        private.has_permission(p_company_id,'contact:view')
        OR private.has_permission(p_company_id,'customer:view')))
     OR (v_kind='purchase' AND NOT (
        private.has_permission(p_company_id,'contact:view')
        OR private.has_permission(p_company_id,'supplier:view'))) THEN
    RAISE EXCEPTION 'Permission to view this customer/supplier type is required' USING ERRCODE='42501';
  END IF;
  IF v_contact_id IS NULL OR NOT EXISTS (
    SELECT 1 FROM public.contacts c
    WHERE c.id=v_contact_id AND c.company_id=p_company_id AND c.is_active
      AND (c.kind='both' OR (v_kind='sales' AND c.kind='customer')
        OR (v_kind='purchase' AND c.kind='supplier'))
  ) THEN
    RAISE EXCEPTION 'Contact is invalid for this invoice or belongs to another company' USING ERRCODE='23503';
  END IF;
  IF length(v_currency) <> 3 THEN
    RAISE EXCEPTION 'Currency must be a three-letter code' USING ERRCODE='22023';
  END IF;
  IF COALESCE(jsonb_typeof(p_payload->'lines'),'') <> 'array' THEN
    RAISE EXCEPTION 'Invoice lines must be an array' USING ERRCODE='22023';
  END IF;
  IF jsonb_array_length(p_payload->'lines') = 0 THEN
    RAISE EXCEPTION 'At least one invoice line is required' USING ERRCODE='22023';
  END IF;

  IF p_invoice_id IS NULL THEN
    v_number := private.next_number(p_company_id,
      CASE WHEN v_kind='sales' THEN 'invoice_sales' ELSE 'invoice_purchase' END,
      CASE WHEN v_kind='sales' THEN 'INV' ELSE 'PUR' END,5);
    INSERT INTO public.invoices(
      kind,number,contact_id,issue_date,due_date,status,notes,reference,currency,
      subtotal,discount_total,tax_total,total,amount_paid,journal_entry_id,
      created_by_id,issued_at,company_id
    ) VALUES (
      v_kind,v_number,v_contact_id,v_issue_date,v_due_date,'draft',v_notes,COALESCE(p_payload->>'reference',''),v_currency,
      0,0,0,0,0,NULL,v_profile_id,NULL,p_company_id
    ) RETURNING id INTO v_invoice_id;
  ELSE
    SELECT id,number INTO v_invoice_id,v_number
    FROM public.invoices
    WHERE id=p_invoice_id AND company_id=p_company_id
    FOR UPDATE;
    IF NOT FOUND THEN
      RAISE EXCEPTION 'Invoice not found in this company' USING ERRCODE='P0002';
    END IF;
    IF NOT EXISTS (SELECT 1 FROM public.invoices WHERE id=v_invoice_id AND status='draft') THEN
      RAISE EXCEPTION 'Only draft invoices can be edited' USING ERRCODE='55000';
    END IF;
    UPDATE public.invoices
    SET kind=v_kind,contact_id=v_contact_id,issue_date=v_issue_date,due_date=v_due_date,
        notes=v_notes,reference=COALESCE(p_payload->>'reference',''),currency=v_currency,updated_at=now()
    WHERE id=v_invoice_id AND company_id=p_company_id;
    DELETE FROM public.invoice_lines
    WHERE invoice_id=v_invoice_id AND company_id=p_company_id;
  END IF;

  FOR v_line IN SELECT value FROM jsonb_array_elements(p_payload->'lines')
  LOOP
    v_qty := COALESCE(NULLIF(v_line->>'quantity','')::numeric,0);
    v_price := COALESCE(NULLIF(v_line->>'unit_price','')::numeric,0);
    v_discount := COALESCE(NULLIF(v_line->>'discount_rate','')::numeric,0);
    v_tax := COALESCE(NULLIF(v_line->>'tax_rate','')::numeric,0);
    IF v_qty <= 0 OR v_price < 0 OR v_discount < 0 OR v_discount > 100 OR v_tax < 0 OR v_tax > 100 THEN
      RAISE EXCEPTION 'Invalid invoice line quantity, price, discount or tax rate' USING ERRCODE='22023';
    END IF;
    v_item_id := NULLIF(v_line->>'item_id','')::integer;
    v_variant_id := NULLIF(v_line->>'variant_id','')::integer;
    v_warehouse_id := NULLIF(v_line->>'warehouse_id','')::integer;
    v_account_id := NULLIF(v_line->>'account_id','')::integer;

    IF v_item_id IS NOT NULL AND NOT EXISTS (
      SELECT 1 FROM public.items i
      WHERE i.id=v_item_id AND i.company_id=p_company_id AND i.is_active
    ) THEN
      RAISE EXCEPTION 'Item is invalid or belongs to another company' USING ERRCODE='23503';
    END IF;
    IF v_variant_id IS NOT NULL AND NOT EXISTS (
      SELECT 1 FROM public.item_variants v
      WHERE v.id=v_variant_id AND v.item_id=v_item_id AND v.company_id=p_company_id AND v.is_active
    ) THEN
      RAISE EXCEPTION 'Variant is invalid or belongs to another company' USING ERRCODE='23503';
    END IF;
    IF v_warehouse_id IS NOT NULL AND NOT EXISTS (
      SELECT 1 FROM public.warehouses w
      WHERE w.id=v_warehouse_id AND w.company_id=p_company_id AND w.is_active AND NOT w.is_group
    ) THEN
      RAISE EXCEPTION 'Warehouse is invalid or belongs to another company' USING ERRCODE='23503';
    END IF;
    IF v_account_id IS NOT NULL AND NOT EXISTS (
      SELECT 1 FROM public.accounts a
      WHERE a.id=v_account_id AND a.company_id=p_company_id AND a.is_active AND NOT a.is_group
    ) THEN
      RAISE EXCEPTION 'Account is invalid or belongs to another company' USING ERRCODE='23503';
    END IF;
    IF v_item_id IS NOT NULL AND v_warehouse_id IS NULL AND EXISTS (
      SELECT 1 FROM public.items i
      WHERE i.id=v_item_id AND i.company_id=p_company_id AND i.track_inventory
    ) THEN
      RAISE EXCEPTION 'Stocked invoice lines require a warehouse' USING ERRCODE='22023';
    END IF;

    v_gross := round(v_qty*v_price,4);
    v_discount_amount := round(v_gross*v_discount/100,4);
    v_tax_amount := round((v_gross-v_discount_amount)*v_tax/100,4);
    v_subtotal := v_subtotal+v_gross;
    v_discount_total := v_discount_total+v_discount_amount;
    v_tax_total := v_tax_total+v_tax_amount;

    INSERT INTO public.invoice_lines(
      invoice_id,description,quantity,unit_price,discount_rate,tax_rate,account_id,
      company_id,item_id,variant_id,warehouse_id,cost_amount,cost_manufactured,
      cost_purchased,quantity_manufactured,quantity_purchased,source_line_id
    ) VALUES (
      v_invoice_id,COALESCE(v_line->>'description',''),v_qty,v_price,v_discount,v_tax,
      v_account_id,p_company_id,v_item_id,v_variant_id,v_warehouse_id,0,0,0,0,0,NULL
    );
  END LOOP;

  v_total := v_subtotal-v_discount_total+v_tax_total;
  UPDATE public.invoices
  SET subtotal=v_subtotal,discount_total=v_discount_total,tax_total=v_tax_total,
      total=v_total,updated_at=now()
  WHERE id=v_invoice_id AND company_id=p_company_id;

  RETURN jsonb_build_object(
    'id',v_invoice_id,'number',v_number,'kind',v_kind,'reference',COALESCE(p_payload->>'reference',''),'status','draft',
    'subtotal',v_subtotal,'discount_total',v_discount_total,
    'tax_total',v_tax_total,'total',v_total,'amount_paid',0
  );
END
$function$
;

CREATE OR REPLACE FUNCTION public.create_invoice_return(p_company_id integer, p_payload jsonb)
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
  v_original public.invoices%ROWTYPE;
  v_source public.invoice_lines%ROWTYPE;
  v_line jsonb;
  v_return_id integer;
  v_number text;
  v_source_line_id integer;
  v_qty numeric(18,4);
  v_returned numeric(18,4);
  v_remaining numeric(18,4);
  v_gross numeric(18,4);
  v_discount numeric(18,4);
  v_net numeric(18,4);
  v_tax numeric(18,4);
  v_subtotal numeric(18,4):=0;
  v_discount_total numeric(18,4):=0;
  v_tax_total numeric(18,4):=0;
  v_total numeric(18,4):=0;
  v_item public.items%ROWTYPE;
  v_warehouse_id integer;
  v_variant_id integer;
  v_movement_id integer;
  v_layer record;
  v_available numeric(18,4);
  v_take numeric(18,4);
  v_left numeric(18,4);
  v_unit_cost numeric(18,6);
  v_average numeric(18,6);
  v_cost_method text;
  v_cost numeric(18,4);
  v_man_qty numeric(18,4);
  v_pur_qty numeric(18,4);
  v_man_cost numeric(18,4);
  v_pur_cost numeric(18,4);
  v_ratio numeric(18,8);
  v_control_id integer;
  v_vat_id integer;
  v_default_id integer;
  v_inventory_id integer;
  v_cogs_id integer;
  v_account_id integer;
  v_journal_lines jsonb:='[]'::jsonb;
  v_journal jsonb;
  v_response jsonb;
  v_line_count integer:=0;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Authentication required' USING ERRCODE='42501'; END IF;
  v_profile_id:=private.current_profile_id();
  IF v_profile_id IS NULL OR NOT private.has_permission(p_company_id,'invoice:manage') THEN
    RAISE EXCEPTION 'Invoice management permission required' USING ERRCODE='42501';
  END IF;
  v_key:=COALESCE(p_payload->>'idempotency_key','');
  IF length(v_key)<8 OR length(v_key)>128 THEN
    RAISE EXCEPTION 'A stable return idempotency key is required' USING ERRCODE='22023';
  END IF;

  INSERT INTO public.idempotency_keys(key,endpoint,response_status,response_body,created_at,company_id)
  VALUES(v_key,'invoice.return',0,'',now(),p_company_id)
  ON CONFLICT(company_id,key) DO NOTHING;
  SELECT response_status,response_body INTO v_status,v_body
  FROM public.idempotency_keys WHERE company_id=p_company_id AND key=v_key FOR UPDATE;
  IF EXISTS(SELECT 1 FROM public.idempotency_keys
    WHERE company_id=p_company_id AND key=v_key AND endpoint<>'invoice.return') THEN
    RAISE EXCEPTION 'Idempotency key is already reserved by another operation' USING ERRCODE='23505';
  END IF;
  IF v_status>0 THEN RETURN v_body::jsonb; END IF;

  SELECT * INTO v_original FROM public.invoices
  WHERE id=NULLIF(p_payload->>'original_invoice_id','')::integer
    AND company_id=p_company_id FOR UPDATE;
  IF NOT FOUND OR v_original.kind NOT IN ('sales','purchase')
     OR v_original.status NOT IN ('issued','partially_paid','paid') THEN
    RAISE EXCEPTION 'Return source must be an issued sales or purchase invoice in this company' USING ERRCODE='22023';
  END IF;
  IF jsonb_typeof(p_payload->'lines') IS DISTINCT FROM 'array'
     OR jsonb_array_length(p_payload->'lines')=0 THEN
    RAISE EXCEPTION 'A return must contain at least one line' USING ERRCODE='22023';
  END IF;

  INSERT INTO public.fiscal_periods(year,month,status,company_id,created_at,updated_at)
  VALUES(extract(year FROM COALESCE(NULLIF(p_payload->>'issue_date','')::date,CURRENT_DATE))::integer,
         extract(month FROM COALESCE(NULLIF(p_payload->>'issue_date','')::date,CURRENT_DATE))::integer,
         'open',p_company_id,now(),now())
  ON CONFLICT(company_id,year,month) DO NOTHING;
  IF EXISTS(SELECT 1 FROM public.fiscal_periods
    WHERE company_id=p_company_id
      AND year=extract(year FROM COALESCE(NULLIF(p_payload->>'issue_date','')::date,CURRENT_DATE))::integer
      AND month=extract(month FROM COALESCE(NULLIF(p_payload->>'issue_date','')::date,CURRENT_DATE))::integer
      AND status<>'open') THEN
    RAISE EXCEPTION 'The accounting period is closed' USING ERRCODE='55000';
  END IF;

  v_number:=private.next_number(p_company_id,
    CASE WHEN v_original.kind='sales' THEN 'return_sales' ELSE 'return_purchase' END,
    CASE WHEN v_original.kind='sales' THEN 'SRET' ELSE 'PRET' END,5);
  INSERT INTO public.invoices(
    kind,number,contact_id,issue_date,due_date,status,notes,reference,currency,
    subtotal,discount_total,tax_total,total,amount_paid,journal_entry_id,
    created_by_id,issued_at,company_id,return_of_id
  ) VALUES (
    CASE WHEN v_original.kind='sales' THEN 'sales_return' ELSE 'purchase_return' END,
    v_number,v_original.contact_id,
    COALESCE(NULLIF(p_payload->>'issue_date','')::date,CURRENT_DATE),
    NULL,'issued',COALESCE(p_payload->>'notes',''),COALESCE(NULLIF(p_payload->>'reference',''),v_original.number),v_original.currency,
    0,0,0,0,0,NULL,v_profile_id,now(),p_company_id,v_original.id
  ) RETURNING id INTO v_return_id;

  SELECT id INTO v_control_id FROM public.accounts
  WHERE company_id=p_company_id AND code=CASE WHEN v_original.kind='sales' THEN '1100' ELSE '2100' END
    AND is_active AND NOT is_group;
  SELECT id INTO v_vat_id FROM public.accounts
  WHERE company_id=p_company_id AND code='2200' AND is_active AND NOT is_group;
  SELECT id INTO v_default_id FROM public.accounts
  WHERE company_id=p_company_id AND code=CASE WHEN v_original.kind='sales' THEN '4100' ELSE '5100' END
    AND is_active AND NOT is_group;
  SELECT id INTO v_inventory_id FROM public.accounts
  WHERE company_id=p_company_id AND code='1200' AND is_active AND NOT is_group;
  SELECT id INTO v_cogs_id FROM public.accounts
  WHERE company_id=p_company_id AND code='5100' AND is_active AND NOT is_group;
  IF v_control_id IS NULL OR v_default_id IS NULL THEN
    RAISE EXCEPTION 'Required return control account is missing' USING ERRCODE='23503';
  END IF;

  SELECT value INTO v_cost_method FROM public.company_settings
  WHERE company_id=p_company_id AND key='costing_method';
  v_cost_method:=COALESCE(v_cost_method,'fifo');
  IF v_cost_method NOT IN ('fifo','weighted_average') THEN v_cost_method:='fifo'; END IF;

  FOR v_line IN SELECT value FROM jsonb_array_elements(p_payload->'lines')
  LOOP
    v_source_line_id:=NULLIF(v_line->>'source_line_id','')::integer;
    v_qty:=COALESCE(NULLIF(v_line->>'quantity','')::numeric,0);
    IF v_source_line_id IS NULL OR v_qty<=0 THEN
      RAISE EXCEPTION 'Each return line requires a source invoice line and positive quantity' USING ERRCODE='22023';
    END IF;
    SELECT * INTO v_source FROM public.invoice_lines
    WHERE id=v_source_line_id AND invoice_id=v_original.id AND company_id=p_company_id
    FOR UPDATE;
    IF NOT FOUND THEN RAISE EXCEPTION 'Return line does not belong to the source invoice' USING ERRCODE='23503'; END IF;

    SELECT COALESCE(sum(rl.quantity),0) INTO v_returned
    FROM public.invoices ri JOIN public.invoice_lines rl
      ON rl.invoice_id=ri.id AND rl.company_id=ri.company_id
    WHERE ri.company_id=p_company_id AND ri.return_of_id=v_original.id
      AND ri.status<>'void' AND rl.source_line_id=v_source_line_id;
    v_remaining:=v_source.quantity-v_returned;
    IF v_qty>v_remaining THEN
      RAISE EXCEPTION 'Return quantity % exceeds remaining quantity % for source line %',
        v_qty,v_remaining,v_source_line_id USING ERRCODE='23514';
    END IF;

    v_gross:=round(v_qty*v_source.unit_price,4);
    v_discount:=round(v_gross*v_source.discount_rate/100,4);
    v_net:=v_gross-v_discount;
    v_tax:=round(v_net*v_source.tax_rate/100,4);
    v_subtotal:=v_subtotal+v_gross;
    v_discount_total:=v_discount_total+v_discount;
    v_tax_total:=v_tax_total+v_tax;
    v_line_count:=v_line_count+1;

    INSERT INTO public.invoice_lines(
      invoice_id,description,quantity,unit_price,discount_rate,tax_rate,account_id,
      company_id,item_id,variant_id,warehouse_id,cost_amount,cost_manufactured,
      cost_purchased,quantity_manufactured,quantity_purchased,source_line_id
    ) VALUES(
      v_return_id,v_source.description,v_qty,v_source.unit_price,v_source.discount_rate,
      v_source.tax_rate,v_source.account_id,p_company_id,v_source.item_id,
      v_source.variant_id,v_source.warehouse_id,0,0,0,0,0,v_source.id
    );

    v_account_id:=COALESCE(v_source.account_id,v_default_id);
    IF v_original.kind='sales' THEN
      v_journal_lines:=v_journal_lines||jsonb_build_array(
        jsonb_build_object('account_id',v_account_id,'debit',v_net,'credit',0,'description',v_source.description)
      );
    ELSE
      IF v_source.item_id IS NOT NULL AND EXISTS(
        SELECT 1 FROM public.items WHERE id=v_source.item_id AND company_id=p_company_id AND track_inventory
      ) THEN
        v_account_id:=COALESCE(v_source.account_id,v_inventory_id);
      END IF;
      v_journal_lines:=v_journal_lines||jsonb_build_array(
        jsonb_build_object('account_id',v_account_id,'debit',0,'credit',v_net,'description',v_source.description)
      );
    END IF;

    IF v_source.item_id IS NOT NULL THEN
      SELECT * INTO v_item FROM public.items
      WHERE id=v_source.item_id AND company_id=p_company_id AND is_active FOR UPDATE;
      IF NOT FOUND THEN RAISE EXCEPTION 'Return item is unavailable' USING ERRCODE='23503'; END IF;
      IF v_item.track_inventory THEN
        v_variant_id:=v_source.variant_id;
        IF v_variant_id IS NULL OR NOT EXISTS(SELECT 1 FROM public.item_variants
          WHERE id=v_variant_id AND item_id=v_item.id AND company_id=p_company_id AND is_active) THEN
          RAISE EXCEPTION 'Return source has an invalid item variant' USING ERRCODE='23503';
        END IF;
        v_warehouse_id:=COALESCE(v_source.warehouse_id,v_item.default_warehouse_id);
        IF v_warehouse_id IS NULL OR NOT EXISTS(SELECT 1 FROM public.warehouses
          WHERE id=v_warehouse_id AND company_id=p_company_id AND is_active AND NOT is_group) THEN
          RAISE EXCEPTION 'Return source has no valid leaf warehouse' USING ERRCODE='22023';
        END IF;

        IF v_original.kind='sales' THEN
          v_ratio:=v_qty/v_source.quantity;
          v_cost:=round(v_source.cost_amount*v_ratio,4);
          v_man_qty:=round(v_source.quantity_manufactured*v_ratio,4);
          v_pur_qty:=v_qty-v_man_qty;
          v_man_cost:=round(v_source.cost_manufactured*v_ratio,4);
          v_pur_cost:=v_cost-v_man_cost;
          INSERT INTO public.stock_movements(
            movement_date,kind,item_id,variant_id,warehouse_id,quantity,unit_cost,total_cost,
            source_type,source_id,reference,notes,created_by_id,created_at,company_id
          ) VALUES(COALESCE(NULLIF(p_payload->>'issue_date','')::date,CURRENT_DATE),
            'adjustment_in',v_item.id,v_variant_id,v_warehouse_id,v_qty,
            CASE WHEN v_qty>0 THEN v_cost/v_qty ELSE 0 END,v_cost,
            'invoice_return',v_return_id,v_number,'مرتجع '||v_original.number,
            v_profile_id,now(),p_company_id) RETURNING id INTO v_movement_id;
          IF v_man_qty>0 THEN
            INSERT INTO public.stock_layers(item_id,variant_id,received_at,quantity_received,
              quantity_remaining,unit_cost,warehouse_id,movement_id,source_type,source_id,created_at,company_id)
            VALUES(v_item.id,v_variant_id,COALESCE(NULLIF(p_payload->>'issue_date','')::date,CURRENT_DATE),
              v_man_qty,v_man_qty,CASE WHEN v_man_qty>0 THEN v_man_cost/v_man_qty ELSE 0 END,
              v_warehouse_id,v_movement_id,'production_receipt',v_original.id,now(),p_company_id);
          END IF;
          IF v_pur_qty>0 THEN
            INSERT INTO public.stock_layers(item_id,variant_id,received_at,quantity_received,
              quantity_remaining,unit_cost,warehouse_id,movement_id,source_type,source_id,created_at,company_id)
            VALUES(v_item.id,v_variant_id,COALESCE(NULLIF(p_payload->>'issue_date','')::date,CURRENT_DATE),
              v_pur_qty,v_pur_qty,CASE WHEN v_pur_qty>0 THEN v_pur_cost/v_pur_qty ELSE 0 END,
              v_warehouse_id,v_movement_id,'purchase',v_original.id,now(),p_company_id);
          END IF;
          UPDATE public.invoice_lines SET cost_amount=v_cost,cost_manufactured=v_man_cost,
            cost_purchased=v_pur_cost,quantity_manufactured=v_man_qty,quantity_purchased=v_pur_qty
          WHERE invoice_id=v_return_id AND source_line_id=v_source.id AND company_id=p_company_id;
          IF v_cost>0 AND v_cogs_id IS NOT NULL AND v_inventory_id IS NOT NULL THEN
            v_journal_lines:=v_journal_lines||jsonb_build_array(
              jsonb_build_object('account_id',v_cogs_id,'debit',0,'credit',v_cost,'description','تكلفة مرتجع '||v_number),
              jsonb_build_object('account_id',v_inventory_id,'debit',v_cost,'credit',0,'description','إعادة مخزون '||v_number)
            );
          END IF;
        ELSE
          SELECT COALESCE(sum(quantity),0) INTO v_available
          FROM public.stock_movements
          WHERE company_id=p_company_id AND item_id=v_item.id AND variant_id=v_variant_id
            AND warehouse_id=v_warehouse_id;
          IF v_available<v_qty THEN
            RAISE EXCEPTION 'Insufficient stock in warehouse for purchase return' USING ERRCODE='23514';
          END IF;
          SELECT COALESCE(sum(quantity_remaining),0) INTO v_available
          FROM public.stock_layers
          WHERE company_id=p_company_id AND item_id=v_item.id AND variant_id=v_variant_id;
          IF v_available<v_qty THEN
            RAISE EXCEPTION 'Insufficient FIFO layers for purchase return' USING ERRCODE='23514';
          END IF;
          INSERT INTO public.stock_movements(
            movement_date,kind,item_id,variant_id,warehouse_id,quantity,unit_cost,total_cost,
            source_type,source_id,reference,notes,created_by_id,created_at,company_id
          ) VALUES(COALESCE(NULLIF(p_payload->>'issue_date','')::date,CURRENT_DATE),
            'adjustment_out',v_item.id,v_variant_id,v_warehouse_id,-v_qty,0,0,
            'invoice_return',v_return_id,v_number,'مرتجع '||v_original.number,
            v_profile_id,now(),p_company_id) RETURNING id INTO v_movement_id;
          v_left:=v_qty;
          IF v_cost_method='weighted_average' THEN
            SELECT (sum(quantity_remaining*unit_cost)/NULLIF(sum(quantity_remaining),0))::numeric(18,6)
            INTO v_average FROM public.stock_layers
            WHERE company_id=p_company_id AND item_id=v_item.id AND variant_id=v_variant_id
              AND quantity_remaining>0;
          END IF;
          FOR v_layer IN
            SELECT id,quantity_remaining,unit_cost FROM public.stock_layers
            WHERE company_id=p_company_id AND item_id=v_item.id AND variant_id=v_variant_id
              AND quantity_remaining>0 ORDER BY received_at,id FOR UPDATE
          LOOP
            EXIT WHEN v_left<=0;
            v_take:=LEAST(v_left,v_layer.quantity_remaining);
            v_unit_cost:=CASE WHEN v_cost_method='weighted_average' THEN v_average ELSE v_layer.unit_cost END;
            UPDATE public.stock_layers SET quantity_remaining=quantity_remaining-v_take,
              unit_cost=CASE WHEN v_cost_method='weighted_average' AND quantity_remaining-v_take>0
                THEN v_average ELSE unit_cost END
            WHERE id=v_layer.id AND company_id=p_company_id;
            INSERT INTO public.stock_consumptions(movement_id,layer_id,quantity,unit_cost,total_cost,company_id)
            VALUES(v_movement_id,v_layer.id,v_take,v_unit_cost,round(v_take*v_unit_cost,4),p_company_id);
            v_left:=v_left-v_take;
          END LOOP;
          IF v_left>0 THEN RAISE EXCEPTION 'Stock changed while processing purchase return' USING ERRCODE='40001'; END IF;
          IF v_cost_method='weighted_average' THEN
            UPDATE public.stock_layers SET unit_cost=v_average
            WHERE company_id=p_company_id AND item_id=v_item.id AND variant_id=v_variant_id
              AND quantity_remaining>0;
          END IF;
          UPDATE public.stock_movements SET total_cost=COALESCE((
            SELECT sum(total_cost) FROM public.stock_consumptions WHERE movement_id=v_movement_id
          ),0) WHERE id=v_movement_id AND company_id=p_company_id;
          UPDATE public.invoice_lines SET cost_amount=round(v_qty*v_source.unit_price,4)
          WHERE invoice_id=v_return_id AND source_line_id=v_source.id AND company_id=p_company_id;
        END IF;
      END IF;
    END IF;
  END LOOP;

  v_total:=v_subtotal-v_discount_total+v_tax_total;
  UPDATE public.invoices SET subtotal=v_subtotal,discount_total=v_discount_total,
    tax_total=v_tax_total,total=v_total,updated_at=now()
  WHERE id=v_return_id AND company_id=p_company_id;

  IF v_original.kind='sales' THEN
    v_journal_lines:=v_journal_lines||jsonb_build_array(
      jsonb_build_object('account_id',v_control_id,'debit',0,'credit',v_total,
        'contact_id',v_original.contact_id,'description','مرتجع '||v_number)
    );
    IF v_tax_total>0 THEN
      IF v_vat_id IS NULL THEN RAISE EXCEPTION 'VAT control account is missing' USING ERRCODE='23503'; END IF;
      v_journal_lines:=v_journal_lines||jsonb_build_array(
        jsonb_build_object('account_id',v_vat_id,'debit',v_tax_total,'credit',0,'description','ضريبة مرتجع بيع')
      );
    END IF;
  ELSE
    v_journal_lines:=v_journal_lines||jsonb_build_array(
      jsonb_build_object('account_id',v_control_id,'debit',v_total,'credit',0,
        'contact_id',v_original.contact_id,'description','مرتجع '||v_number)
    );
    IF v_tax_total>0 THEN
      IF v_vat_id IS NULL THEN RAISE EXCEPTION 'VAT control account is missing' USING ERRCODE='23503'; END IF;
      v_journal_lines:=v_journal_lines||jsonb_build_array(
        jsonb_build_object('account_id',v_vat_id,'debit',0,'credit',v_tax_total,'description','ضريبة مرتجع شراء')
      );
    END IF;
  END IF;

  v_journal:=private.post_journal_entry_core(
    p_company_id,COALESCE(NULLIF(p_payload->>'issue_date','')::date,CURRENT_DATE),
    'مرتجع '||v_original.number,v_journal_lines,'invoice-return-journal:'||v_return_id,
    'invoice',v_return_id,NULL,v_number
  );
  UPDATE public.invoices SET journal_entry_id=(v_journal->>'id')::integer
  WHERE id=v_return_id AND company_id=p_company_id;
  INSERT INTO public.audit_logs(action,entity_type,entity_id,summary,payload,user_id,company_id,created_at)
  VALUES('invoice.return','invoice',v_return_id,'إنشاء مرتجع '||v_number,
    jsonb_build_object('source_invoice_id',v_original.id,'kind',v_original.kind,
      'total',v_total,'journal_entry_id',(v_journal->>'id')::integer,'line_count',v_line_count)::text,
    v_profile_id,p_company_id,now());

  v_response:=jsonb_build_object('id',v_return_id,'number',v_number,'reference',COALESCE(NULLIF(p_payload->>'reference',''),v_original.number),
    'kind',CASE WHEN v_original.kind='sales' THEN 'sales_return' ELSE 'purchase_return' END,
    'status','issued','return_of_id',v_original.id,'total',v_total,
    'journal_entry_id',(v_journal->>'id')::integer,'line_count',v_line_count);
  UPDATE public.idempotency_keys SET response_status=201,response_body=v_response::text
  WHERE company_id=p_company_id AND key=v_key;
  RETURN v_response;
END
$function$
;

NOTIFY pgrst, 'reload schema';
