"""Prevent duplicate Supabase/data bridge module instances in the browser."""
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]


def versions(pattern: str):
    found = set()
    for path in (ROOT / "legacy/js").rglob("*"):
        if path.is_file() and path.suffix in {".js", ".mjs"}:
            found.update(re.findall(pattern, path.read_text(encoding="utf-8")))
    return found


def test_all_legacy_modules_share_one_supabase_client_module():
    assert versions(r"supabase\.js\?v=(\d+)") == {"30"}


def test_all_data_readers_share_one_read_bridge_module():
    assert versions(r"read-bridge\.js\?v=(\d+)") == {"17"}


def test_all_data_writers_share_one_write_bridge_module():
    assert versions(r"write-bridge\.js\?v=(\d+)") == {"26"}
    index = (ROOT / "legacy/index.html").read_text(encoding="utf-8")
    database_first = (ROOT / "legacy/js/database-first.js").read_text(encoding="utf-8")
    assert "modulepreload" in index and "./js/write-bridge.js?v=26" in index
    assert "database-first.js?v=22" in index
    assert "installWriteBridge();" in database_first
    assert "installWriteBridge();" not in index


def test_enhancements_asset_version_matches_the_service_worker_shell():
    index = (ROOT / "legacy/index.html").read_text(encoding="utf-8")
    service_worker = (ROOT / "legacy/sw.js").read_text(encoding="utf-8")
    assert "./js/ui/enhancements.js?v=27" in index
    assert "./js/ui/enhancements.js?v=27" in service_worker
    assert "factory-v548" in service_worker
    assert "./css/msfactory-rebuild.css?v=135" in index
    assert "./css/msfactory-rebuild.css?v=135" in service_worker
    assert "./css/screens/dashboard.css?v=67" in index
    assert "./css/screens/dashboard.css?v=67" in service_worker
    assert "./css/dialogs.css?v=28" in index
    assert "./css/dialogs.css?v=28" in service_worker
    assert "./js/app.js?v=1848" in index
    assert "./js/app.js?v=1848" in service_worker
    assert "./js/ui/screens/home.js?v=23" in index
    assert "./js/ui/screens/home.js?v=23" in service_worker
    assert "./js/ui/screens/dashboard.js?v=25" in index
    assert "./js/ui/screens/dashboard.js?v=25" in service_worker
    assert "./js/ui/dialogs.js?v=18" in index
    assert "./js/ui/dialogs.js?v=18" in service_worker
    assert "./js/ui/screens/settings.js?v=10" in index
    assert "./js/ui/screens/settings.js?v=10" in service_worker
    assert "./js/ui/sidebar.js?v=8" in index
    assert "./js/ui/sidebar.js?v=8" in service_worker
    for asset in (
        "./js/error-log-panel.js?v=6",
        "./js/error-tracker.js?v=9",
        "./js/manager-history.js?v=15",
        "./js/manager-local-import.js?v=15",
        "./js/ui/screens/stock.js?v=11",
    ):
        assert asset in index
        assert asset in service_worker

    assert "./js/supabase.js?v=30" in service_worker
    for module in (
        "app.js",
        "write-bridge.js",
        "read-bridge.js",
        "manager-history.js",
        "manager-local-import.js",
        "error-log-panel.js",
        "audit-trail.js",
        "auth-bootstrap.js",
        "auth.js",
        "change-password.js",
        "error-tracker.js",
        "lifecycle.js",
    ):
        source = (ROOT / "legacy" / "js" / module).read_text(encoding="utf-8")
        assert "supabase.js?v=30" in source, module

