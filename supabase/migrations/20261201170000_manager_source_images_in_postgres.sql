CREATE SCHEMA IF NOT EXISTS extensions;
CREATE EXTENSION IF NOT EXISTS pgcrypto WITH SCHEMA extensions;

-- Store Manager.io image blobs inside Postgres alongside decoded objects and history.
-- The immutable source file remains in private Storage as a recovery copy.
CREATE TABLE IF NOT EXISTS public.manager_import_source_images (
  id bigserial PRIMARY KEY,
  company_id integer NOT NULL REFERENCES public.companies(id) ON DELETE CASCADE,
  job_id integer NOT NULL REFERENCES public.import_jobs(id) ON DELETE CASCADE,
  source_file_id bigint NOT NULL REFERENCES public.manager_import_source_files(id) ON DELETE RESTRICT,
  source_image_key uuid NOT NULL,
  content_type text NOT NULL DEFAULT 'application/octet-stream',
  source_timestamp bigint NOT NULL DEFAULT 0,
  source_hash char(64) NOT NULL,
  source_file_sha256 char(64) NOT NULL,
  content_sha256 char(64) NOT NULL,
  content bytea NOT NULL,
  byte_size bigint NOT NULL CHECK (byte_size >= 0 AND byte_size <= 10485760),
  version integer NOT NULL DEFAULT 1 CHECK (version >= 1),
  is_modified boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  updated_by_profile_id integer REFERENCES public.profiles(id) ON DELETE SET NULL,
  CONSTRAINT uq_manager_import_source_image UNIQUE(company_id,job_id,source_image_key),
  CONSTRAINT ck_manager_import_source_image_size CHECK (byte_size = octet_length(content))
);

CREATE INDEX IF NOT EXISTS ix_manager_import_source_images_file
  ON public.manager_import_source_images(company_id,job_id,source_file_id);

CREATE TABLE IF NOT EXISTS public.manager_import_source_image_versions (
  id bigserial PRIMARY KEY,
  source_image_id bigint NOT NULL REFERENCES public.manager_import_source_images(id) ON DELETE CASCADE,
  company_id integer NOT NULL REFERENCES public.companies(id) ON DELETE CASCADE,
  job_id integer NOT NULL REFERENCES public.import_jobs(id) ON DELETE CASCADE,
  version integer NOT NULL CHECK (version >= 1),
  content_type text NOT NULL,
  content_sha256 char(64) NOT NULL,
  content bytea NOT NULL,
  byte_size bigint NOT NULL CHECK (byte_size >= 0 AND byte_size <= 10485760),
  changed_by_profile_id integer REFERENCES public.profiles(id) ON DELETE SET NULL,
  change_reason text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT uq_manager_import_source_image_version UNIQUE(source_image_id,version),
  CONSTRAINT ck_manager_import_source_image_version_size CHECK (byte_size = octet_length(content))
);
CREATE INDEX IF NOT EXISTS ix_manager_import_source_image_versions_history
  ON public.manager_import_source_image_versions(company_id,job_id,source_image_id,version DESC);

ALTER TABLE public.manager_import_source_images ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.manager_import_source_image_versions ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.manager_import_source_images FROM PUBLIC,anon,authenticated;
REVOKE ALL ON public.manager_import_source_image_versions FROM PUBLIC,anon,authenticated;
GRANT SELECT,INSERT,UPDATE,DELETE ON public.manager_import_source_images TO service_role;
GRANT SELECT,INSERT,UPDATE,DELETE ON public.manager_import_source_image_versions TO service_role;
GRANT USAGE,SELECT ON SEQUENCE public.manager_import_source_images_id_seq TO service_role;
GRANT USAGE,SELECT ON SEQUENCE public.manager_import_source_image_versions_id_seq TO service_role;

CREATE OR REPLACE FUNCTION private.capture_manager_import_source_image_initial_version()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  INSERT INTO public.manager_import_source_image_versions(
    source_image_id,company_id,job_id,version,content_type,content_sha256,content,byte_size,change_reason
  ) VALUES (
    NEW.id,NEW.company_id,NEW.job_id,NEW.version,NEW.content_type,NEW.content_sha256,NEW.content,NEW.byte_size,'نسخة الصورة الأصلية من Manager.io'
  )
  ON CONFLICT(source_image_id,version) DO NOTHING;
  RETURN NEW;
END
$$;
REVOKE ALL ON FUNCTION private.capture_manager_import_source_image_initial_version() FROM PUBLIC,anon,authenticated;
DROP TRIGGER IF EXISTS manager_import_source_image_initial_version ON public.manager_import_source_images;
CREATE TRIGGER manager_import_source_image_initial_version
AFTER INSERT ON public.manager_import_source_images
FOR EACH ROW EXECUTE FUNCTION private.capture_manager_import_source_image_initial_version();

