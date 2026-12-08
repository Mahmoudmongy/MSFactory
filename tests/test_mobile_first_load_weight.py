"""Guard first-load asset weight, cache identity, and precache deduplication.

The byte budgets below measure uncompressed source assets in the repository.
They are regression ceilings, not claims about compressed network transfer or
real-device rendering time.
"""

import posixpath
import re
from pathlib import Path

LEGACY = Path(__file__).resolve().parents[1] / "legacy"
ROOT = LEGACY.parent
INDEX = LEGACY / "index.html"
SW = LEGACY / "sw.js"

MAX_FIRST_LOAD_JS_BYTES = 1_252_000  # Allow the current entry graph's measured 1.251 MB while retaining a strict ceiling.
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
        "design-tokens.css",
        "style.css",
        "screens/dashboard.css",
        "tables.css",
        "msfactory-rebuild.css",
        "dialogs.css",
    ]


def test_employee_document_urls_are_signed_in_one_deduplicated_storage_request():
    source = (LEGACY / "js" / "supabase.js").read_text(encoding="utf-8")
    assert "async function attachEmployeeDocumentUrls(storageClient, employees)" in source
    assert ".createSignedUrls(paths, 3600)" in source
    assert "new Set((employees || [])" in source
    assert "attachEmployeeDocumentUrls(supabase.storage, team)" in source
    assert "attachEmployeeDocumentUrls(supabase.storage, joined)" in source
    assert "productionReadOnlyClient" not in source


def test_employee_document_signing_has_no_per_record_requests_left():
    source = (LEGACY / "js" / "supabase.js").read_text(encoding="utf-8")
    assert ".createSignedUrl(" not in source
    assert source.count("attachEmployeeDocumentUrls(") == 3


def test_startup_does_not_read_legacy_local_factory_workspace():
    index = (LEGACY / "index.html").read_text(encoding="utf-8")
    storage = (LEGACY / "js" / "account-storage.js").read_text(encoding="utf-8")
    assert "localStorage.getItem('mgr6')" not in index
    assert "factory-branding" in index
    app = (LEGACY / "js" / "app.js").read_text(encoding="utf-8")
    app = (LEGACY / "js" / "app.js").read_text(encoding="utf-8")
    auth = (LEGACY / "js" / "auth.js").read_text(encoding="utf-8")
    assert "factory-branding" in auth
    assert "factory-branding" in app
    assert 'key === "mgr6pref"' in storage
    assert 'const cleanupFlag = "msfactory-legacy-workspace-cleaned-v2"' in storage
    assert "nativeRemove.call(storage, key)" in storage
    for stale_key in ("mgr6-cloud-effect-tombstones", "mgr6-sync-pending", "mgr6-cloud-", "mgr6-backup-", "mgr6-legacy-owner", "mgr6-legacy-unassigned"):
        assert stale_key in storage
    assert "mgr6pref" in storage
    assert "String(profile.id).trim()" in storage
    assert "Operational factory data is loaded from Supabase" in storage


def test_service_worker_cache_version_is_bumped_for_this_release():
    source = (LEGACY / "sw.js").read_text(encoding="utf-8")
    match = re.search(r"const VERSION = 'factory-v(\d+)';", source)
    assert match and int(match.group(1)) > 452, "Service Worker cache version must advance beyond Main v452"


def test_legacy_seed_data_and_offline_write_queue_are_removed():
    app = (LEGACY / "js" / "app.js").read_text(encoding="utf-8")
    reader = (LEGACY / "js" / "read-bridge.js").read_text(encoding="utf-8")
    assert "function seed()" not in app
    assert "const mk=(id,code,name,t,k,cash)" in app
    assert "SYS_ACCOUNTS" not in app
    assert 'localStorage.setItem("mgr6"' not in app
    assert 'localStorage.setItem("mgr6-sync-pending"' not in app
    assert "mgr6-cloud-effect-tombstones" not in app
    assert "cachePublicFactoryBranding" in app
    assert "resetAsk" not in app and "resetAll" not in app
    assert "S.pend" not in app
    assert "no demo" in app
    assert "لا يحفظ MSFactory عمليات دون اتصال" in app
    assert "الحساب المرتبط بالعملية غير موجود في قاعدة البيانات" in app
    assert "'MGR5-E96D642908': 'sdisc'" in reader
    assert "'MGR5-A895DB6D14': 'pdisc'" in reader


def test_overlay_styles_are_lazy_loaded_but_available_offline():
    html = INDEX.read_text(encoding="utf-8")
    service_worker = SW.read_text(encoding="utf-8")
    audit = (ROOT / "legacy" / "js" / "audit-trail.js").read_text(encoding="utf-8")
    ensure = audit.split("function ensureUi()", 1)[1].split("\n}", 1)[0]
    opener = audit.split("function openPanel()", 1)[1].split("\n}", 1)[0]
    assert "overlays.css" not in html
    assert "factoryEnsureOverlayStyles" not in ensure
    assert "factoryEnsureOverlayStyles" in opener
    assert "'./css/overlays.css?v=1'" in service_worker
