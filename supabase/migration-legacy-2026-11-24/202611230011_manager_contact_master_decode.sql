-- Enrich imported customer/supplier master data from the known Manager protobuf objects.
-- Only fill empty phone/address fields; never overwrite existing contact details.
create table if not exists public.manager_import_contact_master (
  id bigserial primary key,
  company_id integer not null references public.companies(id) on delete cascade,
  job_id integer not null references public.import_jobs(id) on delete cascade,
  source_object_key text not null,
  source_type_guid text not null,
  source_kind text not null,
  source_name text not null,
  source_code text,
  source_address text,
  source_phone text,
  contact_id integer references public.contacts(id) on delete set null,
  created_at timestamptz not null default now(),
  unique(job_id,source_object_key)
);
alter table public.manager_import_contact_master enable row level security;
revoke all on public.manager_import_contact_master from anon,authenticated;
grant select on public.manager_import_contact_master to service_role;

-- Customer names, telephone numbers and addresses must never be embedded in public SQL migrations.
-- Import source master data through the authenticated application from private storage.
-- This migration intentionally creates only the protected staging table; it does not
-- seed contact PII or modify existing customer/supplier records.
