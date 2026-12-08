"""Contract checks for the new MSFactory visual system and shell loading order."""
import re
import shutil
import subprocess
from html.parser import HTMLParser
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
INDEX = (ROOT / "legacy" / "index.html").read_text(encoding="utf-8")
AUTH = (ROOT / "legacy" / "auth.html").read_text(encoding="utf-8")
CHANGE = (ROOT / "legacy" / "change-password.html").read_text(encoding="utf-8")
MANIFEST = (ROOT / "legacy" / "manifest.json").read_text(encoding="utf-8")
CSS = (ROOT / "legacy" / "css" / "msfactory-rebuild.css").read_text(encoding="utf-8")
DASH_CSS = (ROOT / "legacy" / "css" / "screens" / "dashboard.css").read_text(encoding="utf-8")
TOKENS = (ROOT / "legacy" / "css" / "design-tokens.css").read_text(encoding="utf-8")
SW = (ROOT / "legacy" / "sw.js").read_text(encoding="utf-8")

def _asset_pos(html: str, path: str) -> int:
    """Position of an asset reference regardless of its cache-busting suffix."""
    match = re.search(re.escape(path) + r"(\?v=[^\"']*)?[\"']", html)
    assert match, f"{path} is not referenced"
    return match.start()



def _pos(html: str, path: str) -> int:
    """Position of an asset reference, ignoring its cache-busting suffix."""
    match = re.search(re.escape(path) + r"(\?v=[^\"']*)?[\"']", html)
    assert match, f"{path} is not referenced"
    return match.start()


def _ref(html: str, path: str) -> bool:
    """True when the asset is referenced, whatever its cache-busting suffix."""
    return re.search(re.escape(path) + r"(\?v=[^\"']*)?[\"']", html) is not None

def test_rebuild_stylesheet_is_loaded_after_legacy_component_styles():
    names = ['./css/fonts.css', './css/design-tokens.css', './css/style.css',
             './css/screens/dashboard.css', './css/tables.css',
             './css/msfactory-rebuild.css', './css/dialogs.css']
    positions = [_asset_pos(INDEX, name) for name in names]
    assert positions == sorted(positions)

def test_rebuild_stylesheet_preserves_ms_factory_brand_direction():
    assert '--brand:#1877f2' in CSS
    assert '--bg:#f4f6f8' in CSS
    assert '#sb a.on' in CSS
    assert '#m' in CSS
    assert 'table.l th' in CSS

def test_rebuild_stylesheet_preserves_responsive_and_accessible_controls():
    assert '@media(max-width:760px)' in CSS
    assert ':focus-visible' in CSS
    assert 'prefers-reduced-motion:reduce' in CSS
    assert '#sb.open' in CSS
    assert 'prefers-color-scheme:dark' in CSS

def test_all_screens_share_dashboard_and_summary_layout_primitives():
    """List, form, filter and panel screens inherit the same visual grammar."""
    assert re.search(r"\.filter-card \.filter-controls\{display:flex;flex-wrap:wrap;align-items:center", CSS)
    assert ".filter-card .filter-actions" in CSS
    assert ".factory-panel-head" in CSS
    assert ".tabs button.on" in CSS
    assert "var(--card-radius,12px)" in CSS
    assert re.search(
        r"@media\(max-width:760px\)[\s\S]*?\.filter-controls>:not\(\.filter-actions\)\{flex:1 1 calc\(50% - 8px\)\}",
        CSS,
    )

def test_rebuild_stylesheet_is_app_only_and_authentication_pages_keep_their_own_theme():
    index = (ROOT / "legacy" / "index.html").read_text(encoding="utf-8")
    assert _ref(index, './css/msfactory-rebuild.css')
    assert './css/msfactory-rebuild.css' not in AUTH
    assert './css/msfactory-rebuild.css' not in CHANGE
    assert 'content="#1877f2"' in AUTH
    assert 'content="#1877f2"' in CHANGE

def test_dashboard_kpis_follow_the_reference_responsive_card_grid():
    dashboard_css = (ROOT / "legacy" / "css" / "screens" / "dashboard.css").read_text(encoding="utf-8")
    assert ".dash-kpis{display:grid;grid-template-columns:repeat(2,minmax(0,1fr))" in dashboard_css
    assert ".dash-kpis{grid-template-columns:repeat(4,minmax(0,1fr));gap:14px" in dashboard_css
    assert "min-height:143px;padding:17px" in dashboard_css
    assert "min-height:118px" in dashboard_css
    assert "#cn main .dash-kpi-note{display:block" in dashboard_css


def test_manifest_uses_the_navy_header_and_light_application_surface():
    assert '"theme_color": "#14213d"' in MANIFEST
    assert '"background_color": "#f4f6f8"' in MANIFEST


