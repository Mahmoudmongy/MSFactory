"""Voucher details must survive the Supabase shape of a payment.

A payment does not own its ledger rows. It posts a journal entry, and the rows
carry that entry's id with ``src="payment"``. The screens looked for rows tagged
``src="vch"`` with the *payment* id, which matches nothing, so:

* the "تفاصيل الحركة" screen rendered a table header with no rows,
* the printed voucher fell back to "تفاصيل البنود الأصلية غير متاحة", and
* ``voucherAccounts`` could not derive the cash account.

The fix resolves the payment -> journal entry link. These guards fail on the old
matching rule, so a future refactor cannot quietly reintroduce the empty screen.
"""

from pathlib import Path

LEGACY = Path(__file__).resolve().parents[1] / "legacy" / "js"


def _app() -> str:
    return (LEGACY / "app.js").read_text(encoding="utf-8")


def _bridge() -> str:
    return (LEGACY / "read-bridge.js").read_text(encoding="utf-8")


def test_the_voucher_keeps_the_link_to_the_entry_it_posted():
    bridge = _bridge()
    assert "jeId: p.journal_entry_id" in bridge, (
        "the payment's journal_entry_id must be carried onto the voucher, "
        "or nothing can find its ledger rows"
    )


def test_voucher_rows_are_resolved_through_the_journal_entry():
    src = _app()
    assert "function voucherLedgerRows(" in src
    helper = src.split("function voucherLedgerRows(")[1].split("\n}")[0]
    assert 'l.src==="payment"' in helper
    assert "v.jeId" in helper


def test_imported_vouchers_still_resolve_by_reference():
    """Older imported vouchers predate the journal link and must still work."""
    helper = _app().split("function voucherLedgerRows(")[1].split("\n}")[0]
    assert "l.ref===v.no" in helper


def test_the_detail_screen_uses_the_resolved_rows_for_vouchers():
    src = _app()
    body = src.split("function refView(")[1].split("\n}")[0]
    assert "voucherLedgerRows" in body, "refView still matches on the voucher id"


def test_the_printed_voucher_can_rebuild_its_lines():
    src = _app()
    body = src.split("function voucherLines(")[1].split("\n}")[0]
    assert "voucherLedgerRows" in body, "the printed voucher would claim the lines are missing"
    assert "غير متاحة" not in body


def test_editing_a_voucher_never_invents_rows():
    """Derived lines are read-only history; the edit form must not prefill them."""
    src = _app()
    edit = src.split("function editV(")[1].split("\n")[0]
    assert "voucherSavedLines(v)" in edit
    assert "voucherLines(v)" not in edit


def test_voucher_accounts_use_the_resolved_rows_too():
    body = _app().split("function voucherAccounts(")[1].split("\n}")[0]
    assert "voucherLedgerRows" in body
    assert 'l.src==="vch"' not in body, "the old mismatched filter is back"


def test_imported_journal_entries_resolve_ledger_rows_by_their_actual_source():
    src = _app()
    body = src.split("function refView(")[1].split("\n}")[0]
    assert "entry?.src" in body
    assert "entrySource" in body
    assert "l.src===entrySource" in body
    assert "لا توجد سطور دفتر أستاذ مرتبطة" in body


def test_manager_import_vouchers_resolve_their_journal_rows():
    src = _app()
    helper = src.split("function voucherLedgerRows(")[1].split("\n}")[0]
    assert "v.manager_read_only&&l.src===\"manager_import\"" in helper
