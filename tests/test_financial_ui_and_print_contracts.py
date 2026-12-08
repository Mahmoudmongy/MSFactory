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
    assert "||factoryHasAccountMovement(account.id,from,to)" not in app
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
    assert 'const start=new Date((fromValue||fallbackStart)+"T12:00:00")' in dashboard
    assert 'const end=new Date(endValue+"T12:00:00")' in dashboard
    assert "const label=monthShortName(first.getMonth())+'-'+String(first.getFullYear()).slice(-2)" in dashboard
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


def test_statements_master_period_toolbar_uses_the_shared_left_to_right_order():
    screen = (ROOT / "legacy/js/ui/screens/statements.js").read_text(encoding="utf-8")
    app = (ROOT / "legacy/js/app.js").read_text(encoding="utf-8")
    start = screen.index('<div class="filter-actions">')
    end = screen.index('</div></div><div class="filter-date-panel"', start)
    toolbar = screen[start:end]
    labels = [
        'filter-export',
        'filter-clear',
        'filter-date-toggle',
        "factorySetReportingPeriodPreset(\\'y\\')",
        "factorySetReportingPeriodPreset(\\'m\\')",
        "factorySetReportingPeriodPreset(\\'w\\')",
        "factorySetReportingPeriodPreset(\\'d\\')",
    ]
    positions = [toolbar.index(label) for label in labels]
    assert positions == sorted(positions)
    assert 'function factorySetReportingPeriodPreset(kind)' in app
    assert 'factoryCyclePeriod("statements",kind)' in app
    assert 'updateStatements({preserveCycle:true})' in app
    assert 'btn.textContent=open?"إخفاء الفترة":"تحديد الفترة"' in app



def test_financial_statements_export_includes_both_statement_tables():
    app = (ROOT / "legacy/js/app.js").read_text(encoding="utf-8")
    screen = (ROOT / "legacy/js/ui/screens/statements.js").read_text(encoding="utf-8")
    assert 'if(screen==="statements")' in app
    assert 'querySelectorAll(".factory-statements-grid section table.l")' in app
    assert "xlMany(" in app
    assert "factoryExportFilterTable(\\'statements\\')" in screen
