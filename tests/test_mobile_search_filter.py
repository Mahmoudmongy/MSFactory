"""Search must actually hide rows on a phone.

On a narrow screen each table row is restyled `display:grid !important` so it
renders as a card. A filter that hides rows with a plain inline
`style.display="none"` loses to that !important rule, so the query ran, the
rows matched, and every row stayed on screen — the box looked broken.
"""

import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
APP = ROOT / "legacy" / "js" / "app.js"
PREVIEW = ROOT / "legacy" / "js" / "preview-ui.js"
TABLES_CSS = ROOT / "legacy" / "css" / "tables.css"


def test_card_rows_are_still_grid_on_mobile():
    css = TABLES_CSS.read_text(encoding="utf-8")
    rule = re.search(
        r"\.factory-table-scroll > table\.l:has\(> thead\) > tbody > tr,"
        r".*?\{\s*display: grid !important;",
        css,
        re.S,
    )
    assert rule, "mobile card rows must stay grid; the search fix depends on it"


def test_shared_search_hides_rows_with_important():
    source = APP.read_text(encoding="utf-8")
    body = source[source.index("function factorySearchApply(input){"):]
    body = body[: body.index("\nfunction ")]
    # A plain inline display would be overridden by the grid !important rule.
    assert 'setProperty("display","none","important")' in body
    assert 'row.hidden=!visible' in body


def test_search_uses_row_search_text_attribute():
    source = APP.read_text(encoding="utf-8")
    body = source[source.index("function factorySearchApply(input){"):]
    body = body[: body.index("\nfunction ")]
    assert "dataset.factorySearchText" in body


def test_reference_override_delegates_instead_of_hiding_itself():
    source = PREVIEW.read_text(encoding="utf-8")
    body = source[source.index("const referenceBaseSearchApply="):]
    body = body[: body.index("function referenceVoucherSearchText")]
    assert "referenceBaseSearchApply(input);" in body
    # The old duplicate implementation hid rows with a plain inline display.
    assert 'row.style.display=factorySearchMatch' not in body
