from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]


def test_runtime_error_logger_rejects_cross_company_writes() -> None:
    migration = ROOT / "supabase" / "migrations" / "202611240003_guard_runtime_error_tenant.sql"
    sql = migration.read_text(encoding="utf-8")
    assert "SECURITY DEFINER" in sql
    assert "SET search_path = ''" in sql
    assert "private.current_profile_id()" in sql
    assert "private.is_company_member(p_company_id)" in sql
    assert "Active company membership required" in sql
    assert "p_company_id IS NOT NULL" in sql
    assert "GRANT EXECUTE ON FUNCTION public.log_runtime_error" in sql

    expected_signature = "integer, varchar, text, text, text, varchar, text, text, varchar, jsonb"
    assert sql.count(expected_signature) == 2


def test_runtime_error_log_migration_checks_schema_and_refreshes_postgrest() -> None:
    migration = ROOT / "supabase" / "migrations" / "20261125140000_refresh_runtime_error_schema_cache.sql"
    sql = migration.read_text(encoding="utf-8")
    assert "to_regclass('public.runtime_errors')" in sql
    assert "to_regprocedure(" in sql
    assert "relrowsecurity" in sql
    assert "runtime_errors_select_admin" in sql
    assert "NOTIFY pgrst, 'reload schema';" in sql
    assert "CREATE TABLE" not in sql.upper()


def test_runtime_error_read_and_resolution_are_owner_admin_only() -> None:
    migration = ROOT / "supabase" / "migrations" / "20261124235415_20261124120019_runtime_error_log.sql"
    sql = migration.read_text(encoding="utf-8")
    assert "runtime_errors_select_admin" in sql
    assert "runtime_errors_update_admin" in sql
    assert "m.role IN ('owner','admin')" in sql
    assert "private.current_profile_id()" in sql
    assert "runtime_errors_insert_member" in sql


def test_runtime_error_panel_requires_verified_owner_or_admin_context() -> None:
    panel = (ROOT / "legacy" / "js" / "error-log-panel.js").read_text(encoding="utf-8")
    assert "function canViewRuntimeErrors()" in panel
    assert "profile.is_admin === true" in panel
    assert "role === 'owner' || role === 'admin'" in panel
    assert "if (!canViewRuntimeErrors())" in panel
    assert "factory-database-ready" in panel


def test_runtime_error_table_uses_rpc_for_writes_and_limited_resolution_updates() -> None:
    migration = ROOT / "supabase" / "migrations" / "20261125150000_runtime_error_least_privilege.sql"
    sql = migration.read_text(encoding="utf-8")
    assert "REVOKE INSERT, UPDATE ON TABLE public.runtime_errors FROM authenticated" in sql
    assert "GRANT UPDATE (resolved_at, resolved_note)" in sql
    assert "NOTIFY pgrst, 'reload schema';" in sql
