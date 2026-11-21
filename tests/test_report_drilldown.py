"""Report rows drill down to the record behind the number.

A trial balance says an account moved by 40,000; it cannot say why. Every row
already carries the id of the account, party or item it names, so the screen
only had to stop ignoring it.
"""
from pathlib import Path

APP_JS = Path(__file__).resolve().parent.parent / "static" / "app.js"


def _source() -> str:
    return APP_JS.read_text(encoding="utf-8")


def _block(name: str, size: int = 1200) -> str:
    js = _source()
    return js[js.index(name):][:size]


def test_an_account_row_opens_that_accounts_ledger():
    assert "account_id" in _block("const DRILLDOWN_TARGETS")
    assert "#/ledger/${id}" in _source()


def test_a_party_row_opens_their_statement_and_an_item_row_its_card():
    targets = _block("const DRILLDOWN_TARGETS", 500)
    assert "#/contacts/${id}" in targets
    assert "#/inventory/item/${id}" in targets


def test_a_link_is_only_put_on_columns_that_name_the_record():
    """Linking a date or an amount would open a screen from the wrong cell."""
    targets = _block("const DRILLDOWN_TARGETS", 500)
    assert "name_ar" in targets
    assert "date" not in targets
    assert "total" not in targets


def test_a_row_without_the_id_gets_no_link():
    """Reports that name a record without its id must stay plain text."""
    helper = _block("function drilldownHref", 500)
    assert "if (id) return target.href(id);" in helper
    assert 'return "";' in helper


def test_the_id_columns_are_hidden():
    """The id makes the link work but means nothing to a reader."""
    js = _source()
    assert "const HIDDEN_COLUMNS = DRILLDOWN_TARGETS.map((target) => target.id);" in js
    assert "!HIDDEN_COLUMNS.includes(key)" in js


def test_an_account_url_shows_that_account_not_the_whole_chart():
    """It used to render the balances report, ignoring the id in the URL."""
    body = _block("async function renderLedger(accountId)", 300)
    assert "renderAccountActivity(accountId)" in body
    assert 'renderReport("account-balances"' not in body


def test_the_activity_screen_shows_a_running_balance():
    body = _block("async function renderAccountActivity", 4000)
    assert "/activity" in body
    assert "row.balance" in body
    assert "data.opening" in body
    assert "data.closing" in body


def test_the_activity_screen_escapes_the_names_it_shows():
    body = _block("async function renderAccountActivity", 4000)
    assert "escapeHtml(account.name_ar || account.name)" in body
    assert "escapeHtml(row.description || row.memo" in body

