"""Dates must read dd/mm/yyyy on every phone, and end dates must follow the day.

Two related traps:

* ``<input type="date">`` is painted by the browser using the phone's locale.
  An American phone shows 03/07/2026 for 7 March, and ``lang`` does not change
  it (verified in Chromium), so the value has to be re-rendered in the app.
* A tab left open overnight keeps yesterday as "today". The end date has to
  advance, but never over a date the user chose on purpose.
"""

from pathlib import Path

APP_JS = Path(__file__).resolve().parents[1] / "legacy" / "js" / "app.js"
ENHANCEMENTS_JS = Path(__file__).resolve().parents[1] / "legacy" / "js" / "ui" / "enhancements.js"
STYLE_CSS = Path(__file__).resolve().parents[1] / "legacy" / "css" / "style.css"
INDEX = Path(__file__).resolve().parents[1] / "legacy" / "index.html"


def _src() -> str:
    return ENHANCEMENTS_JS.read_text(encoding="utf-8")


def test_every_date_box_gets_a_formatted_layer():
    src = _src()
    assert "function factorySyncDateBoxes(" in src
    body = src.split("function factorySyncDateBoxes(")[1].split("\n}")[0]
    assert 'input[type="date"]' in body
    assert "factoryPaintDateBox(el)" in body


def test_the_layer_shows_day_first():
    src = _src()
    body = src.split("function factoryPaintDateBox(")[1].split("\n}")[0]
    assert "dfm(v)" in body, "the visible text must go through dfm (dd/mm/yyyy)"


def test_the_native_input_stays_usable_underneath():
    """The picker must still open; only the text is hidden."""
    css = STYLE_CSS.read_text(encoding="utf-8")
    assert ".factory-date-display" in css
    assert "pointer-events:none" in css.split(".factory-date-display")[1].split("}")[0]
    assert ".factory-date-native" in css
    assert "color:transparent" in css


def test_the_date_sync_runs_from_the_final_enhancement_pass():
    """enh is redefined twice; a hook in the first copy never runs."""
    src = _src()
    start = src.index("function factoryEnh(){")
    end = src.index("\nfunction factoryEnhanceNameSelects", start)
    live_enhancement = src[start:end]
    assert "factorySyncDateBoxes(root)" in live_enhancement
    assert "factoryRefreshEndDates()" in live_enhancement
    assert "factoryStartDayRollover()" in live_enhancement
    assert 'compactFormFields(root)' in live_enhancement


def test_an_empty_end_date_defaults_to_today():
    body = _src().split("function factoryRefreshEndDates(")[1].split("\n}")[0]
    assert "if(!el.value)" in body
    assert "el.value=t" in body


def test_a_date_the_user_picked_is_never_overwritten():
    src = _src()
    body = src.split("function factoryRefreshEndDates(")[1].split("\n}")[0]
    assert "if(el.value!==marker)return;" in body
    assert "delete el.dataset[FACTORY_TODAY_MARK]" in src


def test_a_long_lived_tab_notices_midnight():
    src = _src()
    assert "function factoryStartDayRollover(" in src
    assert "setInterval(" in src.split("function factoryStartDayRollover(")[1]
    assert "factoryStartDayRollover();" in src, "the rollover timer is never started"


def test_only_end_date_boxes_roll_forward():
    src = _src()
    assert "function factoryIsEndDateBox(" in src
    body = src.split("function factoryRefreshEndDates(")[1].split("\n}")[0]
    assert "if(!factoryIsEndDateBox(el))return;" in body


def test_the_stylesheet_is_versioned_so_phones_get_the_new_rules():
    """Without a version bump a cached stylesheet hides the fix forever."""
    html = INDEX.read_text(encoding="utf-8")
    assert 'css/style.css?v=' in html
    assert 'css/screens/dashboard.css?v=' in html, "dashboard.css was served unversioned"
