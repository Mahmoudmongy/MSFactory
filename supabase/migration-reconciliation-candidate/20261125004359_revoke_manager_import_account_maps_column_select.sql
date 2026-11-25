-- Reconcile the applied production migration that closes column-level
-- SELECT grants on Manager import account mappings. Table-level revokes alone
-- do not remove column-level grants in PostgreSQL.
REVOKE SELECT (source_name, account_id, account_class)
ON TABLE public.manager_import_account_maps
FROM PUBLIC, anon, authenticated;
