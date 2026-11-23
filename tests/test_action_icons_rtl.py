"""Row action icons must follow the Arabic reading direction.

The app is RTL, but action groups were pinned to `direction:ltr` in CSS (and
again from factoryOrderRowActions in JS). That put the icons against the left
edge of the card and reversed their visual order, so the toolbar looked
scrambled. Icons must sit at the inline-start edge (the right one in RTL) and
read in the page direction.
"""

import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
APP = ROOT / "legacy" / "js" / "app.js"
PREVIEW_CSS = ROOT / "legacy" / "css" / "preview-ui.css"
TABLES_CSS = ROOT / "legacy" / "css" / "tables.css"


def _bodies(css, selector):
    """Every declaration block whose selector list contains `selector`.

    The same selector appears in several rules, so checking only the first
    match would miss the one that actually sets the direction.
    """
    bodies = []
    for block in re.finditer(r"([^{}]*)\{([^}]*)\}", css):
        if selector in block.group(1):
            bodies.append(block.group(2))
    assert bodies, f"missing rule for {selector}"
    return bodies


def _assert_no_ltr(css, selector):
    for body in _bodies(css, selector):
        assert "direction:ltr" not in body.replace(" ", ""), (
            f"{selector} must follow the page direction, found: {body.strip()[:120]}"
        )


def test_action_group_keeps_page_direction():
    _assert_no_ltr(
        PREVIEW_CSS.read_text(encoding="utf-8"),
        "td.factory-action-column .factory-row-actions",
    )


def test_summary_voucher_actions_keep_page_direction():
    _assert_no_ltr(
        PREVIEW_CSS.read_text(encoding="utf-8"),
        "td.factory-col-actions .factory-row-actions",
    )


def test_history_toolbar_keeps_page_direction():
    _assert_no_ltr(PREVIEW_CSS.read_text(encoding="utf-8"), ".factory-history-toolbar")


def test_ordering_does_not_force_ltr():
    source = APP.read_text(encoding="utf-8")
    body = source[source.index("function factoryOrderRowActions(root){"):]
    body = body[: body.index("\n// Keep in sync with the stacked-card breakpoint")]
    assert "style.direction" not in body


def test_icon_only_cell_drops_the_label_track_for_wrapped_buttons():
    """A cell holding only .factory-row-actions must collapse to one column.

    Otherwise it keeps the label/value grid and the value track lands on the
    left in RTL, which is what pushed the icons away from the start edge.
    """
    css = TABLES_CSS.read_text(encoding="utf-8")
    collapse = [
        block
        for block in re.finditer(r"([^{}]*)\{([^}]*)\}", css)
        if "grid-template-columns: minmax(0, 1fr)" in block.group(2)
        and "text-align: start" in block.group(2)
        and "factory-icon-action" in block.group(1)
    ]
    assert collapse, "the icon-only cell collapse rule is missing"
    for block in collapse:
        assert "td:has(> .factory-row-actions)" in block.group(1), (
            "the collapse rule must also match a cell whose buttons are wrapped "
            "in .factory-row-actions"
        )
