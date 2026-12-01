-- Fix an ambiguous PL/pgSQL OUT parameter ("id") in the Manager source-object list RPC.
-- The RETURNS TABLE id column shadows import_jobs.id unless the table is qualified.
CREATE OR REPLACE FUNCTION public.get_manager_import_source_objects(
  p_company_id integer,
  p_job_id integer,
  p_source_type text DEFAULT NULL,
  p_search text DEFAULT '',
  p_limit integer DEFAULT 50,
  p_offset integer DEFAULT 0
)
RETURNS TABLE(
  id bigint,
  source_object_key uuid,
  source_type text,
  source_label text,
  source_code text,
  source_timestamp bigint,
  payload jsonb,
  decode_status text,
  decode_error text,
  mapping_status text,
  version integer,
  is_modified boolean,
  updated_at timestamptz,
  mapped_entity text,
  mapped_local_id bigint,
  applied_version integer,
  applied_at timestamptz
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_search text := lower(btrim(coalesce(p_search,'')));
  v_limit integer := greatest(1,least(coalesce(p_limit,50),200));
  v_offset integer := greatest(coalesce(p_offset,0),0);
BEGIN
  IF auth.uid() IS NULL OR NOT private.has_permission(p_company_id,'settings:manage') THEN
    RAISE EXCEPTION 'Manager import settings permission required' USING ERRCODE='42501';
  END IF;
  IF NOT EXISTS (
    SELECT 1
    FROM public.import_jobs AS j
    WHERE j.id=p_job_id
      AND j.company_id=p_company_id
      AND j.source='manager_local_file'
  ) THEN
    RAISE EXCEPTION 'Manager import job not found' USING ERRCODE='P0002';
  END IF;

  RETURN QUERY
  SELECT o.id,o.source_object_key,o.source_type,o.source_label,o.source_code,
         o.source_timestamp,o.payload,o.decode_status,o.decode_error,
         o.mapping_status,o.version,o.is_modified,o.updated_at,
         o.mapped_entity,o.mapped_local_id,o.applied_version,o.applied_at
  FROM public.manager_import_source_objects AS o
  WHERE o.company_id=p_company_id
    AND o.job_id=p_job_id
    AND (p_source_type IS NULL OR o.source_type=p_source_type)
    AND (
      v_search=''
      OR o.source_label ILIKE '%'||v_search||'%'
      OR o.source_code ILIKE '%'||v_search||'%'
      OR o.source_object_key::text ILIKE '%'||v_search||'%'
      OR o.payload::text ILIKE '%'||v_search||'%'
    )
  ORDER BY o.source_type,o.source_label,o.source_code,o.id
  LIMIT v_limit OFFSET v_offset;
END
$$;
