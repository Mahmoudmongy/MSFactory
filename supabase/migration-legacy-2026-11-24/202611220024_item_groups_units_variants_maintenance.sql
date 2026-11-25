-- Complete company-scoped maintenance for item groups, units and variants.
CREATE OR REPLACE FUNCTION public.create_item_group(p_company_id integer,p_payload jsonb)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=''
AS $$
DECLARE v_actor integer; v_name text; v_parent integer; v_row public.item_groups%ROWTYPE;
BEGIN
 IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Authentication required' USING ERRCODE='42501'; END IF;
 v_actor:=private.current_profile_id();
 IF v_actor IS NULL OR NOT private.has_permission(p_company_id,'item:manage') THEN RAISE EXCEPTION 'Item management permission required' USING ERRCODE='42501'; END IF;
 v_name:=btrim(COALESCE(p_payload->>'name',''));
 v_parent:=NULLIF(p_payload->>'parent_id','')::integer;
 IF v_name='' OR length(v_name)>120 THEN RAISE EXCEPTION 'A valid item group name is required' USING ERRCODE='22023'; END IF;
 IF v_parent IS NOT NULL AND NOT EXISTS(SELECT 1 FROM public.item_groups WHERE id=v_parent AND company_id=p_company_id) THEN
  RAISE EXCEPTION 'Parent group must belong to this company' USING ERRCODE='23503';
 END IF;
 IF EXISTS(SELECT 1 FROM public.item_groups WHERE company_id=p_company_id AND parent_id IS NOT DISTINCT FROM v_parent AND lower(name)=lower(v_name)) THEN
  RAISE EXCEPTION 'An item group with this name already exists at this level' USING ERRCODE='23505';
 END IF;
 INSERT INTO public.item_groups(name,parent_id,company_id,created_at,updated_at)
 VALUES(v_name,v_parent,p_company_id,now(),now()) RETURNING * INTO v_row;
 INSERT INTO public.audit_logs(action,entity_type,entity_id,summary,payload,user_id,company_id,created_at)
 VALUES('item_group.create','item_group',v_row.id,'إضافة مجموعة أصناف: '||v_name,to_jsonb(v_row)::text,v_actor,p_company_id,now());
 RETURN to_jsonb(v_row);
END $$;
REVOKE ALL ON FUNCTION public.create_item_group(integer,jsonb) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.create_item_group(integer,jsonb) TO authenticated;

