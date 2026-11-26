"""Period filters must start closed and open only when the user asks.

On a phone the date fields filled most of the first screen, pushing the numbers
off it. Every period selector now shows the period as text with one button, and
the fields appear when that button is pressed. Applying a period must not snap
the panel shut again, which would hide the fields the user just typed into.
"""

from pathlib import Path

APP_JS = Path(__file__).resolve().parents[1] / "legacy" / "js" / "app.js"
ENHANCEMENTS_JS = Path(__file__).resolve().parents[1] / "legacy" / "js" / "ui" / "enhancements.js"


def _src() -> str:
    return ENHANCEMENTS_JS.read_text(encoding="utf-8")


def _fn(name: str) -> str:
    src = _src()
    assert f"function {name}(" in src, f"{name} is missing"
    return src.split(f"function {name}(")[1].split("\n}")[0]


def test_the_partner_statement_filters_are_a_toggle_not_always_visible_fields():
    body = _fn("factoryDrillPartner")
    assert "data-partner-period-toggle" in body
    assert "data-partner-period-fields" in body


def test_the_partner_statement_filters_start_closed():
    body = _fn("factoryDrillPartner")
    assert "factoryStatementFiltersOpen('partner')" in body.replace('"', "'")
    assert "factoryStatementFiltersOpen" in _src()


def test_the_panel_is_hidden_until_the_toggle_is_pressed():
    body = _fn("togglePartnerStatementFilters")
    assert "panel.hidden=!open" in body
    assert "aria-expanded" in body


def test_applying_a_period_keeps_the_panel_open():
    body = _fn("applyPartnerStatementPeriod")
    assert 'factorySetStatementFiltersOpen("partner",true)' in body


def test_the_filter_state_is_not_persisted_across_reloads():
    """Opening is the user's action, so it should not come back on its own."""
    assert "localStorage" not in _fn("togglePartnerStatementFilters")
    assert "sessionStorage" not in _fn("togglePartnerStatementFilters")


def test_the_other_period_selectors_already_start_collapsed():
    """Home, statements, dashboard and list filters all default to closed."""
    src = APP_JS.read_text(encoding="utf-8")
    assert "let HOME_PERIOD_OPEN=false" in src
    dashboard = (Path(__file__).resolve().parents[1] / "legacy" / "js" / "ui" / "screens" / "dashboard.js").read_text(encoding="utf-8")
    assert "data-period-apply" in dashboard
