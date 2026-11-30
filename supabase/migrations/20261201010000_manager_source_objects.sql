-- Persist every decoded Manager.io object and its native change history in Postgres.
-- The original .manager file remains immutable in the private Storage bucket.
-- Operational ledgers are not changed by this migration or by the decoder workflow.

CREATE TABLE IF NOT EXISTS public.manager_import_source_objects (
  id bigserial PRIMARY KEY,
  company_id integer NOT NULL REFERENCES public.companies(id) ON DELETE CASCADE,
  job_id integer NOT NULL REFERENCES public.import_jobs(id) ON DELETE CASCADE,
  source_file_id bigint NOT NULL REFERENCES public.manager_import_source_files(id) ON DELETE RESTRICT,
  source_object_key uuid NOT NULL,
  source_type_guid uuid NOT NULL,
  source_type varchar(120) NOT NULL,
  source_label text NOT NULL DEFAULT '',
  source_code text NOT NULL DEFAULT '',
  source_timestamp bigint NOT NULL DEFAULT 0,
  source_hash char(64) NOT NULL,
  source_file_sha256 char(64) NOT NULL,
  payload jsonb NOT NULL DEFAULT '{}'::jsonb,
  raw_payload_base64 text NOT NULL DEFAULT '',
  decode_status varchar(24) NOT NULL DEFAULT 'decoded'
    CHECK (decode_status IN ('decoded','unknown_type','decode_error')),
  decode_error text,
  mapping_status varchar(24) NOT NULL DEFAULT 'unreviewed'
    CHECK (mapping_status IN ('unreviewed','reviewed','matched','unmatched','rejected')),
  mapped_entity varchar(60),
  mapped_local_id bigint,
  version integer NOT NULL DEFAULT 1 CHECK (version >= 1),
  is_modified boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  updated_by_profile_id integer REFERENCES public.profiles(id) ON DELETE SET NULL,
  CONSTRAINT uq_manager_import_source_object UNIQUE(company_id,job_id,source_object_key)
);

CREATE INDEX IF NOT EXISTS ix_manager_import_source_objects_type
  ON public.manager_import_source_objects(company_id,job_id,source_type,source_label);
CREATE INDEX IF NOT EXISTS ix_manager_import_source_objects_code
  ON public.manager_import_source_objects(company_id,job_id,source_code);
CREATE INDEX IF NOT EXISTS ix_manager_import_source_objects_key
  ON public.manager_import_source_objects(company_id,job_id,source_object_key);

CREATE TABLE IF NOT EXISTS public.manager_import_source_object_versions (
  id bigserial PRIMARY KEY,
  source_object_id bigint NOT NULL REFERENCES public.manager_import_source_objects(id) ON DELETE CASCADE,
  company_id integer NOT NULL REFERENCES public.companies(id) ON DELETE CASCADE,
  job_id integer NOT NULL REFERENCES public.import_jobs(id) ON DELETE CASCADE,
  version integer NOT NULL CHECK (version >= 1),
  payload jsonb NOT NULL,
  changed_by_profile_id integer REFERENCES public.profiles(id) ON DELETE SET NULL,
  change_reason text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT uq_manager_import_source_object_version UNIQUE(source_object_id,version)
);
CREATE INDEX IF NOT EXISTS ix_manager_import_source_object_versions_history
  ON public.manager_import_source_object_versions(company_id,job_id,source_object_id,version DESC);

CREATE TABLE IF NOT EXISTS public.manager_import_source_changes (
  id bigserial PRIMARY KEY,
  company_id integer NOT NULL REFERENCES public.companies(id) ON DELETE CASCADE,
  job_id integer NOT NULL REFERENCES public.import_jobs(id) ON DELETE CASCADE,
  source_file_id bigint NOT NULL REFERENCES public.manager_import_source_files(id) ON DELETE RESTRICT,
  source_change_key uuid NOT NULL,
  source_object_key uuid NOT NULL,
  source_commit_key uuid NOT NULL,
  source_user text NOT NULL DEFAULT '',
  source_timestamp bigint NOT NULL DEFAULT 0,
  content_type_before uuid,
  content_type_after uuid,
  before_payload jsonb,
  after_payload jsonb,
  before_raw_payload_base64 text NOT NULL DEFAULT '',
  after_raw_payload_base64 text NOT NULL DEFAULT '',
  source_hash char(64) NOT NULL,
  source_file_sha256 char(64) NOT NULL,
  decode_status varchar(24) NOT NULL DEFAULT 'decoded'
    CHECK (decode_status IN ('decoded','partial')),
  decode_error text,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT uq_manager_import_source_change UNIQUE(company_id,job_id,source_change_key)
);
CREATE INDEX IF NOT EXISTS ix_manager_import_source_changes_object
  ON public.manager_import_source_changes(company_id,job_id,source_object_key,source_timestamp);