CREATE OR REPLACE FUNCTION public.upsert_manager_import_source_image(
  p_company_id integer,
  p_job_id integer,
  p_source_file_id bigint,
  p_source_image_key uuid,
  p_content_type text,
  p_source_timestamp bigint,
  p_source_hash text,
  p_source_file_sha256 text,
  p_content_base64 text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_content bytea;
  v_content_hash text;
  v_id bigint;
  v_existing_hash text;
  v_existing_file_hash text;
BEGIN
  IF coalesce(current_setting('request.jwt.claim.role',true),(nullif(current_setting('request.jwt.claims',true),'')::jsonb->>'role'),'') <> 'service_role' THEN
    RAISE EXCEPTION 'Service role required for Manager source image import' USING ERRCODE='42501';
  END IF;
  IF p_company_id IS NULL OR p_job_id IS NULL OR p_source_file_id IS NULL
     OR p_source_image_key IS NULL OR nullif(btrim(p_source_hash),'') IS NULL
     OR nullif(btrim(p_source_file_sha256),'') IS NULL THEN
    RAISE EXCEPTION 'Manager source image identity and hashes are required' USING ERRCODE='22023';
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM public.manager_import_source_files f
    WHERE f.id=p_source_file_id AND f.company_id=p_company_id AND f.job_id=p_job_id
      AND f.file_role='manager_database' AND f.sha256=p_source_file_sha256
  ) THEN
    RAISE EXCEPTION 'Manager source image file manifest mismatch' USING ERRCODE='22023';
  END IF;
  IF p_content_base64 IS NULL OR length(p_content_base64)>14000000 THEN
    RAISE EXCEPTION 'Manager source image payload is missing or too large' USING ERRCODE='22023';
  END IF;
  v_content := decode(p_content_base64,'base64');
  IF octet_length(v_content)>10485760 THEN
    RAISE EXCEPTION 'Manager source image exceeds 10 MB' USING ERRCODE='22023';
  END IF;
  v_content_hash := encode(extensions.digest(v_content,'sha256'),'hex');
  IF v_content_hash<>lower(btrim(p_source_hash)) THEN
    RAISE EXCEPTION 'Manager source image hash mismatch' USING ERRCODE='22000';
  END IF;

  INSERT INTO public.manager_import_source_images(
    company_id,job_id,source_file_id,source_image_key,content_type,source_timestamp,
    source_hash,source_file_sha256,content_sha256,content,byte_size
  ) VALUES (
    p_company_id,p_job_id,p_source_file_id,p_source_image_key,
    coalesce(nullif(btrim(p_content_type),''),'application/octet-stream'),
    coalesce(p_source_timestamp,0),v_content_hash,p_source_file_sha256,
    v_content_hash,v_content,octet_length(v_content)
  )
  ON CONFLICT(company_id,job_id,source_image_key) DO NOTHING
  RETURNING id INTO v_id;

  IF v_id IS NULL THEN
    SELECT i.id,i.source_hash,i.source_file_sha256
      INTO v_id,v_existing_hash,v_existing_file_hash
    FROM public.manager_import_source_images i
    WHERE i.company_id=p_company_id AND i.job_id=p_job_id AND i.source_image_key=p_source_image_key;
    IF v_existing_hash<>v_content_hash OR v_existing_file_hash<>p_source_file_sha256 THEN
      RAISE EXCEPTION 'Existing Manager source image differs; create a new import job for a new source file' USING ERRCODE='23505';
    END IF;
  END IF;
  RETURN jsonb_build_object('success',true,'id',v_id,'sha256',v_content_hash);
END
$$;
REVOKE ALL ON FUNCTION public.upsert_manager_import_source_image(integer,integer,bigint,uuid,text,bigint,text,text,text) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.upsert_manager_import_source_image(integer,integer,bigint,uuid,text,bigint,text,text,text) TO service_role;

CREATE OR REPLACE FUNCTION public.get_manager_import_source_images(
  p_company_id integer,
  p_job_id integer,
  p_limit integer DEFAULT 100,
  p_offset integer DEFAULT 0
)
RETURNS TABLE(
  source_image_key uuid,
  content_type text,
  source_timestamp bigint,
  content_sha256 text,
  byte_size bigint,
  version integer,
  is_modified boolean,
  updated_at timestamptz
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
    SELECT 1 FROM public.import_jobs j
    WHERE j.id=p_job_id AND j.company_id=p_company_id AND j.source='manager_local_file'
  ) THEN
    RAISE EXCEPTION 'Manager import job not found' USING ERRCODE='P0002';
  END IF;
  RETURN QUERY
  SELECT i.source_image_key,i.content_type,i.source_timestamp,i.content_sha256,
         i.byte_size,i.version,i.is_modified,i.updated_at
  FROM public.manager_import_source_images i
  WHERE i.company_id=p_company_id AND i.job_id=p_job_id
  ORDER BY i.source_timestamp,i.source_image_key
  LIMIT greatest(1,least(coalesce(p_limit,100),200))
  OFFSET greatest(coalesce(p_offset,0),0);
