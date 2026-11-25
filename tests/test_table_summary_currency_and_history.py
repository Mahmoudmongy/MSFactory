"""Regression checks for two reporting defects found in the accounting audit.

1. Table totals printed "عملة غير محددة" whenever the table had no currency
   column. Ledger amounts are booked in the base currency, so the total always
   has a known currency.
2. The timeline labelled imported Manager.io records "غير مرحّلة" (not posted),
   which reads as pending work even though the record is a kept historical one.
"""
from __future__ import annotations

from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
LEGACY_JS = (ROOT / "legacy" / "js" / "app.js").read_text(encoding="utf-8")


def test_table_totals_default_to_the_base_currency() -> None:
    """A table without a currency column must not report an unknown currency."""
    assert 'const baseCurrency=LANGEN?"EGP":"ج.م";' in LEGACY_JS
    assert 'const addTotal=(label,index,sourceRows=visible,defaultCurrency=baseCurrency)=>{' in LEGACY_JS


def test_every_add_total_call_site_inherits_the_base_currency() -> None:
    """Generic totals (trial balance, journal, ledger) must not pass an empty default."""
    assert 'addTotal(heading,index,visible);' in LEGACY_JS
    assert 'addTotal(heading,index,visible,"");' not in LEGACY_JS


def test_timeline_labels_imported_records_as_historical() -> None:
    """Both timeline renderers must mark manager_read_only rows as historical."""
    assert LEGACY_JS.count('historical?"سجل تاريخي"') == 2


def test_timeline_historical_rows_are_not_marked_unposted() -> None:
    """The status chip must be driven by the computed label, not a fixed ternary."""
    assert 'posted?"مسجلة":"غير مرحّلة")+\'</span>\'' not in LEGACY_JS
    assert 'posted?"مسجلة":"غير مرحّل")+\'</span>\'' not in LEGACY_JS
