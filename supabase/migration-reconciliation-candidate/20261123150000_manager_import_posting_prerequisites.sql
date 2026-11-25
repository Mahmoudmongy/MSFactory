-- Reconciliation prerequisite for the historical Manager account-mapping RPC migration.
-- The production project contains these tables, but the original remote migration
-- ledger does not record their creation. Place this additive migration before the
-- historical editor migration so a clean replay has the same prerequisite objects.
-- The later forward migration retains CREATE TABLE IF NOT EXISTS as a safe guard.

create table if not exists public.manager_import_account_maps (
  id bigserial primary key,
  company_id integer not null references public.companies(id) on delete cascade,
  job_id integer not null references public.import_jobs(id) on delete cascade,
  source_name text not null,
  account_id integer not null references public.accounts(id),
  account_class text not null,
  created_at timestamptz not null default now(),
  unique (job_id, source_name)
);

create table if not exists public.manager_import_postings (
  id bigserial primary key,
  company_id integer not null references public.companies(id) on delete cascade,
  job_id integer not null references public.import_jobs(id) on delete cascade,
  staging_id bigint not null references public.manager_import_staging(id) on delete restrict,
  source_line_no integer not null default 0,
  record_type text not null,
  record_id integer not null,
  created_at timestamptz not null default now(),
  unique (job_id, staging_id, source_line_no, record_type)
);
