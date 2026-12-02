"""UI regression contracts for reporting, responsive charts and printing."""
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]


def read(path: str) -> str:
    return (ROOT / path).read_text(encoding="utf-8")


def test_financial_statements_zero_account_checkbox_and_rtl_order():
    screen = read("legacy/js/ui/screens/statements.js")
    app = read("legacy/js/app.js")
    assert "factory-zero-account-toggle" in screen
    assert "factoryShowZeroAccounts()" in screen
    assert screen.index("قائمة المركز المالي") < screen.index("قائمة الدخل")
    assert "factoryShowZeroAccounts()||Math.abs(Number(balance)||0)>1e-9" in app
    assert "factorySetShowZeroAccounts(this.checked)" in screen


def test_financial_statement_detail_state_persists_per_user_and_company():
    app = read("legacy/js/app.js")
    supabase = read("legacy/js/supabase.js")
    assert "data-summary-key=" in app
    assert "ontoggle=\"factoryPersistSummaryDetail(this)\"" in app
    assert "localStorage.setItem(factoryStatementPreferenceKey()" in app
    assert "scope.profileId" in app and "scope.companyId" in app
    assert "msfactory.preference-scope" in supabase
    assert "window.__factoryPreferenceScope = scope" in supabase


def test_dashboard_chart_range_and_month_labels_follow_filter():
    dashboard = read("legacy/js/ui/screens/dashboard.js")
    css = read("legacy/css/screens/dashboard.css")
    assert "knownDates[0]" in dashboard
    assert "days <= 90 ? 'week' : 'month'" in dashboard
    assert "start.getFullYear()!==end.getFullYear()" in dashboard
    assert "grid-template-columns:10px minmax(0,1fr) auto" in css
    assert "overflow-wrap:anywhere" in css


def test_print_resets_all_ancestor_clipping_for_full_document():
    css = read("legacy/css/style.css")
    assert "body:has(#pr) *:has(#pr)" in css
    assert "overflow:visible!important" in css
    assert "#pr thead{display:table-header-group}" in css
    assert "#pr tfoot{display:table-footer-group}" in css


def test_invoice_line_table_keeps_header_and_totals_for_one_or_two_items():
    css = read("legacy/css/msfactory-rebuild.css")
    app = read("legacy/js/app.js")
    draw = app[app.index("drawL = function(){"):app.index("})();", app.index("drawL = function(){"))]
    assert "factory-doc-lines" in draw
    assert "<thead>" in draw and "<tfoot>" in draw
    assert ".factory-doc-lines>table.l{display:table!important" in css
    assert ".factory-doc-lines>table.l>thead{display:table-header-group!important}" in css
    assert ".factory-doc-lines>table.l>tfoot{display:table-footer-group!important}" in css


def test_zero_balance_checkbox_hides_zero_net_accounts_even_when_they_have_activity():
    app = (ROOT / "legacy/js/app.js").read_text(encoding="utf-8")
    start = app.index("function factoryStatementAccountVisible(")
    end = app.index("const it_=", start)
    predicate = app[start:end]
    assert "return factoryShowZeroAccounts()||Math.abs(Number(balance)||0)>1e-9;" in predicate
    assert "factoryHasAccountMovement" not in predicate
