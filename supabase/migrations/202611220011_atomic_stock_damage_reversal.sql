
ALTER TABLE public.stock_damage_events
  ADD COLUMN reversed_at timestamptz,
  ADD COLUMN reversal_journal_id integer REFERENCES public.journal_entries(id);

CREATE OR REPLACE FUNCTION public.reverse_inventory_damage(p_company_id integer,p_event_id integer)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=''
AS $$
DECLARE
  v_profile integer;
  v_event public.stock_damage_events%ROWTYPE;
  v_source_movement integer;
  v_damaged_movement integer;
  v_reverse_out integer;
  v_reverse_in integer;
  v_damage_layer integer;
  v_layer record;
  v_remaining numeric(18,4);
  v_cost numeric(18,4):=0;
  v_unit numeric(18,6);
  v_original_journal integer;
  v_lines jsonb;
  v_journal jsonb;
  v_key text;
  v_status integer;
  v_body text;
  v_response jsonb;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Authentication required' USING ERRCODE='42501'; END IF;
  v_profile:=private.current_profile_id();
  IF v_profile IS NULL OR NOT private.has_permission(p_company_id,'inventory:manage') THEN
    RAISE EXCEPTION 'Inventory management permission required' USING ERRCODE='42501';
  END IF;
  SELECT * INTO v_event FROM public.stock_damage_events
  WHERE id=p_event_id AND company_id=p_company_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Damage event not found' USING ERRCODE='P0002'; END IF;
  IF v_event.reversed_at IS NOT NULL THEN
    RETURN jsonb_build_object('id',v_event.id,'status','reversed','already_reversed',true);
  END IF;

  v_key:='stock-damage-reversal:'||v_event.id;
  INSERT INTO public.idempotency_keys(key,endpoint,response_status,response_body,created_at,company_id)
  VALUES(v_key,'inventory.damage.reverse',0,'',now(),p_company_id)
  ON CONFLICT(company_id,key) DO NOTHING;
  SELECT response_status,response_body INTO v_status,v_body FROM public.idempotency_keys
  WHERE company_id=p_company_id AND key=v_key FOR UPDATE;
  IF EXISTS(SELECT 1 FROM public.idempotency_keys
    WHERE company_id=p_company_id AND key=v_key AND endpoint<>'inventory.damage.reverse') THEN
    RAISE EXCEPTION 'Damage reversal key is already reserved by another operation' USING ERRCODE='23505';
  END IF;
  IF v_status>0 THEN RETURN v_body::jsonb; END IF;

  SELECT id INTO v_source_movement FROM public.stock_movements
  WHERE company_id=p_company_id AND source_type='damage' AND source_id=v_event.id AND kind='damage'
  ORDER BY id LIMIT 1;
  SELECT id INTO v_damaged_movement FROM public.stock_movements
  WHERE company_id=p_company_id AND source_type='damage' AND source_id=v_event.id AND kind='adjustment_in'
  ORDER BY id LIMIT 1;
  IF v_source_movement IS NULL OR v_damaged_movement IS NULL THEN
    RAISE EXCEPTION 'Damage stock movements are incomplete' USING ERRCODE='55000';
  END IF;
  SELECT id,quantity_remaining INTO v_damage_layer,v_remaining
  FROM public.stock_layers
  WHERE company_id=p_company_id AND movement_id=v_damaged_movement
    AND item_id=v_event.item_id AND variant_id=v_event.variant_id
  FOR UPDATE;
  IF v_damage_layer IS NULL OR v_remaining<v_event.quantity THEN
    RAISE EXCEPTION 'Damaged stock has already been consumed or moved; it cannot be reversed automatically' USING ERRCODE='23514';
  END IF;

  INSERT INTO public.stock_movements(movement_date,kind,item_id,variant_id,warehouse_id,quantity,
    unit_cost,total_cost,source_type,source_id,reference,notes,created_by_id,created_at,company_id)
  VALUES(CURRENT_DATE,'transfer_out',v_event.item_id,v_event.variant_id,v_event.damaged_warehouse_id,
    -v_event.quantity,0,0,'damage_reversal',v_event.id,'DMG-REV-'||v_event.id,
    'عكس تحويل الهالك',v_profile,now(),p_company_id)
  RETURNING id INTO v_reverse_out;

  v_remaining:=v_event.quantity;
  FOR v_layer IN
    SELECT sc.quantity,sc.unit_cost,sc.total_cost,source_layer.source_type,source_layer.source_id
    FROM public.stock_consumptions sc
    JOIN public.stock_layers source_layer ON source_layer.id=sc.layer_id
    WHERE sc.movement_id=v_source_movement AND sc.company_id=p_company_id
    ORDER BY sc.id
  LOOP
    UPDATE public.stock_layers SET quantity_remaining=quantity_remaining-v_layer.quantity
    WHERE id=v_damage_layer AND company_id=p_company_id
      AND quantity_remaining>=v_layer.quantity;
    IF NOT FOUND THEN RAISE EXCEPTION 'Damaged stock layer changed during reversal' USING ERRCODE='40001'; END IF;
    INSERT INTO public.stock_consumptions(movement_id,layer_id,quantity,unit_cost,total_cost,company_id)
    VALUES(v_reverse_out,v_damage_layer,v_layer.quantity,v_layer.unit_cost,v_layer.total_cost,p_company_id);
    v_cost:=v_cost+v_layer.total_cost;
    v_remaining:=v_remaining-v_layer.quantity;
  END LOOP;
  IF v_remaining>0 THEN RAISE EXCEPTION 'Original damage cost layers are incomplete' USING ERRCODE='55000'; END IF;
  v_cost:=round(v_cost,4);
  v_unit:=v_cost/v_event.quantity;
  UPDATE public.stock_movements SET unit_cost=v_unit,total_cost=v_cost
  WHERE id=v_reverse_out AND company_id=p_company_id;

  INSERT INTO public.stock_movements(movement_date,kind,item_id,variant_id,warehouse_id,quantity,
    unit_cost,total_cost,source_type,source_id,reference,notes,created_by_id,created_at,company_id)
  VALUES(CURRENT_DATE,'transfer_in',v_event.item_id,v_event.variant_id,v_event.source_warehouse_id,
    v_event.quantity,v_unit,v_cost,'damage_reversal',v_event.id,'DMG-REV-'||v_event.id,
    'إعادة المخزون من الهالك',v_profile,now(),p_company_id)
  RETURNING id INTO v_reverse_in;

  FOR v_layer IN
    SELECT sc.quantity,sc.unit_cost,source_layer.source_type,source_layer.source_id
    FROM public.stock_consumptions sc
    JOIN public.stock_layers source_layer ON source_layer.id=sc.layer_id
    WHERE sc.movement_id=v_source_movement AND sc.company_id=p_company_id
    ORDER BY sc.id
  LOOP
    INSERT INTO public.stock_layers(item_id,variant_id,received_at,quantity_received,quantity_remaining,
      unit_cost,warehouse_id,movement_id,source_type,source_id,created_at,company_id)
    VALUES(v_event.item_id,v_event.variant_id,CURRENT_DATE,v_layer.quantity,v_layer.quantity,
      v_layer.unit_cost,v_event.source_warehouse_id,v_reverse_in,
      v_layer.source_type,v_layer.source_id,now(),p_company_id);
  END LOOP;

  SELECT id INTO v_original_journal FROM public.journal_entries
  WHERE company_id=p_company_id AND source_type='stock_damage' AND source_id=v_event.id
  ORDER BY id LIMIT 1;
  IF v_original_journal IS NOT NULL THEN
    SELECT jsonb_agg(jsonb_build_object(
      'account_id',account_id,'debit',credit,'credit',debit,
      'contact_id',contact_id,'description','عكس: '||COALESCE(description,'')
    )) INTO v_lines FROM public.journal_lines
    WHERE entry_id=v_original_journal AND company_id=p_company_id;
    v_journal:=private.post_journal_entry_core(
      p_company_id,CURRENT_DATE,'عكس تحويل مخزون تالف DMG-'||v_event.id,
      v_lines,'stock-damage-reversal-journal:'||v_event.id,
      'reversal',v_event.id,v_original_journal,'DMG-REV-'||v_event.id
    );
  END IF;

  UPDATE public.stock_damage_events SET reversed_at=now(),
    reversal_journal_id=(v_journal->>'id')::integer
  WHERE id=v_event.id AND company_id=p_company_id;
  INSERT INTO public.audit_logs(action,entity_type,entity_id,summary,payload,user_id,company_id,created_at)
  VALUES('inventory.damage.reverse','stock_damage',v_event.id,'عكس تحويل الهالك',
    jsonb_build_object('quantity',v_event.quantity,'cost',v_cost,
      'reversal_journal_id',(v_journal->>'id')::integer)::text,v_profile,p_company_id,now());
  v_response:=jsonb_build_object('id',v_event.id,'status','reversed',
    'source_movement_id',v_reverse_in,'damaged_movement_id',v_reverse_out,'total_cost',v_cost);
  UPDATE public.idempotency_keys SET response_status=201,response_body=v_response::text
  WHERE company_id=p_company_id AND key=v_key;
  RETURN v_response;
END $$;
REVOKE ALL ON FUNCTION public.reverse_inventory_damage(integer,integer) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.reverse_inventory_damage(integer,integer) TO authenticated;
