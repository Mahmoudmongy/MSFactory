"""Contract checks for the shared floating-dialog workspace."""
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
APP = (ROOT / "legacy" / "js" / "app.js").read_text(encoding="utf-8")
INDEX = (ROOT / "legacy" / "index.html").read_text(encoding="utf-8")
TABLES = (ROOT / "legacy" / "css" / "tables.css").read_text(encoding="utf-8")


def _function(name: str, next_name: str) -> str:
    start = APP.index(f"function {name}(")
    end = APP.index(f"function {next_name}(", start)
    return APP[start:end]


def test_internal_pages_use_one_floating_dialog_entry_point():
    assert APP.count('newTab("page"') == 1
    assert 't.el.className="factory-modal-page"' in APP
    assert 'class="factory-modal-backdrop"' in APP
    assert 'class="factory-modal-panel" role="dialog" aria-modal="true"' in APP
    assert 'class="factory-modal-close"' in APP


def test_dialog_closes_from_backdrop_and_escape_without_bypassing_dirty_guard():
    modal = _function("sh", "closeTab")
    assert "backdrop.addEventListener(\"click\"" in modal
    assert "event.target===backdrop" in modal
    assert 'event.key==="Escape"' in modal
    close = _function("closeTab", "tryClose")
    assert "if(!force&&t.dirty){askClose(t);return}" in close


def test_modal_state_hides_tabs_and_restores_workspace_after_close():
    act = _function("actTab", "go")
    assert 'document.body.classList.toggle("factory-modal-active",t.kind==="page")' in act
    close = _function("closeTab", "tryClose")
    assert "if(wasCur)" in close
    assert "actTab(n,1)" in close


def test_customer_details_are_opened_in_the_same_dialog_system():
    start = APP.index("function partyView(")
    end = APP.index("\n}", start)
    assert "sh(" in APP[start:end]
    assert "newTab(" not in APP[start:end]


def test_dialog_styles_are_loaded_and_responsive():
    assert "./css/tables.css?v=9" in INDEX
    assert ".factory-modal-backdrop" in TABLES
    assert ".factory-modal-panel" in TABLES
    assert ".factory-modal-close" in TABLES
    assert "@media(max-width:760px)" in TABLES
