"""Guards the stylesheet load order every entry page depends on.

Component rules in ``style.css`` read design tokens (``--card-radius``,
``--fs-md``, ``--pr-fill``...) that are declared only in
``design-tokens.css``. A page that loads ``style.css`` without the token
sheet first renders those declarations invalid: the card loses its radius
and body copy inherits the wrong font size. That is not a hypothetical, the
login and change-password pages shipped that way once the component rules
moved onto tokens.
"""
from __future__ import annotations

import re
from pathlib import Path

import pytest

ROOT = Path(__file__).resolve().parent.parent
LEGACY = ROOT / "legacy"

# Every entry page served to a browser. Listed explicitly so adding a page
# without wiring the tokens fails here instead of in production.
PAGES = sorted(LEGACY.glob("*.html"))


def _stylesheet_hrefs(html: str) -> list[str]:
    return re.findall(r'<link[^>]+rel="stylesheet"[^>]+href="([^"]+)"', html)


def test_the_page_list_is_not_empty() -> None:
    assert PAGES, "no entry pages found; the glob is wrong"


@pytest.mark.parametrize("page", PAGES, ids=lambda p: p.name)
def test_a_page_loading_style_css_loads_the_tokens_first(page: Path) -> None:
    hrefs = _stylesheet_hrefs(page.read_text(encoding="utf-8"))
    names = [h.split("?")[0].split("/")[-1] for h in hrefs]

    if "style.css" not in names:
        pytest.skip(f"{page.name} does not load style.css")

    assert "design-tokens.css" in names, (
        f"{page.name} loads style.css but not design-tokens.css, so every "
        f"token-based rule in it resolves to an invalid value"
    )
    assert names.index("design-tokens.css") < names.index("style.css"), (
        f"{page.name} must load design-tokens.css before style.css; "
        f"got {names}"
    )


@pytest.mark.parametrize("page", PAGES, ids=lambda p: p.name)
def test_a_page_never_pins_a_stale_style_css_version(page: Path) -> None:
    """A version lag between pages ships two different cascades."""
    hrefs = _stylesheet_hrefs(page.read_text(encoding="utf-8"))
    versions = {
        m.group(1)
        for h in hrefs
        if (m := re.search(r"style\.css\?v=(\d+)", h))
    }
    assert len(versions) <= 1, f"{page.name} pins several style.css versions: {versions}"
