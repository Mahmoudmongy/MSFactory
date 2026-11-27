import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]


def _closing_brace(css: str, open_brace: int) -> int:
    """Index of the `}` closing the `{` at open_brace."""
    depth = 0
    for index in range(open_brace, len(css)):
        if css[index] == "{":
            depth += 1
        elif css[index] == "}":
            depth -= 1
            if depth == 0:
                return index
    return len(css)


def _rules(css: str, selector: str) -> list[tuple[str, bool]]:
    """Declarations for every rule matching selector, with its media-query status.

    A substring search cannot tell a base rule from a responsive override, and
    that distinction is the whole point of these contracts.
    """
    css = re.sub(r"/\*.*?\*/", "", css, flags=re.S)
    media = [
        (m.start(), _closing_brace(css, m.end() - 1))
        for m in re.finditer(r"@media[^{]*\{", css)
    ]
    return [
        (
            m.group(2),
            any(start <= m.start() <= end for start, end in media),
        )
        for m in re.finditer(r"([^{}]+)\{([^{}]*)\}", css)
        if not m.group(1).strip().startswith("@media")
        and selector in [part.strip() for part in m.group(1).split(",")]
    ]


def _base(css: str, selector: str) -> list[str]:
    return [body for body, in_media in _rules(css, selector) if not in_media]


def _responsive(css: str, selector: str) -> list[str]:
    return [body for body, in_media in _rules(css, selector) if in_media]


def test_home_summary_keeps_two_compact_columns_on_standard_phones() -> None:
    """Phones get two compact columns; desktop may use more, narrow phones one."""
    css = (ROOT / "legacy" / "css" / "msfactory-rebuild.css").read_text(encoding="utf-8")

    base = _base(css, ".mf-home-grid")
    assert base, "home grid needs a base definition"
    assert "display:grid" in base[0]

    # The two-column layout must be reachable from a phone-width media query.
    assert any(
        "repeat(2,minmax(0,1fr))" in body for body in _responsive(css, ".mf-home-grid")
    ), "standard phone widths must collapse the home grid to two columns"

    # Below 340px a single column is the only readable option.
    assert any(
        "minmax(0,1fr)" in body and "repeat(" not in body
        for body in _responsive(css, ".mf-home-grid")
    ), "narrow phones must fall back to a single column"

    assert "min-height:124px" in css
    assert "overflow-wrap:anywhere" in css


def test_dashboard_kpis_reserve_space_for_their_content() -> None:
    css = (ROOT / "legacy" / "css" / "screens" / "dashboard.css").read_text(encoding="utf-8")
    assert "min-height:132px" in css
    assert "overflow-wrap:anywhere" in css
    assert "@media(max-width:520px)" in css
    assert "min-height:120px" in css


def test_form_rows_use_stretched_equal_height_controls_not_bottom_alignment() -> None:
    css = (ROOT / "legacy" / "css" / "style.css").read_text(encoding="utf-8")
    block = css[css.index(".fpage .row{"):css.index("/* ==== Centred dialog", css.index(".fpage .row{"))]
    assert "align-items:stretch" in block
    assert "min-height:42px;height:42px" in block
    assert "min-height:2.7em" in block
    assert "align-items:end" not in block


def test_dashboard_period_fields_have_one_grid_definition() -> None:
    """One grid definition governs layout; media queries may only re-column it."""
    css = (ROOT / "legacy" / "css" / "screens" / "dashboard.css").read_text(encoding="utf-8")

    base = _base(css, ".dash-period-fields")
    assert len(base) == 1, f"expected exactly one base rule, found {len(base)}"
    assert "display:grid" in base[0]
    assert "grid-template-columns:repeat(2,minmax(0,1fr))" in base[0]

    # Responsive rules may shrink the column count but must not switch to flexbox
    # or reintroduce a second, competing grid definition.
    for body in _responsive(css, ".dash-period-fields"):
        assert "display:flex" not in body
        assert "display:grid" not in body
        assert "grid-template-columns" in body
