"""Contract checks for the shared floating-dialog workspace."""
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
APP = (ROOT / "legacy" / "js" / "app.js").read_text(encoding="utf-8")
PARTIES = (ROOT / "legacy" / "js" / "ui" / "screens" / "parties.js").read_text(encoding="utf-8")
DOCUMENTS = (ROOT / "legacy" / "js" / "ui" / "screens" / "documents.js").read_text(encoding="utf-8")
DIALOGS = (ROOT / "legacy" / "js" / "ui" / "dialogs.js").read_text(encoding="utf-8")
INDEX = (ROOT / "legacy" / "index.html").read_text(encoding="utf-8")
DIALOG_CSS = (ROOT / "legacy" / "css" / "dialogs.css").read_text(encoding="utf-8")


def _function(source: str, name: str, next_name: str) -> str:
    start = source.index(f"function {name}(")
    end = source.index(f"function {next_name}(", start)
    return source[start:end]



def _pos(html: str, path: str) -> int:
    """Position of an asset reference, ignoring its cache-busting suffix."""
    match = re.search(re.escape(path) + r"(\?v=[^\"']*)?[\"']", html)
    assert match, f"{path} is not referenced"
    return match.start()


def _ref(html: str, path: str) -> bool:
    """True when the asset is referenced, whatever its cache-busting suffix."""
    return re.search(re.escape(path) + r"(\?v=[^\"']*)?[\"']", html) is not None

def test_internal_pages_use_one_floating_dialog_entry_point():
    assert DIALOGS.count('newTab("page"') == 1
    assert 'newTab("page"' not in APP
    assert 't.el.className="factory-modal-page"' in DIALOGS
    assert 'class="factory-modal-backdrop"' in DIALOGS
    assert 'class="factory-modal-panel" role="dialog" aria-modal="true"' in DIALOGS
    assert 'class="factory-modal-close"' in DIALOGS
    assert 'event.key!=="Tab"||CUR!==t' in DIALOGS
    assert 'document.activeElement===first' in DIALOGS
    assert 'document.activeElement===last' in DIALOGS
    assert 'requestAnimationFrame(()=>document.querySelector' in DIALOGS
    app_position = _pos(INDEX, './js/app.js')
    dialog_position = _pos(INDEX, './js/ui/dialogs.js')
    dashboard_position = _pos(INDEX, './js/ui/screens/dashboard.js')
    assert dialog_position < app_position < dashboard_position


def test_dialog_closes_from_backdrop_and_escape_without_bypassing_dirty_guard():
    modal = DIALOGS[DIALOGS.index("function sh("):]
    assert "backdrop.addEventListener(\"click\"" in modal
    assert "event.target===backdrop" in modal
    assert 'event.key==="Escape"' in modal
    close = _function(APP, "closeTab", "tryClose")
    assert "if(!force&&t.dirty){askClose(t);return}" in close


def test_modal_state_hides_tabs_and_restores_workspace_after_close():
    act = _function(APP, "actTab", "go")
    assert 'document.body.classList.toggle("factory-modal-active",t.kind==="page")' in act
    close = _function(APP, "closeTab", "tryClose")
    assert "if(wasCur)" in close
    assert "actTab(n,1,{skipReset:" in close


def test_modal_close_releases_global_listeners_without_rebuilding_the_underlying_screen():
    close = _function(APP, "closeTab", "tryClose")
    assert "t.modalCleanup?.();" in close
    modal = DIALOGS[DIALOGS.index("function sh("):]
    assert 'document.addEventListener("pointerdown",t.modalOutsideClose,true)' in modal
    assert 'document.removeEventListener("pointerdown",t.modalOutsideClose,true)' in modal
    assert 'document.removeEventListener("keydown",onKey,true)' in modal
    cleanup = modal[modal.index("t.modalCleanup=()=>"):modal.index("factoryPrepareModalFields", modal.index("t.modalCleanup=()=>"))]
    assert "removeEventListener" in cleanup
    assert "skipRender:!needsRender" in close


def test_customer_details_are_opened_in_the_same_dialog_system():
    start = PARTIES.index("function partyView(")
    end = PARTIES.index("\n}", start)
    assert "sh(" in PARTIES[start:end]
    assert "newTab(" not in PARTIES[start:end]

def test_customer_and_supplier_forms_keep_their_handlers_and_review_helpers():
    assert "function pForm(" in PARTIES
    assert "function saveP(" in APP
    assert "function partyPhone(" in DOCUMENTS
    assert "function partnerReferenceExists(" in DOCUMENTS
    assert "function unlinkedPartyRows(" in DOCUMENTS
    assert "function unlinkedPartyReview(" in DOCUMENTS
    assert "function partyPhone(" not in APP
    assert "function unlinkedPartyRows(" not in APP
    assert "function unlinkedPartyReview(" not in APP
    form_start = PARTIES.index("function pForm(")
    form_end = PARTIES.index("\n}", form_start)
    assert "sh(" in PARTIES[form_start:form_end]


def test_dialog_styles_are_loaded_and_responsive():
    assert _ref(INDEX, "./css/dialogs.css")
    assert ".factory-modal-backdrop" in DIALOG_CSS
    assert ".factory-modal-panel" in DIALOG_CSS
    assert ".factory-modal-close" in DIALOG_CSS
    assert "left:10px" in DIALOG_CSS
    assert "@media(max-width:760px)" in DIALOG_CSS


def test_unchanged_dialog_close_does_not_rebuild_the_underlying_screen():
    app = (ROOT / "legacy/js/app.js").read_text(encoding="utf-8")
    dialogs = (ROOT / "legacy/js/ui/dialogs.js").read_text(encoding="utf-8")
    assert 'window.__factoryNeedsRenderOnModalClose=true' in app
    assert 'skipReset:true,skipRender:!needsRender' in app
    assert 'if(t.kind=="screen"&&!options.skipRender)render()' in app
    assert 'const needsRender=window.__factoryNeedsRenderOnModalClose===true' in app
    assert 'skipRender:!needsRender' in app
    assert 'window.__factoryNeedsRenderOnModalClose=false' in dialogs