def test_reference_header_uses_the_live_company_logo_and_preserves_screen_title():
    sidebar = (ROOT / "legacy" / "js" / "ui" / "sidebar.js").read_text(encoding="utf-8")
    assert 'id="top-brand-logo"' in INDEX
    assert 'id="top-brand-name"' in INDEX
    assert 'topBrandLogo.src=brandLogo()' in sidebar
    assert 'topBrandName.textContent=S.name||"MS Factory"' in sidebar
    assert 'id="ttl"' in INDEX
    assert "background:linear-gradient(112deg,#14213d 0%,#192b4c 100%)" in CSS
    assert 'class="sb-caption">${LANGEN?"MAIN MENU":"القائمة الرئيسية"}' in sidebar

def test_rebuild_stylesheet_is_included_in_the_pwa_cache_generation():
    assert re.search(r'factory-v\d+', SW)
    assert _ref(SW, "./css/msfactory-rebuild.css")
    index_asset = re.search(r'css/msfactory-rebuild\.css\?v=(\d+)', INDEX)
    worker_asset = re.search(r'css/msfactory-rebuild\.css\?v=(\d+)', SW)
    assert index_asset and worker_asset
    assert index_asset.group(1) == worker_asset.group(1)
    assert _ref(SW, "./css/dialogs.css")
    assert _ref(INDEX, './css/dialogs.css')
    assert _ref(SW, "./js/ui/dialogs.js")
    assert _ref(SW, "./js/ui/tabs.js")
    assert _ref(SW, "./js/ui/sidebar.js")
    assert _ref(SW, "./js/ui/screens/home.js")
    assert _ref(SW, "./js/ui/screens/dashboard.js")
    assert _ref(SW, "./js/app.js")
    assert "preview-ui" not in SW
    assert _ref(SW, "./js/ui/screens/bank.js")
    assert _ref(SW, "./js/ui/screens/production.js")
    assert _ref(SW, "./js/ui/screens/stock.js")
    assert _ref(SW, "./js/ui/screens/employees.js")
    assert _ref(SW, "./js/ui/screens/settings.js")
    assert _ref(SW, "./js/ui/screens/parties.js")
    assert _ref(SW, "./js/ui/screens/chart-of-accounts.js")
    assert _ref(SW, "./js/ui/screens/assistant.js")
    assert _ref(SW, "./js/ui/screens/journal.js")
    assert _ref(SW, "./js/ui/screens/timeline.js")
    assert _ref(SW, "./js/ui/screens/documents.js")
    assert _ref(SW, "./js/ui/screens/vouchers.js")
    assert _ref(SW, "./js/ui/screens/statements.js")
    assert _ref(SW, "./js/ui/screens/reports.js")
    assert _ref(SW, "./js/ui/screens/screen-management.js")
    assert _ref(SW, "./js/ui/enhancements.js")
    assert _ref(INDEX, './js/ui/enhancements.js')
    assert _ref(INDEX, './js/ui/screens/screen-management.js')
    assert _ref(INDEX, './js/ui/screens/reports.js')
    assert _ref(INDEX, './js/ui/screens/statements.js')
    assert _ref(INDEX, './js/ui/screens/documents.js')
    assert _ref(INDEX, './js/ui/screens/vouchers.js')
    assert _ref(INDEX, './js/ui/screens/timeline.js')
    assert _ref(INDEX, './js/ui/screens/journal.js')
    assert _ref(SW, "./js/ui/screens/reports.js")
    assert _ref(INDEX, './js/ui/screens/assistant.js')
    assert _ref(INDEX, './js/ui/screens/reports.js')
    assert _ref(INDEX, './js/ui/screens/chart-of-accounts.js')
    assert _ref(INDEX, './js/ui/screens/parties.js')
    assert _ref(INDEX, './js/ui/screens/settings.js')
    assert _ref(INDEX, './js/ui/screens/employees.js')
    assert _ref(INDEX, './js/ui/screens/production.js')
    assert _ref(INDEX, './js/ui/screens/stock.js')
    assert _ref(INDEX, './js/ui/screens/bank.js')
    assert _ref(SW, "./js/ui/screens/bank.js")
    assert _ref(INDEX, './js/ui/screens/bank.js')
    assert _ref(INDEX, './js/ui/screens/home.js')
    assert _ref(INDEX, './js/ui/screens/dashboard.js')
    assert _ref(INDEX, './js/app.js')
    assert 'preview-ui' not in INDEX
    assert _ref(INDEX, './js/ui/sidebar.js')
    assert _ref(INDEX, './js/ui/tabs.js')
    assert _ref(INDEX, './js/ui/dialogs.js')


def test_each_screen_component_is_loaded_and_precached_exactly_once():
    screen_scripts = [
        line.split('src="', 1)[1].split('"', 1)[0]
        for line in INDEX.splitlines()
        if '<script src="./js/ui/screens/' in line
    ]
    cache_entries = [
        entry for entry in SW.split("const CORE = [", 1)[1].split("];", 1)[0].split(",")
        if "./js/ui/screens/" in entry
    ]
    assert len(screen_scripts) == len(set(screen_scripts)), "duplicate screen script in index.html"
    assert len(cache_entries) == len(set(cache_entries)), "duplicate screen asset in Service Worker CORE"


