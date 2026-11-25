-- Schema only: per-company staging for Manager item-master imports.
-- Imported item rows are created at runtime per company/job; no test catalog is seeded here.
CREATE TABLE IF NOT EXISTS public.manager_import_item_master (
  id bigserial primary key,
  company_id integer not null references public.companies(id) on delete cascade,
  job_id integer not null references public.import_jobs(id) on delete cascade,
  source_object_key text not null,
  source_type_guid text not null,
  source_code text,
  source_name text not null,
  source_unit text not null,
  item_id integer references public.items(id) on delete set null,
  created_at timestamptz not null default now(),
  unique(job_id,source_object_key)
);
ALTER TABLE public.manager_import_item_master ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.manager_import_item_master FROM anon,authenticated;
GRANT SELECT ON public.manager_import_item_master TO service_role;