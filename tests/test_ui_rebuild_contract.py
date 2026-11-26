"""Contract checks for the new MSFactory visual system and shell loading order."""
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
INDEX = (ROOT / "legacy" / "index.html").read_text(encoding="utf-8")
AUTH = (ROOT / "legacy" / "auth.html").read_text(encoding="utf-8")
CHANGE = (ROOT / "legacy" / "change-password.html").read_text(encoding="utf-8")
MANIFEST = (ROOT / "legacy" / "manifest.json").read_text(encoding="utf-8")
CSS = (ROOT / "legacy" / "css" / "msfactory-rebuild.css").read_text(encoding="utf-8")
SW = (ROOT / "legacy" / "sw.js").read_text(encoding="utf-8")

def test_rebuild_stylesheet_is_loaded_after_legacy_component_styles():
    names = ['./css/fonts.css?v=1','./css/style.css?v=156','./css/screens/dashboard.css?v=1','./css/tables.css?v=9','./css/msfactory-rebuild.css?v=4','./css/dialogs.css?v=1']
    positions = [INDEX.index(name) for name in names]
    assert positions == sorted(positions)

def test_rebuild_stylesheet_uses_garment_factory_visual_direction():
    assert '--brand:#0f5c50' in CSS
    assert '--bg:#f6f4ef' in CSS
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
    assert './css/msfactory-rebuild.css?v=4' in index
    assert './css/msfactory-rebuild.css?v=4' not in AUTH
    assert './css/msfactory-rebuild.css?v=4' not in CHANGE
    assert 'content="#0f5c50"' in AUTH
    assert 'content="#0f5c50"' in CHANGE

def test_manifest_uses_the_rebuilt_brand_color():
    assert '"theme_color": "#0f5c50"' in MANIFEST
    assert '"background_color": "#0f5c50"' in MANIFEST

def test_rebuild_stylesheet_is_included_in_the_pwa_cache_generation():
    assert "factory-v246" in SW
    assert "./css/msfactory-rebuild.css?v=4" in SW
    assert "./css/dialogs.css?v=1" in SW
    assert './css/dialogs.css?v=1' in INDEX
    assert "./js/ui/dialogs.js?v=1" in SW
    assert "./js/ui/tabs.js?v=1" in SW
    assert "./js/ui/sidebar.js?v=2" in SW
    assert "./js/ui/screens/home.js?v=4" in SW
    assert "./js/ui/screens/dashboard.js?v=1" in SW
    assert "./js/app.js?v=216" in SW
    assert "preview-ui" not in SW
    assert "./js/ui/screens/bank.js?v=1" in SW
    assert "./js/ui/screens/production.js?v=1" in SW
    assert "./js/ui/screens/stock.js?v=1" in SW
    assert "./js/ui/screens/employees.js?v=2" in SW
    assert "./js/ui/screens/settings.js?v=2" in SW
    assert "./js/ui/screens/parties.js?v=1" in SW
    assert "./js/ui/screens/chart-of-accounts.js?v=1" in SW
    assert "./js/ui/screens/assistant.js?v=3" in SW
    assert "./js/ui/screens/journal.js?v=2" in SW
    assert "./js/ui/screens/timeline.js?v=1" in SW
    assert "./js/ui/screens/documents.js?v=4" in SW
    assert "./js/ui/screens/vouchers.js?v=4" in SW
    assert "./js/ui/screens/statements.js?v=3" in SW
    assert "./js/ui/screens/reports.js?v=2" in SW
    assert "./js/ui/screens/screen-management.js?v=2" in SW
    assert "./js/ui/enhancements.js?v=2" in SW
    assert './js/ui/enhancements.js?v=2' in INDEX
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
    assert './js/ui/screens/parties.js?v=1' in INDEX
    assert './js/ui/screens/settings.js?v=2' in INDEX
    assert './js/ui/screens/employees.js?v=2' in INDEX
    assert './js/ui/screens/production.js?v=1' in INDEX
    assert './js/ui/screens/stock.js?v=1' in INDEX
    assert './js/ui/screens/bank.js?v=1' in INDEX
    assert "./js/ui/screens/bank.js?v=1" in SW
    assert './js/ui/screens/bank.js?v=1' in INDEX
    assert './js/ui/screens/home.js?v=4' in INDEX
    assert './js/ui/screens/dashboard.js?v=1' in INDEX
    assert './js/app.js?v=216' in INDEX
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