class _ClassicScriptCollector(HTMLParser):
    def __init__(self):
        super().__init__()
        self.scripts = []
        self._attrs = None
        self._parts = []

    def handle_starttag(self, tag, attrs):
        if tag.lower() == "script":
            self._attrs = dict(attrs)
            self._parts = []

    def handle_data(self, data):
        if self._attrs is not None:
            self._parts.append(data)

    def handle_endtag(self, tag):
        if tag.lower() == "script" and self._attrs is not None:
            self.scripts.append((self._attrs, "".join(self._parts)))
            self._attrs = None
            self._parts = []


def test_classic_scripts_share_one_valid_global_lexical_scope():
    """Browser classic scripts share global const/let bindings across files."""
    node = shutil.which("node")
    assert node, "Node.js is required to validate the classic browser script bundle"

    parser = _ClassicScriptCollector()
    parser.feed(INDEX)
    sources = []
    for attrs, inline_source in parser.scripts:
        if attrs.get("type", "").lower() == "module":
            continue
        src = attrs.get("src")
        if src:
            if src.startswith(("http://", "https://", "//")):
                continue
            relative = src.split("?", 1)[0].removeprefix("./")
            path = ROOT / "legacy" / relative
            assert path.is_file(), f"classic script asset is missing: {src}"
            sources.append(f"\n/* {src} */\n" + path.read_text(encoding="utf-8"))
        elif inline_source.strip():
            sources.append(inline_source)

    result = subprocess.run(
        [node, "--check", "-"],
        input="\n;\n".join(sources),
        text=True,
        capture_output=True,
        check=False,
    )
    assert result.returncode == 0, result.stderr


def test_transaction_screens_are_combined_with_permission_aware_tabs():
    docs = (ROOT / "legacy" / "js" / "ui" / "screens" / "documents.js").read_text(encoding="utf-8")
    vouchers = (ROOT / "legacy" / "js" / "ui" / "screens" / "vouchers.js").read_text(encoding="utf-8")
    sidebar = (ROOT / "legacy" / "js" / "ui" / "sidebar.js").read_text(encoding="utf-8")
    assert "factorySetDocumentTab" in docs
    assert "allowed().some(item=>item[0]===kind)" in docs
    assert "allowed().some(item=>item[0]===active)" in docs
    assert "permittedIds.has(returnKind)" in docs
    assert "permittedIds.has(base)" in docs
    assert 'data-document-kind=' in docs
    assert "factorySetVoucherTab" in vouchers
    assert "allowed().some(item=>item[0]===" in vouchers
    assert 'permittedIds.has("py")' in vouchers
    assert 'permittedIds.has("rc")' in vouchers
    assert 'data-voucher-direction=' in vouchers
    assert 'item[0]==="sret"' in sidebar
    assert 'item[0]==="pret"' in sidebar
    assert 'item[0]==="py"' in sidebar
    assert 'const sidebarSid=({sret:"sale",pret:"pur",py:"rc"})[openSid]||openSid;' in sidebar


def test_shared_buttons_and_transaction_tabs_have_one_visual_contract():
    assert "button," in CSS
    assert ".factory-screen-tabs" in CSS
    assert '[aria-selected="true"]' in CSS


def test_dashboard_and_summary_share_the_same_recent_activity_table():
    home = (ROOT / "legacy" / "js" / "ui" / "screens" / "home.js").read_text(encoding="utf-8")
    dashboard = (ROOT / "legacy" / "js" / "ui" / "screens" / "dashboard.js").read_text(encoding="utf-8")
    assert "function factoryRecentActivityTable(rows,emptyText,labels)" in home
    assert "factoryRecentActivityTable(recentRows" in home
    assert "window.factoryRecentActivityTable(body" in dashboard
    assert 'class="mf-home-recent-open"' in dashboard
    assert ".factory-screen-tabs [role=\"tab\"]" in CSS
    assert "flex:0 0 auto;width:auto" in CSS


def test_first_screen_group_uses_shared_panels_and_mobile_table_labels():
    parties = (ROOT / "legacy" / "js" / "ui" / "screens" / "parties.js").read_text(encoding="utf-8")
    bank = (ROOT / "legacy" / "js" / "ui" / "screens" / "bank.js").read_text(encoding="utf-8")
    coa = (ROOT / "legacy" / "js" / "ui" / "screens" / "chart-of-accounts.js").read_text(encoding="utf-8")
    assert "factory-data-panel factory-party-panel" in parties
    assert 'data-label="الاسم"' in parties and 'data-label="الرصيد"' in parties
    assert "factory-icon-action" in parties
    assert "factory-data-panel" in bank
    assert 'data-label="التاريخ"' in bank and 'data-label="الرصيد"' in bank
    assert "factory-icon-action" in bank
    assert "factory-data-panel" in coa
    assert 'data-label="اسم الحساب"' in coa and 'data-label="مدين"' in coa
    assert "factory-icon-action" in coa
    assert ".factory-data-panel" in CSS
    assert ".factory-bank-account-end" in CSS


