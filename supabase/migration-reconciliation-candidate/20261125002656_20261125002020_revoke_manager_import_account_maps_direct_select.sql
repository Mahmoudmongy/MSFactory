-- Apply after the production frontend has switched to get_manager_import_account_maps().
-- The guarded RPC is the only browser read path; direct SELECT is service-role-only.
REVOKE ALL ON public.manager_import_account_maps FROM anon, authenticated;
GRANT SELECT ON public.manager_import_account_maps TO service_role;