CREATE OR REPLACE FUNCTION public.update_item_group(p_company_id integer,p_group_id integer,p_payload jsonb)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=''
AS $$
DECLARE v_actor integer; v_row public.item_groups%ROWTYPE; v_before public.item_groups%ROWTYPE; v_name text; v_parent integer; v_cycle boolean:=false;
BEGIN
 IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Authentication required' USING ERRCODE='42501'; END IF;
 v_actor:=private.current_profile_id();
 IF v_actor IS NULL OR NOT private.has_permission(p_company_id,'item:manage') THEN RAISE EXCEPTION 'Item management permission required' USING ERRCODE='42501'; END IF;
 SELECT * INTO v_row FROM public.item_groups WHERE id=p_group_id AND company_id=p_company_id FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Item group not found' USING ERRCODE='P0002'; END IF;
 v_before:=v_row;
 v_name:=CASE WHEN p_payload ? 'name' THEN btrim(COALESCE(p_payload->>'name','')) ELSE v_row.name END;
 v_parent:=CASE WHEN p_payload ? 'parent_id' THEN NULLIF(p_payload->>'parent_id','')::integer ELSE v_row.parent_id END;
 IF v_name='' OR length(v_name)>120 THEN RAISE EXCEPTION 'A valid item group name is required' USING ERRCODE='22023'; END IF;
 IF v_parent=p_group_id THEN RAISE EXCEPTION 'A group cannot be its own parent' USING ERRCODE='22023'; END IF;
 IF v_parent IS NOT NULL THEN
  IF NOT EXISTS(SELECT 1 FROM public.item_groups WHERE id=v_parent AND company_id=p_company_id) THEN RAISE EXCEPTION 'Parent group must belong to this company' USING ERRCODE='23503'; END IF;
  WITH RECURSIVE descendants(id) AS (
   SELECT id FROM public.item_groups WHERE company_id=p_company_id AND parent_id=p_group_id
   UNION SELECT g.id FROM public.item_groups g JOIN descendants d ON g.parent_id=d.id WHERE g.company_id=p_company_id
  ) SELECT EXISTS(SELECT 1 FROM descendants WHERE id=v_parent) INTO v_cycle;
  IF v_cycle THEN RAISE EXCEPTION 'Moving this group would create a parent cycle' USING ERRCODE='22023'; END IF;
 END IF;
 IF EXISTS(SELECT 1 FROM public.item_groups WHERE company_id=p_company_id AND id<>p_group_id AND parent_id IS NOT DISTINCT FROM v_parent AND lower(name)=lower(v_name)) THEN
  RAISE EXCEPTION 'An item group with this name already exists at this level' USING ERRCODE='23505';
 END IF;
 UPDATE public.item_groups SET name=v_name,parent_id=v_parent,updated_at=now()
 WHERE id=p_group_id AND company_id=p_company_id RETURNING * INTO v_row;
 INSERT INTO public.audit_logs(action,entity_type,entity_id,summary,payload,user_id,company_id,created_at)
 VALUES('item_group.update','item_group',v_row.id,'تعديل مجموعة الأصناف: '||v_name,
  jsonb_build_object('before',to_jsonb(v_before),'after',to_jsonb(v_row))::text,v_actor,p_company_id,now());
 RETURN to_jsonb(v_row);
END $$;
REVOKE ALL ON FUNCTION public.update_item_group(integer,integer,jsonb) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.update_item_group(integer,integer,jsonb) TO authenticated;

CREATE OR REPLACE FUNCTION public.delete_item_group(p_company_id integer,p_group_id integer)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=''
AS $$
DECLARE v_actor integer; v_row public.item_groups%ROWTYPE;
BEGIN
 IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Authentication required' USING ERRCODE='42501'; END IF;
 v_actor:=private.current_profile_id();
 IF v_actor IS NULL OR NOT private.has_permission(p_company_id,'item:manage') THEN RAISE EXCEPTION 'Item management permission required' USING ERRCODE='42501'; END IF;
 SELECT * INTO v_row FROM public.item_groups WHERE id=p_group_id AND company_id=p_company_id FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Item group not found' USING ERRCODE='P0002'; END IF;
 IF EXISTS(SELECT 1 FROM public.items WHERE company_id=p_company_id AND item_group_id=p_group_id)
  OR EXISTS(SELECT 1 FROM public.item_groups WHERE company_id=p_company_id AND parent_id=p_group_id) THEN
  RAISE EXCEPTION 'Cannot delete a group that contains items or child groups' USING ERRCODE='23503';
 END IF;
 DELETE FROM public.item_groups WHERE id=p_group_id AND company_id=p_company_id;
 INSERT INTO public.audit_logs(action,entity_type,entity_id,summary,payload,user_id,company_id,created_at)
 VALUES('item_group.delete','item_group',v_row.id,'حذف مجموعة الأصناف: '||v_row.name,to_jsonb(v_row)::text,v_actor,p_company_id,now());
 RETURN jsonb_build_object('id',p_group_id,'deleted',true);
END $$;
REVOKE ALL ON FUNCTION public.delete_item_group(integer,integer) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.delete_item_group(integer,integer) TO authenticated;