def test_account_tree_and_trial_balance_keep_mobile_actions_readable():
    coa = (ROOT / "legacy" / "js" / "ui" / "screens" / "chart-of-accounts.js").read_text(encoding="utf-8")
    dashboard = (ROOT / "legacy" / "js" / "ui" / "screens" / "dashboard.js").read_text(encoding="utf-8")
    assert "account-tree-toggle factory-icon-action" in coa
    assert 'aria-label="' in dashboard
    assert ".factory-small-action{min-height:38px" in CSS
    assert ".factory-trial-balance table.l tfoot{display:none}" in CSS


def test_filter_clear_buttons_share_period_button_contract_and_all_screens_use_shared_clear_action():
    timeline = (ROOT / "legacy" / "js" / "ui" / "screens" / "timeline.js").read_text(encoding="utf-8")
    app = (ROOT / "legacy" / "js" / "app.js").read_text(encoding="utf-8")
    assert "fbar(key," in timeline
    assert 'const clearButton=\'<button type="button" class="g filter-clear"' in app
    assert "function clearFactoryFilters(k)" in app
    assert "const actions=exportButton+clearButton+dateToggle+periods;" in app
    assert '[["y","السنة"],["m","الشهر"],["w","الأسبوع"],["d","اليوم"]]' in app
    filter_actions = re.search(r"\.filter-card \.filter-actions\{([^}]*)\}", CSS)
    assert filter_actions
    assert "direction:ltr" in filter_actions.group(1)
    assert "flex-direction:row" in filter_actions.group(1)
    assert "justify-content:flex-start" in filter_actions.group(1)
    assert ".filter-card .filter-controls>.filter-actions{flex:0 1 auto;max-width:100%;margin-inline-start:0}" in CSS
    assert "'+actions+clearButton</div>" not in app
    assert ".filter-card .filter-actions .filter-clear" in CSS
    assert ".home-period-card .home-period-actions .filter-clear" in CSS
    assert "min-height:38px;height:38px" in CSS


def test_brand_palette_choices_are_persisted_and_accessible_in_light_and_dark_modes():
    app = (ROOT / "legacy" / "js" / "app.js").read_text(encoding="utf-8")
    settings = (ROOT / "legacy" / "js" / "ui" / "screens" / "settings.js").read_text(encoding="utf-8")
    assert 'PRF={theme:"",accent:"blue",lang:"ar"}' in app
    assert "function setFactoryAccent(accent)" in app
    for accent in ("blue", "green", "purple", "teal", "orange", "rose"):
        assert f'data-accent="{accent}"' in CSS or accent == "blue"
        assert f'["{accent}"' in settings
    assert "data-factory-accent" in settings
    assert ':root[data-theme="dark"][data-accent="purple"]' in CSS



def test_preview_filter_grid_recent_activity_mobile_rows_and_sidebar_are_palette_independent():
    assert '#m .filter-card .filter-controls{\n  display:flex!important;flex-wrap:wrap!important' in CSS
    assert '#m .mf-home-recent .factory-table-scroll>table.l>tbody>tr{\n    display:grid!important' in CSS
    assert 'content:attr(data-label)' in CSS
    assert '#m .filter-card .filter-value-field' in CSS
    assert 'min-height:66px' in CSS
    assert '#m .mf-home-recent .dash-table th:nth-child(1)' in CSS
    assert ':root[data-accent="white"]' in CSS
    assert ':root[data-accent="green"]{--pr-fill:#15803d;--on-pr:#fff}' in CSS
    assert ':root[data-theme="dark"][data-accent="purple"]{--pr-fill:#6b33c3;--on-pr:#fff}' in CSS
    assert '@media(prefers-color-scheme:dark)' in CSS
    assert ':root:not([data-theme="light"])[data-accent]{' in CSS
    assert '#sb a.on{' in CSS
    app = (ROOT / "legacy" / "js" / "app.js").read_text(encoding="utf-8")
    assert 'settings:"var(--chart-1)"' in app
    assert 'white:"الأبيض"' in app
    settings = (ROOT / "legacy" / "js" / "ui" / "screens" / "settings.js").read_text(encoding="utf-8")
    assert '["white","أبيض","#ffffff"]' in settings


