"""The opening balance belongs at the bottom of a partner movements table.

A statement reads newest-first, so the opening balance is the starting point of
the balance column and belongs under the movements, next to the closing balance.
It must also survive the table tools, which move footer rows back into tbody
when a column is sorted.
"""

from pathlib import Path

APP_JS = Path(__file__).resolve().parents[1] / "legacy" / "js" / "app.js"


def _fn(name: str) -> str:
    src = APP_JS.read_text(encoding="utf-8")
    assert f"function {name}(" in src, f"{name} is missing"
    return src.split(f"function {name}(")[1].split("\n}")[0]


def _table_markup(name: str) -> str:
    """The table template only, so ordering is read from what is rendered."""
    body = _fn(name)
    start = body.index("const table=")
    return body[start:body.index("</table>", start)]


def test_the_screen_table_places_the_opening_row_after_the_movements():
    markup = _table_markup("factoryDrillPartner")
    movements = markup.index("(body||")
    assert movements < markup.index("openingRow"), "opening row must follow the rows"


def test_the_closing_balance_stays_last():
    markup = _table_markup("factoryDrillPartner")
    assert markup.index("openingRow") < markup.index("closingRow")


def test_the_opening_row_is_not_placed_in_a_tfoot():
    """Table sorting moves footer rows into tbody and would empty the tfoot."""
    markup = _table_markup("factoryDrillPartner")
    assert "openingRow+closingRow+'</tbody>" in markup
    assert "</tbody><tfoot>" not in markup


def test_the_opening_row_is_excluded_from_record_counts():
    """It is a balance, not a movement, so it must not be counted or summed."""
    src = APP_JS.read_text(encoding="utf-8")
    assert 'classList?.contains("factory-statement-opening")' in src


def test_the_printed_statement_matches_the_screen_order():
    body = _fn("stmtHtml")
    assert body.index("(body||") < body.index("رصيد بداية الفترة")
