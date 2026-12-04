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
    assert versions(r"supabase\.js\?v=(\d+)") == {"29"}


def test_all_data_readers_share_one_read_bridge_module():
    assert versions(r"read-bridge\.js\?v=(\d+)") == {"17"}


def test_all_data_writers_share_one_write_bridge_module():
    assert versions(r"write-bridge\.js\?v=(\d+)") == {"22"}
    index = (ROOT / "legacy/index.html").read_text(encoding="utf-8")
    database_first = (ROOT / "legacy/js/database-first.js").read_text(encoding="utf-8")
    assert "modulepreload" in index and "./js/write-bridge.js?v=22" in index
    assert "database-first.js?v=18" in index
    assert "installWriteBridge();" in database_first
    assert "installWriteBridge();" not in index
