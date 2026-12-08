"""Guards the four UI defects reported from the live screenshots.

Each test pins one measured root cause, so a later refactor that reintroduces
the regression fails here instead of in a screenshot review:

1. Icon-only row buttons rendered blank because the decorator classified
   labels against a fixed list and returned early for anything unmatched.
2. The action cell stacked its buttons vertically because a blanket
   ``white-space: normal !important`` beat the cell's own ``nowrap``.
3. Settings cards drifted out of line because the container used CSS columns
   with ``inline-block`` children, letting each card rise on its own.
4. The export action appeared twice, in the screen header and again in the
   filter toolbar.
"""

from __future__ import annotations

import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
LEGACY = ROOT / "legacy"
APP_JS = LEGACY / "js" / "app.js"
ENHANCEMENTS = LEGACY / "js" / "ui" / "enhancements.js"
STYLE_CSS = LEGACY / "css" / "style.css"
TABLES_CSS = LEGACY / "css" / "tables.css"
REBUILD_CSS = LEGACY / "css" / "msfactory-rebuild.css"


def _read(path: Path) -> str:
    return path.read_text(encoding="utf-8")


def _blocks(css: str, selector: str) -> list[str]:
    return [m.group(2) for m in re.finditer(r"([^{}]*)\{([^}]*)\}", css) if selector in m.group(1)]


# --- 1. every icon-only action gets artwork -------------------------------

def test_icon_decorator_never_leaves_a_button_empty():
    """An unmatched label must fall back to a glyph, not return early."""
    src = _read(ENHANCEMENTS)
    start = src.index("function factoryEnhanceRowActionIcons")
    body = src[start : src.index("function factoryEnh()", start)]

    assert "if(!name)return;" not in body, (
        "the decorator must not skip a button it cannot classify: that leaves "
        "an icon-only action rendering as an empty square"
    )
    assert re.search(r'if\s*\(\s*!name\s*\)\s*name\s*=', body), (
        "unclassified labels need a fallback glyph"
    )


def test_production_actions_have_a_dedicated_glyph():
    """The three production-order actions that shipped blank must be mapped."""
    src = _read(ENHANCEMENTS)
    for glyph in ("start:", "deliver:", "cost:", "restore:"):
        assert glyph in src, f"missing icon path {glyph}"


def test_safe_reversal_reads_as_undo_not_delete():
    """`تراجع آمن` reverses a transaction; it must not be styled as deletion."""
    src = _read(ENHANCEMENTS)
    delete_line = next(line for line in src.splitlines() if 'name="delete"' in line)
    assert "تراجع" not in delete_line and "delRef" not in delete_line, (
        "a safe reversal must not borrow the destructive delete glyph"
    )


# --- 2. the action cell keeps its buttons on one line ---------------------

def test_action_cell_is_excluded_from_the_blanket_normal_wrapping():
    """The blanket `white-space: normal !important` must skip action cells."""
    css = _read(STYLE_CSS).replace(" ", "")
    blanket = [m for m in re.finditer(r"([^{}]*)\{([^}]*)\}", css)
               if "white-space:normal!important" in m.group(2)]
    assert blanket, "expected the shared table-cell wrapping rule"
    for match in blanket:
        selectors = match.group(1)
        if "table.l" not in selectors:
            continue
        assert "td:not(.factory-row-actions)" in selectors, (
            "action cells must be excluded from the blanket wrapping rule, "
            "otherwise two 32px buttons wrap inside a 60px cell"
        )


def test_action_cell_nowrap_outranks_the_blanket_rule():
    css = _read(TABLES_CSS).replace(" ", "")
    bodies = _blocks(css, "td.factory-row-actions")
    assert bodies, "missing the row-action cell rule"
    assert any("white-space:nowrap!important" in b for b in bodies), (
        "the action cell needs `nowrap !important` to beat style.css's blanket "
        "`white-space: normal !important`"
    )


# --- 3. settings cards share a grid, not a column flow --------------------

def test_settings_groups_use_one_grid_not_column_flow():
    css = _read(REBUILD_CSS).replace(" ", "")
    for body in _blocks(css, ".factory-settings-groups"):
        # `grid-template-columns` also contains the substring "columns:"
        assert not re.search(r"(?:^|[;{])columns:", body), (
            "CSS columns let each card rise independently, so rows end on "
            "different lines; keep a single grid"
        )
        assert "display:block" not in body, (
            "the container must stay a grid"
        )
    assert "display:grid" in "".join(_blocks(css, ".factory-settings-groups"))


def test_settings_group_children_are_not_inline_blocks():
    css = _read(REBUILD_CSS).replace(" ", "")
    for body in _blocks(css, ".factory-settings-group{"):
        assert "display:inline-block" not in body, (
            "inline-block children are what the column flow staggered"
        )


