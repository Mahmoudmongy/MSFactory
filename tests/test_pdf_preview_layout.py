"""PDF preview must render Arabic as readable text.

The document preview is rasterised with html2canvas and sliced into A4 pages,
so whatever the DOM looks like is exactly what the customer receives. Three
defects made it unreadable:

* `overflow-wrap:anywhere` split Arabic words mid-word ("كرتون" -> "كر" + "تون").
* `table-layout:fixed` gave every column equal width, so an item name got the
  same space as the quantity and wrapped every few characters.
* the print table inherited `--font: "Times New Roman"`, which has no Arabic
  glyphs, so the browser fell back to whatever it could find.
"""

import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
CSS = ROOT / "legacy" / "css" / "msfactory-rebuild.css"
APP = ROOT / "legacy" / "js" / "app.js"


def test_print_text_does_not_break_arabic_words():
    css = CSS.read_text(encoding="utf-8")
    rule = next(line for line in css.splitlines() if "#pr .factory-pdf-text{" in line)
    assert "overflow-wrap:break-word" in rule
    assert "overflow-wrap:anywhere" not in rule
    assert "word-break:normal" in rule


def test_print_text_has_readable_line_spacing():
    css = CSS.read_text(encoding="utf-8")
    rule = next(line for line in css.splitlines() if "#pr .factory-pdf-text{" in line)
    line_height = float(re.search(r"line-height:([\d.]+)", rule).group(1))
    # 1.35 collided descenders with the next line's ascenders in Arabic.
    assert line_height >= 1.5


def test_print_text_has_no_forced_letter_spacing():
    css = CSS.read_text(encoding="utf-8")
    rule = next(line for line in css.splitlines() if "#pr .factory-pdf-text{" in line)
    assert "letter-spacing:0" in rule


def test_print_tables_use_an_arabic_capable_font():
    css = CSS.read_text(encoding="utf-8")
    assert "#pr table{font-family:" in css
    rule = next(line for line in css.splitlines() if line.startswith("#pr table{font-family:"))
    assert "Times New Roman" not in rule
    assert "Tahoma" in rule or "Noto Naskh Arabic" in rule


def test_column_widths_are_weighted_not_equal():
    source = APP.read_text(encoding="utf-8")
    assert "function factoryApplyPdfColumnWidths(" in source
    # The invoice table must be prepared before it is rasterised.
    assert "factoryApplyPdfColumnWidths(el);" in source
    assert "factoryPreparePdfTableCells(el);" in source


def test_name_columns_get_more_room_than_numeric_columns():
    source = APP.read_text(encoding="utf-8")
    body = source[source.index("function factoryApplyPdfColumnWidths("):]
    body = body[: body.index("\nfunction ")]
    def weight_for(marker):
        line = next(row for row in body.splitlines() if marker in row and "return" in row)
        return int(re.search(r"return (\d+)", line).group(1))

    assert weight_for("الصنف") > weight_for("الكمية") * 2


def test_raster_scale_is_high_enough_for_arabic_glyphs():
    source = APP.read_text(encoding="utf-8")
    scale = int(re.search(r"html2canvas\(el,\{scale:(\d)", source).group(1))
    assert scale >= 3, "scale 2 left Arabic glyph edges soft once enlarged to A4"
