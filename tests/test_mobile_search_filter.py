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


def test_search_is_owned_by_the_main_runtime_without_preview_override():
    source = APP.read_text(encoding="utf-8")
    assert "function factorySearchApply(input){" in source
    assert "referenceBaseSearchApply" not in source
    assert not (ROOT / "legacy" / "js" / "preview-ui.js").exists()
