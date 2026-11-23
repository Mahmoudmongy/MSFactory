-- Additive, isolated source-file staging for Manager.io migration.
-- No operational tables, balances, invoices, stock or journal entries are written here.

CREATE TABLE IF NOT EXISTS public.manager_import_source_files (
  id bigserial PRIMARY KEY,
  company_id integer NOT NULL REFERENCES public.companies(id) ON DELETE CASCADE,
  job_id integer NOT NULL REFERENCES public.import_jobs(id) ON DELETE CASCADE,
  file_role varchar(40) NOT NULL CHECK (file_role IN ('manager_database','transactions_workbook')),
  original_filename varchar(255) NOT NULL,
  content_type varchar(120) NOT NULL DEFAULT 'application/octet-stream',
  byte_size bigint NOT NULL CHECK (byte_size >= 0),
  sha256 char(64) NOT NULL,
  storage_path text NOT NULL,
  parse_status varchar(24) NOT NULL DEFAULT 'uploaded'
    CHECK (parse_status IN ('uploaded','inspected','staged','failed')),
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_by_id integer REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT uq_manager_import_source_file UNIQUE(job_id,file_role),
  CONSTRAINT uq_manager_import_source_path UNIQUE(storage_path)
);

CREATE INDEX IF NOT EXISTS ix_manager_import_source_files_company_job
  ON public.manager_import_source_files(company_id,job_id);

ALTER TABLE public.manager_import_staging
  ADD COLUMN IF NOT EXISTS source_file_id bigint
    REFERENCES public.manager_import_source_files(id) ON DELETE CASCADE,
  ADD COLUMN IF NOT EXISTS source_row_number integer,
  ADD COLUMN IF NOT EXISTS mapping_status varchar(24) NOT NULL DEFAULT 'pending'
    CHECK (mapping_status IN ('pending','suggested','matched','ambiguous','unmapped','validated','rejected')),
  ADD COLUMN IF NOT EXISTS mapped_entity varchar(60),
  ADD COLUMN IF NOT EXISTS mapped_local_id bigint,
  ADD COLUMN IF NOT EXISTS validation_errors jsonb NOT NULL DEFAULT '[]'::jsonb;

CREATE INDEX IF NOT EXISTS ix_manager_import_staging_mapping_review
  ON public.manager_import_staging(company_id,job_id,mapping_status,entity);

ALTER TABLE public.manager_import_source_files ENABLE ROW LEVEL SECURITY;
GRANT SELECT ON public.manager_import_source_files TO authenticated;
GRANT SELECT,INSERT,UPDATE,DELETE ON public.manager_import_source_files TO service_role;
GRANT USAGE,SELECT ON SEQUENCE public.manager_import_source_files_id_seq TO service_role;

DROP POLICY IF EXISTS manager_import_source_files_read ON public.manager_import_source_files;
CREATE POLICY manager_import_source_files_read ON public.manager_import_source_files
  FOR SELECT TO authenticated
  USING (private.has_permission(company_id,'settings:manage'));

-- Private bucket: source backups are never publicly readable. Only an active
-- settings manager may access objects under their own company-id folder.
INSERT INTO storage.buckets (id,name,public,file_size_limit,allowed_mime_types)
VALUES ('manager-import-source','manager-import-source',false,125829120,
  ARRAY['application/octet-stream','application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'])
ON CONFLICT (id) DO UPDATE SET public=false,file_size_limit=125829120,
  allowed_mime_types=EXCLUDED.allowed_mime_types;

DROP POLICY IF EXISTS manager_import_source_objects_read ON storage.objects;
DROP POLICY IF EXISTS manager_import_source_objects_insert ON storage.objects;
DROP POLICY IF EXISTS manager_import_source_objects_update ON storage.objects;
DROP POLICY IF EXISTS manager_import_source_objects_delete ON storage.objects;
CREATE POLICY manager_import_source_objects_read ON storage.objects
  FOR SELECT TO authenticated
  USING (bucket_id='manager-import-source'
    AND private.has_permission(((storage.foldername(name))[1])::integer,'settings:manage'));
CREATE POLICY manager_import_source_objects_insert ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (bucket_id='manager-import-source'
    AND private.has_permission(((storage.foldername(name))[1])::integer,'settings:manage'));
CREATE POLICY manager_import_source_objects_update ON storage.objects
  FOR UPDATE TO authenticated
  USING (bucket_id='manager-import-source'
    AND private.has_permission(((storage.foldername(name))[1])::integer,'settings:manage'))
  WITH CHECK (bucket_id='manager-import-source'
    AND private.has_permission(((storage.foldername(name))[1])::integer,'settings:manage'));
CREATE POLICY manager_import_source_objects_delete ON storage.objects
  FOR DELETE TO authenticated
  USING (bucket_id='manager-import-source'
    AND private.has_permission(((storage.foldername(name))[1])::integer,'settings:manage'));

-- The import job sequence is created by the earlier core migration.
-- Edge Function service_role must be able to allocate job IDs during staging.
GRANT USAGE,SELECT ON SEQUENCE public.import_jobs_id_seq TO service_role;

GRANT SELECT,INSERT,UPDATE,DELETE ON public.manager_import_staging TO service_role;