CREATE OR REPLACE FUNCTION public.create_unit(p_company_id integer,p_payload jsonb)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=''
AS $$
DECLARE v_actor integer; v_code text; v_name text; v_name_ar text; v_row public.units_of_measure%ROWTYPE;
BEGIN
 IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Authentication required' USING ERRCODE='42501'; END IF;
 v_actor:=private.current_profile_id();
 IF v_actor IS NULL OR NOT private.has_permission(p_company_id,'item:manage') THEN RAISE EXCEPTION 'Item management permission required' USING ERRCODE='42501'; END IF;
 v_code:=upper(btrim(COALESCE(p_payload->>'code','')));
 v_name:=btrim(COALESCE(p_payload->>'name',''));
 v_name_ar:=btrim(COALESCE(p_payload->>'name_ar',v_name));
 IF v_code='' OR length(v_code)>20 OR v_name='' OR length(v_name)>80 OR length(v_name_ar)>80 THEN
  RAISE EXCEPTION 'Unit code and names are required and must fit their limits' USING ERRCODE='22023';
 END IF;
 INSERT INTO public.units_of_measure(code,name,name_ar,is_active,company_id,created_at,updated_at)
 VALUES(v_code,v_name,v_name_ar,TRUE,p_company_id,now(),now()) RETURNING * INTO v_row;
 INSERT INTO public.audit_logs(action,entity_type,entity_id,summary,payload,user_id,company_id,created_at)
 VALUES('unit.create','unit',v_row.id,'إضافة وحدة قياس: '||v_name_ar,to_jsonb(v_row)::text,v_actor,p_company_id,now());
 RETURN to_jsonb(v_row);
END $$;
REVOKE ALL ON FUNCTION public.create_unit(integer,jsonb) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.create_unit(integer,jsonb) TO authenticated;

CREATE OR REPLACE FUNCTION public.update_unit(p_company_id integer,p_unit_id integer,p_payload jsonb)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=''
AS $$
DECLARE v_actor integer; v_row public.units_of_measure%ROWTYPE; v_before public.units_of_measure%ROWTYPE; v_code text; v_name text; v_name_ar text; v_active boolean;
BEGIN
 IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Authentication required' USING ERRCODE='42501'; END IF;
 v_actor:=private.current_profile_id();
 IF v_actor IS NULL OR NOT private.has_permission(p_company_id,'item:manage') THEN RAISE EXCEPTION 'Item management permission required' USING ERRCODE='42501'; END IF;
 SELECT * INTO v_row FROM public.units_of_measure WHERE id=p_unit_id AND company_id=p_company_id FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Unit not found' USING ERRCODE='P0002'; END IF;
 v_before:=v_row;
 v_code:=CASE WHEN p_payload ? 'code' THEN upper(btrim(COALESCE(p_payload->>'code',''))) ELSE v_row.code END;
 v_name:=CASE WHEN p_payload ? 'name' THEN btrim(COALESCE(p_payload->>'name','')) ELSE v_row.name END;
 v_name_ar:=CASE WHEN p_payload ? 'name_ar' THEN btrim(COALESCE(p_payload->>'name_ar','')) ELSE v_row.name_ar END;
 v_active:=CASE WHEN p_payload ? 'is_active' THEN COALESCE((p_payload->>'is_active')::boolean,v_row.is_active) ELSE v_row.is_active END;
 IF v_code='' OR length(v_code)>20 OR v_name='' OR length(v_name)>80 OR length(v_name_ar)>80 THEN
  RAISE EXCEPTION 'Unit code and names are required and must fit their limits' USING ERRCODE='22023';
 END IF;
 UPDATE public.units_of_measure SET code=v_code,name=v_name,name_ar=v_name_ar,is_active=v_active,updated_at=now()
 WHERE id=p_unit_id AND company_id=p_company_id RETURNING * INTO v_row;
 INSERT INTO public.audit_logs(action,entity_type,entity_id,summary,payload,user_id,company_id,created_at)
 VALUES('unit.update','unit',v_row.id,'تعديل وحدة القياس: '||v_name_ar,
  jsonb_build_object('before',to_jsonb(v_before),'after',to_jsonb(v_row))::text,v_actor,p_company_id,now());
 RETURN to_jsonb(v_row);