# --- 4. the export action appears exactly once per screen ----------------

def test_filter_toolbar_owns_the_single_export_action_on_each_filtered_screen():
    src = _read(APP_JS)
    toolbar = src[src.index("function factoryFbar") :]
    toolbar = toolbar[: toolbar.index("fbar=factoryFbar")]
    actions = re.search(r"const actions=exportButton\+clearButton\+dateToggle\+periods;", toolbar, re.S)
    assert actions, "filter toolbar must own export, clear, period and quick presets"
    assert "filter-export" in toolbar
    assert "factoryExportFilterTable" in toolbar

    screens = [
        "parties.js", "documents.js", "vouchers.js", "production.js",
        "chart-of-accounts.js", "journal.js", "timeline.js",
    ]
    for filename in screens:
        source = _read(LEGACY / "js" / "ui" / "screens" / filename)
        start = source.index("return ph(")
        end = source.index("fbar(", start)
        header = source[start:end]
        assert "تصدير" not in header, f"{filename} still duplicates Excel export in the header"
        assert "مسح الفلاتر" not in header, f"{filename} still duplicates clear filters in the header"


def test_invoice_item_selection_autofills_tab_warehouse_unit_and_barcode():
    app = _read(APP_JS)
    bridge = _read(LEGACY / "js" / "read-bridge.js")
    start = app.index("function unitSet()")
    end = app.index("function addBc()", start)
    picker = app[start:end]
    assert 'itemType: txt(row.item_type || "product")' in bridge
    assert '["product","manufactured"].includes(itemType)?"mfg"' in picker
    assert '["purchased","material","supply","consumable"].includes(itemType)?"sup"' in picker
    assert 'if(i.wh&&$("#ty")' in picker
    assert 'u.value=i.unit;u.disabled=true;' in picker
    assert 'const barcode=variantRow?.barcode||stockCode||i.sku||"";' in picker
    assert 'if($("#bcd"))$("#bcd").value=barcode;' in picker


def test_customer_supplier_editor_uses_requested_field_ratios_and_smart_location_button():
    parties = _read(LEGACY / "js" / "ui" / "screens" / "parties.js")
    app = _read(APP_JS)
    css = _read(LEGACY / "css" / "msfactory-rebuild.css")
    assert "factory-party-primary" in parties and "factory-party-address" in parties
    assert 'id="geoAddBtn" disabled' in parties
    assert 'list="factory-governorates"' in parties and 'list="factory-cities"' in parties
    assert 'id="ngv"' not in parties and 'id="nct"' not in parties
    assert "function updateGeoAddButton()" in app
    assert "const canAdd=!!gov&&(!hasGov||(!!city&&!hasCity));" in app
    assert 'if($("#geoAddBtn")&&!$("#geoAddBtn").disabled)' in app
    assert ".factory-party-primary{grid-template-columns:minmax(0,3fr) minmax(0,2fr) minmax(0,1fr)}" in css
    assert ".factory-party-address{grid-template-columns:minmax(0,2fr) minmax(0,3fr) auto}" in css


def test_inventory_screen_can_create_item_groups_through_existing_company_scoped_rpc():
    stock = _read(LEGACY / "js" / "ui" / "screens" / "stock.js")
    bridge = _read(LEGACY / "js" / "write-bridge.js")
    supabase = _read(LEGACY / "js" / "supabase.js")
    css = _read(LEGACY / "css" / "msfactory-rebuild.css")
    assert 'onclick="itemGroupForm()"' in stock
    assert "function itemGroupForm()" in stock and "function saveItemGroup()" in stock
    assert "window.__factoryCreateItemGroup({name,parent_id})" in stock
    assert "window.__factoryInventoryMutation = (path, method, payload = {}) => serializeUiMutation(async () => {" in bridge
    assert "window.__factoryCreateItemGroup = async (payload) => {" in bridge
    assert "window.__factoryInventoryMutation('/inventory/groups', 'POST', payload)" in bridge
    assert "path === '/inventory/groups' && method === 'POST'" in supabase
    assert "supabase.rpc('create_item_group'" in supabase
    assert "factory-item-group-form" in css


def test_invoice_discount_is_right_of_model_image_and_item_rows_are_compact():
    app = _read(APP_JS)
    style = _read(LEGACY / "css" / "style.css")
    rebuild = _read(LEGACY / "css" / "msfactory-rebuild.css")
    start = app.index('<div class="row doc-row doc-row-media')
    end = app.index('</div><div id="ls"', start)
    media = app[start:end]
    discount_layout = media[media.index(":`<div><label>"):]
    assert discount_layout.index("خصم مبيعات") < discount_layout.index('class="doc-media-field"')
    assert 'doc-row-media-return' in media
    assert 'D={t,lines:p.lines||[]' in app
    assert 'U(D.lines' in app
    assert '.fpage .row.doc-row-media{grid-template-columns:minmax(124px,180px) minmax(0,1fr)}' in style
    assert '#m .fpage #ls th,#m .fpage #ls td{padding:6px 8px;line-height:1.35;vertical-align:middle}' in rebuild
    assert '#m .fpage #ls td input[type=number]{height:32px;min-height:32px' in rebuild


