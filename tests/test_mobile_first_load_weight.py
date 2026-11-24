"""Keep the first mobile load from paying for the same file twice.

Two weight regressions had crept in:

* ``sw.js`` precached ``app.js?v=168`` while ``index.html`` asked for
  ``?v=170``. A cache key includes the query string, so the browser
  downloaded the 587 KB bundle a second time on the very first visit.
* ``read-bridge.js`` was imported under two specifiers — ``./read-bridge.js``
  and ``./read-bridge.js?v=5``. A module's identity is its URL, so the
  browser fetched and evaluated it twice, and the two copies did not share
  module state.

Both only cost a first-time visitor on a slow phone, which is exactly the
user this app targets, so they need a guard rather than a one-off cleanup.
"""

import re
from pathlib import Path

LEGACY = Path(__file__).resolve().parents[1] / "legacy"
INDEX = LEGACY / "index.html"
SW = LEGACY / "sw.js"


def _page_versions() -> dict[str, str]:
    """Map asset path -> version query the page actually requests."""
    html = INDEX.read_text(encoding="utf-8")
    versions = {}
    for match in re.finditer(r'(?:src|href)="\./([^"]+?)"', html):
        url = match.group(1)
        if "?v=" in url:
            path, version = url.split("?v=", 1)
            versions[path] = version
    return versions


def _core_entries() -> list[str]:
    source = SW.read_text(encoding="utf-8")
    core = re.search(r"const CORE = \[(.*?)\];", source, re.S)
    assert core, "CORE list disappeared from the service worker"
    return re.findall(r"'\./([^']+)'", core.group(1))


def test_precache_versions_match_what_the_page_asks_for():
    page = _page_versions()
    stale = []
    for entry in _core_entries():
        if "?v=" not in entry:
            continue
        path, version = entry.split("?v=", 1)
        requested = page.get(path)
        if requested is not None and requested != version:
            stale.append(f"{path}: precached v={version}, page asks v={requested}")
    assert not stale, (
        "a cache key includes the query string, so a mismatch downloads the "
        "file twice on the first visit: " + "; ".join(stale)
    )


def test_every_module_is_imported_under_one_specifier():
    """A module's identity is its URL; two specifiers mean two instances."""
    by_base: dict[str, set[str]] = {}
    for js in (LEGACY / "js").glob("*.js"):
        source = js.read_text(encoding="utf-8")
        for match in re.finditer(
            r"""(?:from\s+|import\(\s*)["'](\./[^"']+)["']""", source
        ):
            specifier = match.group(1)
            base = specifier.split("?")[0]
            by_base.setdefault(base, set()).add(specifier)
    split = {base: sorted(specs) for base, specs in by_base.items() if len(specs) > 1}
    assert not split, f"modules imported twice under different URLs: {split}"


def test_the_bundle_is_served_once_and_lands_in_the_offline_cache():
    entries = [entry for entry in _core_entries() if entry.startswith("js/app.js")]
    assert len(entries) == 1, f"app.js appears {len(entries)} times in CORE: {entries}"
    assert "?v=" in entries[0], "an unversioned precache would never match the page's request"
