-- Keep the item master, opening stock receipt and journal entry atomic.
-- The item creation key is replay-safe; the nested receipt has its own key.
ALTER TABLE public.items
  ADD COLUMN IF NOT EXISTS wholesale_price numeric(18,6) NOT NULL DEFAULT 0;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname='ck_items_wholesale_price_nonnegative'
      AND conrelid='public.items'::regclass
  ) THEN
    ALTER TABLE public.items
      ADD CONSTRAINT ck_items_wholesale_price_nonnegative CHECK (wholesale_price >= 0);
  END IF;
END
$$;

COMMENT ON COLUMN public.items.wholesale_price IS 'Company-specific wholesale sale price for the item master.';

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
  v_wholesale numeric(18,6);
  v_opening_quantity numeric(18,4) := 0;
  v_opening_unit_cost numeric(18,6) := 0;
  v_idempotency_key text := '';
  v_idempotency_status integer;
  v_idempotency_body text;
  v_opening_result jsonb;
  v_response jsonb;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Authentication required' USING ERRCODE='42501';
  END IF;
  v_profile_id := private.current_profile_id();
  IF v_profile_id IS NULL OR NOT private.has_permission(p_company_id,'item:manage') THEN
    RAISE EXCEPTION 'Item management permission required' USING ERRCODE='42501';
  END IF;

  v_idempotency_key := COALESCE(NULLIF(btrim(p_payload->>'idempotency_key'),''),'');
  v_opening_quantity := COALESCE(NULLIF(p_payload->>'opening_quantity','')::numeric,0);
  v_opening_unit_cost := COALESCE(
    NULLIF(p_payload->>'opening_unit_cost','')::numeric,
    COALESCE(NULLIF(p_payload->>'purchase_price','')::numeric,0)
  );
  v_wholesale := COALESCE(NULLIF(p_payload->>'wholesale_price','')::numeric,0);
  IF v_opening_quantity>0 AND NOT private.has_permission(p_company_id,'stock:manage') THEN
    RAISE EXCEPTION 'Stock management permission required for opening balance' USING ERRCODE='42501';
  END IF;

  IF v_idempotency_key<>'' THEN
    IF length(v_idempotency_key)<8 OR length(v_idempotency_key)>80 THEN
      RAISE EXCEPTION 'Item creation idempotency key must contain 8 to 80 characters' USING ERRCODE='22023';
    END IF;
    INSERT INTO public.idempotency_keys(key,endpoint,response_status,response_body,created_at,company_id)
    VALUES(v_idempotency_key,'inventory.item.create',0,'',now(),p_company_id)
    ON CONFLICT(company_id,key) DO NOTHING;
    SELECT response_status,response_body INTO v_idempotency_status,v_idempotency_body
    FROM public.idempotency_keys
    WHERE company_id=p_company_id AND key=v_idempotency_key FOR UPDATE;
    IF EXISTS(
      SELECT 1 FROM public.idempotency_keys
      WHERE company_id=p_company_id AND key=v_idempotency_key AND endpoint<>'inventory.item.create'
    ) THEN
      RAISE EXCEPTION 'Idempotency key is already reserved by another operation' USING ERRCODE='23505';
    END IF;
    IF v_idempotency_status>0 THEN RETURN v_idempotency_body::jsonb; END IF;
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
     OR v_wholesale<0
     OR COALESCE((p_payload->>'reorder_level')::numeric,0)<0 THEN
    RAISE EXCEPTION 'Prices and reorder level cannot be negative' USING ERRCODE='22023';
  END IF;
  IF v_opening_quantity<0 OR v_opening_unit_cost<0 THEN
    RAISE EXCEPTION 'Opening quantity and unit cost cannot be negative' USING ERRCODE='22023';
  END IF;
  IF v_opening_quantity>0 AND (
    NOT v_track OR v_type='service' OR v_warehouse_id IS NULL OR v_idempotency_key=''
  ) THEN
    RAISE EXCEPTION 'Opening stock requires a tracked stock item, active default warehouse and idempotency key' USING ERRCODE='22023';
  END IF;
  IF v_opening_quantity>0 AND length(v_idempotency_key)>67 THEN
    RAISE EXCEPTION 'Opening stock idempotency key is too long' USING ERRCODE='22023';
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
    track_inventory,has_variants,purchase_price,sale_price,wholesale_price,tax_code_id,
    reorder_level,default_warehouse_id,image_url,notes,is_active,company_id
  ) VALUES(
    v_code,v_name,v_name_ar,COALESCE(p_payload->>'description',''),v_type,
    v_group_id,v_unit_id,v_track,jsonb_array_length(v_variants)>0 OR COALESCE((p_payload->>'has_variants')::boolean,FALSE),
    COALESCE((p_payload->>'purchase_price')::numeric,0),
    COALESCE((p_payload->>'sale_price')::numeric,0),v_wholesale,v_tax_id,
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

  v_response:=jsonb_set(to_jsonb(v_item),'{"variants"}',v_variant_rows,TRUE);
  IF v_opening_quantity>0 THEN
    v_opening_result:=public.record_manual_stock_movement(
      p_company_id,
      jsonb_build_object(
        'kind','receipt',
        'item_id',v_item.id,
        'variant_id',NULLIF(p_payload->>'opening_variant_id','')::integer,
        'warehouse_id',v_warehouse_id,
        'quantity',v_opening_quantity,
        'unit_cost',v_opening_unit_cost,
        'movement_date',COALESCE(NULLIF(p_payload->>'opening_date',''),CURRENT_DATE::text),
        'reference',COALESCE(NULLIF(p_payload->>'opening_reference',''),'OP-'||v_item.id::text),
        'notes',COALESCE(NULLIF(p_payload->>'opening_notes',''),'رصيد افتتاحي صنف: '||v_item.name_ar),
        'idempotency_key','item-opening:'||v_idempotency_key
      )
    );
    v_response:=v_response||jsonb_build_object('opening_balance',v_opening_result);
  END IF;
  IF v_idempotency_key<>'' THEN
    UPDATE public.idempotency_keys
    SET response_status=201,response_body=v_response::text
    WHERE company_id=p_company_id AND key=v_idempotency_key;
  END IF;
  RETURN v_response;
END
$;

REVOKE ALL ON FUNCTION public.create_item_with_variants(integer,jsonb) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.create_item_with_variants(integer,jsonb) TO authenticated;

CREATE OR REPLACE FUNCTION public.update_item(p_company_id integer, p_item_id integer, p_payload jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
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
  v_wholesale numeric(18,6);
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
  -- Preserve legacy Manager classifications until an authorized user explicitly
  -- reclassifies the item; never silently turn finished garments into purchases.
  v_type:=CASE WHEN p_payload ? 'item_type' THEN COALESCE(p_payload->>'item_type','')
   ELSE v_item.item_type END;
  v_group_id:=CASE WHEN p_payload ? 'item_group_id' THEN NULLIF(p_payload->>'item_group_id','')::integer ELSE v_item.item_group_id END;
  v_unit_id:=CASE WHEN p_payload ? 'base_unit_id' THEN NULLIF(p_payload->>'base_unit_id','')::integer ELSE v_item.base_unit_id END;
  v_tax_id:=CASE WHEN p_payload ? 'tax_code_id' THEN NULLIF(p_payload->>'tax_code_id','')::integer ELSE v_item.tax_code_id END;
  v_warehouse_id:=CASE WHEN p_payload ? 'default_warehouse_id' THEN NULLIF(p_payload->>'default_warehouse_id','')::integer ELSE v_item.default_warehouse_id END;
  v_purchase:=CASE WHEN p_payload ? 'purchase_price' THEN COALESCE((p_payload->>'purchase_price')::numeric,v_item.purchase_price) ELSE v_item.purchase_price END;
  v_sale:=CASE WHEN p_payload ? 'sale_price' THEN COALESCE((p_payload->>'sale_price')::numeric,v_item.sale_price) ELSE v_item.sale_price END;
  v_wholesale:=CASE WHEN p_payload ? 'wholesale_price' THEN COALESCE((p_payload->>'wholesale_price')::numeric,v_item.wholesale_price) ELSE v_item.wholesale_price END;
  v_reorder:=CASE WHEN p_payload ? 'reorder_level' THEN COALESCE((p_payload->>'reorder_level')::numeric,v_item.reorder_level) ELSE v_item.reorder_level END;
  v_track:=CASE WHEN p_payload ? 'track_inventory' THEN COALESCE((p_payload->>'track_inventory')::boolean,v_item.track_inventory) ELSE v_item.track_inventory END;
  v_active:=CASE WHEN p_payload ? 'is_active' THEN COALESCE((p_payload->>'is_active')::boolean,v_item.is_active) ELSE v_item.is_active END;
  v_has_variants:=CASE WHEN p_payload ? 'has_variants' THEN COALESCE((p_payload->>'has_variants')::boolean,v_item.has_variants) ELSE v_item.has_variants END;

  IF v_code='' OR length(v_code)>40 OR v_name='' OR length(v_name)>200 OR length(v_name_ar)>200 THEN
    RAISE EXCEPTION 'Valid item code and name are required' USING ERRCODE='22023';
  END IF;
  IF v_type NOT IN ('purchased','manufactured','both','service') AND NOT (v_type='product' AND v_item.item_type='product') THEN
    RAISE EXCEPTION 'Invalid item type' USING ERRCODE='22023';
  END IF;
  IF v_purchase<0 OR v_sale<0 OR v_wholesale<0 OR v_reorder<0 THEN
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
    purchase_price=v_purchase,sale_price=v_sale,wholesale_price=v_wholesale,tax_code_id=v_tax_id,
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
$function$

REVOKE ALL ON FUNCTION public.update_item(integer,integer,jsonb) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.update_item(integer,integer,jsonb) TO authenticated;
