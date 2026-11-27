from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]


def test_home_summary_keeps_two_compact_columns_on_standard_phones() -> None:
    css = (ROOT / "legacy" / "css" / "msfactory-rebuild.css").read_text(encoding="utf-8")
    assert ".mf-home-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr))" in css
    assert "@media(max-width:340px){.mf-home-grid{grid-template-columns:minmax(0,1fr)}" in css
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
    css = (ROOT / "legacy" / "css" / "screens" / "dashboard.css").read_text(encoding="utf-8")
    assert css.count(".dash-period-fields{") == 1
    assert ".dash-period-fields{display:grid;grid-template-columns:repeat(2,minmax(0,1fr))" in css
    assert ".dash-period-fields{display:flex" not in css
