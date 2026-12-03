"""The financial statements own the master accounting period for every screen.

Operational screens may apply temporary date overrides, but their initial dates
and every Clear filters action must return to the statements' reporting period.
Applying a new statements period invalidates all temporary screen overrides.
"""
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
APP = ROOT / "legacy" / "js" / "app.js"
STATEMENTS = ROOT / "legacy" / "js" / "ui" / "screens" / "statements.js"
HOME = ROOT / "legacy" / "js" / "ui" / "screens" / "home.js"
DASHBOARD = ROOT / "legacy" / "js" / "ui" / "screens" / "dashboard.js"
REPORTS = ROOT / "legacy" / "js" / "ui" / "screens" / "reports.js"
READ_BRIDGE = ROOT / "legacy" / "js" / "read-bridge.js"
WRITE_BRIDGE = ROOT / "legacy" / "js" / "write-bridge.js"


def read(path: Path) -> str:
    return path.read_text(encoding="utf-8")


def body(source: str, name: str) -> str:
    start = source.index(f"function {name}")
    return source[start:].split("\n}", 1)[0]


def test_the_statements_screen_reads_the_master_period():
    source = read(STATEMENTS)
    assert "factoryReportingPeriod()" in source
    assert "S.per?.from" not in source
    assert "S.per?.to" not in source


def test_only_the_statements_screen_writes_the_master_period():
    writers = []
    for path in ROOT.joinpath("legacy", "js").rglob("*.js"):
        source = read(path)
        if "S.rep=" in source or "S.rep =" in source:
            writers.append(path.name)
    assert writers == ["app.js"], f"unexpected writers of S.rep: {writers}"


def test_every_shared_filter_date_defaults_to_the_master_period():
    source = read(APP)
    assert "const period=factoryReportingPeriod();return i===\"from\"?period.from:i===\"to\"?period.to:\"\"" in source


def test_clearing_any_screen_filters_restores_the_master_period():
    source = read(APP)
    clear = body(source, "clearFactoryFilters")
    assert "const period=factoryReportingPeriod()" in clear
    assert 'FL[k]={from:period.from,to:period.to' in clear
    assert 'k==="reports"?{cat:"all"}' in clear
    assert "delete FILTER_DATE_PENDING[k]" in clear


def test_applying_the_statements_period_resets_all_temporary_screen_periods():
    source = read(APP)
    update = body(source, "updateStatements")
    assert "S.rep=" in update
    assert "factoryResetAllPeriodOverrides()" in update
    assert "S.per=" not in update
    reset = body(source, "factoryResetAllPeriodOverrides")
    assert 'delete FL[key].from;delete FL[key].to' in reset
    assert "HOME_PERIOD_OVERRIDE=null" in reset
    assert "window.factoryResetDashboardPeriod()" in reset


def test_applying_screen_date_filters_rejects_a_reversed_period():
    source = read(APP)
    commit = body(source, "commitFilterDateGroup")
    assert "const pending=FILTER_DATE_PENDING[key]||{},current=FL[key],period=factoryReportingPeriod()" in commit
    assert "if(from&&to&&from>to)" in commit
    assert "تاريخ البداية يجب ألا يتجاوز تاريخ النهاية" in commit
    assert "Object.assign(current,pending)" in commit


def test_home_summary_uses_and_clears_back_to_the_master_period():
    app = read(APP)
    home = read(HOME)
    assert 'HOME_PERIOD_OVERRIDE||factoryReportingPeriod()' in home
    clear = body(app, "clearHomeFilters")
    assert "HOME_PERIOD_OVERRIDE=null" in clear
    assert "S.per=" not in clear


def test_dashboard_defaults_to_the_master_and_clear_restores_it():
    source = read(DASHBOARD)
    assert "window.factoryReportingPeriod()" in source
    assert "window.factoryResetDashboardPeriod" in source
    reset = source.split("if (e.target.closest('[data-period-reset]'))", 1)[1].split("return;", 1)[0]
    assert "DASH_PERIOD_RANGE = null" in reset
    assert 'factoryResetPeriodCycle("dashboard")' in reset


def test_applying_the_statements_period_updates_only_the_statements_period():
    source = read(APP)
    update = body(source, "updateStatements")
    assert "S.rep=" in update
    assert "S.per=" not in update


