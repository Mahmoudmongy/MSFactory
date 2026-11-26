"""Screen totals use the base currency; imported Manager.io rows remain historical."""
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
DOCUMENTS = (ROOT / "legacy" / "js" / "ui" / "screens" / "documents.js").read_text(encoding="utf-8")
VOUCHERS = (ROOT / "legacy" / "js" / "ui" / "screens" / "vouchers.js").read_text(encoding="utf-8")
TIMELINE = (ROOT / "legacy" / "js" / "ui" / "screens" / "timeline.js").read_text(encoding="utf-8")


def test_document_totals_use_the_base_currency_and_match_visible_rows():
    assert "const total=l.reduce((sum,doc)=>sum+(Number(doc.total)||0),0);" in DOCUMENTS
    assert "<tfoot><tr><th colspan=" in DOCUMENTS
    assert '(LANGEN?"EGP":"ج.م")' in DOCUMENTS


def test_voucher_totals_use_the_base_currency_and_match_visible_rows():
    assert "const total=l.reduce((sum,voucher)=>sum+(Number(voucher.total)||0),0);" in VOUCHERS
    assert "<tfoot><tr><th colspan=" in VOUCHERS
    assert '(LANGEN?"EGP":"ج.م")' in VOUCHERS


def test_timeline_labels_imported_records_as_historical():
    assert 'const historical=!!sourceRow?.manager_read_only;' in TIMELINE
    assert 'historical?"سجل تاريخي":posted?"مسجلة":"غير مرحّلة"' in TIMELINE


def test_timeline_historical_rows_are_not_marked_unposted():
    assert 'historical?"سجل تاريخي":posted?"مسجلة":"غير مرحّلة"' in TIMELINE
