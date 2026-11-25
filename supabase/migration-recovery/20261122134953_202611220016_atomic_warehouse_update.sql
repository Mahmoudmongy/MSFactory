-- Warehouse rename/reparent/deactivate must preserve the tree invariants
-- even when requests bypass the browser's client-side cycle checks.
CREATE OR REPLACE FUNCTION public.update_warehouse(
  p_company_id integer,
  p_warehouse_id integer,
  p_payload jsonb
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_profile_id integer;
  v_row public.warehouses%ROWTYPE;
  v_before public.warehouses%ROWTYPE;
  v_name text;
  v_name_ar text;
  v_parent integer;
  v_active boolean;
  v_address text;
  v_notes text;
  v_kind text;
  v_cycle boolean := FALSE;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Authentication required' USING ERRCODE='42501';
  END IF;
  v_profile_id:=private.current_profile_id();
  IF v_profile_id IS NULL OR NOT private.has_permission(p_company_id,'warehouse:manage') THEN
    RAISE EXCEPTION 'Warehouse management permission required' USING ERRCODE='42501';
  END IF;
  SELECT * INTO v_row FROM public.warehouses
  WHERE id=p_warehouse_id AND company_id=p_company_id
  FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Warehouse not found' USING ERRCODE='P0002'; END IF;
  v_before:=v_row;

  v_name:=CASE WHEN p_payload ? 'name' THEN btrim(COALESCE(p_payload->>'name','')) ELSE v_row.name END;
  v_name_ar:=CASE WHEN p_payload ? 'name_ar' THEN btrim(COALESCE(p_payload->>'name_ar','')) ELSE v_row.name_ar END;
  v_parent:=CASE WHEN p_payload ? 'parent_id' THEN NULLIF(p_payload->>'parent_id','')::integer ELSE v_row.parent_id END;
  v_active:=CASE WHEN p_payload ? 'is_active' THEN COALESCE((p_payload->>'is_active')::boolean,v_row.is_active) ELSE v_row.is_active END;
  v_address:=CASE WHEN p_payload ? 'address' THEN COALESCE(p_payload->>'address','') ELSE v_row.address END;
  v_notes:=CASE WHEN p_payload ? 'notes' THEN COALESCE(p_payload->>'notes','') ELSE v_row.notes END;
  v_kind:=CASE WHEN p_payload ? 'kind' THEN COALESCE(p_payload->>'kind','') ELSE v_row.kind END;

  IF v_name='' OR length(v_name)>120 OR length(v_name_ar)>120 THEN
    RAISE EXCEPTION 'A valid warehouse name is required' USING ERRCODE='22023';
  END IF;
  IF v_parent=p_warehouse_id THEN
    RAISE EXCEPTION 'A warehouse cannot be its own parent' USING ERRCODE='22023';
  END IF;
  IF v_parent IS NOT NULL AND NOT EXISTS(
    SELECT 1 FROM public.warehouses
    WHERE id=v_parent AND company_id=p_company_id AND is_group AND is_active
  ) THEN
    RAISE EXCEPTION 'Parent must be an active group in this company' USING ERRCODE='23503';
  END IF;
  IF v_parent IS NOT NULL THEN
    WITH RECURSIVE descendants(id) AS (
      SELECT id FROM public.warehouses WHERE company_id=p_company_id AND parent_id=p_warehouse_id
      UNION
      SELECT w.id FROM public.warehouses w JOIN descendants d ON w.parent_id=d.id
      WHERE w.company_id=p_company_id
    )
    SELECT EXISTS(SELECT 1 FROM descendants WHERE id=v_parent) INTO v_cycle;
    IF v_cycle THEN RAISE EXCEPTION 'Moving this warehouse would create a parent cycle' USING ERRCODE='22023'; END IF;
  END IF;
  IF NOT v_active AND v_row.is_group AND EXISTS(
    SELECT 1 FROM public.warehouses WHERE company_id=p_company_id AND parent_id=p_warehouse_id AND is_active
  ) THEN
    RAISE EXCEPTION 'Deactivate active child warehouses before deactivating this group' USING ERRCODE='23514';
  END IF;
  IF EXISTS(
    SELECT 1 FROM public.warehouses
    WHERE company_id=p_company_id AND id<>p_warehouse_id AND parent_id IS NOT DISTINCT FROM v_parent
      AND lower(name)=lower(v_name)
  ) THEN
    RAISE EXCEPTION 'A warehouse with this name already exists under the selected parent' USING ERRCODE='23505';
  END IF;

  UPDATE public.warehouses SET
    name=v_name,name_ar=v_name_ar,parent_id=v_parent,is_active=v_active,
    address=v_address,notes=v_notes,kind=v_kind,updated_at=now()
  WHERE id=p_warehouse_id AND company_id=p_company_id
  RETURNING * INTO v_row;

  INSERT INTO public.audit_logs(action,entity_type,entity_id,summary,payload,user_id,company_id,created_at)
  VALUES('warehouse.update','warehouse',p_warehouse_id,'تعديل المخزن '||v_row.name,
    jsonb_build_object('before',jsonb_build_object('name',v_before.name,'parent_id',v_before.parent_id,'is_active',v_before.is_active),
      'changes',p_payload)::text,v_profile_id,p_company_id,now());
  RETURN to_jsonb(v_row);
END
$$;


CREATE OR REPLACE FUNCTION public.create_warehouse(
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
  v_code text;
  v_name text;
  v_name_ar text;
  v_parent integer;
  v_row public.warehouses%ROWTYPE;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Authentication required' USING ERRCODE='42501'; END IF;
  v_profile_id:=private.current_profile_id();
  IF v_profile_id IS NULL OR NOT private.has_permission(p_company_id,'warehouse:manage') THEN
    RAISE EXCEPTION 'Warehouse management permission required' USING ERRCODE='42501';
  END IF;
  v_code:=btrim(COALESCE(p_payload->>'code',''));
  v_name:=btrim(COALESCE(p_payload->>'name',''));
  v_name_ar:=btrim(COALESCE(p_payload->>'name_ar',v_name));
  v_parent:=NULLIF(p_payload->>'parent_id','')::integer;
  IF v_code='' OR length(v_code)>20 OR v_name='' OR length(v_name)>120 OR length(v_name_ar)>120 THEN
    RAISE EXCEPTION 'Valid warehouse code and name are required' USING ERRCODE='22023';
  END IF;
  IF COALESCE((p_payload->>'is_group')::boolean,FALSE) THEN
    RAISE EXCEPTION 'Create sub-warehouses as locations, not groups' USING ERRCODE='22023';
  END IF;
  IF v_parent IS NOT NULL AND NOT EXISTS(
    SELECT 1 FROM public.warehouses
    WHERE id=v_parent AND company_id=p_company_id AND is_group AND is_active
  ) THEN
    RAISE EXCEPTION 'Parent must be an active group in this company' USING ERRCODE='23503';
  END IF;
  IF EXISTS(
    SELECT 1 FROM public.warehouses
    WHERE company_id=p_company_id AND parent_id IS NOT DISTINCT FROM v_parent
      AND lower(name)=lower(v_name)
  ) THEN
    RAISE EXCEPTION 'A warehouse with this name already exists under the selected parent' USING ERRCODE='23505';
  END IF;
  INSERT INTO public.warehouses(
    code,name,name_ar,parent_id,is_group,address,notes,is_active,company_id,kind
  ) VALUES(
    v_code,v_name,v_name_ar,v_parent,FALSE,COALESCE(p_payload->>'address',''),
    COALESCE(p_payload->>'notes',''),COALESCE((p_payload->>'is_active')::boolean,TRUE),
    p_company_id,COALESCE(p_payload->>'kind','')
  ) RETURNING * INTO v_row;
  INSERT INTO public.audit_logs(action,entity_type,entity_id,summary,payload,user_id,company_id,created_at)
  VALUES('warehouse.create','warehouse',v_row.id,'إنشاء المخزن '||v_row.name,
    jsonb_build_object('after',to_jsonb(v_row))::text,v_profile_id,p_company_id,now());
  RETURN to_jsonb(v_row);
END
$$;

REVOKE ALL ON FUNCTION public.create_warehouse(integer,jsonb) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.create_warehouse(integer,jsonb) TO authenticated;

REVOKE ALL ON FUNCTION public.update_warehouse(integer,integer,jsonb) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.update_warehouse(integer,integer,jsonb) TO authenticated;

CREATE OR REPLACE FUNCTION public.delete_warehouse(
  p_company_id integer,
  p_warehouse_id integer
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_profile_id integer;
  v_row public.warehouses%ROWTYPE;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Authentication required' USING ERRCODE='42501'; END IF;
  v_profile_id:=private.current_profile_id();
  IF v_profile_id IS NULL OR NOT private.has_permission(p_company_id,'warehouse:manage') OR NOT private.has_permission(p_company_id,'document:delete') THEN
    RAISE EXCEPTION 'Warehouse management permission required' USING ERRCODE='42501';
  END IF;
  SELECT * INTO v_row FROM public.warehouses
  WHERE id=p_warehouse_id AND company_id=p_company_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Warehouse not found' USING ERRCODE='P0002'; END IF;
  INSERT INTO public.audit_logs(action,entity_type,entity_id,summary,payload,user_id,company_id,created_at)
  VALUES('warehouse.delete','warehouse',p_warehouse_id,'حذف المخزن '||v_row.name,
    jsonb_build_object('before',to_jsonb(v_row))::text,v_profile_id,p_company_id,now());
  DELETE FROM public.warehouses WHERE id=p_warehouse_id AND company_id=p_company_id;
  RETURN jsonb_build_object('id',p_warehouse_id,'deleted',TRUE);
END
$$;
REVOKE ALL ON FUNCTION public.delete_warehouse(integer,integer) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.delete_warehouse(integer,integer) TO authenticated;
