"""The opening balance belongs at the bottom of a partner movements table."""
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
APP_JS = ROOT / "legacy" / "js" / "app.js"
ENHANCEMENTS_JS = ROOT / "legacy" / "js" / "ui" / "enhancements.js"


def _fn(name: str) -> str:
    source_path = ENHANCEMENTS_JS if name == "factoryDrillPartner" else APP_JS
    src = source_path.read_text(encoding="utf-8")
    assert f"function {name}(" in src, f"{name} is missing"
    return src.split(f"function {name}(", 1)[1].split("\n}", 1)[0]


def _table_markup(name: str) -> str:
    body = _fn(name)
    start = body.index("const table=")
    return body[start:body.index("</table>", start)]


def test_the_screen_table_places_the_opening_row_after_the_movements():
    markup = _table_markup("factoryDrillPartner")
    movements = markup.index("(body||")
    assert movements < markup.index("openingRow")


def test_the_closing_balance_stays_last():
    markup = _table_markup("factoryDrillPartner")
    assert markup.index("openingRow") < markup.index("closingRow")


def test_the_opening_row_is_not_placed_in_a_tfoot():
    markup = _table_markup("factoryDrillPartner")
    assert "openingRow+closingRow+'</tbody>" in markup
    assert "</tbody><tfoot>" not in markup


def test_the_opening_row_is_excluded_from_record_counts():
    src = APP_JS.read_text(encoding="utf-8") + ENHANCEMENTS_JS.read_text(encoding="utf-8") + (ROOT / "legacy" / "js" / "ui" / "screens" / "statements.js").read_text(encoding="utf-8")
    assert 'classList?.contains("factory-statement-opening")' in src


def test_the_printed_statement_matches_the_screen_order():
    body = _fn("stmtHtml")
    assert body.index("(body||") < body.index("رصيد بداية الفترة")
