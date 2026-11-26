"""The flat Main sidebar order must remain reachable, valid and thumb-sized."""
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
APP = ROOT / "legacy" / "js" / "app.js"
SIDEBAR = ROOT / "legacy" / "js" / "ui" / "sidebar.js"
CSS = ROOT / "legacy" / "css" / "msfactory-rebuild.css"
SETTINGS = ROOT / "legacy" / "js" / "ui" / "screens" / "settings.js"
SCREEN_MANAGEMENT = ROOT / "legacy" / "js" / "ui" / "screens" / "screen-management.js"


def _app() -> str:
    return APP.read_text(encoding="utf-8")


def test_order_uses_the_main_flat_screen_list_not_preview_groups():
    app = _app()
    sidebar = SIDEBAR.read_text(encoding="utf-8")
    screen_management = SCREEN_MANAGEMENT.read_text(encoding="utf-8")
    assert "SIDEBAR_ORDER_DRAFT=window.factorySidebarOrder?.()||T.map(t=>t[0])" in app
    assert "const ids=T.map(item=>item[0])" in sidebar
    assert "const orderIndex=new Map(order.map((id,index)=>[id,index]))" in sidebar
    assert "items.sort((left,right)" in sidebar
    assert "ms-factory-sidebar-order-v2" in sidebar
    assert "referenceGroups" not in sidebar
    assert "T.map(t=>t[0])" in screen_management


def test_control_is_reachable_from_settings():
    source = _app()
    settings = SETTINGS.read_text(encoding="utf-8")
    screen_management = SCREEN_MANAGEMENT.read_text(encoding="utf-8")
    assert "function sidebarOrderForm(){sidebarAndScreensForm();}" in source
    assert '"ترتيب القائمة الجانبية"' in settings
    assert "sidebarOrderForm()" in settings
    assert "ترتيب الشاشات في القائمة الجانبية" in screen_management


def test_moving_a_screen_keeps_one_dialog_open():
    source = _app()
    start = source.index("function moveSidebarOrder(")
    body = source[start : source.index("\nfunction moveSidebarOrderTo", start)]
    assert "rows.innerHTML=sidebarOrderRows()" in body
    assert "sh(" not in body


def test_saving_reports_failure_instead_of_claiming_success():
    source = _app()
    start = source.index("function saveSidebarOrder(")
    body = source[start : source.index("\nfunction ", start + 10)]
    assert "if(!window.factorySetSidebarOrder?." in body
    assert "toast(" in body


def test_reorder_arrows_are_thumb_sized():
    css = CSS.read_text(encoding="utf-8")
    touch_rules = re.findall(r"\.factory-layout-actions \.g\{([^}]*)\}", css)
    sized = [rule for rule in touch_rules if "min-width:44px" in rule]
    assert sized, "reorder arrows are below the 44px touch target"
    assert any("height:44px" in rule for rule in sized)
