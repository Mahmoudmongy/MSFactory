-- Fix the Manager archive read RPCs.
-- 1) Qualify import_jobs.id because the list RPC exposes an OUT column named id.
-- 2) Cast varchar-backed columns to the declared text return types explicitly.
CREATE OR REPLACE FUNCTION public.get_manager_import_source_object_types(
  p_company_id integer,
  p_job_id integer
)
RETURNS TABLE(
  source_type text,
  source_type_guid uuid,
  records bigint,
  decoded bigint,
  modified bigint,
  linked bigint,
  pending_apply bigint
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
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
  SELECT o.source_type::text,o.source_type_guid,count(*)::bigint,
         count(*) FILTER (WHERE o.decode_status='decoded')::bigint,
         count(*) FILTER (WHERE o.is_modified)::bigint,
         count(*) FILTER (WHERE o.mapped_entity IS NOT NULL)::bigint,
         count(*) FILTER (WHERE o.mapped_entity IN ('items','contacts','accounts') AND o.version>o.applied_version)::bigint
  FROM public.manager_import_source_objects AS o
  WHERE o.company_id=p_company_id
    AND o.job_id=p_job_id
  GROUP BY o.source_type,o.source_type_guid
  ORDER BY o.source_type;
END
$$;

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
  SELECT o.id,o.source_object_key,o.source_type::text,o.source_label,o.source_code,
         o.source_timestamp,o.payload,o.decode_status::text,o.decode_error,
         o.mapping_status::text,o.version,o.is_modified,o.updated_at,
         o.mapped_entity::text,o.mapped_local_id,o.applied_version,o.applied_at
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
