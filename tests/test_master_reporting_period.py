"""The financial statements own the master reporting date.

The statements screen is the app's single source of truth for the reporting
period. Every other screen only borrows it: picking "this month" on the
summary, or clearing filters on the dashboard, moves the working window
(``S.per``) and must leave the statements' date untouched. Only the statements
screen itself may move it.

These tests pin that split, because it is invisible in the UI until someone
notices the statements date drifting on its own.
"""

from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
APP = ROOT / "legacy" / "js" / "app.js"
STATEMENTS = ROOT / "legacy" / "js" / "ui" / "screens" / "statements.js"
DASHBOARD = ROOT / "legacy" / "js" / "ui" / "screens" / "dashboard.js"
READ_BRIDGE = ROOT / "legacy" / "js" / "read-bridge.js"
WRITE_BRIDGE = ROOT / "legacy" / "js" / "write-bridge.js"


def _read(path: Path) -> str:
    return path.read_text(encoding="utf-8")


def test_the_statements_screen_reads_the_master_period():
    """Reading S.per here is what let other screens drag the date around."""
    source = _read(STATEMENTS)
    assert "factoryReportingPeriod()" in source
    assert "S.per?.from" not in source
    assert "S.per?.to" not in source


def test_only_the_statements_screen_writes_the_master_period():
    """One owner. A second writer is how the date starts moving on its own."""
    writers = []
    for path in ROOT.joinpath("legacy", "js").rglob("*.js"):
        source = _read(path)
        if "S.rep=" in source or "S.rep =" in source:
            writers.append(path.name)
    assert writers == ["app.js"], f"unexpected writers of S.rep: {writers}"


def test_applying_the_statements_period_updates_only_the_statements_period():
    source = _read(APP)
    body = source.split("function updateStatements()")[1].split("\n}")[0]
    assert "S.rep=" in body
    assert "S.per=" not in body


def test_clearing_home_filters_does_not_change_the_statements_period():
    source = _read(APP)
    body = source.split("function clearHomeFilters()")[1].split("\n}")[0]
    assert 'factoryResetPeriodCycle("home")' in body
    assert "HOME_PERIOD_OVERRIDE=null" in body
    assert "factoryReportingPeriod()" not in body
    assert "S.per=" not in body


def test_the_dashboard_clear_button_resets_only_its_own_period():
    source = _read(DASHBOARD)
    reset = source.split("[data-period-reset]")[1].split("return;")[0]
    assert 'factoryResetPeriodCycle("dashboard")' in reset
    assert "DASH_PERIOD_RANGE = null;" in reset
    assert "factoryReportingPeriod()" not in reset
    assert "S.per =" not in reset


def test_home_and_dashboard_periods_are_independent():
    app = _read(APP)
    home = _read(ROOT / "legacy" / "js" / "ui" / "screens" / "home.js")
    dashboard = _read(DASHBOARD)
    assert 'factoryCyclePeriod("home",k)' in app
    assert 'factoryPeriodOffset("home",k)' in home
    assert 'HOME_PERIOD_OVERRIDE={from,to}' in app
    assert 'factoryCyclePeriod("dashboard",key)' in dashboard
    assert 'DASH_PERIOD_RANGE = { from, to };' in dashboard
    assert '"shared"' not in home
    assert '"shared"' not in dashboard


def test_the_master_period_survives_a_reload():
    """It is a company setting, so it must round-trip through the database."""
    reader = _read(READ_BRIDGE)
    writer = _read(WRITE_BRIDGE)
    assert "report_period_from" in reader
    assert "report_period_to" in reader
    assert "state.rep" in writer

    # The statements save hook must persist what the screen wrote, not the
    # working window a filter happened to leave behind.
    hook = writer.split("function wrapStatementsPeriod()")[1].split("wrapped.__factoryWrapped")[0]
    assert "state.rep" in hook
    assert "state.per" not in hook


def test_an_older_session_keeps_the_date_it_was_showing():
    """Splitting per and rep must not reset anyone's period on first load."""
    source = _read(APP)
    assert "if(!S.rep&&S.per" in source


def test_the_master_period_is_available_before_the_screens_render():
    """Screens call it during render, so it cannot be defined later."""
    source = _read(APP)
    assert source.index("function factoryReportingPeriod()") < source.index(
        "function clearHomeFilters()"
    )
    assert source.index("function factoryReportingPeriod()") < source.index(
        "function factoryRenderStatementsScreen"
    ) if "function factoryRenderStatementsScreen" in source else True


def test_printing_the_statements_uses_the_master_date():
    source = _read(APP)
    body = source.split("function printStatements()")[1].split("\n}")[0]
    assert "factoryReportingPeriod()" in body
    assert "S.per" not in body
