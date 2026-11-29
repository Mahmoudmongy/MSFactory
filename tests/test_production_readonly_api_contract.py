from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
API = (ROOT / "supabase" / "functions" / "msfactory-readonly-bootstrap" / "index.ts").read_text(encoding="utf-8")
CONFIG = (ROOT / "supabase" / "config.toml").read_text(encoding="utf-8")
BROWSER_CONFIG = (ROOT / "legacy" / "api-config.js").read_text(encoding="utf-8")
SUPABASE = (ROOT / "legacy" / "js" / "supabase.js").read_text(encoding="utf-8")
APP = (ROOT / "legacy" / "js" / "app.js").read_text(encoding="utf-8")
SETTINGS = (ROOT / "legacy" / "js" / "ui" / "screens" / "settings.js").read_text(encoding="utf-8")


def test_production_readonly_endpoint_is_jwt_authenticated_and_get_only():
    assert "[functions.msfactory-readonly-bootstrap]" in CONFIG
    assert "verify_jwt = true" in CONFIG
    assert 'request.method !== "GET"' in API
    assert '"Access-Control-Allow-Methods": "GET, OPTIONS"' in API
    assert "supabase.auth.getUser(token)" in API
    assert 'supabase.rpc("factory_load_bootstrap"' in API
    assert "SUPABASE_SERVICE_ROLE_KEY" not in API
    assert ".from(\"profiles\")" in API
    assert ".from(\"memberships\")" in API


def test_production_readonly_endpoint_exposes_only_allowlisted_selects_and_stable_reports():
    for resource in (
        "bootstrap",
        "inventory/units",
        "inventory/groups",
        "inventory/damage-events",
        "employee-profiles",
        "reports/trial-balance",
        "reports/profit-loss",
        "reports/balance-sheet",
        "reports/stock-valuation",
    ):
        assert resource in API
    assert "request.method !== \"GET\"" in API
    assert "factory_load_bootstrap" in API
    assert "get_trial_balance" in API
    assert "get_profit_loss" in API
    assert "get_balance_sheet" in API
    assert "get_stock_valuation" in API


def test_preview_keeps_test_database_separate_and_uses_production_publishable_key_only_for_read_api():
    assert "lwdoxnetioqtgmkloygp.supabase.co" in BROWSER_CONFIG
    assert "wgdldjvmjrvpzqivauii.supabase.co" in BROWSER_CONFIG
    assert "MSFACTORY_PRODUCTION_READONLY_PUBLISHABLE_KEY" in BROWSER_CONFIG
    assert "SUPABASE_SERVICE_ROLE_KEY" not in BROWSER_CONFIG
    assert "productionReadOnlyRequest" in SUPABASE
    assert "factoryConnectProductionReadOnly" in SUPABASE
    assert "window.MSFACTORY_PRODUCTION_READ_ONLY" in SUPABASE
    assert "primaryRpc = supabase.rpc.bind(supabase)" in SUPABASE
    assert "primaryStorageFrom = supabase.storage.from.bind(supabase.storage)" in SUPABASE
    assert "primaryFunctionInvoke = supabase.functions.invoke.bind(supabase.functions)" in SUPABASE


def test_production_preview_disables_all_legacy_writes_and_edit_permissions():
    assert 'if(window.MSFACTORY_PRODUCTION_READ_ONLY===true&&(p==="edit"||p==="del"))return false;' in APP
    assert "if (method !== 'GET')" in SUPABASE
    assert "تم منع أي عملية تعديل" in SUPABASE
    assert "factoryProductionReadOnlyForm" in SETTINGS
    assert "factoryDisconnectProductionReadOnly" in SETTINGS