def test_legacy_form_action_rows_are_normalized_to_save_then_back():
    enhancements = (ROOT / "legacy" / "js" / "ui" / "enhancements.js").read_text(encoding="utf-8")
    assert "function factoryNormalizeFormActions(root)" in enhancements
    assert 'row.classList.add("fpage-actions")' in enhancements
    assert 'row.prepend(save,back);' in enhancements
    assert 'factoryNormalizeFormActions(root)' in enhancements
    assert "button.disabled=true" in enhancements
    assert "المعاينة للقراءة فقط" in enhancements

def test_workspace_tabs_keep_natural_size_and_save_actions_receive_a_shared_icon():
    enhancements = (ROOT / "legacy" / "js" / "ui" / "enhancements.js").read_text(encoding="utf-8")
    assert "#tabs .tb{flex:0 0 auto;width:auto" in CSS
    assert "#tabs .tb-group:only-child .tb{flex:0 0 auto" in CSS
    assert 'root.querySelectorAll(".fpage button[onclick]")' in enhancements
    assert 'icon.innerHTML=ico("save")' in enhancements
    assert ".factory-save-icon svg" in CSS


def test_custom_accent_is_persisted_and_applies_contrast_aware_design_tokens():
    app = (ROOT / "legacy" / "js" / "app.js").read_text(encoding="utf-8")
    settings = (ROOT / "legacy" / "js" / "ui" / "screens" / "settings.js").read_text(encoding="utf-8")
    assert "function setFactoryCustomAccent(color)" in app
    assert 'PRF.customAccent=value;PRF.accent="custom";savePref();applyPref()' in app
    assert '["custom","لون مخصص",customColor]' in settings
    assert 'type="color"' in settings
    assert "--pr-fill" in app and "--on-pr" in app


def test_row_action_glyphs_are_replaced_with_accessible_svg_icons():
    enhancements = (ROOT / "legacy" / "js" / "ui" / "enhancements.js").read_text(encoding="utf-8")
    assert "function factoryEnhanceRowActionIcons(root)" in enhancements
    assert 'root.querySelectorAll(".factory-icon-action,.factory-row-action,.factory-row-actions button")' in enhancements
    assert "button.innerHTML=svg(name)" in enhancements
    assert 'button.classList.add("factory-icon-action")' in enhancements
    assert "factoryEnhanceRowActionIcons(root)" in enhancements


def test_nested_modal_back_uses_the_existing_tab_history_to_restore_parent():
    dialogs = (ROOT / "legacy" / "js" / "ui" / "dialogs.js").read_text(encoding="utf-8")
    app = (ROOT / "legacy" / "js" / "app.js").read_text(encoding="utf-8")
    assert 'const t=newTab("page",0,title)' in dialogs
    assert "hs=hs.slice(0,hi+1)" in app and "hs.push(t.id)" in app
    start = app.index("function closeTab(")
    close = app[start:app.index("\nfunction tryClose", start)]
    assert "const id=[...hs].reverse().find(x=>TB.some(y=>y.id===x))" in close
    assert 'if(CUR&&CUR.kind==="page"){closeTab(CUR,1);return true}' in app


def test_custom_accent_foreground_contrast_is_used_by_active_controls_and_table_headers():
    assert "color:var(--on-pr,#fff)" in CSS
    tables = (ROOT / "legacy" / "css" / "tables.css").read_text(encoding="utf-8")
    assert "color: var(--on-pr,#fff) !important" in tables
    assert "color:var(--on-pr,#fff)!important" in tables


def test_cash_movements_include_nested_cash_subaccounts():
    source = (ROOT / "legacy" / "js" / "ui" / "screens" / "bank.js").read_text(encoding="utf-8")
    assert "const cashChildren=id=>childrenByParent.get(String(id))||[]" in source
    assert "cashDescendants(a.id).forEach(child=>cashIds.add(String(child.id)))" in source
    assert "cashDescendants(root.id).forEach(child=>selectedIds.add(String(child.id)))" in source
    assert "ledgerDate(l)>=from" in source
    assert "data-column-default-hidden=\"true\">مصدر الحركة" in source


def test_historical_manager_journal_details_resolve_the_actual_ledger_source():
    app = (ROOT / "legacy" / "js" / "app.js").read_text(encoding="utf-8")
    ref_view = app.split("function refView(id,src){", 1)[1].split("\n}", 1)[0]
    assert "entry?.src" in ref_view
    assert "entrySource" in ref_view
    assert "l.src===entrySource" in ref_view
    assert "لا توجد سطور دفتر أستاذ مرتبطة" in ref_view
    journal = (ROOT / "legacy" / "js" / "ui" / "screens" / "journal.js").read_text(encoding="utf-8")
    assert 'const ledgerFor=j=>(S.L||[]).filter(l=>(j.id?String(l.rid)===String(j.id):l.ref===j.no)&&l.src===(j.src||"je"))' in journal
    timeline = (ROOT / "legacy" / "js" / "ui" / "screens" / "timeline.js").read_text(encoding="utf-8")
    assert 'sourceRow?.src||"je"' in timeline


