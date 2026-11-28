"""Contract checks for the extracted reports screen renderer."""
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
APP = (ROOT / "legacy" / "js" / "app.js").read_text(encoding="utf-8")
INDEX = (ROOT / "legacy" / "index.html").read_text(encoding="utf-8")
SW = (ROOT / "legacy" / "sw.js").read_text(encoding="utf-8")
REPORTS = (ROOT / "legacy" / "js" / "ui" / "screens" / "reports.js").read_text(encoding="utf-8")



def _pos(html: str, path: str) -> int:
    """Position of an asset reference, ignoring its cache-busting suffix."""
    match = re.search(re.escape(path) + r"(\?v=[^\"']*)?[\"']", html)
    assert match, f"{path} is not referenced"
    return match.start()


def _ref(html: str, path: str) -> bool:
    """True when the asset is referenced, whatever its cache-busting suffix."""
    return re.search(re.escape(path) + r"(\?v=[^\"']*)?[\"']", html) is not None

def test_reports_presentation_is_owned_by_its_screen_component():
    assert "function factoryRenderReportsScreen()" in REPORTS
    assert "REP[R.rep]()" in REPORTS
    assert "function vRep(){return factoryRenderReportsScreen();}" in APP
    assert APP.count("function vRep(") == 1


def test_reports_screen_loads_before_app_and_is_cached_for_offline_use():
    app_script_position = _pos(INDEX, "./js/app.js")
    assert _pos(INDEX, "./js/ui/screens/reports.js") < app_script_position
    assert _ref(SW, "'./js/ui/screens/reports.js")


def test_database_report_loading_remains_in_the_business_application():
    assert "async function loadSqlReport(key)" in APP
    assert "loadSqlReport(this.dataset.sqlReport)" in REPORTS
