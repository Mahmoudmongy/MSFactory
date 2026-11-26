"""Regression coverage for company-level visibility and local sidebar-order persistence."""
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
READ_BRIDGE = (ROOT / "legacy" / "js" / "read-bridge.js").read_text(encoding="utf-8")
WRITE_BRIDGE = (ROOT / "legacy" / "js" / "write-bridge.js").read_text(encoding="utf-8")
SIDEBAR = (ROOT / "legacy" / "js" / "ui" / "sidebar.js").read_text(encoding="utf-8")


def test_hidden_screens_are_restored_from_company_settings():
    settings = READ_BRIDGE[
        READ_BRIDGE.index("function mapSettings("):
        READ_BRIDGE.index("/**", READ_BRIDGE.index("function mapSettings(") + 10)
    ]
    assert "const value = settings.sidebar_hidden_screens" in settings
    assert "JSON.parse(value)" in settings
    assert "hide: (() => {" in settings


def test_screen_visibility_changes_are_saved_through_company_settings():
    assert "function wrapScreenVisibilitySave()" in WRITE_BRIDGE
    assert "for (const name of ['screensApply', 'screensShowAll', 'saveCust'])" in WRITE_BRIDGE
    assert "sidebar_hidden_screens: JSON.stringify(hidden)" in WRITE_BRIDGE
    assert "wrapScreenVisibilitySave();" in WRITE_BRIDGE


def test_sidebar_order_remains_a_separate_local_device_preference():
    assert 'FACTORY_SIDEBAR_ORDER_KEY="ms-factory-sidebar-order-v2"' in SIDEBAR
    assert "localStorage.getItem(FACTORY_SIDEBAR_ORDER_KEY)" in SIDEBAR
    assert "localStorage.setItem(FACTORY_SIDEBAR_ORDER_KEY" in SIDEBAR
    assert "window.factorySetSidebarOrder=factorySetSidebarOrder" in SIDEBAR


def test_updated_bridge_module_versions_match_offline_precache():
    index = (ROOT / "legacy" / "index.html").read_text(encoding="utf-8")
    service_worker = (ROOT / "legacy" / "sw.js").read_text(encoding="utf-8")
    assert "write-bridge.js?v=7" in index
    assert "read-bridge.js?v=9" in WRITE_BRIDGE
    database_first = (ROOT / "legacy" / "js" / "database-first.js").read_text(encoding="utf-8")
    assert "read-bridge.js?v=9" in database_first
    assert "write-bridge.js?v=7" in database_first
    assert "database-first.js?v=11" in index
    assert "./js/database-first.js?v=11" in service_worker
    assert "./js/write-bridge.js?v=7" in service_worker
    assert "./js/read-bridge.js?v=9" in service_worker
    app = (ROOT / "legacy" / "js" / "app.js").read_text(encoding="utf-8")
    lifecycle = (ROOT / "legacy" / "js" / "lifecycle.js").read_text(encoding="utf-8")
    assert "read-bridge.js?v=9" in app
    assert "read-bridge.js?v=9" in lifecycle
    assert "app.js?v=221" in index
    assert "lifecycle.js?v=2" in index
    assert "./js/app.js?v=221" in service_worker
    assert "./js/lifecycle.js?v=2" in service_worker
    assert "const VERSION = 'factory-v254';" in service_worker
    assert "./js/ui/screens/dashboard.js?v=1" in index
    assert "./js/ui/screens/dashboard.js?v=1" in service_worker
    assert not (ROOT / "legacy" / "js" / "dashboard.js").exists()


def test_sidebar_order_editor_and_renderer_use_the_same_flat_screen_ids():
    app = (ROOT / "legacy" / "js" / "app.js").read_text(encoding="utf-8")
    screen_management = (ROOT / "legacy" / "js" / "ui" / "screens" / "screen-management.js").read_text(encoding="utf-8")
    assert "SIDEBAR_ORDER_DRAFT=window.factorySidebarOrder?.()||T.map(t=>t[0])" in app
    assert "window.factorySidebarOrder?.()||T.map(t=>t[0])" in screen_management
    assert "referenceGroups" not in SIDEBAR
