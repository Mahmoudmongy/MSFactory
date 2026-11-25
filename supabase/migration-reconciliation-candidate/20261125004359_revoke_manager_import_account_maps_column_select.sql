-- Remove residual column-level SELECT grants as well as table-level grants.
-- The guarded get_manager_import_account_maps() RPC is the browser read path.
REVOKE SELECT (id, company_id, job_id, source_name, account_id, account_class, created_at)
  ON TABLE public.manager_import_account_maps FROM anon, authenticated;
REVOKE ALL ON TABLE public.manager_import_account_maps FROM anon, authenticated;
GRANT SELECT ON TABLE public.manager_import_account_maps TO service_role;