def test_production_order_edit_button_and_compact_subwarehouse_details():
    production = _read(LEGACY / "js" / "ui" / "screens" / "production.js")
    app = _read(APP_JS)
    css = _read(LEGACY / "css" / "msfactory-rebuild.css")
    assert 'Number(o.st)===0&&!o.manager_read_only' in production
    assert 'whName(o.wh)' in production and 'whName(w.id)' in production
    assert 'whName(warehouseId)' in app
    assert '.factory-production-detail .factory-table-scroll{display:block;width:max-content;max-width:100%' in css
    assert '.factory-production-detail th.factory-warehouse-column,.factory-production-detail td.factory-warehouse-column{width:130px' in css


def test_audit_log_uses_summary_style_period_filters_and_excel_export():
    audit = _read(LEGACY / "js" / "audit-trail.js")
    css = _read(LEGACY / "css" / "msfactory-rebuild.css")
    assert 'id="factory-audit-export"' in audit
    assert 'id="factory-audit-clear"' in audit and 'class="g filter-clear"' in audit
    assert 'id="factory-audit-period-toggle"' in audit
    for preset in ("y", "m", "w", "d"):
        assert f'data-audit-period="{preset}"' in audit
    assert "window.factoryCyclePeriod('audit',kind)" in audit
    assert "resetAuditPeriod();" in audit
    assert ".factory-audit-filter-actions{display:flex;flex:0 1 auto" in css
    assert ".factory-audit-filter-actions>.filter-clear{background:var(--filter-clear-bg,#fce7f3)" in css


def test_manager_history_shortcut_is_moved_from_top_toolbar_to_settings():
    history = _read(LEGACY / "js" / "manager-history.js")
    settings = _read(LEGACY / "js" / "ui" / "screens" / "settings.js")
    assert "window.openManagerHistory=openPanel" in history
    assert "insertAdjacentElement" not in history
    assert 'groups[3].items.push(["history","السجل التاريخي","openManagerHistory()"])' in settings


def test_runtime_error_tracker_uses_bootstrapped_company_context_before_rpc():
    tracker = _read(LEGACY / "js" / "error-tracker.js")
    bootstrap = _read(LEGACY / "js" / "auth-bootstrap.js")
    panel = _read(LEGACY / "js" / "error-log-panel.js")
    assert "window.__factoryCompany" in tracker
    assert "window.__factoryMembership" in tracker
    assert "async function waitForCompanyId()" in tracker
    assert "payload.p_company_id = id" in tracker
    assert "window.__factoryCompany = ctx.company" in bootstrap
    assert "supabase.rpc('log_runtime_error', payload)" in tracker
    assert "from('runtime_errors').select('*')" in panel


def test_invoice_selectors_show_names_without_technical_or_parent_warehouse_labels():
    documents = _read(LEGACY / "js" / "ui" / "screens" / "documents.js")
    app = _read(APP_JS)
    assert '...(S.wh||[]).filter(w=>!w.isGroup).map(w=>[String(w.id),whName(w.id)])' in documents
    assert '${x.name}</option>' in app
    assert 'x.type=="w"?" — جملة":""' not in app
    assert "whPath(w.id)" not in documents


def test_item_group_controls_require_the_same_permission_as_the_database_rpc():
    app = _read(APP_JS)
    stock = _read(LEGACY / "js" / "ui" / "screens" / "stock.js")
    assert 'window.factoryCanManageItemGroups=()=>cloudProfile()?cloudCan("item:manage")===true:can("edit");' in app
    assert "window.factoryCanManageItemGroups?.()??can(\"edit\")" in stock
    assert "window.__factoryCreateItemGroup({name,parent_id})" in stock

def test_stock_movement_details_do_not_render_a_redundant_settings_gear():
    app = (ROOT / "legacy" / "js" / "app.js").read_text(encoding="utf-8")
    start = app.index("function viewStockMovement(id)")
    end = app.index("window.viewStockMovement=viewStockMovement;", start)
    detail = app[start:end]

    assert "factory-stock-movement-detail" in detail
    assert "bk" in detail
    assert "⚙" not in detail
    assert "fa-gear" not in detail
    assert "fa-cog" not in detail
    assert "icon('settings')" not in detail
