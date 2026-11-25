"""User-facing failures must be readable Arabic, never raw English.

Two separate problems are pinned here:

1. Backend errors arrive in English ("JWT expired", "Failed to fetch"). The app
   used to show `error.message || "عربي"`, so the English text always won and the
   Arabic fallback was dead code.
2. A failure left no trace once its toast disappeared, so it could not be fixed
   later. error-tracker.js now stores every failure for review.
"""

import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
APP = ROOT / "legacy" / "js" / "app.js"
TRACKER = ROOT / "legacy" / "js" / "error-tracker.js"
PANEL = ROOT / "legacy" / "js" / "error-log-panel.js"
MIGRATION = ROOT / "supabase" / "migrations" / "20261124235415_20261124120019_runtime_error_log.sql"
INDEX = ROOT / "legacy" / "index.html"


def test_arabic_error_translator_exists_and_is_published():
    source = APP.read_text(encoding="utf-8")
    assert "const arError=" in source
    # Modules cannot see a classic script's top-level const.
    assert "window.arError=arError" in source


def test_translator_covers_the_common_backend_failures():
    source = APP.read_text(encoding="utf-8")
    body = source[source.index("const AR_ERRORS=["): source.index("const arError=")]
    for marker in ("jwt", "failed to fetch", "duplicate key", "row-level security",
                   "foreign key", "not-null", "timeout", "permission denied"):
        assert marker in body.lower(), f"missing mapping for {marker}"


MODULES = (ROOT / "legacy" / "js" / "manager-history.js",
           ROOT / "legacy" / "js" / "manager-local-import.js")


def test_raw_english_message_is_never_preferred_over_arabic():
    """`error.message || "عربي"` showed English whenever a message existed."""
    for path in (APP, *MODULES):
        source = path.read_text(encoding="utf-8")
        offenders = re.findall(r'\b\w+\??\.message\s*\|\|\s*"[^"]*"', source)
        assert not offenders, f"{path.name} still prefers the raw message: {offenders[:3]}"


def test_modules_call_the_translator_through_window():
    """A module cannot see a classic script's `const arError`.

    Calling it bare throws ReferenceError inside the catch block that was meant
    to report the failure, so the real error is replaced by a second one.
    """
    for path in MODULES:
        source = path.read_text(encoding="utf-8")
        bare = re.findall(r'(?<![.\w])arError\(', source)
        assert not bare, f"{path.name} calls arError without window.: {len(bare)} call(s)"


def test_tracker_installs_the_three_failure_channels():
    source = TRACKER.read_text(encoding="utf-8")
    assert "'error'" in source
    assert "'unhandledrejection'" in source
    assert "window.fetch" in source


def test_tracker_stores_through_a_security_definer_rpc():
    tracker = TRACKER.read_text(encoding="utf-8")
    migration = MIGRATION.read_text(encoding="utf-8")
    assert "log_runtime_error" in tracker
    assert "SECURITY DEFINER" in migration
    # A member without read rights must still be able to report a failure.
    assert "GRANT EXECUTE ON FUNCTION public.log_runtime_error" in migration


def test_error_log_table_is_scoped_and_deduplicated():
    migration = MIGRATION.read_text(encoding="utf-8")
    assert "ENABLE ROW LEVEL SECURITY" in migration
    assert "uq_runtime_errors_fingerprint" in migration
    assert "occurrences" in migration
    assert "private.current_profile_id()" in migration


def test_tracker_and_panel_are_loaded_by_the_app():
    html = INDEX.read_text(encoding="utf-8")
    assert "js/error-tracker.js" in html
    assert "js/error-log-panel.js" in html


def test_error_panel_text_is_arabic_by_default():
    source = PANEL.read_text(encoding="utf-8")
    # Every visible label must be passed through text(arabic, english).
    for label in ("سجل أخطاء التشغيل", "تمّ الإصلاح", "إظهار ما تم إصلاحه", "إغلاق"):
        assert label in source
