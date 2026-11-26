"""Keep every dashboard chart column answerable.

A column that only shows a total is a dead end: the user can see that October
sold 1,300 but has no way to reach the three documents that produced it. The
columns are therefore buttons, and the screen they open must add back up to the
column height, returns included.

These tests pin the wiring, not the pixels, because the wiring is what silently
breaks when the chart is refactored.
"""

import re
from pathlib import Path

DASHBOARD_JS = Path(__file__).resolve().parents[1] / "legacy" / "js" / "ui" / "screens" / "dashboard.js"
DASHBOARD_CSS = Path(__file__).resolve().parents[1] / "legacy" / "css" / "screens" / "dashboard.css"


def _source() -> str:
    return DASHBOARD_JS.read_text(encoding="utf-8")


def test_every_chart_column_is_a_keyboard_reachable_button():
    """A bare <rect> is invisible to touch and keyboard users alike."""
    src = _source()
    bar_block = re.search(r"bars \+=.*?</g>`;", src, re.S)
    assert bar_block, "the column markup moved; update this guard"
    markup = bar_block.group(0)
    assert 'role="button"' in markup
    assert "tabindex=\"0\"" in markup
    assert "data-dash-bucket" in markup
    assert "data-dash-to" in markup
    assert "data-dash-series" in markup


def test_a_zero_height_column_still_has_a_hit_area():
    """The month the user wants may be a month with no sales."""
    src = _source()
    assert "Math.max(h, 6)" in src, "zero bars must keep a tappable hit rect"


def test_click_and_keyboard_both_open_the_column_details():
    src = _source()
    assert "data-dash-bucket" in src.split("document.addEventListener('click'")[1]
    keydown = src.split("document.addEventListener('keydown'")[1]
    assert "data-dash-bucket" in keydown
    assert "openBucketDrill" in keydown


def test_the_details_screen_nets_returns_like_the_column_does():
    """The column is drawn net of returns, so the rows must be signed too."""
    src = _source()
    assert "signed:" in src
    assert "docRows.reduce((sum, d) => sum + d.signed, 0)" in src


def test_the_details_screen_offers_a_way_into_each_document():
    src = _source()
    assert "data-dash-open=" in src
    assert "data-dash-open-id=" in src


def test_series_carry_a_stable_key_so_a_bar_maps_back_to_its_series():
    src = _source()
    for key in ("key: 'sales'", "key: 'purchases'", "key: 'manufacturing'"):
        assert key in src


def test_chart_columns_get_a_real_touch_target_on_phones():
    css = DASHBOARD_CSS.read_text(encoding="utf-8")
    assert ".dash-svg-bars .dash-bar" in css
    assert "pointer:coarse" in css
    assert "44px" in css



def test_dashboard_registration_refreshes_the_sidebar_after_adding_the_screen():
    src = _source()
    start = src.index("function install()")
    end = src.index("document.addEventListener('click'", start)
    install = src[start:end]
    register = install.index("T.unshift(['dash'")
    refresh = install.index("if (typeof nav === 'function') nav();")
    assert refresh > register