END $$;
REVOKE ALL ON FUNCTION public.update_unit(integer,integer,jsonb) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.update_unit(integer,integer,jsonb) TO authenticated;

CREATE OR REPLACE FUNCTION public.update_item_variant(
 p_company_id integer,p_item_id integer,p_variant_id integer,p_payload jsonb
)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=''
AS $$
DECLARE v_actor integer; v_item public.items%ROWTYPE; v_row public.item_variants%ROWTYPE; v_before public.item_variants%ROWTYPE;
 v_code text; v_colour text; v_size text; v_attributes text; v_barcode text; v_active boolean; v_on_hand numeric(18,4);
BEGIN
 IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Authentication required' USING ERRCODE='42501'; END IF;
 v_actor:=private.current_profile_id();
 IF v_actor IS NULL OR NOT private.has_permission(p_company_id,'item:manage') THEN RAISE EXCEPTION 'Item management permission required' USING ERRCODE='42501'; END IF;
 SELECT * INTO v_item FROM public.items WHERE id=p_item_id AND company_id=p_company_id FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Item not found' USING ERRCODE='P0002'; END IF;
 SELECT * INTO v_row FROM public.item_variants WHERE id=p_variant_id AND item_id=p_item_id AND company_id=p_company_id FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Item variant not found' USING ERRCODE='P0002'; END IF;
 v_before:=v_row;
 v_code:=CASE WHEN p_payload ? 'code' THEN btrim(COALESCE(p_payload->>'code','')) ELSE v_row.code END;
 v_colour:=CASE WHEN p_payload ? 'colour' THEN btrim(COALESCE(p_payload->>'colour','')) ELSE v_row.colour END;
 v_size:=CASE WHEN p_payload ? 'size' THEN btrim(COALESCE(p_payload->>'size','')) ELSE v_row.size END;
 v_attributes:=CASE WHEN p_payload ? 'attributes' THEN COALESCE(p_payload->>'attributes','{}') ELSE v_row.attributes END;
 v_barcode:=CASE WHEN p_payload ? 'barcode' THEN btrim(COALESCE(p_payload->>'barcode','')) ELSE v_row.barcode END;
 v_active:=CASE WHEN p_payload ? 'is_active' THEN COALESCE((p_payload->>'is_active')::boolean,v_row.is_active) ELSE v_row.is_active END;
 IF v_code='' OR length(v_code)>60 OR length(v_colour)>60 OR length(v_size)>60 OR length(v_barcode)>80 THEN
  RAISE EXCEPTION 'Variant code, colour, size or barcode is invalid' USING ERRCODE='22023';
 END IF;
 IF NOT v_active THEN
  SELECT COALESCE(sum(quantity),0) INTO v_on_hand FROM public.stock_movements
  WHERE company_id=p_company_id AND item_id=p_item_id AND variant_id=p_variant_id;
  IF v_on_hand<>0 THEN RAISE EXCEPTION 'Cannot deactivate a variant with stock on hand' USING ERRCODE='23514'; END IF;
 END IF;
 UPDATE public.item_variants SET code=v_code,colour=v_colour,size=v_size,attributes=v_attributes,
  barcode=v_barcode,is_active=v_active,updated_at=now()
 WHERE id=p_variant_id AND item_id=p_item_id AND company_id=p_company_id RETURNING * INTO v_row;
 INSERT INTO public.audit_logs(action,entity_type,entity_id,summary,payload,user_id,company_id,created_at)
 VALUES('item_variant.update','item_variant',v_row.id,'تعديل متغير الصنف: '||v_item.name_ar,
  jsonb_build_object('before',to_jsonb(v_before),'after',to_jsonb(v_row))::text,v_actor,p_company_id,now());
 RETURN to_jsonb(v_row);
END $$;
REVOKE ALL ON FUNCTION public.update_item_variant(integer,integer,integer,jsonb) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.update_item_variant(integer,integer,integer,jsonb) TO authenticated;
