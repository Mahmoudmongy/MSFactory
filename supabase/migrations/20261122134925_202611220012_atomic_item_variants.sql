-- Atomic item + colour/size variant creation. This prevents an item from
-- being left half-created when a later variant insert fails.
CREATE OR REPLACE FUNCTION public.create_item_with_variants(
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
  v_type text;
  v_unit_id integer;
  v_group_id integer;
  v_tax_id integer;
  v_warehouse_id integer;
  v_track boolean;
  v_variants jsonb;
  v_variant jsonb;
  v_variant_row public.item_variants%ROWTYPE;
  v_item public.items%ROWTYPE;
  v_variant_rows jsonb := '[]'::jsonb;
  v_index integer := 0;
  v_barcode text;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Authentication required' USING ERRCODE='42501';
  END IF;
  v_profile_id := private.current_profile_id();
  IF v_profile_id IS NULL OR NOT private.has_permission(p_company_id,'item:manage') THEN
    RAISE EXCEPTION 'Item management permission required' USING ERRCODE='42501';
  END IF;

  v_name := btrim(COALESCE(p_payload->>'name',''));
  v_name_ar := btrim(COALESCE(p_payload->>'name_ar',v_name));
  v_type := COALESCE(NULLIF(p_payload->>'item_type',''),'purchased');
  v_code := COALESCE(NULLIF(btrim(p_payload->>'code'),''),private.next_number(p_company_id,'item','ITM',5));
  v_unit_id := NULLIF(p_payload->>'base_unit_id','')::integer;
  v_group_id := NULLIF(p_payload->>'item_group_id','')::integer;
  v_tax_id := NULLIF(p_payload->>'tax_code_id','')::integer;
  v_warehouse_id := NULLIF(p_payload->>'default_warehouse_id','')::integer;
  v_track := COALESCE((p_payload->>'track_inventory')::boolean,TRUE);
  v_variants := COALESCE(p_payload->'variants','[]'::jsonb);

  IF v_name='' OR length(v_name)>200 OR length(v_name_ar)>200 THEN
    RAISE EXCEPTION 'A valid item name is required' USING ERRCODE='22023';
  END IF;
  IF length(v_code)>40 OR v_code='' THEN
    RAISE EXCEPTION 'Item code must contain 1 to 40 characters' USING ERRCODE='22023';
  END IF;
  IF v_type NOT IN ('purchased','manufactured','both','service') THEN
    RAISE EXCEPTION 'Invalid item type' USING ERRCODE='22023';
  END IF;
  IF jsonb_typeof(v_variants) IS DISTINCT FROM 'array' OR jsonb_array_length(v_variants)>500 THEN
    RAISE EXCEPTION 'Variants must be an array of at most 500 rows' USING ERRCODE='22023';
  END IF;
  IF COALESCE((p_payload->>'purchase_price')::numeric,0)<0
     OR COALESCE((p_payload->>'sale_price')::numeric,0)<0
     OR COALESCE((p_payload->>'reorder_level')::numeric,0)<0 THEN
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

  IF EXISTS(
    SELECT 1 FROM jsonb_array_elements(v_variants) WITH ORDINALITY AS a(value,ordinality)
    JOIN jsonb_array_elements(v_variants) WITH ORDINALITY AS b(value,ordinality)
      ON a.ordinality < b.ordinality
    WHERE NULLIF(a.value->>'code','') IS NOT NULL
      AND a.value->>'code'=b.value->>'code'
  ) THEN
    RAISE EXCEPTION 'Variant codes must be unique within the item' USING ERRCODE='23505';
  END IF;
  IF EXISTS(
    SELECT 1 FROM jsonb_array_elements(v_variants) a
    WHERE COALESCE(a.value->>'barcode','')<>''
      AND EXISTS(SELECT 1 FROM public.item_variants iv
        WHERE iv.company_id=p_company_id AND iv.barcode=a.value->>'barcode')
  ) THEN
    RAISE EXCEPTION 'Barcode is already assigned to another variant in this company' USING ERRCODE='23505';
  END IF;
  IF EXISTS(
    SELECT 1 FROM jsonb_array_elements(v_variants) WITH ORDINALITY AS a(value,ordinality)
    JOIN jsonb_array_elements(v_variants) WITH ORDINALITY AS b(value,ordinality) ON a.ordinality < b.ordinality
    WHERE COALESCE(a.value->>'barcode','')<>'' AND a.value->>'barcode'=b.value->>'barcode'
  ) THEN
    RAISE EXCEPTION 'Variant barcodes must be unique within the item' USING ERRCODE='23505';
  END IF;

  INSERT INTO public.items(
    code,name,name_ar,description,item_type,item_group_id,base_unit_id,
    track_inventory,has_variants,purchase_price,sale_price,tax_code_id,
    reorder_level,default_warehouse_id,image_url,notes,is_active,company_id
  ) VALUES(
    v_code,v_name,v_name_ar,COALESCE(p_payload->>'description',''),v_type,
    v_group_id,v_unit_id,v_track,jsonb_array_length(v_variants)>0 OR COALESCE((p_payload->>'has_variants')::boolean,FALSE),
    COALESCE((p_payload->>'purchase_price')::numeric,0),
    COALESCE((p_payload->>'sale_price')::numeric,0),v_tax_id,
    COALESCE((p_payload->>'reorder_level')::numeric,0),v_warehouse_id,
    COALESCE(p_payload->>'image_url',''),COALESCE(p_payload->>'notes',''),
    COALESCE((p_payload->>'is_active')::boolean,TRUE),p_company_id
  ) RETURNING * INTO v_item;

  FOR v_variant IN SELECT value FROM jsonb_array_elements(v_variants)
  LOOP
    v_index:=v_index+1;
    IF jsonb_typeof(v_variant) IS DISTINCT FROM 'object' THEN
      RAISE EXCEPTION 'Each variant must be an object' USING ERRCODE='22023';
    END IF;
    v_barcode:=COALESCE(v_variant->>'barcode','');
    IF length(COALESCE(v_variant->>'code',''))>60 OR length(v_barcode)>80
       OR length(COALESCE(v_variant->>'colour',''))>60 OR length(COALESCE(v_variant->>'size',''))>60 THEN
      RAISE EXCEPTION 'Variant code, barcode, colour or size is too long' USING ERRCODE='22023';
    END IF;
    INSERT INTO public.item_variants(
      item_id,code,colour,size,attributes,barcode,is_active,company_id
    ) VALUES(
      v_item.id,
      COALESCE(NULLIF(v_variant->>'code',''),v_code||'-'||lpad(v_index::text,3,'0')),
      COALESCE(v_variant->>'colour',''),COALESCE(v_variant->>'size',''),
      COALESCE(v_variant->>'attributes','{}'),v_barcode,TRUE,p_company_id
    ) RETURNING * INTO v_variant_row;
    v_variant_rows:=v_variant_rows||jsonb_build_array(to_jsonb(v_variant_row));
  END LOOP;

  RETURN jsonb_set(to_jsonb(v_item),'{"variants"}',v_variant_rows,TRUE);
END
$$;

REVOKE ALL ON FUNCTION public.create_item_with_variants(integer,jsonb) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.create_item_with_variants(integer,jsonb) TO authenticated;

-- Barcodes are lookup keys in the sales/purchase scanner; enforce company-wide
-- uniqueness in the database so concurrent item creation cannot race the RPC check.
CREATE UNIQUE INDEX IF NOT EXISTS uq_item_variants_company_barcode
  ON public.item_variants(company_id,barcode)
  WHERE barcode<>'';