def test_home_recent_journal_amounts_follow_the_entry_source():
    home = (ROOT / "legacy" / "js" / "ui" / "screens" / "home.js").read_text(encoding="utf-8")
    assert 'l.src===(x.src||"je")' in home


def test_manager_import_vouchers_use_their_imported_ledger_rows():
    app = (ROOT / "legacy" / "js" / "app.js").read_text(encoding="utf-8")
    helper = app.split("function voucherLedgerRows(", 1)[1].split("\n}", 1)[0]
    assert 'v.manager_read_only&&l.src==="manager_import"' in helper
    vouchers = (ROOT / "legacy" / "js" / "ui" / "screens" / "vouchers.js").read_text(encoding="utf-8")
    assert "refView('+v.id+'," in vouchers
    assert 'jsArg("vch")' in vouchers


def test_table_tools_and_first_header_cell_share_the_same_sticky_offset():
    enhancer = (ROOT / "legacy" / "js" / "ui" / "enhancements.js").read_text(encoding="utf-8")
    assert "t.createTHead()" in enhancer
    assert "host.insertBefore(bar,t)" in enhancer
    assert "scroll.parentNode.insertBefore(chooser,scroll.nextSibling)" in enhancer
    assert 'headers.filter(x=>x.dataset.columnDefaultHidden!=="true")' in enhancer
    css = CSS
    assert ".factory-table-scroll .factory-table-tools" in css
    assert "top:46px!important" in css
    assert "--factory-table-summary-height:46px" in css
    assert "--factory-table-summary-height:48px" in css


def test_optional_columns_are_available_without_changing_existing_defaults():
    screens = ROOT / "legacy" / "js" / "ui" / "screens"
    expected = {
        "parties.js": "المحافظة",
        "bank.js": "مصدر الحركة",
        "journal.js": "مصدر القيد",
        "timeline.js": "مصدر الحركة",
        "vouchers.js": "رقم القيد",
        "stock.js": "كود الصنف",
        "production.js": "تاريخ الاستحقاق",
    }
    for filename, label in expected.items():
        source = (screens / filename).read_text(encoding="utf-8")
        assert 'data-column-default-hidden="true"' in source
        assert label in source


def test_form_controls_match_fc_input_and_settings_icon_inherits_sidebar_color():
    assert "#m .fpage .fc>.fc-input" in CSS
    assert "#m .filter-card .filter-value-field>input" in CSS
    assert "height:38px!important" in CSS
    assert "height:40px!important" in CSS
    assert "#sb a .nav-ico{color:inherit!important" in CSS


def test_dashboard_chart_labels_scale_with_card_width():
    dashboard_css = (ROOT / "legacy" / "css" / "screens" / "dashboard.css").read_text(encoding="utf-8")
    assert ".dash-card{container-type:inline-size}" in dashboard_css
    assert "3cqw" in dashboard_css and "2.6cqw" in dashboard_css


def test_home_customer_kpi_type_matches_dashboard_kpi_scale():
    css = CSS
    assert "#m .mf-home-card strong" in css
    assert "font-size:14px" in css
    assert "font-size:22px" in css
    assert "font-size:17px" in css
    assert "#m .mf-home-label" in css


def test_quick_period_controls_cycle_months_and_seven_day_weeks():
    app = (ROOT / "legacy" / "js" / "app.js").read_text(encoding="utf-8")
    home = (ROOT / "legacy" / "js" / "ui" / "screens" / "home.js").read_text(encoding="utf-8")
    dashboard = (ROOT / "legacy" / "js" / "ui" / "screens" / "dashboard.js").read_text(encoding="utf-8")
    reports = (ROOT / "legacy" / "js" / "ui" / "screens" / "reports.js").read_text(encoding="utf-8")
    assert "function calculateFactoryPeriodRange(k,offset=0,base=new Date())" in app
    assert "const rng=(k,offset=0)=>calculateFactoryPeriodRange(k,offset);" in app
    assert "window.factoryPeriodRange=(k,offset=0)=>rng(k,offset);" in app
    assert "function factoryCyclePeriod(scope,k)" in app
    assert 'factoryCyclePeriod("home",k)' in app
    assert 'factoryCyclePeriod("shared",k)' not in app
    assert 'factoryCyclePeriod("filter:"+k,x)' in app
    assert 'factoryCyclePeriod("timeline",k)' in app
    assert 'factoryCyclePeriod("reports",k)' in app
    assert '["m","الشهر"]' in app
    assert '"الشهر": "Month"' in app
    assert ">الشهر</button>" in home
    assert "{ id: 'month', ar: 'الشهر', en: 'Month' }" in dashboard
    assert "function presetRange(id,offset=0)" in dashboard
    assert "window.factoryPeriodRange(key, offset)" in dashboard
    assert 'window.factoryPeriodOffset("dashboard",key)' in dashboard
    assert 'fbar("reports",[["from","date"' in reports
    assert 'factoryCyclePeriod("filter:"+k,x)' in app


