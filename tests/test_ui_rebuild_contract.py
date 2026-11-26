"""Contract checks for the new MSFactory visual system and shell loading order."""
from html.parser import HTMLParser
from pathlib import Path
import shutil
import subprocess

ROOT = Path(__file__).resolve().parents[1]
INDEX = (ROOT / "legacy" / "index.html").read_text(encoding="utf-8")
AUTH = (ROOT / "legacy" / "auth.html").read_text(encoding="utf-8")
CHANGE = (ROOT / "legacy" / "change-password.html").read_text(encoding="utf-8")
MANIFEST = (ROOT / "legacy" / "manifest.json").read_text(encoding="utf-8")
CSS = (ROOT / "legacy" / "css" / "msfactory-rebuild.css").read_text(encoding="utf-8")
SW = (ROOT / "legacy" / "sw.js").read_text(encoding="utf-8")

def test_rebuild_stylesheet_is_loaded_after_legacy_component_styles():
    names = ['./css/fonts.css?v=1','./css/style.css?v=156','./css/screens/dashboard.css?v=1','./css/tables.css?v=9','./css/msfactory-rebuild.css?v=5','./css/dialogs.css?v=1']
    positions = [INDEX.index(name) for name in names]
    assert positions == sorted(positions)

def test_rebuild_stylesheet_preserves_ms_factory_brand_direction():
    assert '--brand:#1877f2' in CSS
    assert '--bg:#f4f6f8' in CSS
    assert '#sb a.on' in CSS
    assert '#m' in CSS
    assert 'table.l th' in CSS

def test_rebuild_stylesheet_preserves_responsive_and_accessible_controls():
    assert '@media(max-width:760px)' in CSS
    assert ':focus-visible' in CSS
    assert 'prefers-reduced-motion:reduce' in CSS
    assert '#sb.open' in CSS
    assert 'prefers-color-scheme:dark' in CSS

def test_rebuild_stylesheet_is_app_only_and_authentication_pages_keep_their_own_theme():
    index = (ROOT / "legacy" / "index.html").read_text(encoding="utf-8")
    assert './css/msfactory-rebuild.css?v=5' in index
    assert './css/msfactory-rebuild.css' not in AUTH
    assert './css/msfactory-rebuild.css' not in CHANGE
    assert 'content="#1877f2"' in AUTH
    assert 'content="#1877f2"' in CHANGE

def test_manifest_uses_the_rebuilt_brand_color():
    assert '"theme_color": "#1877f2"' in MANIFEST
    assert '"background_color": "#1877f2"' in MANIFEST

