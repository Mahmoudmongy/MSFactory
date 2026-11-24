
CREATE TABLE public.stock_damage_events (
  id serial PRIMARY KEY,
  item_id integer NOT NULL REFERENCES public.items(id),
  variant_id integer NOT NULL REFERENCES public.item_variants(id),
  source_warehouse_id integer NOT NULL REFERENCES public.warehouses(id),
  damaged_warehouse_id integer NOT NULL REFERENCES public.warehouses(id),
  quantity numeric(18,4) NOT NULL CHECK(quantity>0),
  total_cost numeric(18,4) NOT NULL DEFAULT 0,
  movement_date date NOT NULL,
  reason text NOT NULL DEFAULT '',
  created_by_id integer REFERENCES public.profiles(id),
  company_id integer NOT NULL REFERENCES public.companies(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX ix_stock_damage_events_item_date ON public.stock_damage_events(item_id,movement_date);
ALTER TABLE public.stock_damage_events ENABLE ROW LEVEL SECURITY;
GRANT SELECT ON public.stock_damage_events TO authenticated;
CREATE POLICY stock_damage_events_read ON public.stock_damage_events
  FOR SELECT TO authenticated USING(private.has_permission(company_id,'stock:view'));
REVOKE ALL ON public.stock_damage_events FROM anon,authenticated;
GRANT SELECT ON public.stock_damage_events TO authenticated;
DROP TRIGGER IF EXISTS trg_stock_damage_events_company_immutable ON public.stock_damage_events;
CREATE TRIGGER trg_stock_damage_events_company_immutable
  BEFORE UPDATE OF company_id ON public.stock_damage_events
  FOR EACH ROW EXECUTE FUNCTION private.prevent_company_id_change();

CREATE OR REPLACE FUNCTION public.record_inventory_damage(p_company_id integer,p_payload jsonb)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=''
AS $$
DECLARE
  v_profile integer;
  v_item public.items%ROWTYPE;
  v_variant integer;
  v_variant_count integer;
  v_source_wh integer;
  v_damaged_wh integer;
  v_qty numeric(18,4);
  v_date date;
  v_reason text;
  v_key text;
  v_status integer;
  v_body text;
  v_event integer;
  v_out_movement integer;
  v_in_movement integer;
  v_available numeric(18,4);
  v_left numeric(18,4);
  v_take numeric(18,4);
  v_cost numeric(18,4):=0;
  v_unit numeric(18,6);
  v_method text := 'fifo';
  v_total_qty numeric(18,4) := 0;
  v_total_value numeric(18,4) := 0;
  v_average numeric(18,6);
  v_layer record;
  v_inventory integer;
  v_damaged integer;
  v_journal jsonb;
  v_lines jsonb;
  v_response jsonb;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Authentication required' USING ERRCODE='42501'; END IF;
  v_profile:=private.current_profile_id();
  IF v_profile IS NULL OR NOT private.has_permission(p_company_id,'stock:manage') THEN
    RAISE EXCEPTION 'Inventory management permission required' USING ERRCODE='42501';
  END IF;
  v_key:=COALESCE(p_payload->>'idempotency_key','');
  IF length(v_key)<8 OR length(v_key)>80 THEN RAISE EXCEPTION 'A stable damage idempotency key of 8 to 80 characters is required' USING ERRCODE='22023'; END IF;
  INSERT INTO public.idempotency_keys(key,endpoint,response_status,response_body,created_at,company_id)
  VALUES(v_key,'inventory.damage',0,'',now(),p_company_id)
  ON CONFLICT(company_id,key) DO NOTHING;
  SELECT response_status,response_body INTO v_status,v_body FROM public.idempotency_keys
  WHERE company_id=p_company_id AND key=v_key FOR UPDATE;
  IF EXISTS(SELECT 1 FROM public.idempotency_keys WHERE company_id=p_company_id AND key=v_key AND endpoint<>'inventory.damage') THEN
    RAISE EXCEPTION 'Idempotency key is already reserved by another operation' USING ERRCODE='23505';
  END IF;
  IF v_status>0 THEN RETURN v_body::jsonb; END IF;

  SELECT * INTO v_item FROM public.items
  WHERE id=NULLIF(p_payload->>'item_id','')::integer AND company_id=p_company_id AND is_active AND track_inventory
  FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Stock item is invalid' USING ERRCODE='23503'; END IF;
  v_variant:=NULLIF(p_payload->>'variant_id','')::integer;
  IF v_variant IS NULL THEN
    SELECT min(id),count(*) INTO v_variant,v_variant_count FROM public.item_variants
    WHERE item_id=v_item.id AND company_id=p_company_id AND is_active;
    IF v_variant_count<>1 THEN RAISE EXCEPTION 'Select a colour/size variant before recording damage' USING ERRCODE='22023'; END IF;
  END IF;
  IF NOT EXISTS(SELECT 1 FROM public.item_variants
    WHERE id=v_variant AND item_id=v_item.id AND company_id=p_company_id AND is_active) THEN
    RAISE EXCEPTION 'Damage variant does not belong to the item' USING ERRCODE='23503';
  END IF;
  v_source_wh:=NULLIF(p_payload->>'warehouse_id','')::integer;
  IF v_source_wh IS NULL OR NOT EXISTS(SELECT 1 FROM public.warehouses
    WHERE id=v_source_wh AND company_id=p_company_id AND is_active AND NOT is_group AND code<>'DMG') THEN
    RAISE EXCEPTION 'A valid source warehouse is required' USING ERRCODE='22023';
  END IF;
  v_qty:=COALESCE(NULLIF(p_payload->>'quantity','')::numeric,0);
  IF v_qty<=0 THEN RAISE EXCEPTION 'Damage quantity must be positive' USING ERRCODE='22023'; END IF;
  v_date:=COALESCE(NULLIF(p_payload->>'movement_date','')::date,CURRENT_DATE);
  v_reason:=COALESCE(p_payload->>'reason','');

  SELECT id INTO v_damaged_wh FROM public.warehouses
  WHERE company_id=p_company_id AND code='DMG' FOR UPDATE;
  IF v_damaged_wh IS NULL THEN
    INSERT INTO public.warehouses(code,name,name_ar,parent_id,is_group,kind,address,notes,is_active,company_id,created_at,updated_at)
    VALUES('DMG','Damaged stock','هالك المخزن',NULL,FALSE,'damaged','','مخزن مخصص للأصناف التالفة',TRUE,p_company_id,now(),now())
    RETURNING id INTO v_damaged_wh;
  ELSIF NOT EXISTS(SELECT 1 FROM public.warehouses WHERE id=v_damaged_wh AND is_active AND NOT is_group) THEN
    RAISE EXCEPTION 'The damaged warehouse is inactive or invalid' USING ERRCODE='55000';
  END IF;

  SELECT COALESCE(sum(quantity),0) INTO v_available FROM public.stock_movements
  WHERE company_id=p_company_id AND item_id=v_item.id AND variant_id=v_variant AND warehouse_id=v_source_wh;
  IF v_available<v_qty THEN
    RAISE EXCEPTION 'Insufficient stock for damage write-off: available %, requested %',v_available,v_qty USING ERRCODE='23514';
  END IF;
  SELECT COALESCE(sum(quantity_remaining),0),
         COALESCE(sum(quantity_remaining*unit_cost),0)
  INTO v_total_qty,v_total_value FROM public.stock_layers
  WHERE company_id=p_company_id AND item_id=v_item.id AND variant_id=v_variant AND quantity_remaining>0
    AND (warehouse_id=v_source_wh OR warehouse_id IS NULL);
  IF v_total_qty<v_qty THEN RAISE EXCEPTION 'Insufficient FIFO layers for damage write-off' USING ERRCODE='23514'; END IF;
  SELECT value INTO v_method FROM public.company_settings
  WHERE company_id=p_company_id AND key='costing_method';
  v_method:=COALESCE(v_method,'fifo');
  IF v_method NOT IN ('fifo','weighted_average') THEN v_method:='fifo'; END IF;
  IF v_method='weighted_average' AND v_total_qty>0 THEN
    v_average:=v_total_value/v_total_qty;
  END IF;

  INSERT INTO public.stock_damage_events(item_id,variant_id,source_warehouse_id,damaged_warehouse_id,
    quantity,total_cost,movement_date,reason,created_by_id,company_id)
  VALUES(v_item.id,v_variant,v_source_wh,v_damaged_wh,v_qty,0,v_date,v_reason,v_profile,p_company_id)
  RETURNING id INTO v_event;

  INSERT INTO public.stock_movements(movement_date,kind,item_id,variant_id,warehouse_id,quantity,
    unit_cost,total_cost,source_type,source_id,reference,notes,created_by_id,created_at,company_id)
  VALUES(v_date,'damage',v_item.id,v_variant,v_source_wh,-v_qty,0,0,'damage',v_event,
    'DMG-'||v_event,v_reason,v_profile,now(),p_company_id)
  RETURNING id INTO v_out_movement;

  v_left:=v_qty;
  FOR v_layer IN SELECT id,quantity_remaining,unit_cost FROM public.stock_layers
    WHERE company_id=p_company_id AND item_id=v_item.id AND variant_id=v_variant AND quantity_remaining>0
      AND (warehouse_id=v_source_wh OR warehouse_id IS NULL)
    ORDER BY received_at,id FOR UPDATE
  LOOP
    EXIT WHEN v_left<=0;
    v_take:=LEAST(v_left,v_layer.quantity_remaining);
    v_unit:=COALESCE(v_average,v_layer.unit_cost);
    UPDATE public.stock_layers SET quantity_remaining=quantity_remaining-v_take,
      unit_cost=CASE WHEN v_method='weighted_average' THEN v_average ELSE unit_cost END
    WHERE id=v_layer.id AND company_id=p_company_id;
    INSERT INTO public.stock_consumptions(movement_id,layer_id,quantity,unit_cost,total_cost,company_id)
    VALUES(v_out_movement,v_layer.id,v_take,v_unit,round(v_take*v_unit,4),p_company_id);
    v_cost:=v_cost+v_take*v_unit;
    v_left:=v_left-v_take;
  END LOOP;
  IF v_left>0 THEN RAISE EXCEPTION 'Stock changed during damage write-off' USING ERRCODE='40001'; END IF;
  IF v_method='weighted_average' THEN
    UPDATE public.stock_layers SET unit_cost=v_average
    WHERE company_id=p_company_id AND item_id=v_item.id AND variant_id=v_variant AND quantity_remaining>0
      AND (warehouse_id=v_source_wh OR warehouse_id IS NULL);
  END IF;
  v_cost:=round(v_cost,4);
  v_unit:=v_cost/v_qty;
  UPDATE public.stock_movements SET unit_cost=v_unit,total_cost=v_cost
  WHERE id=v_out_movement AND company_id=p_company_id;

  INSERT INTO public.stock_movements(movement_date,kind,item_id,variant_id,warehouse_id,quantity,
    unit_cost,total_cost,source_type,source_id,reference,notes,created_by_id,created_at,company_id)
  VALUES(v_date,'adjustment_in',v_item.id,v_variant,v_damaged_wh,v_qty,v_unit,v_cost,
    'damage',v_event,'DMG-'||v_event,v_reason,v_profile,now(),p_company_id)
  RETURNING id INTO v_in_movement;
  INSERT INTO public.stock_layers(item_id,variant_id,received_at,quantity_received,quantity_remaining,
    unit_cost,warehouse_id,movement_id,source_type,source_id,created_at,company_id)
  VALUES(v_item.id,v_variant,v_date,v_qty,v_qty,v_unit,v_damaged_wh,v_in_movement,
    'damage',v_event,now(),p_company_id);

  UPDATE public.stock_damage_events SET total_cost=v_cost WHERE id=v_event AND company_id=p_company_id;
  SELECT id INTO v_damaged FROM public.accounts
  WHERE company_id=p_company_id AND code='1210' AND is_active AND NOT is_group;
  SELECT id INTO v_inventory FROM public.accounts
  WHERE company_id=p_company_id AND code='1200' AND is_active AND NOT is_group;
  IF v_cost>0 THEN
    IF v_damaged IS NULL OR v_inventory IS NULL THEN RAISE EXCEPTION 'Damaged/inventory accounts are missing' USING ERRCODE='23503'; END IF;
    v_lines:=jsonb_build_array(
      jsonb_build_object('account_id',v_damaged,'debit',v_cost,'credit',0,'description','هالك مخزن: '||v_reason),
      jsonb_build_object('account_id',v_inventory,'debit',0,'credit',v_cost,'description','تحويل مخزون إلى هالك')
    );
    v_journal:=private.post_journal_entry_core(p_company_id,v_date,
      'تحويل مخزون إلى هالك '||v_item.code,v_lines,'stock-damage:'||v_event,
      'stock_damage',v_event,NULL,'DMG-'||v_event);
  END IF;
  INSERT INTO public.audit_logs(action,entity_type,entity_id,summary,payload,user_id,company_id,created_at)
  VALUES('inventory.damage','stock_damage',v_event,'تحويل صنف إلى مخزن الهالك',
    jsonb_build_object('item_id',v_item.id,'variant_id',v_variant,'quantity',v_qty,
      'cost',v_cost,'source_warehouse_id',v_source_wh,'damaged_warehouse_id',v_damaged_wh,
      'journal_entry_id',(v_journal->>'id')::integer)::text,v_profile,p_company_id,now());
  v_response:=jsonb_build_object('id',v_event,'source_movement_id',v_out_movement,
    'damaged_movement_id',v_in_movement,'item_id',v_item.id,'variant_id',v_variant,
    'quantity',v_qty,'total_cost',v_cost,'damaged_warehouse_id',v_damaged_wh);
  UPDATE public.idempotency_keys SET response_status=201,response_body=v_response::text
  WHERE company_id=p_company_id AND key=v_key;
  RETURN v_response;
END $$;
REVOKE ALL ON FUNCTION public.record_inventory_damage(integer,jsonb) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.record_inventory_damage(integer,jsonb) TO authenticated;


-- Allow stock-damage journal entries to retain a typed source reference.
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
AS $$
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
  IF p_source_type NOT IN ('manual','invoice','payment','production','opening','return','reversal','stock_damage') THEN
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
$$;