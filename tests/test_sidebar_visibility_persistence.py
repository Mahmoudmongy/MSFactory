"""Regression coverage for company-level sidebar visibility persistence."""
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
READ_BRIDGE = (ROOT / "legacy" / "js" / "read-bridge.js").read_text(encoding="utf-8")
WRITE_BRIDGE = (ROOT / "legacy" / "js" / "write-bridge.js").read_text(encoding="utf-8")
PREVIEW_UI = (ROOT / "legacy" / "js" / "preview-ui.js").read_text(encoding="utf-8")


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
    assert "prefKey='ms-factory-preview-ui-v1'" in PREVIEW_UI
    assert "localStorage.setItem(prefKey,JSON.stringify(uiPrefs))" in PREVIEW_UI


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
    assert "app.js?v=193" in index
    assert "lifecycle.js?v=2" in index
    assert "./js/app.js?v=193" in service_worker
    assert "./js/lifecycle.js?v=2" in service_worker
    assert "const VERSION = 'factory-v214';" in service_worker
    assert "./js/preview-ui.js?v=6" in service_worker
    assert "./js/dashboard.js?v=8" in service_worker
    assert "./css/tables.css?v=9" in service_worker
    assert "./css/dashboard.css?v=3" in service_worker


def test_sidebar_order_editor_and_renderer_use_the_same_group_keys():
    import re

    app = (ROOT / "legacy" / "js" / "app.js").read_text(encoding="utf-8")
    sidebar_titles = re.search(r"const SIDEBAR_GROUP_TITLES=\{([^}]+)\};", app)
    reference_groups = re.search(r"const referenceGroups=\[(.*?)\];", PREVIEW_UI, re.S)
    assert sidebar_titles and reference_groups
    editor_keys = re.findall(r"([a-z]+):", sidebar_titles.group(1))
    renderer_keys = re.findall(r"\{key:'([^']+)'", reference_groups.group(1))
    assert editor_keys == renderer_keys
