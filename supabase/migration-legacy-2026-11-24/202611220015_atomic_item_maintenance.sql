-- Atomic item maintenance: edits and added variants are company-scoped,
-- audited, and validated in PostgreSQL rather than relying on browser CRUD.
CREATE OR REPLACE FUNCTION public.update_item(
  p_company_id integer,
  p_item_id integer,
  p_payload jsonb
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_profile_id integer;
  v_item public.items%ROWTYPE;
  v_code text;
  v_name text;
  v_name_ar text;
  v_type text;
  v_group_id integer;
  v_unit_id integer;
  v_tax_id integer;
  v_warehouse_id integer;
  v_purchase numeric(18,6);
  v_sale numeric(18,6);
  v_reorder numeric(18,4);
  v_track boolean;
  v_active boolean;
  v_has_variants boolean;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Authentication required' USING ERRCODE='42501';
  END IF;
  v_profile_id:=private.current_profile_id();
  IF v_profile_id IS NULL OR NOT private.has_permission(p_company_id,'item:manage') THEN
    RAISE EXCEPTION 'Item management permission required' USING ERRCODE='42501';
  END IF;

  SELECT * INTO v_item FROM public.items
  WHERE id=p_item_id AND company_id=p_company_id
  FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Item not found' USING ERRCODE='P0002'; END IF;

  v_code:=CASE WHEN p_payload ? 'code' THEN btrim(COALESCE(p_payload->>'code','')) ELSE v_item.code END;
  v_name:=CASE WHEN p_payload ? 'name' THEN btrim(COALESCE(p_payload->>'name','')) ELSE v_item.name END;
  v_name_ar:=CASE WHEN p_payload ? 'name_ar' THEN btrim(COALESCE(p_payload->>'name_ar','')) ELSE v_item.name_ar END;
  -- Older imports stored types outside the allowed set (e.g. 'product'), which
  -- made every later edit fail on the stored value rather than the new one.
  v_type:=CASE WHEN p_payload ? 'item_type' THEN COALESCE(p_payload->>'item_type','')
   WHEN v_item.item_type IN ('purchased','manufactured','both','service') THEN v_item.item_type
   ELSE 'purchased' END;
  v_group_id:=CASE WHEN p_payload ? 'item_group_id' THEN NULLIF(p_payload->>'item_group_id','')::integer ELSE v_item.item_group_id END;
  v_unit_id:=CASE WHEN p_payload ? 'base_unit_id' THEN NULLIF(p_payload->>'base_unit_id','')::integer ELSE v_item.base_unit_id END;
  v_tax_id:=CASE WHEN p_payload ? 'tax_code_id' THEN NULLIF(p_payload->>'tax_code_id','')::integer ELSE v_item.tax_code_id END;
  v_warehouse_id:=CASE WHEN p_payload ? 'default_warehouse_id' THEN NULLIF(p_payload->>'default_warehouse_id','')::integer ELSE v_item.default_warehouse_id END;
  v_purchase:=CASE WHEN p_payload ? 'purchase_price' THEN COALESCE((p_payload->>'purchase_price')::numeric,v_item.purchase_price) ELSE v_item.purchase_price END;
  v_sale:=CASE WHEN p_payload ? 'sale_price' THEN COALESCE((p_payload->>'sale_price')::numeric,v_item.sale_price) ELSE v_item.sale_price END;
  v_reorder:=CASE WHEN p_payload ? 'reorder_level' THEN COALESCE((p_payload->>'reorder_level')::numeric,v_item.reorder_level) ELSE v_item.reorder_level END;
  v_track:=CASE WHEN p_payload ? 'track_inventory' THEN COALESCE((p_payload->>'track_inventory')::boolean,v_item.track_inventory) ELSE v_item.track_inventory END;
  v_active:=CASE WHEN p_payload ? 'is_active' THEN COALESCE((p_payload->>'is_active')::boolean,v_item.is_active) ELSE v_item.is_active END;
  v_has_variants:=CASE WHEN p_payload ? 'has_variants' THEN COALESCE((p_payload->>'has_variants')::boolean,v_item.has_variants) ELSE v_item.has_variants END;

  IF v_code='' OR length(v_code)>40 OR v_name='' OR length(v_name)>200 OR length(v_name_ar)>200 THEN
    RAISE EXCEPTION 'Valid item code and name are required' USING ERRCODE='22023';
  END IF;
  IF v_type NOT IN ('purchased','manufactured','both','service') THEN
    RAISE EXCEPTION 'Invalid item type' USING ERRCODE='22023';
  END IF;
  IF v_purchase<0 OR v_sale<0 OR v_reorder<0 THEN
    RAISE EXCEPTION 'Prices and reorder level cannot be negative' USING ERRCODE='22023';
  END IF;
  IF v_unit_id IS NOT NULL AND NOT EXISTS(
    SELECT 1 FROM public.units_of_measure WHERE id=v_unit_id AND company_id=p_company_id AND is_active
  ) THEN RAISE EXCEPTION 'Base unit is invalid or belongs to another company' USING ERRCODE='23503'; END IF;
  IF v_group_id IS NOT NULL AND NOT EXISTS(
    SELECT 1 FROM public.item_groups WHERE id=v_group_id AND company_id=p_company_id
  ) THEN RAISE EXCEPTION 'Item group is invalid or belongs to another company' USING ERRCODE='23503'; END IF;
  IF v_tax_id IS NOT NULL AND NOT EXISTS(
    SELECT 1 FROM public.tax_codes WHERE id=v_tax_id AND company_id=p_company_id AND is_active
  ) THEN RAISE EXCEPTION 'Tax code is invalid or belongs to another company' USING ERRCODE='23503'; END IF;
  IF v_warehouse_id IS NOT NULL AND NOT EXISTS(
    SELECT 1 FROM public.warehouses WHERE id=v_warehouse_id AND company_id=p_company_id AND is_active AND NOT is_group
  ) THEN RAISE EXCEPTION 'Default warehouse is invalid or belongs to another company' USING ERRCODE='23503'; END IF;
  -- The flag may never hide existing variants from the catalogue or scanner.
  v_has_variants:=v_has_variants OR EXISTS(
    SELECT 1 FROM public.item_variants WHERE item_id=p_item_id AND company_id=p_company_id
  );

  UPDATE public.items SET
    code=v_code,name=v_name,name_ar=v_name_ar,
    description=CASE WHEN p_payload ? 'description' THEN COALESCE(p_payload->>'description','') ELSE description END,
    item_type=v_type,item_group_id=v_group_id,base_unit_id=v_unit_id,
    track_inventory=v_track,has_variants=v_has_variants,
    purchase_price=v_purchase,sale_price=v_sale,tax_code_id=v_tax_id,
    reorder_level=v_reorder,default_warehouse_id=v_warehouse_id,
    image_url=CASE WHEN p_payload ? 'image_url' THEN COALESCE(p_payload->>'image_url','') ELSE image_url END,
    notes=CASE WHEN p_payload ? 'notes' THEN COALESCE(p_payload->>'notes','') ELSE notes END,
    is_active=v_active,updated_at=now()
  WHERE id=p_item_id AND company_id=p_company_id
  RETURNING * INTO v_item;

  INSERT INTO public.audit_logs(action,entity_type,entity_id,summary,payload,user_id,company_id,created_at)
  VALUES('item.update','item',p_item_id,'تعديل الصنف '||v_item.code,
    jsonb_build_object('changed_fields',p_payload)::text,v_profile_id,p_company_id,now());
  RETURN to_jsonb(v_item);
END
$$;

CREATE OR REPLACE FUNCTION public.add_item_variant(
  p_company_id integer,
  p_item_id integer,
  p_payload jsonb
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_profile_id integer;
  v_item public.items%ROWTYPE;
  v_variant public.item_variants%ROWTYPE;
  v_code text;
  v_barcode text;
  v_colour text;
  v_size text;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Authentication required' USING ERRCODE='42501';
  END IF;
  v_profile_id:=private.current_profile_id();
  IF v_profile_id IS NULL OR NOT private.has_permission(p_company_id,'item:manage') THEN
    RAISE EXCEPTION 'Item management permission required' USING ERRCODE='42501';
  END IF;
  SELECT * INTO v_item FROM public.items
  WHERE id=p_item_id AND company_id=p_company_id
  FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Item not found' USING ERRCODE='P0002'; END IF;

  v_colour:=btrim(COALESCE(p_payload->>'colour',''));
  v_size:=btrim(COALESCE(p_payload->>'size',''));
  v_code:=btrim(COALESCE(p_payload->>'code',''));
  v_barcode:=btrim(COALESCE(p_payload->>'barcode',''));
  IF v_code='' THEN
    SELECT v_item.code||'-V'||lpad((count(*)+1)::text,3,'0') INTO v_code
    FROM public.item_variants WHERE company_id=p_company_id AND item_id=p_item_id;
  END IF;
  IF length(v_code)>60 OR length(v_barcode)>80 OR length(v_colour)>60 OR length(v_size)>60 THEN
    RAISE EXCEPTION 'Variant code, barcode, colour or size is too long' USING ERRCODE='22023';
  END IF;
  IF v_code='' THEN RAISE EXCEPTION 'Variant code is required' USING ERRCODE='22023'; END IF;
  IF v_barcode<>'' AND EXISTS(
    SELECT 1 FROM public.item_variants WHERE company_id=p_company_id AND barcode=v_barcode
  ) THEN RAISE EXCEPTION 'Barcode is already assigned to another variant in this company' USING ERRCODE='23505'; END IF;

  INSERT INTO public.item_variants(
    item_id,code,colour,size,attributes,barcode,is_active,company_id
  ) VALUES(
    p_item_id,v_code,v_colour,v_size,COALESCE(p_payload->>'attributes','{}'),v_barcode,TRUE,p_company_id
  ) RETURNING * INTO v_variant;
  UPDATE public.items SET has_variants=TRUE,updated_at=now()
  WHERE id=p_item_id AND company_id=p_company_id;

  INSERT INTO public.audit_logs(action,entity_type,entity_id,summary,payload,user_id,company_id,created_at)
  VALUES('item.variant.add','item',p_item_id,'إضافة متغير للصنف '||v_item.code,
    jsonb_build_object('variant_id',v_variant.id,'code',v_variant.code,
      'colour',v_variant.colour,'size',v_variant.size,'barcode',v_variant.barcode)::text,
    v_profile_id,p_company_id,now());
  RETURN to_jsonb(v_variant);
END
$$;

REVOKE ALL ON FUNCTION public.update_item(integer,integer,jsonb) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.update_item(integer,integer,jsonb) TO authenticated;
REVOKE ALL ON FUNCTION public.add_item_variant(integer,integer,jsonb) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.add_item_variant(integer,integer,jsonb) TO authenticated;
