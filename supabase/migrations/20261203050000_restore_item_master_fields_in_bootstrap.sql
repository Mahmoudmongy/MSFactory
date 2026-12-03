-- Keep the original bootstrap reader as an internal, invoker-security
-- implementation, then enrich its item objects with the fields consumed by
-- read-bridge.js. The preceding manager-editability migration replaced the
-- compact bootstrap and inadvertently omitted these existing item fields.
DO $migration$
BEGIN
  IF to_regprocedure('private.factory_load_bootstrap_base(integer)') IS NULL THEN
    IF to_regprocedure('public.factory_load_bootstrap(integer)') IS NULL THEN
      RAISE EXCEPTION 'Neither public bootstrap nor its private base function exists';
    END IF;
    EXECUTE 'ALTER FUNCTION public.factory_load_bootstrap(integer) SET SCHEMA private';
    EXECUTE 'ALTER FUNCTION private.factory_load_bootstrap(integer) RENAME TO factory_load_bootstrap_base';
  END IF;
END;
$migration$;

REVOKE ALL ON FUNCTION private.factory_load_bootstrap_base(integer) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION private.factory_load_bootstrap_base(integer) TO authenticated;

CREATE OR REPLACE FUNCTION public.factory_load_bootstrap(p_company_id integer)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY INVOKER
SET search_path=''
AS $function$
DECLARE
  v_result jsonb;
  v_items jsonb;
BEGIN
  v_result := private.factory_load_bootstrap_base(p_company_id);

  SELECT COALESCE(
    jsonb_agg(
      item.value || jsonb_build_object(
        'description',COALESCE(source_item.description,''),
        'default_warehouse_id',source_item.default_warehouse_id,
        'wholesale_price',COALESCE(source_item.wholesale_price,0),
        'image_url',COALESCE(source_item.image_url,'')
      )
      ORDER BY item.ordinality
    ),
    '[]'::jsonb
  )
  INTO v_items
  FROM jsonb_array_elements(COALESCE(v_result->'items','[]'::jsonb))
    WITH ORDINALITY AS item(value,ordinality)
  LEFT JOIN public.items AS source_item
    ON source_item.id=(item.value->>'id')::integer
   AND source_item.company_id=p_company_id;

  v_result := jsonb_set(v_result,'{items}',v_items,TRUE);
  RETURN v_result;
END;
$function$;

REVOKE ALL ON FUNCTION public.factory_load_bootstrap(integer) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.factory_load_bootstrap(integer) TO authenticated;

NOTIFY pgrst,'reload schema';
