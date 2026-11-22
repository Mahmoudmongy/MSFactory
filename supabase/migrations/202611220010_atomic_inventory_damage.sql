-- Atomic damaged-stock write-off.
-- Moves quantity from the selected warehouse to the dedicated DMG warehouse,
-- consumes the company's valuation layers, and posts the inventory-loss journal
-- in one transaction. Retrying the same key returns the original response.

CREATE OR REPLACE FUNCTION public.record_inventory_damage(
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
  v_item_id integer;
  v_variant_id integer;
  v_warehouse_id integer;
  v_damaged_warehouse_id integer;
  v_quantity numeric(18,4);
  v_date date;
  v_reason text;
  v_key text;
  v_reference text;
  v_status integer;
  v_body text;
  v_item public.items%ROWTYPE;
  v_layer record;
  v_available numeric(18,4);
  v_total_qty numeric(18,4);
  v_total_value numeric(18,4);
  v_average numeric(18,6);
  v_method text := 'fifo';
  v_remaining numeric(18,4);
  v_take numeric(18,4);
  v_unit_cost numeric(18,6);
  v_cost numeric(18,4) := 0;
  v_out_id integer;
  v_in_id integer;
  v_loss_account integer;
  v_inventory_account integer;
  v_journal jsonb;
  v_response jsonb;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Authentication required' USING ERRCODE='42501';
  END IF;
  v_profile_id := private.current_profile_id();
  IF v_profile_id IS NULL OR NOT private.has_permission(p_company_id,'stock:manage') THEN
    RAISE EXCEPTION 'Stock management permission required' USING ERRCODE='42501';
  END IF;

  v_item_id := NULLIF(p_payload->>'item_id','')::integer;
  v_variant_id := NULLIF(p_payload->>'variant_id','')::integer;
  v_warehouse_id := NULLIF(p_payload->>'warehouse_id','')::integer;
  v_quantity := NULLIF(p_payload->>'quantity','')::numeric;
  v_date := NULLIF(p_payload->>'movement_date','')::date;
  v_reason := left(COALESCE(p_payload->>'reason',''),500);
  v_key := COALESCE(p_payload->>'idempotency_key','');
  IF length(v_key)<8 OR length(v_key)>80 THEN
    RAISE EXCEPTION 'A stable idempotency key of 8 to 80 characters is required' USING ERRCODE='22023';
  END IF;
  IF v_item_id IS NULL OR v_warehouse_id IS NULL OR v_date IS NULL
     OR v_quantity IS NULL OR v_quantity<=0 OR v_quantity>999999999999 THEN
    RAISE EXCEPTION 'Item, source warehouse, date and positive quantity are required' USING ERRCODE='22023';
  END IF;

  INSERT INTO public.idempotency_keys(key,endpoint,response_status,response_body,created_at,company_id)
  VALUES(v_key,'inventory.damage',0,'',now(),p_company_id)
  ON CONFLICT(company_id,key) DO NOTHING;
  SELECT response_status,response_body INTO v_status,v_body
  FROM public.idempotency_keys
  WHERE company_id=p_company_id AND key=v_key
  FOR UPDATE;
  IF EXISTS(SELECT 1 FROM public.idempotency_keys
    WHERE company_id=p_company_id AND key=v_key AND endpoint<>'inventory.damage') THEN
    RAISE EXCEPTION 'Idempotency key is already reserved by another operation' USING ERRCODE='23505';
  END IF;
  IF v_status>0 THEN RETURN v_body::jsonb; END IF;

  SELECT * INTO v_item FROM public.items
  WHERE id=v_item_id AND company_id=p_company_id AND is_active AND track_inventory
  FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Inventory item is unavailable' USING ERRCODE='23503'; END IF;
  IF NOT EXISTS(SELECT 1 FROM public.warehouses
    WHERE id=v_warehouse_id AND company_id=p_company_id AND is_active AND NOT is_group) THEN
    RAISE EXCEPTION 'Source warehouse is invalid or is a group' USING ERRCODE='23503';
  END IF;
  IF v_variant_id IS NULL THEN
    SELECT min(id),count(*) INTO v_variant_id,v_available
    FROM public.item_variants
    WHERE item_id=v_item_id AND company_id=p_company_id AND is_active;
    IF v_available<>1 THEN
      RAISE EXCEPTION 'Select an active colour/size variant' USING ERRCODE='22023';
    END IF;
  END IF;
  IF NOT EXISTS(SELECT 1 FROM public.item_variants
    WHERE id=v_variant_id AND item_id=v_item_id AND company_id=p_company_id AND is_active) THEN
    RAISE EXCEPTION 'Item variant is invalid' USING ERRCODE='23503';
  END IF;

  -- Lock the source warehouse's movement history and reject negative stock.
  SELECT COALESCE(sum(quantity),0) INTO v_available
  FROM public.stock_movements
  WHERE company_id=p_company_id AND item_id=v_item_id
    AND variant_id=v_variant_id AND warehouse_id=v_warehouse_id;
  IF v_available<v_quantity THEN
    RAISE EXCEPTION 'Insufficient stock in selected warehouse: available %, requested %',
      v_available,v_quantity USING ERRCODE='23514';
  END IF;

  SELECT value INTO v_method FROM public.company_settings
  WHERE company_id=p_company_id AND key='costing_method';
  v_method := COALESCE(v_method,'fifo');
  IF v_method NOT IN ('fifo','weighted_average') THEN v_method := 'fifo'; END IF;

  SELECT COALESCE(sum(quantity_remaining),0),
         COALESCE(sum(quantity_remaining*unit_cost),0)
  INTO v_total_qty,v_total_value
  FROM public.stock_layers
  WHERE company_id=p_company_id AND item_id=v_item_id
    AND variant_id=v_variant_id AND quantity_remaining>0;
  IF v_total_qty<v_quantity THEN
    RAISE EXCEPTION 'Valuation layers do not cover the stock quantity' USING ERRCODE='23514';
  END IF;
  IF v_method='weighted_average' AND v_total_qty>0 THEN
    v_average := v_total_value/v_total_qty;
  END IF;

  SELECT id INTO v_damaged_warehouse_id
  FROM public.warehouses
  WHERE company_id=p_company_id AND code='DMG'
  FOR UPDATE;
  IF v_damaged_warehouse_id IS NULL THEN
    INSERT INTO public.warehouses(
      code,name,name_ar,parent_id,is_group,address,notes,is_active,company_id
    ) VALUES('DMG','Damaged goods','هالك المخزن',NULL,FALSE,'',
      'Dedicated warehouse for damaged inventory',TRUE,p_company_id)
    RETURNING id INTO v_damaged_warehouse_id;
  END IF;

  v_remaining := v_quantity;
  FOR v_layer IN
    SELECT * FROM public.stock_layers
    WHERE company_id=p_company_id AND item_id=v_item_id
      AND variant_id=v_variant_id AND quantity_remaining>0
    ORDER BY received_at,id
    FOR UPDATE
  LOOP
    EXIT WHEN v_remaining<=0;
    v_take := LEAST(v_remaining,v_layer.quantity_remaining);
    v_unit_cost := COALESCE(v_average,v_layer.unit_cost);
    UPDATE public.stock_layers
    SET quantity_remaining=quantity_remaining-v_take,
        unit_cost=CASE WHEN v_method='weighted_average' THEN v_average ELSE unit_cost END
    WHERE id=v_layer.id;
    v_cost := v_cost + round(v_take*v_unit_cost,4);
    v_remaining := v_remaining-v_take;
  END LOOP;
  IF v_remaining<>0 THEN
    RAISE EXCEPTION 'Stock layers changed while processing damage' USING ERRCODE='40001';
  END IF;
  IF v_method='weighted_average' THEN
    UPDATE public.stock_layers
    SET unit_cost=v_average
    WHERE company_id=p_company_id AND item_id=v_item_id
      AND variant_id=v_variant_id AND quantity_remaining>0;
  END IF;

  v_reference := left(COALESCE(NULLIF(p_payload->>'reference',''),
    private.next_number(p_company_id,'stock_damage','DMG',5)),60);
  INSERT INTO public.stock_movements(
    movement_date,kind,item_id,variant_id,warehouse_id,quantity,unit_cost,total_cost,
    source_type,source_id,reference,notes,created_by_id,created_at,company_id
  ) VALUES(v_date,'damage',v_item_id,v_variant_id,v_warehouse_id,-v_quantity,
    CASE WHEN v_quantity>0 THEN round(v_cost/v_quantity,6) ELSE 0 END,
    round(v_cost,4),'damage',NULL,v_reference,v_reason,v_profile_id,now(),p_company_id)
  RETURNING id INTO v_out_id;

  -- The valuation pool is company-wide, so the inbound damaged layer keeps
  -- exactly the cost removed from sellable stock.
  INSERT INTO public.stock_movements(
    movement_date,kind,item_id,variant_id,warehouse_id,quantity,unit_cost,total_cost,
    source_type,source_id,reference,notes,created_by_id,created_at,company_id
  ) VALUES(v_date,'adjustment_in',v_item_id,v_variant_id,v_damaged_warehouse_id,v_quantity,
    CASE WHEN v_quantity>0 THEN round(v_cost/v_quantity,6) ELSE 0 END,
    round(v_cost,4),'damage',v_out_id,v_reference,v_reason,v_profile_id,now(),p_company_id)
  RETURNING id INTO v_in_id;

  INSERT INTO public.stock_layers(
    item_id,variant_id,received_at,quantity_received,quantity_remaining,unit_cost,
    warehouse_id,movement_id,source_type,source_id,created_at,company_id
  ) VALUES(v_item_id,v_variant_id,v_date,v_quantity,v_quantity,
    CASE WHEN v_quantity>0 THEN round(v_cost/v_quantity,6) ELSE 0 END,
    v_damaged_warehouse_id,v_in_id,'damage',v_out_id,now(),p_company_id);

  SELECT id INTO v_loss_account FROM public.accounts
  WHERE company_id=p_company_id AND code='5600' AND is_active AND NOT is_group;
  SELECT id INTO v_inventory_account FROM public.accounts
  WHERE company_id=p_company_id AND code='1200' AND is_active AND NOT is_group;
  IF v_loss_account IS NULL OR v_inventory_account IS NULL THEN
    RAISE EXCEPTION 'Inventory loss or inventory control account is missing' USING ERRCODE='23503';
  END IF;

  IF round(v_cost,2)>0 THEN
    v_journal := private.post_journal_entry_core(
      p_company_id,v_date,'هالك مخزون: '||v_reason,
      jsonb_build_array(
        jsonb_build_object('account_id',v_loss_account,'debit',round(v_cost,2),'credit',0,
          'description','هالك مخزون: '||v_reason),
        jsonb_build_object('account_id',v_inventory_account,'debit',0,'credit',round(v_cost,2),
          'description','تحويل مخزون إلى هالك')
      ),
      'stock-damage-journal:'||v_key,'manual',v_out_id,NULL,v_reference
    );
  ELSE
    v_journal := NULL;
  END IF;

  INSERT INTO public.audit_logs(action,entity_type,entity_id,summary,payload,user_id,company_id,created_at)
  VALUES('inventory.damage','stock_movement',v_out_id,'تحويل بضاعة إلى مخزون الهالك',
    jsonb_build_object('inbound_movement_id',v_in_id,'item_id',v_item_id,
      'variant_id',v_variant_id,'source_warehouse_id',v_warehouse_id,
      'damaged_warehouse_id',v_damaged_warehouse_id,'quantity',v_quantity,
      'cost',round(v_cost,4),'reason',v_reason)::text,
    v_profile_id,p_company_id,now());

  v_response := jsonb_build_object('id',v_out_id,'inbound_movement_id',v_in_id,
    'damaged_warehouse_id',v_damaged_warehouse_id,'quantity',v_quantity,
    'cost',round(v_cost,4),'reference',v_reference,'journal_entry_id',v_journal->>'id');
  UPDATE public.idempotency_keys SET response_status=201,response_body=v_response::text
  WHERE company_id=p_company_id AND key=v_key;
  RETURN v_response;
END
$$;

REVOKE ALL ON FUNCTION public.record_inventory_damage(integer,jsonb) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.record_inventory_damage(integer,jsonb) TO authenticated;
