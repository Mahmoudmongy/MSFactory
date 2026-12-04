"""Auth screens reuse the saved application appearance and keep progress text-only."""
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
LEGACY = ROOT / "legacy"


def test_saved_theme_is_applied_before_auth_stylesheets():
    for page in ("auth.html", "change-password.html"):
        source = (LEGACY / page).read_text(encoding="utf-8")
        script = source.index("auth-appearance.js?v=1")
        styles = source.index("./css/fonts.css")
        assert script < styles
    appearance = (LEGACY / "js/auth-appearance.js").read_text(encoding="utf-8")
    assert 'localStorage.getItem("mgr6pref")' in appearance
    assert 'root.setAttribute("data-theme",theme)' in appearance
    assert 'root.setAttribute("data-accent",accent)' in appearance
    assert "customAccent" in appearance


def test_auth_pages_use_the_same_current_stylesheet_as_the_app_shell():
    for page in ("auth.html", "change-password.html"):
        source = (LEGACY / page).read_text(encoding="utf-8")
        assert "./css/style.css?v=186" in source
        assert "./css/fonts.css?v=2" in source
    index = (LEGACY / "index.html").read_text(encoding="utf-8")
    assert "./css/style.css?v=186" in index
    worker = (LEGACY / "sw.js").read_text(encoding="utf-8")
    assert "'./css/style.css?v=186'" in worker
    assert "factory-v538" in worker
    auth = (LEGACY / "auth.html").read_text(encoding="utf-8")
    assert "./js/auth.js?v=6" in auth
    assert "./js/auth.js?v=6" in worker


def test_login_progress_is_plain_text_and_has_no_opening_program_message():
    html = (LEGACY / "auth.html").read_text(encoding="utf-8")
    js = (LEGACY / "js/auth.js").read_text(encoding="utf-8")
    assert '<p id="auth-status" class="auth-status"' in html
    assert ".auth-page #auth-status.auth-status{display:block;width:auto" in html
    assert "border-radius:0;background:transparent" in html
    assert 'id="auth-status" class="auth-note"' not in html
    assert "setStatus('جارٍ التحقق من الحساب...')" in js
    assert "setStatus('جارٍ تسجيل الدخول...')" in js
    assert "جارٍ فتح البرنامج" not in js
    assert "تم تسجيل الدخول بنجاح. جارٍ فتح البرنامج" not in js



def test_main_app_applies_saved_theme_before_stylesheets():
    index = (ROOT / "legacy/index.html").read_text(encoding="utf-8")
    script = index.index('auth-appearance.js?v=1')
    stylesheet = index.index('rel="stylesheet"')
    assert script < stylesheet
