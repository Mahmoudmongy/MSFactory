"""Regression checks for the document form layout (invoices and vouchers).

These guard three defects that were all visible on a phone:

* a second frame drawn behind every date box, reading as an extra empty field;
* field groups (the item picker, the invoice note) dropping below the save
  buttons, because the field grid was anchored on an already-moved node;
* save/back buttons that were unequal and floated mid-form instead of closing
  the form at the bottom.
"""
from __future__ import annotations

import re
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
LEGACY_JS = (ROOT / "legacy" / "js" / "app.js").read_text(encoding="utf-8")
LEGACY_CSS = (ROOT / "legacy" / "css" / "style.css").read_text(encoding="utf-8")
OVERLAYS_CSS = (ROOT / "legacy" / "css" / "overlays.css").read_text(encoding="utf-8")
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
    """The item picker wins the slack, but the warehouse is no longer starved.

    The warehouse used to be capped at 132px beside a 727px item picker. Both
    now share the row at nearly equal weight, with the item track slightly
    heavier because its names are longer.
    """
    rule = LEGACY_CSS.split(".fpage .row.doc-row-triad{")[1].split("}")[0]
    tracks = rule.split("grid-template-columns:")[1].split(";")[0]
    assert tracks.count("minmax") == 3

    bounds = re.findall(r"minmax\((\d+px),([\d.]+fr)\)", tracks)
    assert len(bounds) == 2, tracks
    warehouse_min, warehouse_fr = bounds[0]
    item_min, item_fr = bounds[1]
    # Both pickers are bounded below, so neither collapses to its label.
    assert int(warehouse_min[:-2]) >= 100
    assert int(item_min[:-2]) >= 100
    # The item track still wins the slack, but only slightly.
    assert float(item_fr[:-2]) > float(warehouse_fr[:-2])
    assert float(item_fr[:-2]) <= float(warehouse_fr[:-2]) * 1.25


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


# --- Horizontal alignment of field rows -------------------------------------
# Every defect below was measured in the rendered app, not inferred from the
# stylesheet. They all came from one cause: rules written for a single control
# were applied to a whole row, so controls that should sit on one line ended up
# with different heights, different baselines, or a full grid track each.

REBUILD_CSS = (ROOT / "legacy" / "css" / "msfactory-rebuild.css").read_text(encoding="utf-8")


def test_the_default_row_template_does_not_overwrite_semantic_rows() -> None:
    """A #m-scoped template outranked every doc-row-* track list in style.css.

    The date, the item picker and the numeric fields were all flattened to equal
    210px tracks and each button took a whole track: a one-character "+" was
    measured at 238px wide.
    """
    assert '#m .row.doc-row{display:grid;align-items:end;gap:var(--sp-4);min-width:0}' in REBUILD_CSS
    assert '#m .row.doc-row:not([class*="doc-row-"]){grid-template-columns' in REBUILD_CSS
    # The default template must not be declared on the bare class any more.
    assert '#m .row.doc-row{display:grid;grid-template-columns' not in REBUILD_CSS


def test_a_button_in_a_field_row_is_as_tall_as_the_fields_beside_it() -> None:
    """The blanket `#m button` rule pinned 34px while the inputs sat at 38px.

    A button that shares a row with fields is listed in the same height rule as
    the fields, so the two cannot drift apart again.
    """
    assert '#m .fpage .row:not(.fpage-actions)>button,' in REBUILD_CSS
    assert '#m .fpage .row:not(.fpage-actions)>div>button' in REBUILD_CSS
    # Width is intrinsic: no track-filling width on a field-row button.
    rule = REBUILD_CSS.split('>div>button{\n  width:auto')[1].split('}')[0]
    assert 'max-width:100%' in rule
    assert 'justify-self:start' in rule
    assert 'align-self:end' in rule


def test_every_form_action_row_shares_one_button_height() -> None:
    """Document forms sat at 44px, item/party/account/warehouse at 34px.

    The action row is one control group across all forms, so its height is
    owned once. !important is required: the tables.css blanket rule carries
    seven :not() clauses and outranks this selector.
    """
    rule = REBUILD_CSS.split('#m .fpage .row.fpage-actions>button{')[1].split('}')[0]
    assert 'height:44px!important' in rule
    assert 'min-height:44px!important' in rule


