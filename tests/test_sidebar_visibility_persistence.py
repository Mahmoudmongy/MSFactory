"""Regression coverage for company-level visibility and local sidebar-order persistence."""
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
READ_BRIDGE = (ROOT / "legacy" / "js" / "read-bridge.js").read_text(encoding="utf-8")
WRITE_BRIDGE = (ROOT / "legacy" / "js" / "write-bridge.js").read_text(encoding="utf-8")
SIDEBAR = (ROOT / "legacy" / "js" / "ui" / "sidebar.js").read_text(encoding="utf-8")



def _pos(html: str, path: str) -> int:
    """Position of an asset reference, ignoring its cache-busting suffix."""
    match = re.search(re.escape(path) + r"(\?v=[^\"']*)?[\"']", html)
    assert match, f"{path} is not referenced"
    return match.start()


def _ref(html: str, path: str) -> bool:
    """True when the asset is referenced, whatever its cache-busting suffix."""
    return re.search(re.escape(path) + r"(\?v=[^\"']*)?[\"']", html) is not None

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
    assert "for (const name of ['screensApply', 'screensShowAll', 'saveCust', 'saveSidebarAndScreens'])" in WRITE_BRIDGE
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
    assert _ref(index, "write-bridge.js")
    assert _ref(WRITE_BRIDGE, "read-bridge.js")
    database_first = (ROOT / "legacy" / "js" / "database-first.js").read_text(encoding="utf-8")
    assert _ref(database_first, "read-bridge.js")
    assert _ref(database_first, "write-bridge.js")
    assert _ref(index, "database-first.js")
    assert _ref(service_worker, "./js/database-first.js")
    assert _ref(service_worker, "./js/write-bridge.js")
    assert _ref(service_worker, "./js/read-bridge.js")
    app = (ROOT / "legacy" / "js" / "app.js").read_text(encoding="utf-8")
    lifecycle = (ROOT / "legacy" / "js" / "lifecycle.js").read_text(encoding="utf-8")
    assert _ref(app, "read-bridge.js")
    assert _ref(lifecycle, "read-bridge.js")
    assert _ref(index, "app.js")
    assert _ref(index, "lifecycle.js")
    assert _ref(service_worker, "./js/app.js")
    assert _ref(service_worker, "./js/lifecycle.js")
    assert re.search(r"const VERSION = 'factory-v\d+';", service_worker)
    assert _ref(index, "./js/ui/screens/dashboard.js")
    assert _ref(service_worker, "./js/ui/screens/dashboard.js")
    assert not (ROOT / "legacy" / "js" / "dashboard.js").exists()


def test_sidebar_order_editor_and_renderer_use_the_same_flat_screen_ids():
    app = (ROOT / "legacy" / "js" / "app.js").read_text(encoding="utf-8")
    screen_management = (ROOT / "legacy" / "js" / "ui" / "screens" / "screen-management.js").read_text(encoding="utf-8")
    assert "SIDEBAR_ORDER_DRAFT=window.factorySidebarOrder?.()||T.map(t=>t[0])" in app
    assert "window.factorySidebarOrder?.()||T.map(t=>t[0])" in screen_management
    assert "referenceGroups" not in SIDEBAR
