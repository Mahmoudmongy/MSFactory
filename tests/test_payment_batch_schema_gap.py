"""Editing a payment batch must fail with guidance when the RPC is absent.

The production project can lag the repository schema. When
``update_payment_batch`` is missing there, PostgREST answers PGRST202 and the
user would see a raw English code. The bridge now translates that one case into
an Arabic message that says what is wrong and who fixes it.
"""

from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SUPABASE = ROOT / "legacy" / "js" / "supabase.js"


def _payment_batch_branch() -> str:
    source = SUPABASE.read_text(encoding="utf-8")
    start = source.index("/^\\/payments\\/batch\\/(\\d+)$/")
    return source[start:source.index("/payments", start + 10)]


def test_a_missing_rpc_reports_an_actionable_arabic_message():
    branch = _payment_batch_branch()
    assert "PGRST202" in branch
    assert "could not find the function" in branch.lower()
    assert "تعديل سند الدفع غير مفعّل" in branch


def test_other_database_errors_are_not_disguised():
    branch = _payment_batch_branch()
    assert "throw error;" in branch
