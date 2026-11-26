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
LEGACY_DOCUMENTS_JS = (ROOT / "legacy" / "js" / "ui" / "screens" / "documents.js").read_text(encoding="utf-8")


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


def test_the_triad_row_widens_the_item_picker() -> None:
    """On a wide screen the item picker takes the slack, not the small selectors."""
    rule = LEGACY_CSS.split(".fpage .row.doc-row-triad{")[1].split("}")[0]
    tracks = rule.split("grid-template-columns:")[1].split(";")[0]
    assert tracks.count("minmax") == 3
    assert tracks.strip().endswith("minmax(0,1fr)")
    # The first two tracks are bounded; only the item track is fluid.
    assert tracks.count("1fr") == 1


def test_the_triad_row_stacks_on_a_phone() -> None:
    """A phone cannot hold three tracks without starving the item name.

    Under 560px the two selectors pair up and the item picker spans the row.
    """
    block = LEGACY_CSS.split("/* Under ~560px")[1].split("\n}\n")[0]
    assert "grid-template-columns:minmax(0,1fr) minmax(0,1fr)" in block
    assert ".fpage .row.doc-row-triad>.doc-item-field{grid-column:1/-1}" in block


def test_the_voucher_amount_row_cannot_push_a_field_off_screen() -> None:
    """Fixed tracks summed past the viewport on a phone and clipped the account.

    The row now sizes itself with auto-fit so it wraps instead of overflowing.
    """
    rule = LEGACY_CSS.split(".fpage .row.doc-row-amount{")[1].split("}")[0]
    assert "repeat(auto-fit,minmax(" in rule


def test_save_and_back_are_equal_and_closed_at_the_bottom() -> None:
    row = LEGACY_CSS.split(".fpage .row.fpage-actions.doc-actions{")[1].split("}")[0]
    assert "justify-content:center" in row
    assert "border-top:1px solid var(--bd)" in row
    button = LEGACY_CSS.split(".fpage .row.fpage-actions.doc-actions>button{")[1].split("}")[0]
    # One shared flex basis and cap keeps the pair the same width at every size.
    assert "flex:1 1 0" in button
    assert "max-width:220px" in button
    # The global save-action enhancer pins 34px; the document row overrides it so
    # both buttons share one height.
    assert "min-height:44px!important" in button
    assert "height:44px!important" in button
    # A border on one button only made it 2px wider than the other.
    assert "border:1px solid var(--bd)" in button


def test_both_action_buttons_carry_an_icon() -> None:
    """Save and Back share the same icon treatment, from the shared icon helper."""
    assert "save:'<path" in LEGACY_JS
    assert "back:'<path" in LEGACY_JS
    assert 'save:"var(--chart-2)"' in LEGACY_JS
    assert 'back:"var(--chart-5)"' in LEGACY_JS
    assert '${ico("save")}' in LEGACY_JS
    assert '${ico("back")}' in LEGACY_JS


def test_screen_actions_are_accessible_without_a_legacy_iconizer() -> None:
    assert "factoryIconizeActions" not in LEGACY_JS
    assert 'title="عرض وطباعة PDF" aria-label="عرض وطباعة PDF"' in LEGACY_DOCUMENTS_JS
    assert 'class="factory-row-actions"' in LEGACY_DOCUMENTS_JS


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