def test_rebuild_stylesheet_is_included_in_the_pwa_cache_generation():
    assert "factory-v255" in SW
    assert "./css/msfactory-rebuild.css?v=5" in SW
    assert "./css/dialogs.css?v=1" in SW
    assert './css/dialogs.css?v=1' in INDEX
    assert "./js/ui/dialogs.js?v=1" in SW
    assert "./js/ui/tabs.js?v=1" in SW
    assert "./js/ui/sidebar.js?v=2" in SW
    assert "./js/ui/screens/home.js?v=4" in SW
    assert "./js/ui/screens/dashboard.js?v=1" in SW
    assert "./js/app.js?v=222" in SW
    assert "preview-ui" not in SW
    assert "./js/ui/screens/bank.js?v=1" in SW
    assert "./js/ui/screens/production.js?v=1" in SW
    assert "./js/ui/screens/stock.js?v=1" in SW
    assert "./js/ui/screens/employees.js?v=2" in SW
    assert "./js/ui/screens/settings.js?v=2" in SW
    assert "./js/ui/screens/parties.js?v=2" in SW
    assert "./js/ui/screens/chart-of-accounts.js?v=1" in SW
    assert "./js/ui/screens/assistant.js?v=3" in SW
    assert "./js/ui/screens/journal.js?v=2" in SW
    assert "./js/ui/screens/timeline.js?v=1" in SW
    assert "./js/ui/screens/documents.js?v=4" in SW
    assert "./js/ui/screens/vouchers.js?v=4" in SW
    assert "./js/ui/screens/statements.js?v=3" in SW
    assert "./js/ui/screens/reports.js?v=2" in SW
    assert "./js/ui/screens/screen-management.js?v=2" in SW
    assert "./js/ui/enhancements.js?v=4" in SW
    assert './js/ui/enhancements.js?v=4' in INDEX
    assert './js/ui/screens/screen-management.js?v=2' in INDEX
    assert './js/ui/screens/reports.js?v=2' in INDEX
    assert './js/ui/screens/statements.js?v=3' in INDEX
    assert './js/ui/screens/documents.js?v=4' in INDEX
    assert './js/ui/screens/vouchers.js?v=4' in INDEX
    assert './js/ui/screens/timeline.js?v=1' in INDEX
    assert './js/ui/screens/journal.js?v=2' in INDEX
    assert "./js/ui/screens/reports.js?v=2" in SW
    assert './js/ui/screens/assistant.js?v=3' in INDEX
    assert './js/ui/screens/reports.js?v=2' in INDEX
    assert './js/ui/screens/chart-of-accounts.js?v=1' in INDEX
    assert './js/ui/screens/parties.js?v=2' in INDEX
    assert './js/ui/screens/settings.js?v=2' in INDEX
    assert './js/ui/screens/employees.js?v=2' in INDEX
    assert './js/ui/screens/production.js?v=1' in INDEX
    assert './js/ui/screens/stock.js?v=1' in INDEX
    assert './js/ui/screens/bank.js?v=1' in INDEX
    assert "./js/ui/screens/bank.js?v=1" in SW
    assert './js/ui/screens/bank.js?v=1' in INDEX
    assert './js/ui/screens/home.js?v=4' in INDEX
    assert './js/ui/screens/dashboard.js?v=1' in INDEX
    assert './js/app.js?v=222' in INDEX
    assert 'preview-ui' not in INDEX
    assert './js/ui/sidebar.js?v=2' in INDEX
    assert './js/ui/tabs.js?v=1' in INDEX
    assert './js/ui/dialogs.js?v=1' in INDEX


def test_each_screen_component_is_loaded_and_precached_exactly_once():
    screen_scripts = [
        line.split('src="', 1)[1].split('"', 1)[0]
        for line in INDEX.splitlines()
        if '<script src="./js/ui/screens/' in line
    ]
    cache_entries = [
        entry for entry in SW.split("const CORE = [", 1)[1].split("];", 1)[0].split(",")
        if "./js/ui/screens/" in entry
    ]
    assert len(screen_scripts) == len(set(screen_scripts)), "duplicate screen script in index.html"
    assert len(cache_entries) == len(set(cache_entries)), "duplicate screen asset in Service Worker CORE"


class _ClassicScriptCollector(HTMLParser):
    def __init__(self):
        super().__init__()
        self.scripts = []
        self._attrs = None
        self._parts = []

    def handle_starttag(self, tag, attrs):
        if tag.lower() == "script":
            self._attrs = dict(attrs)
            self._parts = []

    def handle_data(self, data):
        if self._attrs is not None:
            self._parts.append(data)

    def handle_endtag(self, tag):
        if tag.lower() == "script" and self._attrs is not None:
            self.scripts.append((self._attrs, "".join(self._parts)))
            self._attrs = None
            self._parts = []


def test_classic_scripts_share_one_valid_global_lexical_scope():
    """Browser classic scripts share global const/let bindings across files."""
    node = shutil.which("node")
    assert node, "Node.js is required to validate the classic browser script bundle"

    parser = _ClassicScriptCollector()
    parser.feed(INDEX)
    sources = []
    for attrs, inline_source in parser.scripts:
        if attrs.get("type", "").lower() == "module":
            continue
        src = attrs.get("src")
        if src:
            if src.startswith(("http://", "https://", "//")):
                continue
            relative = src.split("?", 1)[0].removeprefix("./")
            path = ROOT / "legacy" / relative
            assert path.is_file(), f"classic script asset is missing: {src}"
            sources.append(f"\\n/* {src} */\\n" + path.read_text(encoding="utf-8"))
        elif inline_source.strip():
            sources.append(inline_source)

    result = subprocess.run(
        [node, "--check", "-"],
        input="\\n;\\n".join(sources),
        text=True,
        capture_output=True,
        check=False,
    )
    assert result.returncode == 0, result.stderr
