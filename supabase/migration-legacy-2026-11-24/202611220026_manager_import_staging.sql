-- Private staging area for Manager.io source snapshots. The Edge Function writes
-- through the service role; company members with settings:manage can only read.
CREATE TABLE IF NOT EXISTS public.manager_import_staging (
  id bigserial PRIMARY KEY,
  company_id integer NOT NULL REFERENCES public.companies(id) ON DELETE CASCADE,
  job_id integer NOT NULL REFERENCES public.import_jobs(id) ON DELETE CASCADE,
  entity varchar(40) NOT NULL,
  external_key varchar(160) NOT NULL,
  label varchar(240) NOT NULL DEFAULT '',
  payload jsonb NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT uq_manager_import_staging_identity UNIQUE(job_id,entity,external_key)
);
CREATE INDEX IF NOT EXISTS ix_manager_import_staging_company_job
  ON public.manager_import_staging(company_id,job_id,entity,id);
ALTER TABLE public.manager_import_staging ENABLE ROW LEVEL SECURITY;
GRANT SELECT ON public.manager_import_staging TO authenticated;
GRANT SELECT,INSERT,UPDATE,DELETE ON public.manager_import_staging TO service_role;
GRANT SELECT,INSERT,UPDATE,DELETE ON public.import_jobs TO service_role;
GRANT USAGE,SELECT ON SEQUENCE public.manager_import_staging_id_seq TO service_role;
DROP POLICY IF EXISTS manager_import_staging_read ON public.manager_import_staging;
CREATE POLICY manager_import_staging_read ON public.manager_import_staging
FOR SELECT TO authenticated USING (
  private.has_permission(company_id,'settings:manage')
);
DROP POLICY IF EXISTS manager_import_jobs_read ON public.import_jobs;
CREATE POLICY manager_import_jobs_read ON public.import_jobs
FOR SELECT TO authenticated USING (
  private.has_permission(company_id,'settings:manage')
);
GRANT SELECT ON public.import_jobs TO authenticated;
