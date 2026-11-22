
-- Production orders need one output row per colour/size. The historical
-- work_orders.variant_id column remains for compatibility with single-variant
-- callers; new writes use work_order_outputs.
ALTER TABLE public.work_order_materials
  ADD COLUMN IF NOT EXISTS warehouse_id integer;
ALTER TABLE public.work_order_materials
  ADD CONSTRAINT fk_work_order_materials_warehouse_id
  FOREIGN KEY (warehouse_id) REFERENCES public.warehouses(id);

CREATE TABLE IF NOT EXISTS public.work_order_outputs (
  id serial PRIMARY KEY,
  work_order_id integer NOT NULL REFERENCES public.work_orders(id) ON DELETE CASCADE,
  item_id integer NOT NULL REFERENCES public.items(id),
  variant_id integer NOT NULL REFERENCES public.item_variants(id),
  warehouse_id integer NOT NULL REFERENCES public.warehouses(id),
  planned_quantity numeric(18,4) NOT NULL CHECK(planned_quantity>0),
  produced_quantity numeric(18,4) NOT NULL DEFAULT 0 CHECK(produced_quantity>=0),
  company_id integer NOT NULL REFERENCES public.companies(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(company_id,work_order_id,variant_id)
);
CREATE INDEX IF NOT EXISTS ix_work_order_outputs_order ON public.work_order_outputs(work_order_id);
CREATE INDEX IF NOT EXISTS ix_work_order_outputs_item ON public.work_order_outputs(item_id);
ALTER TABLE public.work_order_outputs ENABLE ROW LEVEL SECURITY;
GRANT SELECT ON public.work_order_outputs TO authenticated;
CREATE POLICY work_order_outputs_read ON public.work_order_outputs
  FOR SELECT TO authenticated USING(private.has_permission(company_id,'production:view'));
REVOKE ALL ON public.work_order_outputs FROM anon,authenticated;
GRANT SELECT ON public.work_order_outputs TO authenticated;
REVOKE ALL ON FUNCTION private.prevent_company_id_change() FROM PUBLIC,anon,authenticated;
DROP TRIGGER IF EXISTS trg_work_order_outputs_company_immutable ON public.work_order_outputs;
CREATE TRIGGER trg_work_order_outputs_company_immutable
  BEFORE UPDATE OF company_id ON public.work_order_outputs
  FOR EACH ROW EXECUTE FUNCTION private.prevent_company_id_change();

CREATE OR REPLACE FUNCTION public.create_work_order(p_company_id integer,p_payload jsonb)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=''
AS $$
DECLARE
  v_profile integer;
  v_key text;
  v_status integer;
  v_body text;
  v_item_id integer;
  v_wh integer;
  v_variant integer;
  v_qty numeric(18,4);
  v_total numeric(18,4):=0;
  v_order_id integer;
  v_number text;
  v_output jsonb;
  v_material jsonb;
  v_item public.items%ROWTYPE;
  v_response jsonb;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Authentication required' USING ERRCODE='42501'; END IF;
  v_profile:=private.current_profile_id();
  IF v_profile IS NULL OR NOT private.has_permission(p_company_id,'production:manage') THEN
    RAISE EXCEPTION 'Production management permission required' USING ERRCODE='42501';
  END IF;
  v_key:=COALESCE(p_payload->>'idempotency_key','');
  IF length(v_key)<8 OR length(v_key)>128 THEN RAISE EXCEPTION 'A stable idempotency key is required' USING ERRCODE='22023'; END IF;
  INSERT INTO public.idempotency_keys(key,endpoint,response_status,response_body,created_at,company_id)
  VALUES(v_key,'production.create',0,'',now(),p_company_id)
  ON CONFLICT(company_id,key) DO NOTHING;
  SELECT response_status,response_body INTO v_status,v_body FROM public.idempotency_keys
  WHERE company_id=p_company_id AND key=v_key FOR UPDATE;
  IF EXISTS(SELECT 1 FROM public.idempotency_keys WHERE company_id=p_company_id AND key=v_key AND endpoint<>'production.create') THEN
    RAISE EXCEPTION 'Idempotency key is already reserved by another operation' USING ERRCODE='23505';
  END IF;
  IF v_status>0 THEN RETURN v_body::jsonb; END IF;

  v_item_id:=NULLIF(p_payload->>'item_id','')::integer;
  SELECT * INTO v_item FROM public.items WHERE id=v_item_id AND company_id=p_company_id AND is_active AND track_inventory FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Finished item is invalid or not stocked' USING ERRCODE='23503'; END IF;
  IF jsonb_typeof(p_payload->'outputs') IS DISTINCT FROM 'array' THEN
    RAISE EXCEPTION 'Production outputs must be an array' USING ERRCODE='22023';
  END IF;
  IF jsonb_array_length(p_payload->'outputs')=0 THEN
    RAISE EXCEPTION 'Production order requires at least one colour/size output' USING ERRCODE='22023';
  END IF;
  IF p_payload ? 'materials' AND jsonb_typeof(p_payload->'materials') IS DISTINCT FROM 'array' THEN
    RAISE EXCEPTION 'Production materials must be an array' USING ERRCODE='22023';
  END IF;
  v_wh:=COALESCE(NULLIF(p_payload->>'warehouse_id','')::integer,v_item.default_warehouse_id);
  IF v_wh IS NULL OR NOT EXISTS(SELECT 1 FROM public.warehouses WHERE id=v_wh AND company_id=p_company_id AND is_active AND NOT is_group) THEN
    RAISE EXCEPTION 'A valid finished-goods warehouse is required' USING ERRCODE='22023';
  END IF;

  FOR v_output IN SELECT value FROM jsonb_array_elements(p_payload->'outputs') LOOP
    v_variant:=NULLIF(v_output->>'variant_id','')::integer;
    v_qty:=COALESCE(NULLIF(v_output->>'quantity','')::numeric,0);
    IF v_qty<=0 OR NOT EXISTS(SELECT 1 FROM public.item_variants
      WHERE id=v_variant AND item_id=v_item_id AND company_id=p_company_id AND is_active) THEN
      RAISE EXCEPTION 'Invalid output variant or planned quantity' USING ERRCODE='22023';
    END IF;
    IF EXISTS(SELECT 1 FROM jsonb_array_elements(p_payload->'outputs') AS elem(value)
      WHERE (elem.value->>'variant_id')::integer=v_variant
      GROUP BY elem.value->>'variant_id' HAVING count(*)>1) THEN
      RAISE EXCEPTION 'Duplicate output variant' USING ERRCODE='22023';
    END IF;
    v_total:=v_total+v_qty;
  END LOOP;

  v_number:=private.next_number(p_company_id,'work_order','WO',5);
  INSERT INTO public.work_orders(number,status,item_id,variant_id,warehouse_id,quantity,
    produced_quantity,start_date,due_date,completed_at,notes,material_cost,unit_cost,
    created_by_id,company_id)
  VALUES(v_number,'draft',v_item_id,NULL,v_wh,v_total,0,
    COALESCE(NULLIF(p_payload->>'start_date','')::date,CURRENT_DATE),
    NULLIF(p_payload->>'due_date','')::date,NULL,COALESCE(p_payload->>'notes',''),
    0,0,v_profile,p_company_id)
  RETURNING id INTO v_order_id;

  FOR v_output IN SELECT value FROM jsonb_array_elements(p_payload->'outputs') LOOP
    INSERT INTO public.work_order_outputs(work_order_id,item_id,variant_id,warehouse_id,
      planned_quantity,produced_quantity,company_id)
    VALUES(v_order_id,v_item_id,(v_output->>'variant_id')::integer,v_wh,
      (v_output->>'quantity')::numeric,0,p_company_id);
  END LOOP;

  IF jsonb_typeof(p_payload->'materials')='array' THEN
    FOR v_material IN SELECT value FROM jsonb_array_elements(p_payload->'materials') LOOP
      v_item_id:=NULLIF(v_material->>'item_id','')::integer;
      SELECT * INTO v_item FROM public.items WHERE id=v_item_id AND company_id=p_company_id AND is_active AND track_inventory;
      IF NOT FOUND THEN RAISE EXCEPTION 'Raw material is invalid or not stocked' USING ERRCODE='23503'; END IF;
      v_variant:=NULLIF(v_material->>'variant_id','')::integer;
      IF v_variant IS NOT NULL AND NOT EXISTS(SELECT 1 FROM public.item_variants
        WHERE id=v_variant AND item_id=v_item_id AND company_id=p_company_id AND is_active) THEN
        RAISE EXCEPTION 'Raw material variant is invalid' USING ERRCODE='23503';
      END IF;
      v_qty:=COALESCE(NULLIF(v_material->>'quantity','')::numeric,0);
      IF v_qty<=0 THEN RAISE EXCEPTION 'Raw material quantity must be positive' USING ERRCODE='22023'; END IF;
      v_wh:=COALESCE(NULLIF(v_material->>'warehouse_id','')::integer,v_item.default_warehouse_id);
      IF v_wh IS NOT NULL AND NOT EXISTS(SELECT 1 FROM public.warehouses WHERE id=v_wh AND company_id=p_company_id AND is_active AND NOT is_group) THEN
        RAISE EXCEPTION 'Raw material warehouse is invalid' USING ERRCODE='23503';
      END IF;
      INSERT INTO public.work_order_materials(work_order_id,item_id,variant_id,quantity,cost_amount,notes,company_id,warehouse_id)
      VALUES(v_order_id,v_item_id,v_variant,v_qty,0,COALESCE(v_material->>'notes',''),p_company_id,v_wh);
    END LOOP;
  END IF;

  INSERT INTO public.audit_logs(action,entity_type,entity_id,summary,payload,user_id,company_id,created_at)
  VALUES('work_order.create','work_order',v_order_id,'إنشاء أمر إنتاج '||v_number,
    jsonb_build_object('item_id',(SELECT item_id FROM public.work_orders WHERE id=v_order_id),'planned_quantity',v_total)::text,v_profile,p_company_id,now());
  v_response:=jsonb_build_object('id',v_order_id,'number',v_number,'status','draft','quantity',v_total);
  UPDATE public.idempotency_keys SET response_status=201,response_body=v_response::text
  WHERE company_id=p_company_id AND key=v_key;
  RETURN v_response;
END $$;
REVOKE ALL ON FUNCTION public.create_work_order(integer,jsonb) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.create_work_order(integer,jsonb) TO authenticated;

CREATE OR REPLACE FUNCTION public.start_work_order(p_company_id integer,p_work_order_id integer)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=''
AS $$
DECLARE
  v_profile integer;
  v_order public.work_orders%ROWTYPE;
  v_material record;
  v_item public.items%ROWTYPE;
  v_variant integer;
  v_wh integer;
  v_available numeric(18,4);
  v_left numeric(18,4);
  v_take numeric(18,4);
  v_cost numeric(18,4);
  v_unit numeric(18,6);
  v_avg numeric(18,6);
  v_method text;
  v_layer record;
  v_movement integer;
  v_total numeric(18,4):=0;
  v_journal jsonb;
  v_lines jsonb;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Authentication required' USING ERRCODE='42501'; END IF;
  v_profile:=private.current_profile_id();
  IF v_profile IS NULL OR NOT private.has_permission(p_company_id,'production:manage') THEN
    RAISE EXCEPTION 'Production management permission required' USING ERRCODE='42501';
  END IF;
  SELECT * INTO v_order FROM public.work_orders WHERE id=p_work_order_id AND company_id=p_company_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Work order not found' USING ERRCODE='P0002'; END IF;
  IF v_order.status='in_progress' THEN
    RETURN jsonb_build_object('id',v_order.id,'status',v_order.status,'material_cost',v_order.material_cost,'already_started',true);
  END IF;
  IF v_order.status<>'draft' THEN RAISE EXCEPTION 'Only draft work orders can start' USING ERRCODE='55000'; END IF;
  SELECT value INTO v_method FROM public.company_settings WHERE company_id=p_company_id AND key='costing_method';
  v_method:=COALESCE(v_method,'fifo');
  IF v_method NOT IN ('fifo','weighted_average') THEN v_method:='fifo'; END IF;

  FOR v_material IN
    SELECT m.*,i.default_warehouse_id,i.code AS item_code
    FROM public.work_order_materials m JOIN public.items i ON i.id=m.item_id AND i.company_id=m.company_id
    WHERE m.work_order_id=p_work_order_id AND m.company_id=p_company_id ORDER BY m.id FOR UPDATE OF m,i
  LOOP
    v_variant:=v_material.variant_id;
    IF v_variant IS NULL THEN
      SELECT min(id),count(*) INTO v_variant,v_available FROM public.item_variants
      WHERE item_id=v_material.item_id AND company_id=p_company_id AND is_active;
      IF v_available<>1 THEN RAISE EXCEPTION 'Select a variant for material %',v_material.item_code USING ERRCODE='22023'; END IF;
    END IF;
    v_wh:=COALESCE(v_material.warehouse_id,v_material.default_warehouse_id);
    IF v_wh IS NULL THEN
      SELECT sm.warehouse_id INTO v_wh FROM public.stock_movements sm
      WHERE sm.company_id=p_company_id AND sm.item_id=v_material.item_id AND sm.variant_id=v_variant
      GROUP BY sm.warehouse_id HAVING sum(sm.quantity)>0
      ORDER BY sm.warehouse_id LIMIT 1;
    END IF;
    IF v_wh IS NULL OR NOT EXISTS(SELECT 1 FROM public.warehouses WHERE id=v_wh AND company_id=p_company_id AND is_active AND NOT is_group) THEN
      RAISE EXCEPTION 'No valid warehouse for material %',v_material.item_code USING ERRCODE='22023';
    END IF;
    SELECT COALESCE(sum(quantity),0) INTO v_available FROM public.stock_movements
    WHERE company_id=p_company_id AND item_id=v_material.item_id AND variant_id=v_variant AND warehouse_id=v_wh;
    IF v_available<v_material.quantity THEN
      RAISE EXCEPTION 'Insufficient material % in selected warehouse',v_material.item_code USING ERRCODE='23514';
    END IF;
    SELECT COALESCE(sum(quantity_remaining),0) INTO v_available FROM public.stock_layers
    WHERE company_id=p_company_id AND item_id=v_material.item_id AND variant_id=v_variant;
    IF v_available<v_material.quantity THEN RAISE EXCEPTION 'Insufficient FIFO layers for material %',v_material.item_code USING ERRCODE='23514'; END IF;

    INSERT INTO public.stock_movements(movement_date,kind,item_id,variant_id,warehouse_id,quantity,
      unit_cost,total_cost,source_type,source_id,reference,notes,created_by_id,created_at,company_id)
    VALUES(CASE WHEN v_order.start_date<CURRENT_DATE THEN v_order.start_date ELSE CURRENT_DATE END,'production_issue',v_material.item_id,v_variant,v_wh,-v_material.quantity,
      0,0,'work_order',v_order.id,v_order.number,'',v_profile,now(),p_company_id)
    RETURNING id INTO v_movement;

    v_left:=v_material.quantity; v_cost:=0;
    IF v_method='weighted_average' THEN
      SELECT (sum(quantity_remaining*unit_cost)/NULLIF(sum(quantity_remaining),0))::numeric(18,6)
      INTO v_avg FROM public.stock_layers
      WHERE company_id=p_company_id AND item_id=v_material.item_id AND variant_id=v_variant AND quantity_remaining>0;
    END IF;
    FOR v_layer IN SELECT id,quantity_remaining,unit_cost FROM public.stock_layers
      WHERE company_id=p_company_id AND item_id=v_material.item_id AND variant_id=v_variant AND quantity_remaining>0
      ORDER BY received_at,id FOR UPDATE
    LOOP
      EXIT WHEN v_left<=0;
      v_take:=LEAST(v_left,v_layer.quantity_remaining);
      v_unit:=CASE WHEN v_method='weighted_average' THEN v_avg ELSE v_layer.unit_cost END;
      UPDATE public.stock_layers SET quantity_remaining=quantity_remaining-v_take,
        unit_cost=CASE WHEN v_method='weighted_average' AND quantity_remaining-v_take>0 THEN v_avg ELSE unit_cost END
      WHERE id=v_layer.id AND company_id=p_company_id;
      INSERT INTO public.stock_consumptions(movement_id,layer_id,quantity,unit_cost,total_cost,company_id)
      VALUES(v_movement,v_layer.id,v_take,v_unit,round(v_take*v_unit,4),p_company_id);
      v_cost:=v_cost+v_take*v_unit; v_left:=v_left-v_take;
    END LOOP;
    IF v_left>0 THEN RAISE EXCEPTION 'Stock changed while starting work order' USING ERRCODE='40001'; END IF;
    IF v_method='weighted_average' THEN
      UPDATE public.stock_layers SET unit_cost=v_avg
      WHERE company_id=p_company_id AND item_id=v_material.item_id AND variant_id=v_variant AND quantity_remaining>0;
    END IF;
    v_cost:=round(v_cost,4);
    UPDATE public.stock_movements SET total_cost=v_cost,unit_cost=v_cost/v_material.quantity
    WHERE id=v_movement AND company_id=p_company_id;
    UPDATE public.work_order_materials SET cost_amount=v_cost,variant_id=v_variant,warehouse_id=v_wh
    WHERE id=v_material.id AND company_id=p_company_id;
    v_total:=v_total+v_cost;
  END LOOP;

  v_lines:=jsonb_build_array(
    jsonb_build_object('account_id',(SELECT id FROM public.accounts WHERE company_id=p_company_id AND code='1220' AND is_active AND NOT is_group),'debit',v_total,'credit',0,'description','صرف خامات للإنتاج'),
    jsonb_build_object('account_id',(SELECT id FROM public.accounts WHERE company_id=p_company_id AND code='1200' AND is_active AND NOT is_group),'debit',0,'credit',v_total,'description','صرف خامات للإنتاج')
  );
  IF v_total>0 THEN
    v_journal:=private.post_journal_entry_core(p_company_id,CURRENT_DATE,'بدء أمر إنتاج '||v_order.number,
      v_lines,'work-order-start:'||v_order.id,'work_order',v_order.id,NULL,v_order.number);
  END IF;
  UPDATE public.work_orders SET status='in_progress',material_cost=v_total,updated_at=now()
  WHERE id=v_order.id AND company_id=p_company_id;
  INSERT INTO public.audit_logs(action,entity_type,entity_id,summary,payload,user_id,company_id,created_at)
  VALUES('work_order.start','work_order',v_order.id,'بدء أمر إنتاج '||v_order.number,
    jsonb_build_object('material_cost',v_total)::text,v_profile,p_company_id,now());
  RETURN jsonb_build_object('id',v_order.id,'status','in_progress','material_cost',v_total);
END $$;
REVOKE ALL ON FUNCTION public.start_work_order(integer,integer) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.start_work_order(integer,integer) TO authenticated;

CREATE OR REPLACE FUNCTION public.complete_work_order(p_company_id integer,p_work_order_id integer,p_payload jsonb DEFAULT '{}'::jsonb)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=''
AS $$
DECLARE
  v_profile integer;
  v_order public.work_orders%ROWTYPE;
  v_output record;
  v_qty numeric(18,4);
  v_total_qty numeric(18,4):=0;
  v_unit numeric(18,6);
  v_wh integer;
  v_journal jsonb;
  v_lines jsonb;
  v_movement integer;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Authentication required' USING ERRCODE='42501'; END IF;
  v_profile:=private.current_profile_id();
  IF v_profile IS NULL OR NOT private.has_permission(p_company_id,'production:manage') THEN
    RAISE EXCEPTION 'Production management permission required' USING ERRCODE='42501';
  END IF;
  SELECT * INTO v_order FROM public.work_orders WHERE id=p_work_order_id AND company_id=p_company_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Work order not found' USING ERRCODE='P0002'; END IF;
  IF v_order.status='completed' THEN
    RETURN jsonb_build_object('id',v_order.id,'status','completed','produced_quantity',v_order.produced_quantity,'already_completed',true);
  END IF;
  IF v_order.status<>'in_progress' THEN RAISE EXCEPTION 'Work order must be started before completion' USING ERRCODE='55000'; END IF;

  IF p_payload ? 'outputs' AND jsonb_typeof(p_payload->'outputs') IS DISTINCT FROM 'array' THEN
    RAISE EXCEPTION 'Actual production outputs must be an array' USING ERRCODE='22023';
  END IF;
  IF EXISTS(
    SELECT (elem.value->>'variant_id') FROM jsonb_array_elements(COALESCE(p_payload->'outputs','[]'::jsonb)) AS elem(value)
    GROUP BY elem.value->>'variant_id' HAVING count(*)>1
  ) THEN RAISE EXCEPTION 'Duplicate actual output variant' USING ERRCODE='22023'; END IF;
  IF EXISTS(
    SELECT 1 FROM jsonb_array_elements(COALESCE(p_payload->'outputs','[]'::jsonb)) AS elem(value)
    WHERE NOT EXISTS(SELECT 1 FROM public.work_order_outputs o
      WHERE o.work_order_id=p_work_order_id AND o.company_id=p_company_id
        AND o.variant_id=(elem.value->>'variant_id')::integer)
  ) THEN RAISE EXCEPTION 'Actual output variant is not planned for this order' USING ERRCODE='22023'; END IF;

  FOR v_output IN
    SELECT o.*,COALESCE(NULLIF(p.value->>'quantity','')::numeric,o.planned_quantity) AS actual_quantity
    FROM public.work_order_outputs o
    LEFT JOIN LATERAL (
      SELECT elem.value FROM jsonb_array_elements(COALESCE(p_payload->'outputs','[]'::jsonb)) AS elem(value)
      WHERE (elem.value->>'variant_id')::integer=o.variant_id LIMIT 1
    ) p ON TRUE
    WHERE o.work_order_id=p_work_order_id AND o.company_id=p_company_id
    ORDER BY o.id FOR UPDATE OF o
  LOOP
    v_qty:=v_output.actual_quantity;
    IF v_qty<0 THEN RAISE EXCEPTION 'Produced quantity cannot be negative' USING ERRCODE='22023'; END IF;
    v_total_qty:=v_total_qty+v_qty;
  END LOOP;
  IF v_total_qty<=0 THEN RAISE EXCEPTION 'At least one positive finished quantity is required' USING ERRCODE='22023'; END IF;
  v_unit:=CASE WHEN v_total_qty>0 THEN v_order.material_cost/v_total_qty ELSE 0 END;

  FOR v_output IN
    SELECT o.*,COALESCE(NULLIF(p.value->>'quantity','')::numeric,o.planned_quantity) AS actual_quantity
    FROM public.work_order_outputs o
    LEFT JOIN LATERAL (
      SELECT value FROM jsonb_array_elements(COALESCE(p_payload->'outputs','[]'::jsonb)) x
      WHERE (x->>'variant_id')::integer=o.variant_id LIMIT 1
    ) p ON TRUE
    WHERE o.work_order_id=p_work_order_id AND o.company_id=p_company_id
    ORDER BY o.id FOR UPDATE OF o
  LOOP
    v_qty:=v_output.actual_quantity;
    UPDATE public.work_order_outputs SET produced_quantity=v_qty
    WHERE id=v_output.id AND company_id=p_company_id;
    IF v_qty<=0 THEN CONTINUE; END IF;
    v_wh:=v_output.warehouse_id;
    INSERT INTO public.stock_movements(movement_date,kind,item_id,variant_id,warehouse_id,quantity,
      unit_cost,total_cost,source_type,source_id,reference,notes,created_by_id,created_at,company_id)
    VALUES(CURRENT_DATE,'production_receipt',v_output.item_id,v_output.variant_id,v_wh,v_qty,
      v_unit,round(v_qty*v_unit,4),'production_receipt',v_order.id,v_order.number,'',
      v_profile,now(),p_company_id) RETURNING id INTO v_movement;
    INSERT INTO public.stock_layers(item_id,variant_id,received_at,quantity_received,quantity_remaining,
      unit_cost,warehouse_id,movement_id,source_type,source_id,created_at,company_id)
    VALUES(v_output.item_id,v_output.variant_id,CURRENT_DATE,v_qty,v_qty,v_unit,v_wh,
      v_movement,'production_receipt',v_order.id,now(),p_company_id);
  END LOOP;

  IF v_order.material_cost>0 THEN
    v_lines:=jsonb_build_array(
      jsonb_build_object('account_id',(SELECT id FROM public.accounts WHERE company_id=p_company_id AND code='1200' AND is_active AND NOT is_group),'debit',v_order.material_cost,'credit',0,'description','استلام إنتاج تام'),
      jsonb_build_object('account_id',(SELECT id FROM public.accounts WHERE company_id=p_company_id AND code='1220' AND is_active AND NOT is_group),'debit',0,'credit',v_order.material_cost,'description','استلام إنتاج تام')
    );
    v_journal:=private.post_journal_entry_core(p_company_id,CURRENT_DATE,'استلام إنتاج تام '||v_order.number,
      v_lines,'work-order-complete:'||v_order.id,'work_order',v_order.id,NULL,v_order.number);
  END IF;
  UPDATE public.work_orders SET status='completed',produced_quantity=v_total_qty,
    unit_cost=v_unit,completed_at=now(),updated_at=now()
  WHERE id=v_order.id AND company_id=p_company_id;
  INSERT INTO public.audit_logs(action,entity_type,entity_id,summary,payload,user_id,company_id,created_at)
  VALUES('work_order.complete','work_order',v_order.id,'إتمام أمر إنتاج '||v_order.number,
    jsonb_build_object('produced_quantity',v_total_qty,'unit_cost',v_unit)::text,v_profile,p_company_id,now());
  RETURN jsonb_build_object('id',v_order.id,'status','completed','produced_quantity',v_total_qty,'unit_cost',v_unit);
END $$;
REVOKE ALL ON FUNCTION public.complete_work_order(integer,integer,jsonb) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.complete_work_order(integer,integer,jsonb) TO authenticated;

CREATE OR REPLACE FUNCTION public.cancel_work_order(p_company_id integer,p_work_order_id integer,p_reason text DEFAULT '')
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=''
AS $$
DECLARE
  v_profile integer;
  v_order public.work_orders%ROWTYPE;
  v_material record;
  v_total numeric(18,4):=0;
  v_unit numeric(18,6);
  v_wh integer;
  v_movement integer;
  v_lines jsonb;
  v_journal jsonb;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Authentication required' USING ERRCODE='42501'; END IF;
  v_profile:=private.current_profile_id();
  IF v_profile IS NULL OR NOT private.has_permission(p_company_id,'production:manage') THEN
    RAISE EXCEPTION 'Production management permission required' USING ERRCODE='42501';
  END IF;
  SELECT * INTO v_order FROM public.work_orders WHERE id=p_work_order_id AND company_id=p_company_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Work order not found' USING ERRCODE='P0002'; END IF;
  IF v_order.status='completed' THEN RAISE EXCEPTION 'Completed work order cannot be cancelled' USING ERRCODE='55000'; END IF;
  IF v_order.status='cancelled' THEN RETURN jsonb_build_object('id',v_order.id,'status','cancelled','already_cancelled',true); END IF;

  IF v_order.status='in_progress' THEN
    FOR v_material IN SELECT m.*,i.default_warehouse_id FROM public.work_order_materials m
      JOIN public.items i ON i.id=m.item_id AND i.company_id=m.company_id
      WHERE m.work_order_id=p_work_order_id AND m.company_id=p_company_id ORDER BY m.id FOR UPDATE OF m
    LOOP
      IF v_material.cost_amount<=0 THEN CONTINUE; END IF;
      v_wh:=COALESCE(v_material.warehouse_id,v_material.default_warehouse_id);
      IF v_wh IS NULL THEN
        SELECT id INTO v_wh FROM public.warehouses WHERE company_id=p_company_id AND is_active AND NOT is_group ORDER BY code LIMIT 1;
      END IF;
      v_unit:=v_material.cost_amount/v_material.quantity;
      INSERT INTO public.stock_movements(movement_date,kind,item_id,variant_id,warehouse_id,quantity,
        unit_cost,total_cost,source_type,source_id,reference,notes,created_by_id,created_at,company_id)
      VALUES(v_order.start_date,'adjustment_in',v_material.item_id,v_material.variant_id,v_wh,
        v_material.quantity,v_unit,v_material.cost_amount,'work_order_cancel',v_order.id,
        v_order.number,COALESCE(p_reason,''),v_profile,now(),p_company_id)
      RETURNING id INTO v_movement;
      INSERT INTO public.stock_layers(item_id,variant_id,received_at,quantity_received,quantity_remaining,
        unit_cost,warehouse_id,movement_id,source_type,source_id,created_at,company_id)
      VALUES(v_material.item_id,v_material.variant_id,v_order.start_date,v_material.quantity,
        v_material.quantity,v_unit,v_wh,v_movement,'work_order_cancel',v_order.id,now(),p_company_id);
      v_total:=v_total+v_material.cost_amount;
    END LOOP;
    IF v_total>0 THEN
      v_lines:=jsonb_build_array(
        jsonb_build_object('account_id',(SELECT id FROM public.accounts WHERE company_id=p_company_id AND code='1200' AND is_active AND NOT is_group),'debit',v_total,'credit',0,'description','إلغاء أمر إنتاج'),
        jsonb_build_object('account_id',(SELECT id FROM public.accounts WHERE company_id=p_company_id AND code='1220' AND is_active AND NOT is_group),'debit',0,'credit',v_total,'description','إلغاء أمر إنتاج')
      );
      v_journal:=private.post_journal_entry_core(p_company_id,CURRENT_DATE,'إلغاء أمر إنتاج '||v_order.number,
        v_lines,'work-order-cancel:'||v_order.id,'work_order',v_order.id,NULL,v_order.number);
    END IF;
  END IF;
  UPDATE public.work_orders SET status='cancelled',updated_at=now() WHERE id=v_order.id AND company_id=p_company_id;
  INSERT INTO public.audit_logs(action,entity_type,entity_id,summary,payload,user_id,company_id,created_at)
  VALUES('work_order.cancel','work_order',v_order.id,'إلغاء أمر إنتاج '||v_order.number,
    jsonb_build_object('reason',p_reason,'returned_material_cost',v_total)::text,v_profile,p_company_id,now());
  RETURN jsonb_build_object('id',v_order.id,'status','cancelled','returned_material_cost',v_total);
END $$;
REVOKE ALL ON FUNCTION public.cancel_work_order(integer,integer,text) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.cancel_work_order(integer,integer,text) TO authenticated;