def test_hidden_table_columns_hide_header_and_body_cells():
    enhancer = (ROOT / "legacy" / "js" / "ui" / "enhancements.js").read_text(encoding="utf-8")
    assert "const all=[...t.rows]" in enhancer
    assert "c.hidden=hidden" in enhancer
    assert 'c.setAttribute("aria-hidden","true")' in enhancer
    assert "table.l th[hidden],table.l td[hidden]{display:none!important}" in CSS


def test_top_navigation_chevrons_follow_rtl_history_direction():
    assert 'onclick="bkw(-1)"' in INDEX
    assert 'onclick="bkw(1)"' in INDEX
    assert '<path d="m9 18 6-6-6-6"/></svg></button>' in INDEX
    assert '<path d="m15 18-6-6 6-6"/></svg></button>' in INDEX

def test_week_quick_filter_uses_the_short_label_everywhere():
    app = (ROOT / "legacy" / "js" / "app.js").read_text(encoding="utf-8")
    home = (ROOT / "legacy" / "js" / "ui" / "screens" / "home.js").read_text(encoding="utf-8")
    dashboard = (ROOT / "legacy" / "js" / "ui" / "screens" / "dashboard.js").read_text(encoding="utf-8")
    assert '["w","الأسبوع"]' in app
    assert 'week:' in home and 'الأسبوع' in home
    assert "ar: 'الأسبوع'" in dashboard
    assert "هذا الأسبوع" not in app + home + dashboard


def test_shared_screen_foundation_reads_the_design_tokens():
    css = (ROOT / "legacy" / "css" / "msfactory-rebuild.css").read_text(encoding="utf-8")
    assert "body{font-size:var(--fs-md);line-height:var(--lh-base)}" in css
    assert "padding:var(--card-pad);border-radius:var(--card-radius)" in css
    assert "#cn main,#m{padding:22px 15px 30px}" in css


def test_reference_active_navigation_uses_a_soft_brand_surface_and_filled_controls_keep_contrast():
    """Navigation follows the reference light-blue active state; primary actions remain filled."""
    assert "--pr-fill:#1565c0" in TOKENS
    assert "--pr-fill:#1c5fa8" in TOKENS
    assert "--on-pr:#ffffff" in TOKENS

    def rule(pattern, source=CSS):
        match = re.search(pattern, source)
        assert match, f"Missing filled-control rule: {pattern}"
        return match.group(1)

    def assert_fill_and_text(block):
        assert "background:var(--pr-fill" in block
        assert "color:var(--on-pr" in block
        assert (
            "border-color:var(--pr-fill" in block
            or "border:1px solid var(--pr-fill" in block
        )

    active_nav = rule(r"#sb a\.on\{([^}]*)\}")
    assert "background:var(--brand-soft)" in active_nav
    assert "border-color:var(--info-bd)" in active_nav
    assert "color:var(--brand-ink)" in active_nav
    assert "box-shadow:none" in active_nav
    assert CSS.count("#sb a.on{") == 1, "sidebar active state must have one authoritative rule"
    assert_fill_and_text(
        rule(r"(?m)^button\{(?=[^}]*background:var\(--pr-fill\))([^}]*)\}")
    )
    new_rules = re.findall(r"button\.new\{([^}]*)\}", CSS)
    assert len(new_rules) == 2
    for block in new_rules:
        assert_fill_and_text(block)
    assert_fill_and_text(rule(r"\.tabs button\.on\{([^}]*)\}"))
    assert_fill_and_text(
        rule(
            r'\.factory-screen-tabs \[role="tab"\]\.is-active,[^{]*\{([^}]*)\}'
        )
    )
    assert_fill_and_text(
        rule(r"\.dash-period-chip\.is-on\{([^}]*)\}", DASH_CSS)
    )


def test_remaining_screen_families_use_the_shared_tokenized_foundation():
    css = CSS
    for selector in (
        ".factory-stock-filter-main",
        ".factory-stock-filter-extra",
        ".factory-stock-table-card",
        ".factory-statements-grid",
        ".statement-note",
        ".ai-card",
        ".ai-prompts",
        ".ai-partner-lookup",
        ".ai-ask",
        ".ai-answer",
    ):
        assert selector in css, f"Missing shared screen styling: {selector}"
    assert "background:var(--card)" in css
    assert "border-radius:var(--card-radius)" in css
    assert "gap:var(--sp-4)" in css
    assert "font-size:var(--fs-sm)" in css
    assert "background:var(--cd)" not in css


