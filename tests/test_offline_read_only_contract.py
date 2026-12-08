"""Offline mode is read-only; no mutation may be queued for later replay."""
from pathlib import Path

import pytest

ROOT = Path(__file__).resolve().parents[1]


def test_all_write_bridge_mutations_stop_before_optimistic_state_changes_when_offline():
    source = (ROOT / "legacy/js/write-bridge.js").read_text(encoding="utf-8")
    guard = source.index("if (typeof navigator !== 'undefined' && navigator.onLine === false)")
    mutation = source.index("const operation = uiMutationPending.then(task, task);", guard)
    assert guard < mutation
    assert "return Promise.resolve(false);" in source[guard:mutation]
    assert "الحفظ والتعديل والحذف متوقفة" in source[guard:mutation]
    assert "createWriteQueue" in source
    assert "localStorage" not in source
    assert "navigator.serviceWorker" not in source


def test_offline_read_path_keeps_last_hydrated_state_in_memory():
    read_bridge = (ROOT / "legacy/js/read-bridge.js").read_text(encoding="utf-8")
    app = (ROOT / "legacy/js/app.js").read_text(encoding="utf-8")
    assert "window.__factoryReplaceArrays?.({" in read_bridge
    assert "function render()" in app
    assert "const data = await fetchAll({ fresh });" in read_bridge



def test_all_api_json_writes_are_rejected_before_context_or_network_when_offline():
    source = (ROOT / "legacy/js/supabase.js").read_text(encoding="utf-8")
    start = source.index("export async function apiJson")
    body = source[start:source.index("\n}", start) + 2]
    offline = body.index("navigator.onLine === false")
    context = body.index("await getCurrentContext()")
    assert offline < context
    assert "!['GET','HEAD','OPTIONS'].includes(method)" in body
    assert "الحفظ والتعديل والحذف متوقفة حتى عودة الاتصال" in body


def test_inventory_master_writes_use_one_offline_guarded_bridge_without_duplicate_ui():
    bridge = (ROOT / "legacy/js/write-bridge.js").read_text(encoding="utf-8")
    stock = (ROOT / "legacy/js/ui/screens/stock.js").read_text(encoding="utf-8")
    app = (ROOT / "legacy/js/app.js").read_text(encoding="utf-8")
    assert "window.__factoryInventoryMutation" in bridge
    assert "window.__factoryCreateItemGroup" in bridge
    assert "window.__factoryUpdateItemGroup" in bridge
    assert "window.__factoryDeleteItemGroup" in bridge
    assert "window.__factoryCreateItemGroup" in stock
    assert "window.__factoryInventoryMutation" in stock
    assert "saveStockInventoryUnit" in stock
    assert "async function inventoryMastersForm" not in app
    assert "async function saveInventoryGroup" not in app



def test_geo_add_waits_for_database_confirmation_and_rolls_back_when_offline():
    source = (ROOT / "legacy/js/app.js").read_text(encoding="utf-8")
    start = source.index("async function geoAdd")
    end = source.index("const rdA", start)
    body = source[start:end]
    assert "await persistFactoryMutation" in body
    assert "S.geo=before" in body
    assert "sv();" not in body
    assert "تعذر حفظ المحافظة أو المدينة" in body


def test_employee_profile_direct_rpc_and_account_creation_stop_before_network_when_offline():
    app = (ROOT / "legacy/js/app.js").read_text(encoding="utf-8")
    start = app.index("async function saveE(id)")
    end = app.index("/* ===== settings ===== */", start)
    body = app[start:end]
    guard = body.index("navigator.onLine===false")
    network = body.index('await import("./supabase.js?v=30")')
    assert guard < network
    assert "حفظ الموظفين متوقف حتى عودة الاتصال" in body
    assert 'supabase.rpc("update_employee_profile"' in body
    assert 'supabase.rpc("create_employee_profile"' in body
    assert 'supabase.functions.invoke("create-employee-account"' in body
    assert body.count("assertEmployeeWriteOnline();") >= 6
    assert body.index("assertEmployeeWriteOnline();") < body.index('supabase.rpc("update_employee_profile"')