END
$$;
REVOKE ALL ON FUNCTION public.get_manager_import_source_images(integer,integer,integer,integer) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.get_manager_import_source_images(integer,integer,integer,integer) TO authenticated;

CREATE OR REPLACE FUNCTION public.get_manager_import_source_image(
  p_company_id integer,
  p_job_id integer,
  p_source_image_key uuid
)
RETURNS TABLE(
  source_image_key uuid,
  content_type text,
  source_timestamp bigint,
  content_sha256 text,
  byte_size bigint,
  version integer,
  is_modified boolean,
  content_base64 text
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
  SELECT i.source_image_key,i.content_type,i.source_timestamp,i.content_sha256,
         i.byte_size,i.version,i.is_modified,encode(i.content,'base64')
  FROM public.manager_import_source_images i
  JOIN public.import_jobs j ON j.id=i.job_id AND j.company_id=i.company_id
  WHERE i.company_id=p_company_id AND i.job_id=p_job_id
    AND i.source_image_key=p_source_image_key AND j.source='manager_local_file';
END
$$;
REVOKE ALL ON FUNCTION public.get_manager_import_source_image(integer,integer,uuid) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.get_manager_import_source_image(integer,integer,uuid) TO authenticated;

CREATE OR REPLACE FUNCTION public.update_manager_import_source_image(
  p_company_id integer,
  p_job_id integer,
  p_source_image_key uuid,
  p_expected_version integer,
  p_content_type text,
  p_content_base64 text,
  p_change_reason text
)
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_image public.manager_import_source_images%ROWTYPE;
  v_content bytea;
  v_hash text;
  v_profile_id integer;
  v_new_version integer;
BEGIN
  IF auth.uid() IS NULL OR NOT private.has_permission(p_company_id,'settings:manage') THEN
    RAISE EXCEPTION 'Manager import settings permission required' USING ERRCODE='42501';
  END IF;
  IF length(btrim(coalesce(p_change_reason,'')))<3 OR length(p_change_reason)>500 THEN
    RAISE EXCEPTION 'A change reason between 3 and 500 characters is required' USING ERRCODE='22023';
  END IF;
  IF p_content_base64 IS NULL OR length(p_content_base64)>14000000 THEN
    RAISE EXCEPTION 'Image payload is missing or too large' USING ERRCODE='22023';
  END IF;
  v_content:=decode(p_content_base64,'base64');
  IF octet_length(v_content)>10485760 THEN
    RAISE EXCEPTION 'Image exceeds 10 MB' USING ERRCODE='22023';
  END IF;
  v_hash:=encode(extensions.digest(v_content,'sha256'),'hex');
  SELECT i.* INTO v_image
  FROM public.manager_import_source_images i
  JOIN public.import_jobs j ON j.id=i.job_id AND j.company_id=i.company_id
  WHERE i.company_id=p_company_id AND i.job_id=p_job_id
    AND i.source_image_key=p_source_image_key AND j.source='manager_local_file'
  FOR UPDATE OF i;
  IF NOT FOUND THEN RAISE EXCEPTION 'Manager source image not found' USING ERRCODE='P0002'; END IF;
  IF p_expected_version IS NULL OR v_image.version<>p_expected_version THEN
    RAISE EXCEPTION 'Manager source image version conflict; reload before saving' USING ERRCODE='40001';
  END IF;
  SELECT p.id INTO v_profile_id FROM public.profiles p WHERE p.auth_user_id=auth.uid();
  v_new_version:=v_image.version+1;
  UPDATE public.manager_import_source_images
  SET content_type=coalesce(nullif(btrim(p_content_type),''),'application/octet-stream'),
      content=v_content,content_sha256=v_hash,byte_size=octet_length(v_content),
      version=v_new_version,is_modified=true,updated_at=now(),updated_by_profile_id=v_profile_id
  WHERE id=v_image.id;
  INSERT INTO public.manager_import_source_image_versions(
    source_image_id,company_id,job_id,version,content_type,content_sha256,
    content,byte_size,changed_by_profile_id,change_reason
  ) VALUES (
    v_image.id,p_company_id,p_job_id,v_new_version,
    coalesce(nullif(btrim(p_content_type),''),'application/octet-stream'),
    v_hash,v_content,octet_length(v_content),v_profile_id,btrim(p_change_reason)
  );
  RETURN v_new_version;
END
$$;
REVOKE ALL ON FUNCTION public.update_manager_import_source_image(integer,integer,uuid,integer,text,text,text) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.update_manager_import_source_image(integer,integer,uuid,integer,text,text,text) TO authenticated;