def test_filter_order_print_overflow_and_desktop_settings_compaction():
    css = (ROOT / "legacy" / "css" / "msfactory-rebuild.css").read_text(encoding="utf-8")
    # Filter toolbars share the summary-period action group's physical alignment.
    filter_actions = re.search(r"\.filter-card \.filter-actions\{([^}]*)\}", css)
    assert filter_actions
    assert "direction:ltr" in filter_actions.group(1)
    assert "flex-direction:row" in filter_actions.group(1)
    assert "justify-content:flex-start" in filter_actions.group(1)
    assert "flex-direction:row-reverse" not in css
    assert "direction:ltr}" in css
    assert "#app,#cn,main,#m,#tabs,#top{height:auto!important" in css
    assert ".factory-settings-groups{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:16px;align-items:start;align-content:start;direction:rtl}" in css
    assert "border-radius:14px;background:var(--card);box-shadow:var(--shadow-sm)" in css
    assert "color:var(--icon-color,var(--brand-ink))" in css


def test_issued_invoice_edit_is_not_issued_twice_by_write_bridge():
    bridge = (ROOT / "legacy" / "js" / "write-bridge.js").read_text(encoding="utf-8")
    assert "const isUpdate = existingIds.has(String(doc.id));" in bridge
    assert "return isUpdate ? saved : json(" in bridge
    assert "InvoiceService.update re-posts an already-issued invoice" in bridge


def test_settings_groups_use_a_shared_grid_not_a_column_flow():
    settings = (ROOT / "legacy" / "js" / "ui" / "screens" / "settings.js").read_text(encoding="utf-8")
    assert "function factoryRenderSettingsScreen()" in settings
    assert ".factory-settings-groups{" in CSS
    # A column flow let short cards rise beside tall ones, so each row ended on
    # a different line. One grid keeps every row aligned.
    assert "columns:4 250px;" not in CSS
    group_rule = CSS.split(".factory-settings-group{")[1].split("}")[0]
    assert "display:inline-block;" not in group_rule
    assert "break-inside:avoid;" not in group_rule
    assert "@media(max-width:520px)" in CSS
    assert "grid-template-columns:repeat(2,minmax(0,1fr))" in CSS


def test_invoice_actions_match_shared_stock_and_production_icon_contract():
    docs = (ROOT / "legacy" / "js" / "ui" / "screens" / "documents.js").read_text(encoding="utf-8")
    assert '<td class="factory-action-column"><span class="factory-row-actions">' in docs
    assert docs.count('<svg viewBox="0 0 24 24" aria-hidden="true">') >= 5
    for title in ("إنشاء مرتجع", "عرض وطباعة PDF", "طباعة ملصق الصنف", "تعديل", "حذف"):
        assert title in docs
    assert "factory-icon-action" in docs


def test_every_entry_page_can_be_installed_as_an_app():
    """Chrome refused installation because an unauthenticated visit never sees index.html.

    auth-bootstrap.js replaces the URL with auth.html, and that page shipped no
    manifest link and no service worker, so Chrome judged the page the user was
    actually looking at to be non-installable. Every page a user can land on
    must therefore carry the manifest and register the worker itself.
    """
    for page in (INDEX, AUTH, CHANGE):
        assert 'rel="manifest"' in page
        assert "navigator.serviceWorker.register('./sw.js')" in page
    # start_url must not point at a document that redirects to a directory.
    assert '"start_url": "./"' in MANIFEST
    assert '"start_url": "./index.html"' not in MANIFEST

def test_production_screen_applies_the_selected_warehouse_filter():
    production = (ROOT / "legacy" / "js" / "ui" / "screens" / "production.js").read_text(encoding="utf-8")
    assert '["wh","sel","المخزن"' in production
    assert '(!fv(key,"wh")||String(o.wh)===String(fv(key,"wh")))' in production
    assert '...(S.wh||[]).filter(w=>!w.isGroup).map(w=>[String(w.id),whName(w.id)+(w.active===false?" (غير نشط)":"")])' in production

def test_item_catalog_restores_the_saved_default_warehouse():
    read_bridge = (ROOT / "legacy" / "js" / "read-bridge.js").read_text(encoding="utf-8")
    assert "wh: row.default_warehouse_id ?? 0" in read_bridge



def test_clear_filter_button_uses_light_and_dark_pink_tokens():
    css = (ROOT / "legacy/css/msfactory-rebuild.css").read_text(encoding="utf-8")
    assert "--filter-clear-bg:#fce7f3" in css
    assert '--filter-clear-bg:#4a2036' in css
    assert ".filter-card .filter-actions .filter-clear{background:var(--filter-clear-bg" in css
    legacy = (ROOT / "legacy/css/style.css").read_text(encoding="utf-8")
    assert ".filter-card .filter-actions .filter-clear{background:#fce8e6" not in legacy



def test_dashboard_clear_filter_action_uses_theme_tokens():
    css = (ROOT / "legacy/css/msfactory-rebuild.css").read_text(encoding="utf-8")
    assert ".home-period-actions .filter-clear{background:var(--filter-clear-bg);color:var(--filter-clear-text);border:1px solid var(--filter-clear-border)}" in css
