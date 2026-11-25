-- Colour and size stay optional for manual stock movements.
--
-- An item that carries no colour/size has no active item_variants rows, and the
-- movement RPC used to reject it ("Select a valid colour/size variant"). The
-- variant is now resolved to NULL for such items, and every ledger comparison
-- uses IS NOT DISTINCT FROM so NULL matches the rows it wrote.
-- Manual stock receipts, issues, transfers and physical-count adjustments.
-- All stock-layer, movement and journal writes are atomic and tenant-scoped.
CREATE OR REPLACE FUNCTION public.record_manual_stock_movement(
  p_company_id integer,
  p_payload jsonb
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_profile integer;
  v_item public.items%ROWTYPE;
  v_kind text := COALESCE(p_payload->>'kind','');
  v_source_wh integer := NULLIF(p_payload->>'warehouse_id','')::integer;
  v_target_wh integer := NULLIF(p_payload->>'to_warehouse_id','')::integer;
  v_variant integer := NULLIF(p_payload->>'variant_id','')::integer;
  v_variant_count integer;
  v_qty numeric(18,4);
  v_delta numeric(18,4);
  v_unit numeric(18,6);
  v_cost numeric(18,4) := 0;
  v_date date := COALESCE(NULLIF(p_payload->>'movement_date','')::date,CURRENT_DATE);
  v_key text := COALESCE(p_payload->>'idempotency_key','');
  v_reference text := COALESCE(p_payload->>'reference','');
  v_notes text := COALESCE(p_payload->>'notes','');
  v_method text := 'fifo';
  v_total_qty numeric(18,4) := 0;
  v_total_value numeric(18,4) := 0;
  v_average numeric(18,6);
  v_available numeric(18,4) := 0;
  v_left numeric(18,4);
  v_take numeric(18,4);
  v_layer record;
  v_movement_id integer;
  v_in_movement_id integer;
  v_out_movement_id integer;
  v_inventory integer;
  v_contra integer;
  v_contra_code text;
  v_journal jsonb;
  v_lines jsonb;
  v_response jsonb;
  v_status integer;
  v_body text;
  v_counted numeric(18,4);
  v_in_kind text;
  v_out_kind text;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Authentication required' USING ERRCODE='42501';
  END IF;
  v_profile := private.current_profile_id();
  IF v_profile IS NULL OR NOT private.has_permission(p_company_id,'stock:manage') THEN
    RAISE EXCEPTION 'Inventory management permission required' USING ERRCODE='42501';
  END IF;
  IF v_kind NOT IN ('receipt','issue','transfer','count') THEN
    RAISE EXCEPTION 'Unsupported manual stock movement type' USING ERRCODE='22023';
  END IF;
  IF length(v_key)<8 OR length(v_key)>80 THEN
    RAISE EXCEPTION 'A stable stock movement idempotency key is required' USING ERRCODE='22023';
  END IF;

  INSERT INTO public.idempotency_keys(key,endpoint,response_status,response_body,created_at,company_id)
  VALUES(v_key,'inventory.manual',0,'',now(),p_company_id)
  ON CONFLICT(company_id,key) DO NOTHING;
  SELECT response_status,response_body INTO v_status,v_body
  FROM public.idempotency_keys
  WHERE company_id=p_company_id AND key=v_key FOR UPDATE;
  IF EXISTS(
    SELECT 1 FROM public.idempotency_keys
    WHERE company_id=p_company_id AND key=v_key AND endpoint<>'inventory.manual'
  ) THEN
    RAISE EXCEPTION 'Idempotency key is already reserved by another operation' USING ERRCODE='23505';
  END IF;
  IF v_status>0 THEN RETURN v_body::jsonb; END IF;

  SELECT * INTO v_item FROM public.items
  WHERE id=NULLIF(p_payload->>'item_id','')::integer
    AND company_id=p_company_id AND is_active AND track_inventory
  FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Stock item is invalid or inactive' USING ERRCODE='23503'; END IF;

  IF v_variant IS NULL THEN
    SELECT min(id),count(*) INTO v_variant,v_variant_count
    FROM public.item_variants
    WHERE item_id=v_item.id AND company_id=p_company_id AND is_active;
    -- Zero variants means the item has no colour or size at all, so the
    -- movement is posted without one. Only a genuine choice is an error.
    IF v_variant_count>1 THEN
      RAISE EXCEPTION 'Select a colour/size variant' USING ERRCODE='22023';
    END IF;
  END IF;
  IF v_variant IS NOT NULL AND NOT EXISTS(
    SELECT 1 FROM public.item_variants
    WHERE id=v_variant AND item_id=v_item.id AND company_id=p_company_id AND is_active
  ) THEN RAISE EXCEPTION 'Variant does not belong to the selected item' USING ERRCODE='23503'; END IF;

  IF v_source_wh IS NULL OR NOT EXISTS(
    SELECT 1 FROM public.warehouses
    WHERE id=v_source_wh AND company_id=p_company_id AND is_active AND NOT is_group AND code<>'DMG'
  ) THEN RAISE EXCEPTION 'Select an active leaf source warehouse' USING ERRCODE='22023'; END IF;
  IF v_kind='transfer' THEN
    IF v_target_wh IS NULL OR v_target_wh=v_source_wh OR NOT EXISTS(
      SELECT 1 FROM public.warehouses
      WHERE id=v_target_wh AND company_id=p_company_id AND is_active AND NOT is_group AND code<>'DMG'
    ) THEN RAISE EXCEPTION 'Select a different active destination warehouse' USING ERRCODE='22023'; END IF;
  END IF;

  SELECT COALESCE(sum(quantity),0) INTO v_available
  FROM public.stock_movements
  WHERE company_id=p_company_id AND item_id=v_item.id
    AND variant_id IS NOT DISTINCT FROM v_variant AND warehouse_id=v_source_wh;

  SELECT COALESCE(sum(quantity_remaining),0),
         COALESCE(sum(quantity_remaining*unit_cost),0)
  INTO v_total_qty,v_total_value
  FROM public.stock_layers
  WHERE company_id=p_company_id AND item_id=v_item.id
    AND variant_id IS NOT DISTINCT FROM v_variant AND quantity_remaining>0
    AND (warehouse_id=v_source_wh OR warehouse_id IS NULL);
  IF v_total_qty<0 OR v_available<0 THEN
    RAISE EXCEPTION 'Stock ledger is inconsistent; reconcile before posting' USING ERRCODE='23514';
  END IF;

  SELECT value INTO v_method FROM public.company_settings
  WHERE company_id=p_company_id AND key='costing_method';
  v_method:=COALESCE(v_method,'fifo');
  IF v_method NOT IN ('fifo','weighted_average') THEN v_method:='fifo'; END IF;
  IF v_total_qty>0 THEN v_average:=v_total_value/v_total_qty; END IF;

  IF v_kind='count' THEN
    v_counted:=COALESCE(NULLIF(p_payload->>'counted_quantity','')::numeric, -1);
    IF v_counted<0 THEN RAISE EXCEPTION 'Counted quantity cannot be negative' USING ERRCODE='22023'; END IF;
    v_delta:=v_counted-v_available;
    IF v_delta=0 THEN
      v_response:=jsonb_build_object('id',NULL,'kind','count','quantity_delta',0,'total_cost',0,'message','No difference');
      UPDATE public.idempotency_keys SET response_status=200,response_body=v_response::text
      WHERE company_id=p_company_id AND key=v_key;
      RETURN v_response;
    END IF;
    v_qty:=abs(v_delta);
    IF v_delta>0 THEN v_kind:='receipt'; ELSE v_kind:='issue'; END IF;
    v_notes:=concat_ws(' — ','تسوية جرد',NULLIF(v_notes,''));
  ELSE
    v_qty:=COALESCE(NULLIF(p_payload->>'quantity','')::numeric,0);
  END IF;
  IF v_qty<=0 THEN RAISE EXCEPTION 'Quantity must be greater than zero' USING ERRCODE='22023'; END IF;

  IF v_kind IN ('receipt') THEN
    v_unit:=COALESCE(
      NULLIF(p_payload->>'unit_cost','')::numeric,
      (SELECT sl.unit_cost FROM public.stock_layers sl
       WHERE sl.company_id=p_company_id AND sl.item_id=v_item.id AND sl.variant_id IS NOT DISTINCT FROM v_variant
       ORDER BY sl.received_at DESC,sl.id DESC LIMIT 1),
      v_item.purchase_price
    );
    IF v_unit<0 THEN RAISE EXCEPTION 'Unit cost cannot be negative' USING ERRCODE='22023'; END IF;
    v_cost:=round(v_qty*v_unit,4);
    v_in_kind:=CASE WHEN p_payload->>'kind'='count' THEN 'adjustment_in' ELSE 'receipt' END;
    INSERT INTO public.stock_movements(
      movement_date,kind,item_id,variant_id,warehouse_id,quantity,unit_cost,total_cost,
      source_type,source_id,reference,notes,created_by_id,created_at,company_id
    ) VALUES(v_date,v_in_kind,v_item.id,v_variant,v_source_wh,v_qty,v_unit,v_cost,
      CASE WHEN v_in_kind='adjustment_in' THEN 'stock_count' ELSE 'manual' END,
      NULL,v_reference,v_notes,v_profile,now(),p_company_id)
    RETURNING id INTO v_movement_id;
    INSERT INTO public.stock_layers(
      item_id,variant_id,received_at,quantity_received,quantity_remaining,unit_cost,
      warehouse_id,movement_id,source_type,source_id,created_at,company_id
    ) VALUES(v_item.id,v_variant,v_date,v_qty,v_qty,v_unit,v_source_wh,v_movement_id,
      CASE WHEN v_in_kind='adjustment_in' THEN 'stock_count' ELSE 'manual' END,
      NULL,now(),p_company_id);
    IF v_cost>0 THEN
      SELECT id INTO v_inventory FROM public.accounts
      WHERE company_id=p_company_id AND code='1200' AND is_active AND NOT is_group;
      v_contra:=NULLIF(p_payload->>'contra_account_id','')::integer;
      IF v_contra IS NULL THEN
        v_contra_code:=CASE WHEN p_payload->>'kind'='count' THEN '5600' ELSE '3100' END;
        SELECT id INTO v_contra FROM public.accounts
        WHERE company_id=p_company_id AND code=v_contra_code AND is_active AND NOT is_group;
      END IF;
      IF v_inventory IS NULL OR v_contra IS NULL OR v_contra=v_inventory THEN
        RAISE EXCEPTION 'Inventory and valid counterpart accounts are required to value this receipt' USING ERRCODE='23503';
      END IF;
      v_lines:=jsonb_build_array(
        jsonb_build_object('account_id',v_inventory,'debit',v_cost,'credit',0,'description',v_notes),
        jsonb_build_object('account_id',v_contra,'debit',0,'credit',v_cost,'description',v_notes)
      );
      v_journal:=private.post_journal_entry_core(
        p_company_id,v_date,'إضافة مخزون: '||v_item.name_ar,v_lines,
        'stock-journal:'||md5(v_key),'manual',v_movement_id,NULL,v_reference
      );
    END IF;
  ELSE
    IF v_available<v_qty THEN
      RAISE EXCEPTION 'Insufficient quantity in source warehouse: available %, requested %',v_available,v_qty USING ERRCODE='23514';
    END IF;
    IF v_total_qty<v_qty THEN
      RAISE EXCEPTION 'Insufficient FIFO layers in the source warehouse' USING ERRCODE='23514';
    END IF;
    v_left:=v_qty;
    v_cost:=0;
    INSERT INTO public.stock_movements(
      movement_date,kind,item_id,variant_id,warehouse_id,quantity,unit_cost,total_cost,
      source_type,source_id,reference,notes,created_by_id,created_at,company_id
    ) VALUES(v_date,
      CASE WHEN p_payload->>'kind'='transfer' THEN 'transfer_out'
           WHEN p_payload->>'kind'='count' THEN 'adjustment_out' ELSE 'issue' END,
      v_item.id,v_variant,v_source_wh,-v_qty,0,0,
      CASE WHEN p_payload->>'kind'='transfer' THEN 'transfer'
           WHEN p_payload->>'kind'='count' THEN 'stock_count' ELSE 'manual' END,
      NULL,v_reference,v_notes,v_profile,now(),p_company_id)
    RETURNING id INTO v_out_movement_id;

    FOR v_layer IN
      SELECT id,quantity_remaining,unit_cost
      FROM public.stock_layers
      WHERE company_id=p_company_id AND item_id=v_item.id
        AND variant_id IS NOT DISTINCT FROM v_variant AND quantity_remaining>0
        AND (warehouse_id=v_source_wh OR warehouse_id IS NULL)
      ORDER BY received_at,id FOR UPDATE
    LOOP
      EXIT WHEN v_left<=0;
      v_take:=LEAST(v_left,v_layer.quantity_remaining);
      v_unit:=CASE WHEN v_method='weighted_average' THEN COALESCE(v_average,v_layer.unit_cost) ELSE v_layer.unit_cost END;
      UPDATE public.stock_layers SET quantity_remaining=quantity_remaining-v_take,
        unit_cost=CASE WHEN v_method='weighted_average' THEN COALESCE(v_average,unit_cost) ELSE unit_cost END
      WHERE id=v_layer.id AND company_id=p_company_id;
      INSERT INTO public.stock_consumptions(movement_id,layer_id,quantity,unit_cost,total_cost,company_id)
      VALUES(v_out_movement_id,v_layer.id,v_take,v_unit,round(v_take*v_unit,4),p_company_id);
      v_cost:=v_cost+v_take*v_unit;
      v_left:=v_left-v_take;
    END LOOP;
    IF v_left>0 THEN RAISE EXCEPTION 'Stock changed while the movement was being posted' USING ERRCODE='40001'; END IF;
    IF v_method='weighted_average' THEN
      UPDATE public.stock_layers SET unit_cost=v_average
      WHERE company_id=p_company_id AND item_id=v_item.id AND variant_id IS NOT DISTINCT FROM v_variant
        AND quantity_remaining>0 AND (warehouse_id=v_source_wh OR warehouse_id IS NULL);
    END IF;
    v_cost:=round(v_cost,4);
    v_unit:=CASE WHEN v_qty>0 THEN v_cost/v_qty ELSE 0 END;
    UPDATE public.stock_movements SET unit_cost=v_unit,total_cost=v_cost
    WHERE id=v_out_movement_id AND company_id=p_company_id;
    v_movement_id:=v_out_movement_id;

    IF p_payload->>'kind'='transfer' THEN
      INSERT INTO public.stock_movements(
        movement_date,kind,item_id,variant_id,warehouse_id,quantity,unit_cost,total_cost,
        source_type,source_id,reference,notes,created_by_id,created_at,company_id
      ) VALUES(v_date,'transfer_in',v_item.id,v_variant,v_target_wh,v_qty,v_unit,v_cost,
        'transfer',v_out_movement_id,v_reference,v_notes,v_profile,now(),p_company_id)
      RETURNING id INTO v_in_movement_id;
      INSERT INTO public.stock_layers(
        item_id,variant_id,received_at,quantity_received,quantity_remaining,unit_cost,
        warehouse_id,movement_id,source_type,source_id,created_at,company_id
      ) VALUES(v_item.id,v_variant,v_date,v_qty,v_qty,v_unit,v_target_wh,v_in_movement_id,
        'transfer',v_out_movement_id,now(),p_company_id);
    ELSE
      SELECT id INTO v_inventory FROM public.accounts
      WHERE company_id=p_company_id AND code='1200' AND is_active AND NOT is_group;
      v_contra:=NULLIF(p_payload->>'contra_account_id','')::integer;
      IF v_contra IS NULL THEN
        v_contra_code:='5600';
        SELECT id INTO v_contra FROM public.accounts
        WHERE company_id=p_company_id AND code=v_contra_code AND is_active AND NOT is_group;
      END IF;
      IF v_cost>0 AND (v_inventory IS NULL OR v_contra IS NULL OR v_contra=v_inventory) THEN
        RAISE EXCEPTION 'Inventory and shrinkage/counterpart accounts are required to value this issue' USING ERRCODE='23503';
      END IF;
      IF v_cost>0 THEN
        v_lines:=jsonb_build_array(
          jsonb_build_object('account_id',v_contra,'debit',v_cost,'credit',0,'description',v_notes),
          jsonb_build_object('account_id',v_inventory,'debit',0,'credit',v_cost,'description',v_notes)
        );
        v_journal:=private.post_journal_entry_core(
          p_company_id,v_date,'صرف مخزون: '||v_item.name_ar,v_lines,
          'stock-journal:'||md5(v_key),'manual',v_movement_id,NULL,v_reference
        );
      END IF;
    END IF;
  END IF;

  v_response:=jsonb_build_object(
    'id',v_movement_id,'out_movement_id',v_out_movement_id,
    'in_movement_id',v_in_movement_id,'item_id',v_item.id,'variant_id',v_variant,
    'warehouse_id',v_source_wh,'to_warehouse_id',v_target_wh,
    'kind',p_payload->>'kind','quantity',v_qty,'total_cost',v_cost,
    'unit_cost',CASE WHEN v_qty>0 THEN round(v_cost/v_qty,6) ELSE 0 END,
    'journal_entry_id',NULLIF(v_journal->>'id','')::integer
  );
  INSERT INTO public.audit_logs(action,entity_type,entity_id,summary,payload,user_id,company_id,created_at)
  VALUES('inventory.manual_movement','stock_movement',v_movement_id,
    'حركة مخزون يدوية: '||v_kind,
    jsonb_build_object('request',p_payload,'result',v_response)::text,v_profile,p_company_id,now());
  UPDATE public.idempotency_keys SET response_status=201,response_body=v_response::text
  WHERE company_id=p_company_id AND key=v_key;
  RETURN v_response;
END
$$;

REVOKE ALL ON FUNCTION public.record_manual_stock_movement(integer,jsonb) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.record_manual_stock_movement(integer,jsonb) TO authenticated;