ALTER TABLE public.manager_import_source_objects ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.manager_import_source_object_versions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.manager_import_source_changes ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.manager_import_source_objects FROM PUBLIC,anon,authenticated;
REVOKE ALL ON public.manager_import_source_object_versions FROM PUBLIC,anon,authenticated;
REVOKE ALL ON public.manager_import_source_changes FROM PUBLIC,anon,authenticated;
GRANT SELECT,INSERT,UPDATE,DELETE ON public.manager_import_source_objects TO service_role;
GRANT SELECT,INSERT,UPDATE,DELETE ON public.manager_import_source_object_versions TO service_role;
GRANT SELECT,INSERT,UPDATE,DELETE ON public.manager_import_source_changes TO service_role;
GRANT USAGE,SELECT ON SEQUENCE public.manager_import_source_objects_id_seq TO service_role;
GRANT USAGE,SELECT ON SEQUENCE public.manager_import_source_object_versions_id_seq TO service_role;
GRANT USAGE,SELECT ON SEQUENCE public.manager_import_source_changes_id_seq TO service_role;

CREATE OR REPLACE FUNCTION private.capture_manager_import_source_object_version()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  INSERT INTO public.manager_import_source_object_versions(
    source_object_id,company_id,job_id,version,payload,change_reason
  ) VALUES (
    NEW.id,NEW.company_id,NEW.job_id,NEW.version,NEW.payload,'نسخة المصدر الأصلية'
  )
  ON CONFLICT(source_object_id,version) DO NOTHING;
  RETURN NEW;
END
$$;
REVOKE ALL ON FUNCTION private.capture_manager_import_source_object_version() FROM PUBLIC,anon,authenticated;

DROP TRIGGER IF EXISTS manager_import_source_object_initial_version
  ON public.manager_import_source_objects;
CREATE TRIGGER manager_import_source_object_initial_version
AFTER INSERT ON public.manager_import_source_objects
FOR EACH ROW EXECUTE FUNCTION private.capture_manager_import_source_object_version();

CREATE OR REPLACE FUNCTION public.get_manager_import_source_object_types(
  p_company_id integer,
  p_job_id integer
)
RETURNS TABLE(
  source_type text,
  source_type_guid uuid,
  records bigint,
  decoded bigint,
  modified bigint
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
    SELECT 1 FROM public.import_jobs
    WHERE id=p_job_id AND company_id=p_company_id AND source='manager_local_file'
  ) THEN
    RAISE EXCEPTION 'Manager import job not found' USING ERRCODE='P0002';
  END IF;

  RETURN QUERY
  SELECT o.source_type,o.source_type_guid,count(*)::bigint,
         count(*) FILTER (WHERE o.decode_status='decoded')::bigint,
         count(*) FILTER (WHERE o.is_modified)::bigint
  FROM public.manager_import_source_objects o
  WHERE o.company_id=p_company_id AND o.job_id=p_job_id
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
  updated_at timestamptz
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
    SELECT 1 FROM public.import_jobs
    WHERE id=p_job_id AND company_id=p_company_id AND source='manager_local_file'
  ) THEN
    RAISE EXCEPTION 'Manager import job not found' USING ERRCODE='P0002';
  END IF;

  RETURN QUERY
  SELECT o.id,o.source_object_key,o.source_type,o.source_label,o.source_code,
         o.source_timestamp,o.payload,o.decode_status,o.decode_error,
         o.mapping_status,o.version,o.is_modified,o.updated_at
  FROM public.manager_import_source_objects o
  WHERE o.company_id=p_company_id AND o.job_id=p_job_id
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

