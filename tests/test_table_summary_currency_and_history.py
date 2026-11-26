"""Screen totals are currency-safe; imported Manager.io rows remain historical."""
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
DOCUMENTS = (ROOT / "legacy" / "js" / "ui" / "screens" / "documents.js").read_text(encoding="utf-8")
VOUCHERS = (ROOT / "legacy" / "js" / "ui" / "screens" / "vouchers.js").read_text(encoding="utf-8")
TIMELINE = (ROOT / "legacy" / "js" / "ui" / "screens" / "timeline.js").read_text(encoding="utf-8")


def test_document_totals_are_grouped_by_currency():
    assert "const totalByCurrency=new Map()" in DOCUMENTS
    assert "const currency=cur_(doc)" in DOCUMENTS
    assert "const totalLabel=[...totalByCurrency]" in DOCUMENTS
    assert "إجمالي المستندات حسب العملة" in DOCUMENTS
    assert "totalLabel" in DOCUMENTS


def test_voucher_totals_use_the_base_currency():
    assert "const total=l.reduce((sum,voucher)=>sum+(Number(voucher.total)||0),0);" in VOUCHERS
    assert "إجمالي السندات" in VOUCHERS
    assert 'f(total)+\' \'+(LANGEN?"EGP":"ج.م")' in VOUCHERS


def test_timeline_labels_imported_records_as_historical():
    assert 'const historical=!!sourceRow?.manager_read_only;' in TIMELINE
    assert 'historical?"سجل تاريخي":posted?"مسجلة":"غير مرحّلة"' in TIMELINE


def test_timeline_historical_rows_are_not_marked_unposted():
    assert 'historical?"سجل تاريخي":posted?"مسجلة":"غير مرحّلة"' in TIMELINE
