"""Shared sidebar visibility changes must respect settings write access."""
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
APP = (ROOT / "legacy" / "js" / "app.js").read_text(encoding="utf-8")
SCREEN_MANAGEMENT = (ROOT / "legacy" / "js" / "ui" / "screens" / "screen-management.js").read_text(encoding="utf-8")
WRITE_BRIDGE = (ROOT / "legacy" / "js" / "write-bridge.js").read_text(encoding="utf-8")


def test_screen_visibility_is_write_gated_by_the_settings_screen():
    assert "function canManageScreenVisibility()" in APP
    assert 'return access.set==="write";' in APP
    assert "if(!canManageScreenVisibility())" in APP
    assert 'if(!employee)return String(who)==="0";' in APP
    assert "disabled aria-disabled=" in SCREEN_MANAGEMENT


def test_visibility_save_runs_only_when_the_hidden_screen_list_changes():
    assert "const beforeHidden = Array.isArray(state.hide) ? [...state.hide] : [];" in WRITE_BRIDGE
    assert "JSON.stringify(beforeHidden) !== JSON.stringify(Array.isArray(state.hide) ? state.hide : [])" in WRITE_BRIDGE
    assert "if (!queueSucceeded && (queueStarted ? writeQueue.needsReconciliation : changed())) restore();" in WRITE_BRIDGE
    assert "await writeQueue.enqueue('saveScreenVisibility'" in WRITE_BRIDGE


def test_legacy_settings_editors_can_manage_sidebar_visibility():
    assert 'return cloudCan("settings")===true&&cloudCan("edit")===true;' in APP
