"""Guard first-load asset weight, cache identity, and precache deduplication.

The byte budgets below measure uncompressed source assets in the repository.
They are regression ceilings, not claims about compressed network transfer or
real-device rendering time.
"""

import json
import json
import posixpath
import re
from pathlib import Path

LEGACY = Path(__file__).resolve().parents[1] / "legacy"
ROOT = LEGACY.parent
INDEX = LEGACY / "index.html"
SW = LEGACY / "sw.js"

MAX_FIRST_LOAD_JS_BYTES = 1_250_000
MAX_FIRST_LOAD_CSS_BYTES = 300_000
MAX_APP_JS_BYTES = 630_000

IMPORT_PATTERN = re.compile(
    r"""(?:from\s+|import\s*(?:\(\s*)?)["'](\.{1,2}/[^"']+)["']"""
)


def _page_direct_javascript_assets() -> set[str]:
    """Return direct scripts and inline module imports referenced by index.html."""
    html = INDEX.read_text(encoding="utf-8")
    direct = set()
    for match in re.finditer(r'<script\b[^>]*\bsrc=["\']([^"\']+)["\']', html):
        url = match.group(1).split("?", 1)[0]
        if url.endswith((".js", ".mjs")):
            direct.add(posixpath.normpath(posixpath.join("legacy", url.removeprefix("./"))))
    for specifier in IMPORT_PATTERN.findall(html):
        url = specifier.split("?", 1)[0]
        if url.endswith((".js", ".mjs")):
            direct.add(posixpath.normpath(posixpath.join("legacy", url.removeprefix("./"))))
    return direct


def _page_versions() -> dict[str, str]:
    """Map asset path -> version query the page actually requests."""
    html = INDEX.read_text(encoding="utf-8")
    versions = {}
    for match in re.finditer(r'(?:src|href)="\./([^"]+?)"', html):
        url = match.group(1)
        if "?v=" in url:
            path, version = url.split("?v=", 1)
            versions[path] = version
    for specifier in IMPORT_PATTERN.findall(html):
        url = specifier.removeprefix("./")
        if "?v=" in url:
            path, version = url.split("?v=", 1)
            versions[path] = version
    return versions


def _core_entries() -> list[str]:
    source = SW.read_text(encoding="utf-8")
    core = re.search(r"const CORE = \[(.*?)\];", source, re.S)
    assert core, "CORE list disappeared from the service worker"
    return re.findall(r"'\./([^']+)'", core.group(1))


def _first_load_javascript_assets() -> set[str]:
    """Resolve the static JS module graph starting from index.html."""
    pending = list(_page_direct_javascript_assets())
    loaded = set()
    while pending:
        path = pending.pop()
        if path in loaded:
            continue
        file_path = ROOT / path
        if not file_path.is_file():
            continue
        loaded.add(path)
        source = file_path.read_text(encoding="utf-8")
        for specifier in IMPORT_PATTERN.findall(source):
            target = posixpath.normpath(
                posixpath.join(posixpath.dirname(path), specifier.split("?", 1)[0])
            )
            if not posixpath.splitext(target)[1]:
                target += ".js"
            if target not in loaded:
                pending.append(target)
    return loaded


def test_precache_versions_match_what_the_page_asks_for():
    page = _page_versions()
    stale = []
    for entry in _core_entries():
        path, _, version = entry.partition("?v=")
        requested = page.get(path)
        if requested is not None and requested != (version or None):
            stale.append(
                f"{path}: precached v={version or '<unversioned>'}, "
                f"page asks v={requested}"
            )
    assert not stale, (
        "a cache key includes the query string, so a mismatch downloads the "
        "file twice on the first visit: " + "; ".join(stale)
    )


def test_every_module_is_imported_under_one_specifier():
    """A module's identity is its URL; two specifiers mean two instances."""
    by_base: dict[str, set[str]] = {}
    module_files = [*(LEGACY / "js").glob("*.js"), *(LEGACY / "js").glob("*.mjs")]
    for js in module_files:
        source = js.read_text(encoding="utf-8")
        for specifier in IMPORT_PATTERN.findall(source):
            base = specifier.split("?")[0]
            by_base.setdefault(base, set()).add(specifier)
    split = {base: sorted(specs) for base, specs in by_base.items() if len(specs) > 1}
    assert not split, f"modules imported twice under different URLs: {split}"


def test_the_bundle_is_served_once_and_lands_in_the_offline_cache():
    entries = [entry for entry in _core_entries() if entry.startswith("js/app.js")]
    assert len(entries) == 1, f"app.js appears {len(entries)} times in CORE: {entries}"
    assert "?v=" in entries[0], "an unversioned precache would never match the page's request"


def test_service_worker_coalesces_duplicate_precache_requests():
    source = SW.read_text(encoding="utf-8")
    assert "const inFlight = new Map()" in source
    assert "if (inFlight.has(key)) return inFlight.get(key)" in source
    assert "const cached = await cache.match(key)" in source
    assert "PAGES.map(page => cacheOne(cache" in source
    assert "new Set()" in source


def test_offline_core_covers_static_module_dependencies():
    js_assets = _first_load_javascript_assets()
    direct = _page_direct_javascript_assets()
    core_paths = {
        posixpath.normpath(posixpath.join("legacy", entry.split("?", 1)[0]))
        for entry in _core_entries()
    }
    missing = sorted(path for path in js_assets - direct if path not in core_paths)
    assert not missing, f"static module dependencies missing from offline CORE: {missing}"


