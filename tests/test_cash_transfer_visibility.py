"""A saved cash transfer must appear on the screen it was made from.

Two defects made the transfer screen look broken:

* ``saveCashTransfer`` persisted the journal entry and showed a success
  toast but never redrew the screen, so the movements table kept showing
  "لا توجد حركات" until the user navigated away and back.
* The account pickers offered every account, but the movements table on
  this screen only reads cash and bank accounts. Transferring between,
  say, a revenue and an expense account posted a balanced entry that no
  screen in the app could then show.
"""

import re
from pathlib import Path

APP = Path(__file__).resolve().parents[1] / "legacy" / "js" / "app.js"


def _source() -> str:
    return APP.read_text(encoding="utf-8")


def _function(name: str) -> str:
    source = _source()
    start = source.index(f"function {name}(")
    end = source.index("\n}\n", start)
    return source[start:end]


def test_saving_a_transfer_redraws_the_screen():
    body = _function("saveCashTransfer")
    assert re.search(r"closeCashTransfer\(\);\s*render\(\);", body), (
        "the movements table stays stale until the screen is reopened"
    )


def test_pickers_only_offer_accounts_the_screen_can_list():
    body = _function("cashTransferForm")
    picker = re.search(r"const accounts=\(S\.accts\|\|\[\]\)(.*?);", body, re.S)
    assert picker, "the account picker filter disappeared"
    assert "a.cash" in picker.group(1), (
        "a non-cash account can be picked, and its transfer is then invisible"
    )


def test_transfer_still_balances_and_keeps_the_fee():
    body = _function("saveCashTransfer")
    assert "post(date,reference||no,desc,lines,\"je\",id,ts)" in body
    assert "if(fee>0)lines.push(" in body
    assert "from===to" in body


def test_cash_screen_includes_all_descendants_of_cash_roots_in_movements():
    source = (APP.parent / "ui" / "screens" / "bank.js").read_text(encoding="utf-8")
    assert "cashDescendants(a.id).forEach(child=>cashIds.add(String(child.id)))" in source
    assert "cashIds.has(String(l.a))" in source
    assert "ledgerDate(l)>=from" in source
    assert "const cashChildren=id=>childrenByParent.get(String(id))||[]" in source
    assert "cashDescendants(root.id).forEach(child=>selectedIds.add(String(child.id)))" in source
