from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
APP = (ROOT / "legacy" / "js" / "app.js").read_text(encoding="utf-8")
PREVIEW = (ROOT / "legacy" / "js" / "preview-ui.js").read_text(encoding="utf-8")


def test_income_statement_keeps_accounts_with_actual_activity_even_if_net_balance_is_zero():
    helper = APP[APP.index("function factoryHasAccountMovement("):APP.index("const it_=")]
    assert "(!from||l.d>=from)&&(!to||l.d<=to)" in helper
    assert "Math.abs(Number(l.dr)||0)>1e-9" in helper
    assert "Math.abs(Number(l.cr)||0)>1e-9" in helper
    income = APP[APP.index("function isHtml("):APP.index("let HOME_PERIOD_OVERRIDE")]
    assert "factoryStatementAccountVisible(a,B(a),fr,to)" in income


def test_balance_sheet_keeps_accounts_with_actual_activity_even_if_net_balance_is_zero():
    balance = APP[APP.index("function bsHtml(to){"):APP.index("function vStatements()")]
    assert "factoryStatementAccountVisible(a,B(a),\"\",to)" in balance
    assert "cashActivity" in balance
    assert "incomeExpenseActivity" in balance


def test_financial_statements_screen_filters_by_activity_without_replacing_its_layout():
    helper = PREVIEW[PREVIEW.index("let statementActivityScope"):PREVIEW.index("function statementNode(")]
    assert "Math.abs(Number(line.dr)||0)>1e-8" in helper
    assert "Math.abs(Number(line.cr)||0)>1e-8" in helper
    assert "statementVisible(account,from,to)" in helper
    node = PREVIEW[PREVIEW.index("function statementNode("):PREVIEW.index("function statementGroup(")]
    assert "childrenOf(a.id).filter(child=>statementVisible(child,from,to))" in node
    group = PREVIEW[PREVIEW.index("function statementGroup("):PREVIEW.index("let savedFinPeriod")]
    assert "rootsOf(type).filter(account=>statementVisible(account,from,to))" in group
    assert "factory-fin-node" in node