def test_first_load_javascript_and_css_stay_within_source_budgets():
    js_assets = _first_load_javascript_assets()
    js_bytes = sum((ROOT / path).stat().st_size for path in js_assets)

    html = INDEX.read_text(encoding="utf-8")
    css_assets = {
        posixpath.normpath(posixpath.join("legacy", match.group(1).removeprefix("./").split("?", 1)[0]))
        for match in re.finditer(r'href=["\'](\./[^"\']+\.css(?:\?[^"\']*)?)["\']', html)
    }
    css_bytes = sum(
        (ROOT / path).stat().st_size
        for path in css_assets
        if (ROOT / path).is_file()
    )

    assert (LEGACY / "js" / "app.js").stat().st_size <= MAX_APP_JS_BYTES
    assert js_bytes <= MAX_FIRST_LOAD_JS_BYTES, (
        f"first-load JavaScript source is {js_bytes:,} bytes across {len(js_assets)} files"
    )
    assert css_bytes <= MAX_FIRST_LOAD_CSS_BYTES, (
        f"first-load CSS source is {css_bytes:,} bytes across {len(css_assets)} files"
    )


def test_index_stylesheet_order_remains_explicit_and_stable():
    html = INDEX.read_text(encoding="utf-8")
    styles = re.findall(r'href=["\']\./css/([^"\']+\.css)(?:\?[^"\']*)?["\']', html)
    assert styles == [
        "fonts.css",
        "style.css",
        "preview-ui.css",
        "dashboard.css",
        "tables.css",
    ]




WORKFLOWS = ROOT / ".github" / "workflows"


def test_preview_deploy_rejects_refs_that_do_not_contain_main():
    source = (WORKFLOWS / "deploy-preview.yml").read_text(encoding="utf-8")

    assert "git fetch origin main --no-tags" in source
    assert "git merge-base --is-ancestor origin/main HEAD" in source
    assert "MSFACTORY_CLOUDFLARE_ACCOUNT_ID" in source
    assert 'grep -Fq "$MSFACTORY_CLOUDFLARE_ACCOUNT_ID" /tmp/cloudflare-whoami.txt' in source
    assert "Set the repository variable MSFACTORY_CLOUDFLARE_ACCOUNT_ID" in source
    assert "d6d9e923e57e3b039156162fc231617e" not in source
    assert "b104119c82a95a362525a2c1467cf7e0" not in source


def test_production_deploy_requires_current_main_and_live_supabase_target():
    source = (WORKFLOWS / "deploy-production.yml").read_text(encoding="utf-8")

    assert "confirm_production_deploy == 'YES'" in source
    assert "git merge-base --is-ancestor origin/main HEAD" in source
    assert "lwdoxnetioqtgmkloygp.supabase.co" in source
    assert "wgdldjvmjrvpzqivauii.supabase.co" in source
    assert "MSFACTORY_CLOUDFLARE_ACCOUNT_ID" in source
    assert 'grep -Fq "$MSFACTORY_CLOUDFLARE_ACCOUNT_ID" /tmp/cloudflare-whoami.txt' in source
    assert "Set the repository variable MSFACTORY_CLOUDFLARE_ACCOUNT_ID" in source
    assert "d6d9e923e57e3b039156162fc231617e" not in source
    assert "b104119c82a95a362525a2c1467cf7e0" not in source


def test_vendored_supabase_client_matches_locked_dependency_version():
    lock = json.loads((ROOT / "cloudflare" / "package-lock.json").read_text(encoding="utf-8"))
    version = lock["packages"]["node_modules/@supabase/supabase-js"]["version"]
    vendor = (ROOT / "legacy" / "vendor" / "supabase-js.mjs").read_text(encoding="utf-8")

    assert f'var Li="{version}"' in vendor


WORKFLOWS = ROOT / ".github" / "workflows"


def test_preview_deploy_rejects_refs_that_do_not_contain_main():
    source = (WORKFLOWS / "deploy-preview.yml").read_text(encoding="utf-8")

    assert "git fetch origin main --no-tags" in source
    assert "git merge-base --is-ancestor origin/main HEAD" in source
    assert "MSFACTORY_CLOUDFLARE_ACCOUNT_ID" in source
    assert 'grep -Fq "$MSFACTORY_CLOUDFLARE_ACCOUNT_ID" /tmp/cloudflare-whoami.txt' in source
    assert "Set the repository variable MSFACTORY_CLOUDFLARE_ACCOUNT_ID" in source
    assert "d6d9e923e57e3b039156162fc231617e" not in source
    assert "b104119c82a95a362525a2c1467cf7e0" not in source


def test_production_deploy_requires_current_main_and_live_supabase_target():
    source = (WORKFLOWS / "deploy-production.yml").read_text(encoding="utf-8")

    assert "confirm_production_deploy == 'YES'" in source
    assert "git merge-base --is-ancestor origin/main HEAD" in source
    assert "lwdoxnetioqtgmkloygp.supabase.co" in source
    assert "wgdldjvmjrvpzqivauii.supabase.co" in source
    assert "MSFACTORY_CLOUDFLARE_ACCOUNT_ID" in source
    assert 'grep -Fq "$MSFACTORY_CLOUDFLARE_ACCOUNT_ID" /tmp/cloudflare-whoami.txt' in source
    assert "Set the repository variable MSFACTORY_CLOUDFLARE_ACCOUNT_ID" in source
    assert "d6d9e923e57e3b039156162fc231617e" not in source
    assert "b104119c82a95a362525a2c1467cf7e0" not in source


def test_vendored_supabase_client_matches_locked_dependency_version():
    lock = json.loads((ROOT / "cloudflare" / "package-lock.json").read_text(encoding="utf-8"))
    version = lock["packages"]["node_modules/@supabase/supabase-js"]["version"]
    vendor = (ROOT / "legacy" / "vendor" / "supabase-js.mjs").read_text(encoding="utf-8")

    assert f'var Li="{version}"' in vendor