def test_field_groups_inside_a_row_carry_no_vertical_margin() -> None:
    """.fc ships with `margin:3px 0 7px` for standalone use.

    Inside a row that already spaces children with `gap`, that margin pushed the
    picker 2px below the plain input beside it, so two fields on one line did
    not share a baseline.
    """
    assert '#m .fpage .row>div>.fc' in REBUILD_CSS
    assert 'margin-block:0' in REBUILD_CSS
    # A date box must not inherit the 3px/8px field margin either: it added to
    # the wrapper height (49px for a 38px input) and dropped the date line.
    assert '#m .fpage .factory-date-box>input{margin:0}' in REBUILD_CSS


def test_the_document_row_sizing_rule_leaves_checkboxes_alone() -> None:
    """It is a descendant selector, so it also matched nested checkboxes.

    A checkbox in a document row was stretched to the full track (823px) and
    given the field height instead of rendering as a 16px box.
    """
    assert '#m .row.doc-row input:not([type=checkbox]):not([type=radio]),' in REBUILD_CSS
    assert '#m .row.doc-row input,#m .row.doc-row select' not in REBUILD_CSS


def test_phone_rows_do_not_declare_a_second_control_height() -> None:
    """Two heights for one control is what made the date 4px taller than the field.

    The phone height is owned by the shared field-height block; the responsive
    row rules must only set tracks and gaps.
    """
    phone = REBUILD_CSS.split('@media(max-width:760px){#m .row.doc-row')[1].split('\n')[0]
    assert 'height:' not in phone
    assert 'grid-template-columns' in phone


# --- The item picker must not stretch its row --------------------------------
# Measured in the rendered invoice: the picker was 180px tall and its row 205px,
# while the two pickers beside it were 63px. The cause was a width-oriented flex
# basis inherited into a column container.

STYLE_CSS = (ROOT / "legacy" / "css" / "style.css").read_text(encoding="utf-8")


def test_the_searchable_picker_does_not_stretch_a_field_group() -> None:
    """`.factory-search-select{flex:1 1 180px}` states a width, not a height.

    In a form field group the container is a column, so that basis became the
    main-axis size and beat the 38px height: the invoice item picker measured
    180px tall and dragged its row to 205px. It must not flex in a column.
    """
    rule = REBUILD_CSS.split('#m .fpage .fc>.factory-search-select{')[1].split('}')[0]
    assert 'flex:0 0 auto' in rule
    # The width-oriented basis must still be there for horizontal rows.
    assert '.factory-search-select{position:relative;display:block;min-width:0;flex:1 1 180px}' in OVERLAYS_CSS


def test_the_free_line_item_row_uses_the_same_template_as_the_item_row() -> None:
    """The free-text line sat in a bare `.row` while its sibling used doc-row-line.

    Same fields, same purpose, different layout: the two rows wrapped
    differently and the button beside them was sized by a different rule.
    """
    app = (ROOT / "legacy" / "js" / "app.js").read_text(encoding="utf-8")
    assert '<div class="row doc-row doc-row-line"><input id="nm"' in app
    assert '<div class="row"><input id="nm"' not in app


def test_the_add_button_spans_the_row_once_it_wraps_on_a_phone() -> None:
    """Desktop keeps the button at its intrinsic width beside the fields.

    When the row wraps it onto a line of its own, the same `justify-self:start`
    left a 30px square floating at the edge. On a phone it spans the row.
    """
    phone = REBUILD_CSS.split('@media(max-width:560px){\n  #m .fpage .row.doc-row-line>button')[1].split('}')[0]
    assert 'grid-column:1/-1' in phone
    assert 'justify-self:stretch' in phone
    # And the same restatement has to exist for the narrow two-column template.
    narrow = STYLE_CSS.split('@media(max-width:400px){')[1].split('\n}')[0]
    assert 'justify-self:stretch' in narrow
