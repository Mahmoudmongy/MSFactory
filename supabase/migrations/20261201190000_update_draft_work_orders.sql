-- Safe editing of draft production orders.
-- Started/completed work orders are accounting and stock history: they are not
-- rewritten in place. A correction must use the cancel/replacement workflow.
CREATE OR REPLACE FUNCTION public.update_work_order(
  p_company_id integer,
  p_work_order_id integer,
  p_payload jsonb
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_profile integer;
  v_order public.work_orders%ROWTYPE;
  v_item public.items%ROWTYPE;
  v_material jsonb;
  v_output jsonb;
  v_cost jsonb;
  v_account public.accounts%ROWTYPE;
  v_amount numeric(18,4);
  v_item_id integer;
  v_wh integer;
  v_finished_wh integer;
  v_variant integer;
  v_qty numeric(18,4);
  v_total numeric(18,4):=0;
  v_before jsonb;
  v_after jsonb;
  v_key text;
  v_status integer;
  v_body text;
  v_response jsonb;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Authentication required' USING ERRCODE='42501';
  END IF;
  v_profile:=private.current_profile_id();
  IF v_profile IS NULL THEN
    RAISE EXCEPTION 'Active user profile is required' USING ERRCODE='42501';
  END IF;

  -- Checks tenant, production permission, and Manager.io provenance.
  PERFORM private.assert_manager_work_order_mutable(p_company_id,p_work_order_id);

  SELECT * INTO v_order
  FROM public.work_orders
  WHERE id=p_work_order_id AND company_id=p_company_id
  FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Work order not found' USING ERRCODE='P0002';
  END IF;
  v_key:=COALESCE(NULLIF(p_payload->>'idempotency_key',''),
    'work-order-edit:'||p_work_order_id::text||':'||md5(COALESCE(p_payload::text,'')));
  IF length(v_key)<8 OR length(v_key)>128 THEN
    RAISE EXCEPTION 'A stable idempotency key is required' USING ERRCODE='22023';
  END IF;
  INSERT INTO public.idempotency_keys(key,endpoint,response_status,response_body,created_at,company_id)
  VALUES(v_key,'work_order.update',0,'',now(),p_company_id)
  ON CONFLICT(company_id,key) DO NOTHING;
  SELECT response_status,response_body INTO v_status,v_body
  FROM public.idempotency_keys
  WHERE company_id=p_company_id AND key=v_key
  FOR UPDATE;
  IF EXISTS(
    SELECT 1 FROM public.idempotency_keys
    WHERE company_id=p_company_id AND key=v_key AND endpoint<>'work_order.update'
  ) THEN
    RAISE EXCEPTION 'Idempotency key is already reserved by another operation' USING ERRCODE='23505';
  END IF;
  IF v_status>0 THEN RETURN v_body::jsonb; END IF;

  IF v_order.status<>'draft' THEN
    RAISE EXCEPTION 'Only draft production orders can be edited; cancel and replace an order after it starts'
      USING ERRCODE='55000';
  END IF;
  IF EXISTS(
    SELECT 1 FROM public.stock_movements
    WHERE company_id=p_company_id AND source_id=p_work_order_id
      AND source_type IN ('work_order','production_receipt','work_order_cancel')
  ) OR EXISTS(
    SELECT 1 FROM public.journal_entries
    WHERE company_id=p_company_id AND source_id=p_work_order_id
      AND source_type IN ('work_order','work_order_cost')
  ) THEN
    RAISE EXCEPTION 'The order has posted stock, journal or cost effects and cannot be edited as a draft'
      USING ERRCODE='55000';
  END IF;

  v_item_id:=NULLIF(p_payload->>'item_id','')::integer;
  SELECT * INTO v_item
  FROM public.items
  WHERE id=v_item_id AND company_id=p_company_id AND is_active AND track_inventory
  FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Finished item is invalid or not stocked' USING ERRCODE='23503';
  END IF;
  v_wh:=COALESCE(NULLIF(p_payload->>'warehouse_id','')::integer,v_item.default_warehouse_id);
  IF v_wh IS NULL OR NOT EXISTS(
    SELECT 1 FROM public.warehouses
    WHERE id=v_wh AND company_id=p_company_id AND is_active AND NOT is_group
  ) THEN
    RAISE EXCEPTION 'A valid finished-goods warehouse is required' USING ERRCODE='22023';
  END IF;
  v_finished_wh:=v_wh;
  IF jsonb_typeof(p_payload->'outputs') IS DISTINCT FROM 'array' THEN
    RAISE EXCEPTION 'Production outputs must be an array' USING ERRCODE='22023';
  END IF;
  IF jsonb_array_length(p_payload->'outputs')=0 THEN
    RAISE EXCEPTION 'Production order requires at least one output variant' USING ERRCODE='22023';
  END IF;
  IF p_payload ? 'materials' AND jsonb_typeof(p_payload->'materials') IS DISTINCT FROM 'array' THEN
    RAISE EXCEPTION 'Production materials must be an array' USING ERRCODE='22023';
  END IF;
  IF p_payload ? 'costs' AND jsonb_typeof(p_payload->'costs') IS DISTINCT FROM 'array' THEN
    RAISE EXCEPTION 'Production costs must be an array' USING ERRCODE='22023';
  END IF;

  FOR v_output IN SELECT value FROM jsonb_array_elements(p_payload->'outputs') LOOP
    v_variant:=NULLIF(v_output->>'variant_id','')::integer;
    v_qty:=COALESCE(NULLIF(v_output->>'quantity','')::numeric,0);
    IF v_qty<=0 OR NOT EXISTS(
      SELECT 1 FROM public.item_variants
      WHERE id=v_variant AND item_id=v_item_id AND company_id=p_company_id AND is_active
    ) THEN
      RAISE EXCEPTION 'Invalid output variant or planned quantity' USING ERRCODE='22023';
    END IF;
    IF EXISTS(
      SELECT 1 FROM jsonb_array_elements(p_payload->'outputs') AS e(value)
      WHERE NULLIF(e.value->>'variant_id','')::integer=v_variant
      GROUP BY e.value->>'variant_id' HAVING count(*)>1
    ) THEN
      RAISE EXCEPTION 'Duplicate output variant' USING ERRCODE='23505';
    END IF;
    v_total:=v_total+v_qty;
  END LOOP;

  FOR v_material IN SELECT value FROM jsonb_array_elements(COALESCE(p_payload->'materials','[]'::jsonb)) LOOP
    v_item_id:=NULLIF(v_material->>'item_id','')::integer;
    SELECT * INTO v_item
    FROM public.items
    WHERE id=v_item_id AND company_id=p_company_id AND is_active AND track_inventory;
    IF NOT FOUND THEN
      RAISE EXCEPTION 'Raw material is invalid or not stocked' USING ERRCODE='23503';
    END IF;
    v_variant:=NULLIF(v_material->>'variant_id','')::integer;
    IF v_variant IS NOT NULL AND NOT EXISTS(
      SELECT 1 FROM public.item_variants
      WHERE id=v_variant AND item_id=v_item_id AND company_id=p_company_id AND is_active
    ) THEN
      RAISE EXCEPTION 'Raw material variant is invalid' USING ERRCODE='23503';
    END IF;
    v_qty:=COALESCE(NULLIF(v_material->>'quantity','')::numeric,0);
    IF v_qty<=0 THEN
      RAISE EXCEPTION 'Raw material quantity must be positive' USING ERRCODE='22023';
    END IF;
    v_wh:=COALESCE(NULLIF(v_material->>'warehouse_id','')::integer,v_item.default_warehouse_id);
    IF v_wh IS NOT NULL AND NOT EXISTS(
      SELECT 1 FROM public.warehouses
      WHERE id=v_wh AND company_id=p_company_id AND is_active AND NOT is_group
    ) THEN
      RAISE EXCEPTION 'Raw material warehouse is invalid' USING ERRCODE='23503';
    END IF;
  END LOOP;

  SELECT to_jsonb(wo)||jsonb_build_object(
    'materials',COALESCE((SELECT jsonb_agg(to_jsonb(m) ORDER BY m.id)
      FROM public.work_order_materials m
      WHERE m.company_id=p_company_id AND m.work_order_id=wo.id),'[]'::jsonb),
    'outputs',COALESCE((SELECT jsonb_agg(to_jsonb(o) ORDER BY o.id)
      FROM public.work_order_outputs o
      WHERE o.company_id=p_company_id AND o.work_order_id=wo.id),'[]'::jsonb),
    'costs',COALESCE((SELECT jsonb_agg(to_jsonb(c) ORDER BY c.id)
      FROM public.work_order_costs c
      WHERE c.company_id=p_company_id AND c.work_order_id=wo.id),'[]'::jsonb)
  ) INTO v_before
  FROM public.work_orders wo
  WHERE wo.id=p_work_order_id AND wo.company_id=p_company_id;

  UPDATE public.work_orders
  SET item_id=NULLIF(p_payload->>'item_id','')::integer,
      variant_id=NULL,
      warehouse_id=v_finished_wh,
      quantity=v_total,
      produced_quantity=0,
      start_date=COALESCE(NULLIF(p_payload->>'start_date','')::date,start_date),
      due_date=NULLIF(p_payload->>'due_date','')::date,
      notes=COALESCE(p_payload->>'notes',''),
      material_cost=0,
      unit_cost=0,
      completed_at=NULL,
      updated_at=now()
  WHERE id=p_work_order_id AND company_id=p_company_id;

  DELETE FROM public.work_order_materials
  WHERE work_order_id=p_work_order_id AND company_id=p_company_id;
  DELETE FROM public.work_order_outputs
  WHERE work_order_id=p_work_order_id AND company_id=p_company_id;
  DELETE FROM public.work_order_costs
  WHERE work_order_id=p_work_order_id AND company_id=p_company_id;

  FOR v_output IN SELECT value FROM jsonb_array_elements(p_payload->'outputs') LOOP
    INSERT INTO public.work_order_outputs(
      work_order_id,item_id,variant_id,warehouse_id,planned_quantity,produced_quantity,company_id
    ) VALUES(
      p_work_order_id,
      NULLIF(p_payload->>'item_id','')::integer,
      NULLIF(v_output->>'variant_id','')::integer,
      v_finished_wh,
      NULLIF(v_output->>'quantity','')::numeric,
      0,
      p_company_id
    );
  END LOOP;

  FOR v_material IN SELECT value FROM jsonb_array_elements(COALESCE(p_payload->'materials','[]'::jsonb)) LOOP
    INSERT INTO public.work_order_materials(
      work_order_id,item_id,variant_id,quantity,cost_amount,notes,company_id,warehouse_id
    ) VALUES(
      p_work_order_id,
      NULLIF(v_material->>'item_id','')::integer,
      NULLIF(v_material->>'variant_id','')::integer,
      NULLIF(v_material->>'quantity','')::numeric,
      0,
      COALESCE(v_material->>'notes',''),
      p_company_id,
      COALESCE(
        NULLIF(v_material->>'warehouse_id','')::integer,
        (SELECT i.default_warehouse_id FROM public.items i
          WHERE i.id=NULLIF(v_material->>'item_id','')::integer AND i.company_id=p_company_id)
      )
    );
  END LOOP;

  FOR v_cost IN SELECT value FROM jsonb_array_elements(COALESCE(p_payload->'costs','[]'::jsonb)) LOOP
    SELECT * INTO v_account
    FROM public.accounts
    WHERE id=NULLIF(v_cost->>'account_id','')::integer
      AND company_id=p_company_id AND is_active AND NOT is_group AND type='expense';
    IF NOT FOUND THEN
      RAISE EXCEPTION 'Extra production cost must use an active expense account in this company' USING ERRCODE='23503';
    END IF;
    v_amount:=COALESCE(NULLIF(v_cost->>'amount','')::numeric,0);
    IF v_amount<=0 THEN
      RAISE EXCEPTION 'Extra production cost amount must be positive' USING ERRCODE='22023';
    END IF;
    INSERT INTO public.work_order_costs(work_order_id,account_id,amount,notes,company_id,created_by_id)
    VALUES(p_work_order_id,v_account.id,v_amount,COALESCE(v_cost->>'notes',''),p_company_id,v_profile);
  END LOOP;

  SELECT to_jsonb(wo)||jsonb_build_object(
    'materials',COALESCE((SELECT jsonb_agg(to_jsonb(m) ORDER BY m.id)
      FROM public.work_order_materials m
      WHERE m.company_id=p_company_id AND m.work_order_id=wo.id),'[]'::jsonb),
    'outputs',COALESCE((SELECT jsonb_agg(to_jsonb(o) ORDER BY o.id)
      FROM public.work_order_outputs o
      WHERE o.company_id=p_company_id AND o.work_order_id=wo.id),'[]'::jsonb),
    'costs',COALESCE((SELECT jsonb_agg(to_jsonb(c) ORDER BY c.id)
      FROM public.work_order_costs c
      WHERE c.company_id=p_company_id AND c.work_order_id=wo.id),'[]'::jsonb)
  ) INTO v_after
  FROM public.work_orders wo
  WHERE wo.id=p_work_order_id AND wo.company_id=p_company_id;

  INSERT INTO public.audit_logs(action,entity_type,entity_id,summary,payload,user_id,company_id,created_at)
  VALUES(
    'work_order.update','work_order',p_work_order_id,
    'تعديل أمر إنتاج '||v_order.number,
    jsonb_build_object('before',v_before,'after',v_after)::text,
    v_profile,p_company_id,now()
  );

  v_response:=jsonb_build_object('id',p_work_order_id,'number',v_order.number,'status','draft','quantity',v_total,'updated',true);
  UPDATE public.idempotency_keys SET response_status=200,response_body=v_response::text
  WHERE company_id=p_company_id AND key=v_key;
  RETURN v_response;
END
$$;

REVOKE ALL ON FUNCTION public.update_work_order(integer,integer,jsonb) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.update_work_order(integer,integer,jsonb) TO authenticated;


-- Keep the established create RPC contract while persisting draft extra costs
-- in the same transaction as the new order.
DO $migration$
BEGIN
  IF to_regprocedure('private.create_work_order_without_costs(integer,jsonb)') IS NULL THEN
    IF to_regprocedure('public.create_work_order(integer,jsonb)') IS NULL THEN
      RAISE EXCEPTION 'Original create_work_order RPC is unavailable';
    END IF;
    ALTER FUNCTION public.create_work_order(integer,jsonb) SET SCHEMA private;
    ALTER FUNCTION private.create_work_order(integer,jsonb)
      RENAME TO create_work_order_without_costs;
  END IF;
END
$migration$;

REVOKE ALL ON FUNCTION private.create_work_order_without_costs(integer,jsonb)
  FROM PUBLIC,anon,authenticated;

CREATE OR REPLACE FUNCTION public.create_work_order(p_company_id integer,p_payload jsonb)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_response jsonb;
  v_cost jsonb;
  v_index integer:=0;
  v_order_id integer;
BEGIN
  IF p_payload ? 'costs' AND jsonb_typeof(p_payload->'costs') IS DISTINCT FROM 'array' THEN
    RAISE EXCEPTION 'Production costs must be an array' USING ERRCODE='22023';
  END IF;
  v_response:=private.create_work_order_without_costs(p_company_id,COALESCE(p_payload,'{}'::jsonb)-'costs');
  v_order_id:=(v_response->>'id')::integer;
  FOR v_cost IN SELECT value FROM jsonb_array_elements(COALESCE(p_payload->'costs','[]'::jsonb)) LOOP
    v_index:=v_index+1;
    PERFORM public.add_work_order_cost(
      p_company_id,v_order_id,
      v_cost||jsonb_build_object(
        'idempotency_key','production-create-cost:'||v_order_id::text||':'||v_index::text
      )
    );
  END LOOP;
  RETURN v_response;
END
$$;

REVOKE ALL ON FUNCTION public.create_work_order(integer,jsonb) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.create_work_order(integer,jsonb) TO authenticated;


-- Cancellation is a delete/reversal action, not an ordinary production write.
-- Keep the separate delete permission enforced at the RPC boundary as well as
-- in the client so callers cannot bypass it with a direct PostgREST request.
CREATE OR REPLACE FUNCTION public.cancel_work_order(
  p_company_id integer,
  p_work_order_id integer,
  p_reason text DEFAULT ''
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $function$
BEGIN
  IF auth.uid() IS NULL
     OR NOT private.has_permission(p_company_id,'document:delete') THEN
    RAISE EXCEPTION 'Separate document delete permission is required to cancel a work order'
      USING ERRCODE='42501';
  END IF;

  PERFORM private.assert_manager_work_order_mutable(p_company_id,p_work_order_id);
  RETURN private.cancel_work_order_manager_atomic_internal(p_company_id,p_work_order_id,p_reason);
END
$function$;

REVOKE ALL ON FUNCTION public.cancel_work_order(integer,integer,text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.cancel_work_order(integer,integer,text) TO authenticated;
