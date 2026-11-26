"""The inline and bootstrap imports must share one write-bridge module URL."""
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
INDEX = (ROOT / "legacy" / "index.html").read_text(encoding="utf-8")
SERVICE_WORKER = (ROOT / "legacy" / "sw.js").read_text(encoding="utf-8")
DATABASE_FIRST = (ROOT / "legacy" / "js" / "database-first.js").read_text(encoding="utf-8")


def test_write_bridge_cache_key_is_identical_across_all_entry_points():
    expected = "./js/write-bridge.js?v=6"
    assert "import { installWriteBridge } from '" + expected + "';" in INDEX
    assert "import { installWriteBridge } from './write-bridge.js?v=6';" in DATABASE_FIRST
    assert "'" + expected + "'" in SERVICE_WORKER
    assert "write-bridge.js?v=5" not in INDEX
