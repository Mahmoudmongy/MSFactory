-- The earlier table-level REVOKE did not remove legacy column-level SELECT grants
-- created by manager_import_account_mapping_editor. Remove both privilege forms.
REVOKE SELECT (id, company_id, job_id, source_name, account_id, account_class, created_at)
  ON TABLE public.manager_import_account_maps FROM anon, authenticated;
REVOKE ALL ON TABLE public.manager_import_account_maps FROM anon, authenticated;
GRANT SELECT ON TABLE public.manager_import_account_maps TO service_role;