"""The sidebar reorder control must stay reachable, valid and thumb-sized.

The order dialog builds its draft from ``SIDEBAR_GROUP_TITLES`` in ``app.js``
but persists it through ``factorySetSidebarOrder`` in ``preview-ui.js``, which
rejects the whole list unless it names every group the sidebar knows. If the
two lists drift apart, saving fails and the user is told the order could not
be stored — a bug that only shows up when someone actually reorders.

The arrows are also tapped with a thumb on a phone, where they used to render
29px wide.
"""

import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
APP = ROOT / "legacy" / "js" / "app.js"
PREVIEW = ROOT / "legacy" / "js" / "preview-ui.js"
CSS = ROOT / "legacy" / "css" / "preview-ui.css"
SETTINGS = ROOT / "legacy" / "js" / "ui" / "screens" / "settings.js"
SCREEN_MANAGEMENT = ROOT / "legacy" / "js" / "ui" / "screens" / "screen-management.js"


def _app() -> str:
    return APP.read_text(encoding="utf-8")


def _preview() -> str:
    return PREVIEW.read_text(encoding="utf-8")


def _draft_keys() -> set[str]:
    source = _app()
    start = source.index("const SIDEBAR_GROUP_TITLES={")
    block = source[start : source.index("};", start)]
    return set(re.findall(r'(\w+):"', block))


def _reference_keys() -> set[str]:
    source = _preview()
    match = re.search(r"const referenceGroups\s*=\s*\[(.*?)\];", source, re.S)
    assert match, "referenceGroups disappeared from preview-ui.js"
    return set(re.findall(r"key:'(\w+)'", match.group(1)))


def test_draft_and_sidebar_agree_on_the_group_list():
    draft, reference = _draft_keys(), _reference_keys()
    assert draft, "no sidebar group titles found"
    assert draft == reference, (
        "reordering would fail to save; only in the dialog: "
        f"{sorted(draft - reference)}, only in the sidebar: {sorted(reference - draft)}"
    )


def test_control_is_reachable_from_the_menu():
    source = _app()
    settings = SETTINGS.read_text(encoding="utf-8")
    screen_management = SCREEN_MANAGEMENT.read_text(encoding="utf-8")
    assert "function sidebarOrderForm(){sidebarAndScreensForm();}" in source
    assert '"ترتيب القائمة الجانبية"' in settings
    assert "sidebarOrderForm()" in settings
    assert "ترتيب مجموعات القائمة" in screen_management


def test_moving_a_group_keeps_one_dialog_open():
    """Redrawing the rows must not reopen the form as a second tab."""
    source = _app()
    start = source.index("function moveSidebarOrder(")
    body = source[start : source.index("\nfunction moveSidebarOrderTo", start)]
    assert 'rows.innerHTML=sidebarOrderRows()' in body
    assert "sh(" not in body


def test_saving_reports_failure_instead_of_claiming_success():
    source = _app()
    start = source.index("function saveSidebarOrder(")
    body = source[start : source.index("\n", source.index("cl();", start))]
    assert "if(!window.factorySetSidebarOrder?." in body
    assert "toast(" in body


def test_arrows_are_thumb_sized_on_phones():
    css = CSS.read_text(encoding="utf-8")
    touch_rules = re.findall(
        r"\.factory-layout-actions \.g\{([^}]*)\}", css
    )
    sized = [rule for rule in touch_rules if "min-width:44px" in rule]
    assert sized, "reorder arrows are below the 44px touch target"
    assert any("height:44px" in rule for rule in sized)
