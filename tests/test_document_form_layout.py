"""Regression checks for the document form layout (invoices and vouchers).

These guard three defects that were all visible on a phone:

* a second frame drawn behind every date box, reading as an extra empty field;
* field groups (the item picker, the invoice note) dropping below the save
  buttons, because the field grid was anchored on an already-moved node;
* save/back buttons that were unequal and floated mid-form instead of closing
  the form at the bottom.
"""
from __future__ import annotations

from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
LEGACY_JS = (ROOT / "legacy" / "js" / "app.js").read_text(encoding="utf-8")
LEGACY_CSS = (ROOT / "legacy" / "css" / "style.css").read_text(encoding="utf-8")


def _doc_form() -> str:
    return LEGACY_JS.split("function docForm(")[1].split("function fillIt(")[0]


def _date_layer_css() -> str:
    return LEGACY_CSS.split(".factory-date-display{")[1].split("}")[0]


def test_the_date_layer_draws_no_second_frame() -> None:
    """Only the dd/mm/yyyy text is painted over the native box.

    A border or background here draws a second box behind the field, which is
    what made every date read as two stacked inputs.
    """
    layer = _date_layer_css()
    assert "border:0" in layer
    assert "background:transparent" in layer
    # The picker must still open, so the layer keeps ignoring pointer events.
    assert "pointer-events:none" in layer


def test_the_field_grid_is_anchored_on_a_still_attached_node() -> None:
    """insertBefore() with a detached node appends instead of placing.

    Anchoring the grid on the first pair (already moved into the grid) pushed
    whole field groups below the action row.
    """
    body = LEGACY_JS.split("const ensureGrid=(")[1].split("const pushPair=(")[0]
    assert "anchorNode" in body
    assert "anchorNode.parentElement===page" in body
    assert "page.insertBefore(grid,anchorNode)" in body


def test_the_item_picker_stays_above_the_action_row() -> None:
    """The triad row (tab, warehouse, item) is emitted before the buttons."""
    form = _doc_form()
    assert form.index("doc-row-triad") < form.index("doc-actions")
    assert form.index('id="dn"') < form.index("doc-actions")


def test_the_triad_row_keeps_its_three_fields_on_one_line() -> None:
    rule = LEGACY_CSS.split(".fpage .row.doc-row-triad{")[1].split("}")[0]
    assert "grid-template-columns" in rule
    assert rule.count("minmax") == 3
    # The item picker is the widest of the three; the two selectors stay narrow.
    assert rule.index("minmax(0,1fr)") > rule.index("minmax(84px,110px)")


def test_save_and_back_are_equal_and_closed_at_the_bottom() -> None:
    row = LEGACY_CSS.split(".fpage .row.fpage-actions.doc-actions{")[1].split("}")[0]
    assert "justify-content:center" in row
    assert "border-top:1px solid var(--bd)" in row
    button = LEGACY_CSS.split(".fpage .row.fpage-actions.doc-actions>button{")[1].split("}")[0]
    assert "flex:0 1 220px" in button
    # The global save-action enhancer pins 34px; the document row overrides it so
    # both buttons share one height.
    assert "min-height:44px!important" in button
    assert "height:44px!important" in button


def test_both_action_buttons_carry_an_icon() -> None:
    """Save and Back share the same icon treatment, from the shared icon helper."""
    assert "save:'<path" in LEGACY_JS
    assert "back:'<path" in LEGACY_JS
    assert 'save:"var(--chart-2)"' in LEGACY_JS
    assert 'back:"var(--chart-5)"' in LEGACY_JS
    assert '${ico("save")}' in LEGACY_JS
    assert '${ico("back")}' in LEGACY_JS


def test_the_enhancer_does_not_add_a_second_icon() -> None:
    body = LEGACY_JS.split("function factoryIconizeActions(")[1].split("function factoryOrderRowActions(")[0]
    assert 'if(button.querySelector(".nav-ico")){button.dataset.factoryIconized=\'1\';return}' in body


def test_model_image_and_discount_share_one_row() -> None:
    """The image and the discount sit side by side; the note gets its own line."""
    form = _doc_form()
    media = form.split('class="row doc-row doc-row-media"')[1].split('<div id="ls">')[0]
    assert "صورة الموديل" in media
    assert 'id="dsc"' in media
    assert form.index("doc-row-media") < form.index('id="dn"')


def test_vouchers_use_the_same_action_row() -> None:
    body = LEGACY_JS.split("function vForm(")[1].split("if(p.id){const pp=")[0]
    assert "doc-actions" in body
    assert '${ico("save")}' in body