def test_destructive_test_database_harnesses_reject_remote_hosts_before_drop_or_truncate():
    conftest = (ROOT / "tests/conftest.py").read_text(encoding="utf-8")
    migration_runner = (ROOT / "scripts/test_supabase_migration.py").read_text(encoding="utf-8")

    assert "def _validate_local_test_database_url(url: str)" in conftest
    assert "parts.hostname.lower()" in conftest
    assert 'for key in ("host", "hostaddr")' in conftest
    assert 'query.get(key, [])' in conftest
    assert 'query.get("dbname", [])' in conftest
    assert 'query.get("service")' in conftest
    assert "_validate_local_test_database_url(settings.database_url)" in conftest
    assert conftest.index("_validate_local_test_database_url(settings.database_url)") < conftest.index("Base.metadata.drop_all")

    assert 'allowed_hosts = {"localhost", "127.0.0.1", "::1"}' in migration_runner
    assert 'params.get("dbname") != "msfactory_test"' in migration_runner
    assert migration_runner.index('params.get("dbname") != "msfactory_test"') < migration_runner.index('DROP DATABASE IF EXISTS msfactory_supabase_test')


def test_manager_import_staging_stops_before_network_when_offline():
    app = (ROOT / "legacy/js/app.js").read_text(encoding="utf-8")
    start = app.index("async function runManagerImport(action)")
    end = app.index("function periodForm()", start)
    body = app[start:end]
    guard = body.index("navigator.onLine===false")
    network = body.index('await import("./supabase.js?v=30")')
    assert guard < network
    assert "لا يمكن تنفيذ استيراد Manager.io أو حفظ نسخة المراجعة" in body
    assert 'supabase.functions.invoke("manager-import"' in body
    assert body.count("navigator.onLine===false") >= 2
    assert body.rindex("navigator.onLine===false") < body.index('supabase.functions.invoke("manager-import"')


def test_manager_history_mutations_stop_before_rpc_when_offline():
    source = (ROOT / "legacy/js/manager-history.js").read_text(encoding="utf-8")
    save = source[source.index("async function saveSourceObject"):source.index("async function openSourceObjectHistory")]
    apply = source[source.index("async function applySourceObject"):source.index("function renderSourceArchive")]
    assert "ensureManagerHistoryOnline();" in save
    assert save.index("ensureManagerHistoryOnline();") < save.index('supabase.rpc("update_manager_import_source_object"')
    assert "ensureManagerHistoryOnline();" in apply
    assert apply.index("ensureManagerHistoryOnline();") < apply.index('supabase.rpc("apply_manager_import_source_object"')


def test_all_manager_local_import_writes_stop_before_network_when_offline():
    source = (ROOT / "legacy/js/manager-local-import.js").read_text(encoding="utf-8")
    archive = source[source.index("async function archiveImportCopy"):source.index("function ensurePanel")]
    upload = source[source.index("async function uploadFiles"):source.index("function populateEntities")]
    financial = source[source.index("async function runManagerFinancialImport"):source.index("function renderFinancialImportButton")]
    contact = source[source.index("window.__factorySaveManagerJournalContact"):source.index("async function loadAccountMappings")]
    mappings = source[source.index("async function saveAccountMappings"):source.index("async function loadRows")]
    approval = source[source.index("function renderApprovalButton"):]
    assert "ensureManagerLocalImportOnline" in archive
    assert archive.index("ensureManagerLocalImportOnline") < archive.index('supabase.storage.from("manager-import-source").remove')
    assert archive.count("ensureManagerLocalImportOnline") >= 3
    assert "ensureManagerLocalImportOnline" in upload
    assert upload.index("ensureManagerLocalImportOnline") < upload.index("await fetch(config.supabaseUrl")
    assert upload.count("ensureManagerLocalImportOnline") >= 2
    assert "ensureManagerLocalImportOnline" in financial
    assert financial.index("ensureManagerLocalImportOnline") < financial.index("supabase.rpc(rpc")
    assert "if(!ensureManagerLocalImportOnline(status))throw new Error(MANAGER_IMPORT_OFFLINE_MESSAGE);" in financial
    assert "ensureManagerLocalImportOnline" in contact
    assert contact.index("ensureManagerLocalImportOnline") < contact.index('supabase.rpc("update_manager_import_journal_line_contact"')
    assert "ensureManagerLocalImportOnline" in mappings
    assert mappings.index("ensureManagerLocalImportOnline") < mappings.index('supabase.rpc("save_manager_import_account_maps"')
    assert "ensureManagerLocalImportOnline" in approval
    assert approval.index("ensureManagerLocalImportOnline") < approval.index('supabase.rpc("approve_manager_import"')


