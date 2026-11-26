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