def test_the_master_period_survives_a_reload():
    reader = read(READ_BRIDGE)
    writer = read(WRITE_BRIDGE)
    assert "report_period_from" in reader
    assert "report_period_to" in reader
    assert "state.rep" in writer
    hook = writer.split("function wrapStatementsPeriod()", 1)[1].split("wrapped.__factoryWrapped", 1)[0]
    assert "state.rep" in hook
    assert "state.per" not in hook


def test_an_older_session_keeps_the_date_it_was_showing():
    source = read(APP)
    assert "if(!S.rep&&S.per" in source


def test_the_master_period_is_available_before_screen_rendering():
    source = read(APP)
    assert source.index("function factoryReportingPeriod()") < source.index("function clearHomeFilters()")


def test_printing_the_statements_uses_the_master_date():
    source = read(APP)
    printing = body(source, "printStatements")
    assert "factoryReportingPeriod()" in printing
    assert "S.per" not in printing


def test_timeline_and_reports_default_and_reset_to_the_master_period():
    app = read(APP)
    reports = read(REPORTS)
    reset = body(app, "factoryResetAllPeriodOverrides")
    assert "TL={...TL,from:period.from,to:period.to}" in reset
    assert "R={...R,from:period.from,to:period.to}" in reset
    assert 'factoryResetPeriodCycle("timeline")' in reset
    assert 'factoryResetPeriodCycle("reports")' in reset
    assert "const masterPeriod=factoryReportingPeriod()" in reports
    assert "FL.reports=FL.reports||{from:masterPeriod.from,to:masterPeriod.to" in reports


def test_master_period_persistence_failure_preserves_reconciled_server_period_or_last_confirmed_fallback():
    source = read(WRITE_BRIDGE)
    wrapper = source.split("function wrapStatementsPeriod()", 1)[1].split("function wrapBizSave()", 1)[0]
    assert "const previous = { ...(state.rep || {}) }" in wrapper
    assert "await persistReportingPeriod(period.from, period.to)" in wrapper
    assert "if (writeQueue.needsReconciliation)" in wrapper
    assert "state.rep = previous" in wrapper
    assert "A successful reconciliation already restored the authoritative server period." in wrapper
    assert "window.factoryResetAllPeriodOverrides()" in wrapper
    assert "writeQueue already reports the failed request" in wrapper
    assert "catch(() => {})" not in wrapper


def test_an_explicitly_blank_master_start_date_is_not_replaced_by_a_local_default():
    source = read(APP)
    period = body(source, "factoryReportingPeriod")
    assert 'hasOwnProperty.call(rep,"from")?String(rep.from??"")' in period
    assert 'hasOwnProperty.call(rep,"to")?String(rep.to??"")' in period


def test_blank_master_start_date_survives_database_hydration():
    reader = read(READ_BRIDGE)
    assert "hasOwnProperty.call(settings, 'report_period_from')" in reader
    assert "String(settings.report_period_from ?? '').slice(0, 10)" in reader


def test_blank_master_start_date_is_persisted_instead_of_skipped():
    writer = read(WRITE_BRIDGE)
    persist = writer.split("function persistReportingPeriod", 1)[1].split("\n}", 1)[0]
    wrapper = writer.split("function wrapStatementsPeriod()", 1)[1].split("function wrapBizSave()", 1)[0]
    assert "if(!end||(start&&start>end))" in persist
    assert "report_period_from:start" in persist
    assert "if (!period.to ||" in wrapper
    assert "String(period.from || '') === String(previous.from || '')" in wrapper


def test_smart_assistant_sales_and_purchase_summaries_use_the_master_period():
    source = read(APP)
    assistant = body(source, "localAssistantAnswer")
    assert "factoryReportingPeriod()" in assistant
    assert "S.per" not in assistant
    assert assistant.index("const period=factoryReportingPeriod()") < assistant.index("inPeriod(d)")
    assert "const periodDocs=(S.docs||[]).filter(d=>isPosted(d)&&inPeriod(d));" in assistant
    assert 'const salesDocs=periodDocs.filter(d=>d.t==="sale");' in assistant
    assert 'const salesReturnDocs=periodDocs.filter(d=>d.t==="sret");' in assistant
    assert 'const purchaseDocs=periodDocs.filter(d=>d.t==="pur");' in assistant
    assert 'const purchaseReturnDocs=periodDocs.filter(d=>d.t==="pret");' in assistant