def test_error_telemetry_does_not_queue_writes_while_offline_or_replay_after_disconnect():
    source = (ROOT / "legacy/js/error-tracker.js").read_text(encoding="utf-8")
    queued = source[source.index("queue = queue.then"):source.index("}).catch(() => {});", source.index("queue = queue.then"))]
    assert "navigator.onLine === false) return;" in source
    assert "navigator.onLine === false) return;" in queued


def test_error_log_resolve_action_is_blocked_offline_before_direct_update():
    source = (ROOT / "legacy/js/error-log-panel.js").read_text(encoding="utf-8")
    resolve = source[source.index("async function resolveOne"):source.index("function ensureUi")]
    assert "function errorLogWriteOnline(status)" in source
    assert resolve.count("errorLogWriteOnline(status)") >= 2
    assert resolve.index("errorLogWriteOnline(status)") < resolve.index(".update({ resolved_at:")


def test_api_json_rechecks_connectivity_after_context_await_before_rpc_write():
    source = (ROOT / "legacy/js/supabase.js").read_text(encoding="utf-8")
    api_start = source.index("export async function apiJson")
    api_end = source.index("\nexport ", api_start + 1)
    api = source[api_start:api_end]
    first = api.index("navigator.onLine === false")
    context = api.index("const ctx = await getCurrentContext();")
    second = api.index("navigator.onLine === false", first + 1)
    first_write = api.index("supabase.rpc('create_contact'", context)
    assert first < context < second < first_write


def test_pytest_database_guard_rejects_query_string_host_and_database_overrides():
    from tests.conftest import _validate_local_test_database_url

    assert _validate_local_test_database_url(
        "postgresql://user:pass@localhost:5432/msfactory_test"
    ).endswith("/msfactory_test")
    with pytest.raises(RuntimeError, match="explicit PostgreSQL URI"):
        _validate_local_test_database_url("mysql://localhost/msfactory_test")
    with pytest.raises(RuntimeError, match="non-local PostgreSQL host"):
        _validate_local_test_database_url(
            "postgresql://user:pass@localhost:5432/msfactory_test?host=prod.example"
        )
    with pytest.raises(RuntimeError, match="database name"):
        _validate_local_test_database_url(
            "postgresql://user:pass@localhost:5432/msfactory_test?dbname=production"
        )
    with pytest.raises(RuntimeError, match="service definition"):
        _validate_local_test_database_url(
            "postgresql://localhost/msfactory_test?service=production"
        )
    with pytest.raises(RuntimeError, match="empty PostgreSQL database override"):
        _validate_local_test_database_url(
            "postgresql://localhost/msfactory_test?dbname="
        )


def test_migration_database_guard_rejects_query_string_overrides():
    from scripts.test_supabase_migration import validate_migration_test_connection

    valid = validate_migration_test_connection(
        "postgresql://user:pass@localhost:5432/msfactory_test"
    )
    assert valid["dbname"] == "msfactory_test"
    with pytest.raises(RuntimeError, match="non-local PostgreSQL host"):
        validate_migration_test_connection(
            "postgresql://user:pass@localhost:5432/msfactory_test?host=prod.example"
        )
    with pytest.raises(RuntimeError, match="every explicit database name"):
        validate_migration_test_connection(
            "postgresql://user:pass@localhost:5432/msfactory_test?dbname=production"
        )
    with pytest.raises(RuntimeError, match="service definition"):
        validate_migration_test_connection(
            "postgresql://localhost/msfactory_test?service=production"
        )
    with pytest.raises(RuntimeError, match="ambiguous or empty database overrides"):
        validate_migration_test_connection(
            "postgresql://localhost/msfactory_test?dbname=msfactory_test&dbname=production"
        )
    with pytest.raises(RuntimeError, match="non-local PostgreSQL host"):
        validate_migration_test_connection(
            "postgresql://localhost/msfactory_test?host=localhost&host=prod.example"
        )