CREATE OR REPLACE FUNCTION public.update_manager_import_source_object(
  p_company_id integer,
  p_job_id integer,
  p_source_object_key uuid,
  p_payload jsonb,
  p_expected_version integer,
  p_change_reason text DEFAULT ''
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_object public.manager_import_source_objects%ROWTYPE;
  v_profile_id integer;
  v_next_version integer;
BEGIN
  IF auth.uid() IS NULL OR NOT private.has_permission(p_company_id,'settings:manage') THEN
    RAISE EXCEPTION 'Manager import settings permission required' USING ERRCODE='42501';
  END IF;
  IF coalesce(jsonb_typeof(p_payload),'') <> 'object' THEN
    RAISE EXCEPTION 'Source object payload must be a JSON object' USING ERRCODE='22023';
  END IF;
  IF pg_column_size(p_payload) > 1048576 THEN
    RAISE EXCEPTION 'Source object payload exceeds the 1 MB editing limit' USING ERRCODE='22023';
  END IF;

  SELECT * INTO v_object
  FROM public.manager_import_source_objects
  WHERE company_id=p_company_id AND job_id=p_job_id
    AND source_object_key=p_source_object_key
  FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Manager source object not found' USING ERRCODE='P0002';
  END IF;
  IF v_object.version <> p_expected_version THEN
    RAISE EXCEPTION 'Source object changed since it was opened; reload before saving'
      USING ERRCODE='40001';
  END IF;

  v_profile_id:=private.current_profile_id();
  v_next_version:=v_object.version+1;

  INSERT INTO public.manager_import_source_object_versions(
    source_object_id,company_id,job_id,version,payload,
    changed_by_profile_id,change_reason
  ) VALUES (
    v_object.id,p_company_id,p_job_id,v_next_version,p_payload,
    v_profile_id,left(coalesce(p_change_reason,''),500)
  );

  UPDATE public.manager_import_source_objects
  SET payload=p_payload,
      source_label=COALESCE(
        NULLIF(concat_ws(' - ',NULLIF(p_payload->>'ItemCode',''),NULLIF(p_payload->>'ItemName','')),''),
        NULLIF(p_payload->>'Name',''),
        NULLIF(p_payload->>'CustomerName',''),
        NULLIF(p_payload->>'SupplierName',''),
        NULLIF(p_payload->>'ContactName',''),
        NULLIF(p_payload->>'AccountName',''),
        NULLIF(p_payload->>'Title',''),
        NULLIF(p_payload->>'Reference',''),
        NULLIF(p_payload->>'Number',''),
        source_label
      ),
      source_code=COALESCE(
        NULLIF(p_payload->>'ItemCode',''),
        NULLIF(p_payload->>'Code',''),
        NULLIF(p_payload->>'Reference',''),
        NULLIF(p_payload->>'Number',''),
        source_code
      ),
      version=v_next_version,is_modified=true,
      updated_by_profile_id=v_profile_id,updated_at=now()
  WHERE id=v_object.id AND company_id=p_company_id;

  RETURN jsonb_build_object(
    'success',true,'id',v_object.id,'source_object_key',p_source_object_key,
    'version',v_next_version,'updated_at',now(),'is_modified',true
  );
END
$$;

CREATE OR REPLACE FUNCTION public.get_manager_import_source_object_versions(
  p_company_id integer,
  p_job_id integer,
  p_source_object_key uuid
)
RETURNS TABLE(
  version integer,
  payload jsonb,
  changed_by_profile_id integer,
  change_reason text,
  created_at timestamptz
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  IF auth.uid() IS NULL OR NOT private.has_permission(p_company_id,'settings:manage') THEN
    RAISE EXCEPTION 'Manager import settings permission required' USING ERRCODE='42501';
  END IF;
  RETURN QUERY
  SELECT v.version,v.payload,v.changed_by_profile_id,v.change_reason,v.created_at
  FROM public.manager_import_source_object_versions v
  JOIN public.manager_import_source_objects o ON o.id=v.source_object_id
  WHERE v.company_id=p_company_id AND v.job_id=p_job_id
    AND o.source_object_key=p_source_object_key
  ORDER BY v.version DESC;
END
$$;

REVOKE ALL ON FUNCTION public.get_manager_import_source_object_types(integer,integer) FROM PUBLIC,anon;
REVOKE ALL ON FUNCTION public.get_manager_import_source_objects(integer,integer,text,text,integer,integer) FROM PUBLIC,anon;
REVOKE ALL ON FUNCTION public.update_manager_import_source_object(integer,integer,uuid,jsonb,integer,text) FROM PUBLIC,anon;
REVOKE ALL ON FUNCTION public.get_manager_import_source_object_versions(integer,integer,uuid) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.get_manager_import_source_object_types(integer,integer) TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_manager_import_source_objects(integer,integer,text,text,integer,integer) TO authenticated;
GRANT EXECUTE ON FUNCTION public.update_manager_import_source_object(integer,integer,uuid,jsonb,integer,text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_manager_import_source_object_versions(integer,integer,uuid) TO authenticated;

COMMENT ON TABLE public.manager_import_source_objects IS
  'Decoded, editable JSON working copy of every object in a Manager.io .manager database; raw source bytes and original file remain immutable.';
COMMENT ON TABLE public.manager_import_source_object_versions IS
  'Append-only versions of Manager source object payloads edited in the MSFactory review archive.';
COMMENT ON TABLE public.manager_import_source_changes IS
  'Decoded native Changes history from the Manager.io SQLite source database; never writes to operational ledgers.';
