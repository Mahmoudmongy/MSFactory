"""Form layout contract.

Every form is rendered by one of two paths: `sh()` wraps markup in `.fpage`, or
a short form opens as a centred `dialog.ms-dialog`. Both are compacted by
`compactFormFields()`, which is called from `enh()` — and `enh()` itself is
defined three times in app.js, with only the last definition running. Calling
the compaction from a dead definition silently disables it everywhere, which is
exactly the class of bug these tests exist to catch.
"""

import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
APP = ROOT / "legacy" / "js" / "app.js"
CSS = ROOT / "legacy" / "css" / "style.css"


def _source() -> str:
    return APP.read_text(encoding="utf-8")


def _live_enh() -> str:
    """Text of the enh() definition that actually runs (the last one)."""
    source = _source()
    starts = [m.end() for m in re.finditer(r"^enh\s*=\s*function|^function\s+enh\s*\(", source, re.M)]
    assert starts, "enh is not defined"
    following = re.search(r"^(?:enh\s*=\s*function|function\s+\w+\s*\()", source[starts[-1]:], re.M)
    end = starts[-1] + following.start() if following else len(source)
    return source[starts[-1]:end]


def test_compaction_runs_from_the_live_enh_definition():
    assert "compactFormFields(" in _live_enh()


def test_compaction_skips_fields_inside_an_explicit_row():
    """`.row` is already a grid; wrapping it again would nest two grids."""
    source = _source()
    body = source[source.index("function compactFormFields("):]
    body = body[: body.index("\nfunction ", 10)]
    assert 'classList.contains("row")' in body


def test_compaction_handles_dialogs_not_just_fpage():
    source = _source()
    body = source[source.index("function compactFormFields("):]
    body = body[: body.index("\nfunction ", 10)]
    assert "dialog.ms-dialog" in body


def test_search_select_does_not_become_tall_inside_a_field_pair():
    """`.factory-search-select` uses `flex:1 1 180px` for horizontal rows.

    Inside a column pair that basis is read as a height, which made the field
    180px tall. The pair rule has to neutralise it.
    """
    css = CSS.read_text(encoding="utf-8")
    assert re.search(r"\.field-pair>\.factory-search-select\{[^}]*flex:none", css)


def test_cash_transfer_opens_as_a_centred_dialog():
    source = _source()
    start = source.index("function cashTransferForm(")
    body = source[start: source.index("function closeCashTransfer(", start)]
    assert 'createElement("dialog")' in body
    assert "showModal()" in body
    assert "compactFormFields(dlg)" in body


def test_cash_transfer_reads_fields_from_the_document_not_the_active_tab():
    """`$()` scopes to the active tab, but the dialog lives on document.body.

    Using `$()` there returned null for every field, so the save silently
    aborted with no message.
    """
    source = _source()
    start = source.index("function saveCashTransfer(")
    body = source[start: source.index("\nfunction ", start + 10)]
    assert '$("#ct-' not in body
    assert '$g("#ct-' in body
