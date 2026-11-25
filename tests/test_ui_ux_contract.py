"""Regression checks for the shipped MS-Factory screen and dialog experience.

The frontend is a no-build ES module assembled at runtime, so these checks
protect the navigation and accessibility contracts that are otherwise easy
to regress without a visible build error.
"""
from __future__ import annotations

from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
LEGACY_JS = (ROOT / "legacy" / "js" / "app.js").read_text(encoding="utf-8")
LEGACY_CSS = (ROOT / "legacy" / "css" / "style.css").read_text(encoding="utf-8")
PREVIEW_UI_CSS = (ROOT / "legacy" / "css" / "preview-ui.css").read_text(encoding="utf-8")
LEGACY_TABLES_CSS = (ROOT / "legacy" / "css" / "tables.css").read_text(encoding="utf-8")
LEGACY_DASHBOARD_CSS = (ROOT / "legacy" / "css" / "dashboard.css").read_text(encoding="utf-8")
APP_CSS = (ROOT / "legacy" / "css" / "app.css").read_text(encoding="utf-8")
LEGACY_DASHBOARD_JS = (ROOT / "legacy" / "js" / "dashboard.js").read_text(encoding="utf-8")


def test_legacy_workspace_tabs_are_keyboard_operable() -> None:
    assert 'class="tb ${active?"on":""}" aria-pressed="${active}"' in LEGACY_JS
    assert 'class="tb-close" aria-label="إغلاق تبويب' in LEGACY_JS
    assert 'class="tb-group"' in LEGACY_JS
    assert "#tabs .tb-group" in LEGACY_CSS
    assert "#tabs .tb:focus-visible" in LEGACY_CSS


def test_legacy_sidebar_links_are_real_keyboard_links() -> None:
    assert 'href="#" class="${t[0]==cs?"on":""}' in LEGACY_JS
    assert 'aria-current="page"' in LEGACY_JS
    assert 'if(e)e.preventDefault();go(sid);' in LEGACY_JS
    assert "sb.inert=true" in LEGACY_JS
    assert "sb.inert=false" in LEGACY_JS
    assert 'e.key==="Escape"&&isMobile()' in LEGACY_JS


def test_legacy_unsaved_change_confirmation_is_accessible() -> None:
    assert 'role="dialog" aria-modal="true" aria-labelledby="cfm-title"' in LEGACY_JS
    assert 'e.key==="Escape"' in LEGACY_JS
    assert 'd.querySelector("#cf2").focus' in LEGACY_JS
    assert 'document.body.style.overflow="hidden"' in LEGACY_JS


def test_legacy_menu_screens_have_registered_renderers() -> None:
    menu = LEGACY_JS[LEGACY_JS.index("const T=") : LEGACY_JS.index("const N=")]
    registry = LEGACY_JS[LEGACY_JS.index("const SCR=") : LEGACY_JS.index("function newTab(")]
    screens = ("home", "bank", "rc", "py", "cust", "supp", "sale", "sret", "pur", "pret",
               "stock", "prod", "coa", "je", "tl", "emp", "rep", "statements", "ai", "set")
    for screen in screens:
        assert f'["{screen}"' in menu, f"legacy menu entry {screen} is missing"
        assert f"{screen}:" in registry, f"legacy renderer {screen} is missing"


def test_legacy_browser_smoke_uses_username_and_covers_ai() -> None:
    smoke = (ROOT / "scripts" / "check_legacy.py").read_text(encoding="utf-8")
    assert 'os.environ["MSFACTORY_DEMO_USERNAME"]' in smoke
    assert 'page.fill("#auth-username", USERNAME)' in smoke
    assert '("ai", "المساعد الذكي")' in smoke


def test_legacy_tab_renderer_does_not_join_the_joined_html_string() -> None:
    draw_tabs_start = LEGACY_JS.index("function drawTabs()")
    draw_tabs_end = LEGACY_JS.index("function bkw(", draw_tabs_start)
    draw_tabs = LEGACY_JS[draw_tabs_start:draw_tabs_end]
    assert '$g("#tabs").innerHTML=TB.map(t=>{' in draw_tabs
    assert '}).join("")' in draw_tabs
    assert 'U(TB,t=>' not in draw_tabs


def test_table_headers_use_the_program_brand_color() -> None:
    assert "table th{background:var(--pr);color:#fff}" in LEGACY_CSS
    assert "background: var(--pr) !important;" in LEGACY_TABLES_CSS
    assert ".factory-voucher-split th" in LEGACY_TABLES_CSS


def test_selected_filter_controls_use_the_program_brand_color() -> None:
    assert 'button.g.on,button.g[aria-pressed="true"]' in LEGACY_CSS
    assert '.filter-card button[aria-pressed="true"]' in LEGACY_CSS


def test_date_inputs_do_not_use_blue_focus_glow_and_home_period_requires_apply() -> None:
    assert 'box-shadow:none!important' in LEGACY_CSS
    assert 'home-period-apply' in LEGACY_JS
    assert 'el.hasAttribute("data-home-period-field")' not in LEGACY_JS[LEGACY_JS.index('document.addEventListener("focusout",event=>'):LEGACY_JS.index('function vHome()')]


def test_legacy_date_filters_allow_native_keyboard_entry_and_explicit_apply() -> None:
    assert 'inputMode=ty==="text"?' in LEGACY_JS
    assert 'inputmode="none"' not in LEGACY_JS
    assert 'filter-date-apply' in LEGACY_JS
    focusout_start = LEGACY_JS.index('document.addEventListener("focusout",event=>')
    focusout_end = LEGACY_JS.index('document.addEventListener("keydown",event=>', focusout_start)
    assert 'commitFilterDateGroup(key);' not in LEGACY_JS[focusout_start:focusout_end]
    assert 'button.filter-quick-period.on' in LEGACY_CSS
    assert 'main button.g.on' in LEGACY_TABLES_CSS


def test_legacy_quick_period_button_tracks_the_selected_filter() -> None:
    assert 'FL[k]._quickPeriod===x[0]?' in LEGACY_JS
    assert 'aria-pressed="true"' in LEGACY_JS


def test_open_date_filter_controls_are_visibly_active() -> None:
    assert '.home-period-card.is-open .home-period-toggle' in LEGACY_TABLES_CSS
    assert '.filter-date-toggle[aria-expanded="true"]' in LEGACY_TABLES_CSS



def test_legacy_first_column_headers_override_sticky_preview_styles() -> None:
    assert "table.l > thead > tr > th:first-child" in LEGACY_TABLES_CSS
    assert "th.factory-col-name:first-child" in LEGACY_TABLES_CSS
    assert "background-color: var(--pr) !important;" in LEGACY_TABLES_CSS


def test_date_filter_panels_open_on_demand_and_stay_open_within_the_session() -> None:
    """Opening is the user's action; the choice is not restored after a reload."""
    assert "FILTER_DATE_UI_KEY" not in LEGACY_JS
    assert 'persistFilterDateUi(key,open);' in LEGACY_JS
    assert "function dismissDatePanels" not in LEGACY_JS
    assert 'document.addEventListener("pointerdown",dismissDatePanels)' not in LEGACY_JS
    start = LEGACY_JS.index("function commitFilterDateGroup(key)")
    end = LEGACY_JS.index('document.addEventListener("input",event=>', start)
    assert '_dateOpen=false' not in LEGACY_JS[start:end]


def test_dashboard_date_range_requires_explicit_apply() -> None:
    assert "data-period-apply" in (ROOT / "legacy" / "js" / "dashboard.js").read_text(encoding="utf-8")
    dashboard = (ROOT / "legacy" / "js" / "dashboard.js").read_text(encoding="utf-8")
    assert "setPeriod({" in dashboard
    assert "data-period-apply" in dashboard
    assert "root.addEventListener('change'" not in dashboard[dashboard.index("function wirePeriodBar()"):dashboard.index("function setPeriod(next)")]


def test_date_boxes_show_one_day_first_date_and_no_duplicate_text() -> None:
    """A native date box is painted by the browser in the phone's locale.

    The app re-renders the value as dd/mm/yyyy on top, which is only safe if the
    native text is hidden and the layer wraps the input alone. An earlier version
    stretched the layer over the whole label and printed the date twice, on top
    of the caption; these assertions are what that regression broke.
    """
    assert "function factorySyncDateBoxes(" in LEGACY_JS
    assert "factory-date-display" in LEGACY_JS
    # The native text must be invisible, otherwise two dates are drawn.
    assert ".factory-date-native{" in LEGACY_CSS
    native = LEGACY_CSS.split(".factory-date-native{")[1].split("}")[0]
    assert "color:transparent!important" in native
    # The layer must not swallow taps: the picker still has to open.
    layer = LEGACY_CSS.split(".factory-date-display{")[1].split("}")[0]
    assert "pointer-events:none" in layer
    # And it must be inserted around the input, never around the whole label.
    sync = LEGACY_JS.split("function factorySyncDateBoxes(")[1].split("\n}")[0]
    assert 'document.createElement("span")' in sync
    assert "box.appendChild(el)" in sync


def test_selects_are_typed_into_in_place_not_a_second_box_above_them() -> None:
    """One field per select that filters its own options, plus no duplicate box."""
    assert "factoryInstallSelectSearch" not in LEGACY_JS
    assert "اكتب هنا لتصفية القائمة" not in LEGACY_JS
    assert "factory-select-search-control" not in LEGACY_JS
    assert ".factory-select-search-control" not in LEGACY_CSS
    assert ".filter-card>.filter-controls>.filter-actions{grid-column:1/-1}" in LEGACY_CSS


def test_combobox_keeps_the_native_select_for_existing_callers() -> None:
    """Callers read and assign select.value; the enhancement must not break that."""
    assert "function factoryEnhanceCombos(root)" in LEGACY_JS
    assert 'select.classList.add("fc-native")' in LEGACY_JS
    assert ".fc>.fc-native{" in LEGACY_CSS
    assert "factoryEnhanceCombos(root);" in LEGACY_JS


def test_form_controls_cannot_overflow_their_cell() -> None:
    """min-width:auto on a grid child lets a long value push the control off-screen."""
    assert ".row>*,.filter-card .filter-controls>*{min-width:0}" in LEGACY_CSS
    assert "input,select,textarea{font-size:15px;width:100%;max-width:100%;min-width:0" in LEGACY_CSS



def test_shared_form_geometry_matches_pages_dialogs_and_phone_controls() -> None:
    """Every screen and modal uses the same field sizing without replacing its grid."""
    for selector in (
        "#cn main .fpage .row > input",
        "#cn main .fpage .row > select",
        "dialog.ms-dialog .fpage .row > input",
        "dialog.ms-dialog .fpage .row > select",
        ".fpage .field-grid .field-pair > input",
        ".fpage .fc > .fc-input",
    ):
        assert selector in LEGACY_TABLES_CSS
    assert "height: 42px;" in LEGACY_TABLES_CSS
    assert "height: 46px;" in LEGACY_TABLES_CSS
    assert "min-height: 44px;" in LEGACY_TABLES_CSS
    assert "dialog.ms-dialog > div" in LEGACY_TABLES_CSS





def test_excel_import_actions_stack_without_overflow_on_narrow_screens() -> None:
    assert ".fpage:has(#imt) .row:has(> button:nth-of-type(2))" in LEGACY_TABLES_CSS
    assert "grid-template-columns: 1fr;" in LEGACY_TABLES_CSS
    assert "justify-self: stretch;" in LEGACY_TABLES_CSS
    assert "body.factory-preview-viewport .fpage:has(#imt)" in LEGACY_TABLES_CSS


def test_quick_range_filter_actions_use_a_full_width_button_row() -> None:
    assert ".filter-card:has(.filter-quick-period)>.filter-controls>.filter-actions {" in LEGACY_TABLES_CSS
    assert "grid-column: 1 / -1 !important;" in LEGACY_TABLES_CSS
    assert "display: flex !important;" in LEGACY_TABLES_CSS
    assert "flex: 0 0 auto;" in LEGACY_TABLES_CSS


def test_production_material_search_controls_keep_normal_field_height() -> None:
    assert ".production-material-entry .fc-input" in LEGACY_TABLES_CSS
    assert ".production-material-entry .factory-search-select > input" in LEGACY_TABLES_CSS
    assert "flex: 0 0 42px !important;" in LEGACY_TABLES_CSS
    assert "flex-basis: 46px !important;" in LEGACY_TABLES_CSS
    assert "body.factory-preview-viewport #cn main .fpage .production-material-entry .fc-input" in LEGACY_TABLES_CSS


def test_tablet_header_does_not_reserve_columns_for_hidden_controls() -> None:
    assert "@media (min-width: 701px) and (max-width: 860px)" in LEGACY_TABLES_CSS
    assert 'grid-template-areas: "menu title net who accent theme"' in LEGACY_TABLES_CSS
    assert "#top #factory-theme-open { grid-area: accent; }" in LEGACY_TABLES_CSS


def test_mobile_preview_uses_real_phone_control_dimensions() -> None:
    assert "body.factory-preview-viewport #cn main .fpage .row > input" in LEGACY_TABLES_CSS
    assert "body.factory-preview-viewport #cn main .fpage .fc > .fc-input" in LEGACY_TABLES_CSS
    assert "body.factory-preview-viewport #cn main .fpage .row > button" in LEGACY_TABLES_CSS


def test_shared_unstyled_components_have_consistent_presentation() -> None:
    for selector in (".table-wrap {", ".notice,", ".statement-note {", ".check {"):
        assert selector in LEGACY_TABLES_CSS
    assert 'class="muted"' not in LEGACY_JS


def test_dashboard_filter_selected_state_uses_program_color() -> None:
    assert ".dash-period-bar .dash-period-chip.is-on" in LEGACY_DASHBOARD_CSS



def test_applying_home_period_preserves_the_user_selected_open_state() -> None:
    start = LEGACY_JS.index("function commitHomePeriod(card)")
    end = LEGACY_JS.index('document.addEventListener("input"', start)
    commit = LEGACY_JS[start:end]
    assert "HOME_PERIOD_OPEN=false" not in commit
    assert "closeHomePeriod(card)" not in commit
    assert "Keep the panel in the exact state selected by the user" in commit



LEGACY_AUTH_HTML = (ROOT / "legacy" / "auth.html").read_text(encoding="utf-8")
LEGACY_AUTH_JS = (ROOT / "legacy" / "js" / "auth.js").read_text(encoding="utf-8")
LEGACY_DATABASE_FIRST = (ROOT / "legacy" / "js" / "database-first.js").read_text(encoding="utf-8")
LEGACY_SUPABASE_JS = (ROOT / "legacy" / "js" / "supabase.js").read_text(encoding="utf-8")
LEGACY_CHANGE_PASSWORD_JS = (ROOT / "legacy" / "js" / "change-password.js").read_text(encoding="utf-8")
PREVIEW_LOGIN_FUNCTION = (ROOT / "supabase" / "functions" / "username-login-preview" / "index.ts").read_text(encoding="utf-8")


def test_login_screen_has_compact_remember_and_password_recovery_actions() -> None:
    assert "<span>تذكرني</span>" in LEGACY_AUTH_HTML
    assert "تذكرني على هذا الجهاز" not in LEGACY_AUTH_HTML
    assert 'id="auth-forgot"' in LEGACY_AUTH_HTML
    assert "نسيت كلمة المرور؟" in LEGACY_AUTH_HTML
    assert "نسيت المرور</button>" not in LEGACY_AUTH_HTML
    assert "auth-recovery-hint" not in LEGACY_AUTH_HTML
    assert "أدخل البريد الإلكتروني المسجل بالحساب عند طلب الاستعادة" not in LEGACY_AUTH_HTML
    assert "width: min(100%, 390px)" in LEGACY_AUTH_HTML
    assert "min-height: 46px" in LEGACY_AUTH_HTML
    assert "width: 100%;\n    min-height: 44px;" not in LEGACY_AUTH_HTML
    assert "auth-options" in LEGACY_AUTH_HTML


def test_preview_login_normalizes_company_relationship_before_returning_context() -> None:
    start = PREVIEW_LOGIN_FUNCTION.index("const activeMemberships")
    end = PREVIEW_LOGIN_FUNCTION.index("const email", start)
    membership_filter = PREVIEW_LOGIN_FUNCTION[start:end]
    assert "Array.isArray(membership.company)" in membership_filter
    assert "membership.company[0]" in membership_filter
    assert "membership.company || null" in membership_filter
    assert "{ ...membership, company }" in membership_filter
    assert "membership.company.is_active" not in membership_filter


def test_login_uses_preview_fast_path_and_caches_verified_context() -> None:
    assert "username-login-preview" in LEGACY_AUTH_JS
    assert "msfactory.preview-auth-context" in LEGACY_AUTH_JS
    assert "edgeFunctionMs" in LEGACY_AUTH_JS
    assert "msfactory.preview-auth-context" in LEGACY_SUPABASE_JS
    assert "ageMs < 120000" in LEGACY_SUPABASE_JS
    assert "Promise.all([" in PREVIEW_LOGIN_FUNCTION
    assert "auth.admin.getUserById" in PREVIEW_LOGIN_FUNCTION
    assert "signInWithPassword" in PREVIEW_LOGIN_FUNCTION


def test_password_recovery_uses_supabase_pkce_and_change_password_page() -> None:
    assert 'id="auth-recovery-dialog"' in LEGACY_AUTH_HTML
    assert 'id="auth-recovery-email"' in LEGACY_AUTH_HTML
    assert "resetPasswordForEmail(email, { redirectTo })" in LEGACY_AUTH_JS
    assert "change-password.html" in LEGACY_AUTH_JS
    assert "PASSWORD_RECOVERY" in LEGACY_CHANGE_PASSWORD_JS
    assert "updateUser({ password })" in LEGACY_CHANGE_PASSWORD_JS


def test_login_boot_loader_uses_short_arabic_message() -> None:
    assert "setBootPhase('جاري التحميل')" in LEGACY_DATABASE_FIRST
    assert "جارٍ تحميل بيانات الشركة..." not in LEGACY_DATABASE_FIRST


def test_recovery_email_validation_uses_whitespace_and_dot_escapes() -> None:
    assert r"/^[^\s@]+@[^\s@]+\.[^\s@]+$/" in LEGACY_AUTH_JS


def test_quick_periods_remain_visible_outside_collapsible_date_fields() -> None:
    start = LEGACY_JS.index("function factoryFbar(k,cfg)")
    end = LEGACY_JS.index("function filterAdvancedToggle", start)
    builder = LEGACY_JS[start:end]
    actions = builder[builder.index("const actions="):builder.index("const advPanel=")]
    assert "periods" in actions
    assert "filter-quick-period" in builder
    assert 'class="filter-date-panel"' in builder


def test_statement_and_timeline_date_ranges_use_the_shared_collapsible_panel() -> None:
    statements = LEGACY_JS[LEGACY_JS.index("function vStatements()"):LEGACY_JS.index("function updateStatements()")]
    timeline = LEGACY_JS[LEGACY_JS.index("function vTl()"):LEGACY_JS.index("function vJe()")]
    for screen in (statements, timeline):
        assert 'class="filter-date-panel"' in screen
        # The toggle also carries the shared button class, so match the token.
        assert 'filter-date-toggle"' in screen
        assert 'data-filter-group=' in screen


def test_period_panels_start_collapsed_and_are_not_restored_from_storage() -> None:
    """The user opens the period panel; a reload must not reopen it for them."""
    assert 'localStorage.getItem("msfactory.home-period-open.v1")' not in LEGACY_JS
    assert 'localStorage.setItem("msfactory.home-period-open.v1"' not in LEGACY_JS
    assert "msfactory.dashboard-period-open.v1" not in LEGACY_DASHBOARD_JS
    assert "let DASH_PERIOD_OPEN = false;" in LEGACY_DASHBOARD_JS
    assert "let HOME_PERIOD_OPEN=false" in LEGACY_JS
    bar = LEGACY_DASHBOARD_JS[
        LEGACY_DASHBOARD_JS.index("function periodBar()"):
        LEGACY_DASHBOARD_JS.index("function wirePeriodBar()")
    ]
    assert bar.index("dash-period-presets") < bar.index("dash-period-fields")
    assert "DASH_PERIOD_OPEN = !fields.hidden" in LEGACY_DASHBOARD_JS


def test_filter_date_panels_do_not_restore_a_saved_open_state() -> None:
    assert "FILTER_DATE_UI_KEY" not in LEGACY_JS
    assert "localStorage.getItem(FILTER_DATE_UI_KEY)" not in LEGACY_JS
    # The toggle still has to work in-session.
    assert "panel.hidden=!open" in LEGACY_JS
    assert "persistFilterDateUi(key,open);" in LEGACY_JS


def test_balance_sheet_hides_zero_cash_and_retained_earnings_lines() -> None:
    """The cash total and retained earnings always rendered, even at zero."""
    start = LEGACY_JS.index("function bsHtml(")
    block = LEGACY_JS[start:LEGACY_JS.index("function vStatements()", start)]
    assert '(Math.abs(cashT)>1e-9||cashActivity)?lr("النقد وما في حكمه"' in block
    assert '(Math.abs(re)>1e-9||incomeExpenseActivity)?lr("الأرباح المحتجزة"' in block
    assert 'factoryHasAccountMovement(a.id,"",to)' in block


def test_summary_detail_keys_use_the_card_heading_not_its_position() -> None:
    """A hidden zero-balance card shifts indices and reopened the wrong card."""
    start = LEGACY_JS.index('root.querySelectorAll(".summary-details")')
    end = LEGACY_JS.index("root.querySelectorAll(\"[data-factory-global-search]\")", start)
    block = LEGACY_JS[start:end]
    assert 'd.closest(".sc")' in block
    assert 'cardEl?.querySelector(".sh b")' in block
    assert 'k="factory-summary-open:"+((CUR&&CUR.sid)||tab)+":"+title;' in block
    # The positional index must not take part in the key any more.
    assert '":"+i+":"' not in block


def test_startup_render_cannot_block_listener_registration() -> None:
    """go("home") used to throw and skip every listener defined later in the file."""
    assert 'try{migrate();applyPref();netUp();go("home");}catch(err)' in LEGACY_JS
    listener = LEGACY_JS.index('document.addEventListener("toggle"')
    bootstrap = LEGACY_JS.index('try{migrate();applyPref();netUp();go("home");}')
    assert bootstrap < listener


def test_financial_statements_hide_zero_balance_accounts() -> None:
    income = LEGACY_JS[LEGACY_JS.index("function isHtml("):LEGACY_JS.index("function hpr(")]
    balance = LEGACY_JS[LEGACY_JS.index("function bsHtml("):LEGACY_JS.index("function vStatements(")]
    assert 'factoryStatementAccountVisible(a,B(a),fr,to)' in income
    assert 'factoryStatementAccountVisible(a,B(a),"",to)' in balance
    assert 'Math.abs(B(a))>.005' not in income+balance
    assert 'U(X_,row)' in income


def test_filter_date_fields_have_a_single_non_overlapping_responsive_layout() -> None:
    assert ".filter-date-panel .filter-date-field" in LEGACY_CSS
    assert "grid-template-columns:minmax(0,1fr)" in LEGACY_CSS
    assert "direction:ltr;text-align:center" in LEGACY_CSS
    assert ".filter-actions{grid-column:1/-1" in LEGACY_CSS


def test_warehouse_tree_uses_nested_rows_without_repeating_parent_names() -> None:
    start = LEGACY_JS.index("function warehouseTreeHtml(parent,level)")
    end = LEGACY_JS.index("function warehouseParentOptions", start)
    renderer = LEGACY_JS[start:end]
    assert 'factoryEsc(w.name||"")' in renderer
    assert "whPath(w.id)" not in renderer
    assert "warehouseTreeHtml(w.id,level+1)" in renderer
    assert 'data-warehouse-level=' in renderer


def test_filter_controls_share_available_horizontal_space_before_wrapping() -> None:
    assert "grid-template-columns:repeat(auto-fit,minmax(min(100%,155px),1fr))!important" in LEGACY_CSS
    assert "body.factory-preview-viewport .filter-card>.filter-controls>.factory-global-search" in LEGACY_CSS
    assert "grid-column:auto!important" in LEGACY_CSS
    assert ".filter-card>.filter-controls>.filter-actions" in LEGACY_CSS
    assert "@media(max-width:420px)" in LEGACY_CSS


def test_boot_branding_is_not_overwritten_by_the_seed_before_hydration() -> None:
    """The loading screen kept showing the placeholder logo and "MS Factory".

    ``nav()`` calls ``cachePublicFactoryBranding()`` on every render, including
    the first one, which runs before the database answers. At that moment ``S``
    is still the seed, so the stored company brand was replaced with the
    placeholder name and an empty logo -- on the boot and sign-in screens,
    which are the two places the brand is most visible.
    """
    start = LEGACY_JS.index("function cachePublicFactoryBranding()")
    block = LEGACY_JS[start : LEGACY_JS.index("function nav()", start)]
    assert "!S?.__hydrated" in block, "the guard must key off the hydration flag"
    assert "previous.logo" in block, "a stored logo must survive the seed write"

    replace = LEGACY_JS[LEGACY_JS.index("window.__factoryReplaceArrays=") : LEGACY_JS.index("const sv=")]
    assert "S.__hydrated=true" in replace, "hydration must set the flag the guard reads"


def test_new_document_and_production_forms_do_not_preselect_choices() -> None:
    """Both screens opened with values already chosen the user never picked.

    A free invoice line defaulted to the first revenue/expense account, and the
    production material picker defaulted to the first item of the warehouse, so
    a line could be posted to an account nobody selected.
    """
    doc_start = LEGACY_JS.index("function docForm(")
    doc_block = LEGACY_JS[doc_start : LEGACY_JS.index("function fillIt()", doc_start)]
    assert '<select id="fa"><option value="">— اختر حساب البند —</option>' in doc_block

    add_f = LEGACY_JS[LEGACY_JS.index("function addF()") : LEGACY_JS.index("async function scanCam()")]
    assert 'if(!a){toast("اختر حساب البند أولًا");return}' in add_f, "a line with no account must be refused"

    fill = LEGACY_JS[LEGACY_JS.index("function fillProductionMaterialItems()") : LEGACY_JS.index("function addProductionMaterial()")]
    assert "'<option value=\"\">— اختر المادة —</option>'" in fill, "the material picker must start empty"

    po_start = LEGACY_JS.index("function poForm(")
    po_block = LEGACY_JS[po_start : LEGACY_JS.index("function applyG()", po_start)]
    assert '<select id="xa"><option value="">— اختر حساب التكلفة —</option>' in po_block
    add_x = LEGACY_JS[LEGACY_JS.index("function addX()") : LEGACY_JS.index("function drawP()")]
    assert 'if(!a){toast("اختر حساب التكلفة أولًا");return}' in add_x
    save_x = LEGACY_JS[LEGACY_JS.index("async function saveX(") : LEGACY_JS.index("async function saveX(")+900]
    assert 'if(!a){toast("اختر حساب التكلفة أولًا");return}' in save_x, "saving must not post to account 0"


def test_combobox_proxies_inherit_the_select_prompt_as_their_hint() -> None:
    """The visible field of every picker was a bare empty box.

    Selects are replaced by a text input for type-to-filter; the proxy carried
    no placeholder, so a picker the user had not touched showed nothing at all.
    """
    start = LEGACY_JS.index("function factoryEnhanceCombos(")
    block = LEGACY_JS[start : start + 3000]
    assert "input.placeholder=(promptOption.textContent||\"\").trim()" in block
    assert 'promptOption.value===""' in block, "only an empty prompt value should become the hint"


def test_sidebar_order_controls_are_clickable_and_keep_the_draft() -> None:
    """Both reorder arrows were dead, and a move would have been lost anyway.

    ``JSON.stringify`` produced double quotes inside an ``onclick="..."``
    attribute, which truncated the handler, so pressing an arrow threw
    "Unexpected end of input" and nothing moved. Re-rendering the form through
    ``sh()`` opened a second tab, so the list doubled and later clicks hit stale
    rows; the list must redraw in place instead.
    """
    rows = LEGACY_JS[LEGACY_JS.index("function sidebarOrderRows(") : LEGACY_JS.index("function sidebarOrderForm(")]
    assert "JSON.stringify(key)" not in rows, "a JSON literal breaks the attribute"
    assert rows.count("factoryAttr(key)") == 2, "both arrows must use the attribute-safe helper"

    move = LEGACY_JS[LEGACY_JS.index("function moveSidebarOrder(") : LEGACY_JS.index("function saveSidebarOrder(closeAfter=true)")]
    assert "sidebarOrderForm(" not in move, "re-rendering through sh() would open a second tab"
    assert 'getElementById("sidebar-order-rows")' in move, "the list must redraw in place"


def test_attribute_helper_escapes_quotes_for_inline_handlers() -> None:
    """Inline handlers need a JS literal, not a JSON one.

    The helper wraps the value in single quotes and escapes the characters that
    would end the literal or the surrounding double-quoted HTML attribute.
    """
    helper = LEGACY_JS[LEGACY_JS.index("function factoryAttr(") : LEGACY_JS.index("function factoryEsc(")]
    assert "&quot;" in helper, "double quotes must be escaped for the attribute"
    assert "&amp;" in helper and "&lt;" in helper and "&gt;" in helper
    assert "\\" in helper, "a backslash must be escaped inside the literal"


def test_every_list_orders_newest_first_and_amounts_largest_first() -> None:
    """One ordering rule: newest date first, biggest amount first.

    Both are numeric by the time the comparator sees them, so the same branch
    serves both. Negative amounts must sit after the positives and before zero,
    and zero goes last so blank cells never split up the figures.
    """
    helper = LEGACY_JS[LEGACY_JS.index("function factorySortValues(") : LEGACY_JS.index("const key=c=>")]
    assert "return y-x" in helper, "numeric values must be compared descending"
    assert "zx?1:-1" in helper, "zero must be pushed below every other number"

    for name in ("applySort", "sort"):
        assert "factorySortValues(" in LEGACY_JS, f"{name} must use the shared comparator"


def test_running_balances_are_accumulated_oldest_first() -> None:
    """A running balance is meaningless reversed, so it is summed chronologically.

    The rows are still displayed newest-first, so the balance shown on a row is
    the figure after that movement, not a running total of the reversed list.
    """
    helper = LEGACY_JS[LEGACY_JS.index("const srtDate=") : LEGACY_JS.index("function refView(")]
    assert "const srt=a=>srtAsc(a).reverse();" in helper, "srt must be newest-first"

    ledger = LEGACY_JS[LEGACY_JS.index("function lgTbl(") : LEGACY_JS.index("function drillPartner(")]
    assert "srtAsc(ls||[])" in ledger, "the ledger balance must accumulate oldest-first"
    assert "rows.reverse().join" in ledger, "the ledger must display newest-first"

    item = LEGACY_JS[LEGACY_JS.index("function drillItem(") : LEGACY_JS.index("function pw(")]
    assert "srtAsc(" in item, "stock balances must accumulate oldest-first"
    assert ".reverse().join('')" in item, "stock movements must display newest-first"


def test_date_cells_sort_by_day_not_only_by_year() -> None:
    """ISO dates used to fall through to the year, so sorting by date did nothing.

    ``key()`` only understood dd/mm/yyyy, so an ISO cell parsed as the bare year
    and every row in a period compared equal. Both shapes must produce a
    sortable number that includes month and day.
    """
    parser = LEGACY_JS[LEGACY_JS.index("const key=c=>") : LEGACY_JS.index("/* Phone layout")]
    assert "iso" in parser, "the parser must handle ISO dates"
    assert r"(\d{4})-(\d\d)-(\d\d)" in parser, "ISO year-month-day must be captured"
    assert "${iso[1]}${iso[2]}${iso[3]}" in parser, "the ISO parts must form one number"


def test_tables_default_to_newest_first_without_a_saved_choice() -> None:
    """Opening a list must already show the newest row on top."""
    assert "else if(dateCol>=0)sort(dateCol,-1,false)" in LEGACY_JS, "the date column must sort descending by default"


def test_noto_naskh_arabic_is_bundled_locally_with_its_ofl_license() -> None:
    root = Path(__file__).resolve().parents[1]
    fonts_css = (root / "legacy" / "css" / "fonts.css").read_text(encoding="utf-8")
    index_html = (root / "legacy" / "index.html").read_text(encoding="utf-8")
    license_text = (root / "legacy" / "assets" / "fonts" / "OFL.txt").read_text(encoding="utf-8")
    assert 'font-family: "Noto Naskh Arabic"' in fonts_css
    assert "noto-naskh-arabic-arabic.woff2" in fonts_css
    assert "noto-naskh-arabic-latin.woff2" in fonts_css
    assert "fonts.css" in index_html
    assert "SIL OPEN FONT LICENSE Version 1.1" in license_text
    assert '--font:"Noto Naskh Arabic"' in LEGACY_CSS


def test_audited_runtime_modules_are_cache_busted_and_available_offline() -> None:
    index_html = (ROOT / "legacy" / "index.html").read_text(encoding="utf-8")
    service_worker = (ROOT / "legacy" / "sw.js").read_text(encoding="utf-8")
    assert "./js/dashboard.js?v=6" in index_html
    assert "./css/app.css?v=3" in index_html
    app_styles = (ROOT / "legacy" / "css" / "app.css").read_text(encoding="utf-8")
    assert "@import" not in app_styles
    assert "Base shell and shared components" in app_styles
    assert "Preview, dialogs, tables and screen-specific UI" in app_styles
    assert "Dashboard components" in app_styles
    assert "Table, document and responsive components" in app_styles
    assert "--ms-control-h:38px;--ms-button-h:32px" in app_styles
    database_first = (ROOT / "legacy" / "js" / "database-first.js").read_text(encoding="utf-8")
    assert "./js/app.js?v=196" in index_html
    assert "./js/database-first.js?v=12" in index_html
    assert "./read-bridge.js?v=9" in database_first
    assert "./write-bridge.js?v=8" in database_first
    assert "./js/error-tracker.js?v=3" in index_html
    assert "const VERSION = 'factory-v228';" in service_worker
    assert "./css/app.css?v=3" in service_worker
    assert "./css/tables.css?v=15" not in service_worker
    assert "'./js/error-redaction.mjs'" in service_worker

def test_invoice_return_and_voucher_forms_open_in_accessible_floating_dialogs() -> None:
    assert "function sh(h,ti,opts)" in LEGACY_JS
    assert "if(opts?.modal)" in LEGACY_JS
    assert "dlg.showModal()" in LEGACY_JS
    assert 'dlg.addEventListener("cancel"' in LEGACY_JS
    assert "undefined,{modal:true,wide:true}" in LEGACY_JS
    assert "dialog.ms-dialog-wide" in LEGACY_CSS


def test_voucher_reference_is_manual_by_default_and_auto_is_opt_in() -> None:
    start = LEGACY_JS.index("function vForm(")
    end = LEGACY_JS.index("/* ---------- voucher draft", start)
    form = LEGACY_JS[start:end]
    assert 'id="vr" placeholder=' in form
    assert "المرجع اليدوي" in form
    assert 'id="v0" onchange=' in form
    assert 'id="v0" checked' not in form
    save_start = LEGACY_JS.index("async function saveV(")
    save_end = LEGACY_JS.index("/* ---- production orders", save_start)
    save = LEGACY_JS[save_start:save_end]
    assert "manualReference" in save
    assert "رقم المرجع مستخدم في سند آخر" in save


def test_item_sku_is_rejected_when_already_used_by_another_item() -> None:
    save_start = LEGACY_JS.index("function saveItem(")
    save_end = LEGACY_JS.index("function wForm(", save_start)
    save = LEGACY_JS[save_start:save_end]
    assert "duplicateSku" in save
    assert "كود الصنف مستخدم بالفعل" in save


def test_audit_log_uses_current_membership_model_and_company_scoped_table() -> None:
    audit = (ROOT / "legacy" / "js" / "audit-trail.js").read_text(encoding="utf-8")
    assert "getCurrentContext({ fresh: true })" in audit
    assert "context.membership.role" in audit
    assert "from('audit_logs')" in audit
    assert "eq('company_id', companyId)" in audit
    assert "factory_audit_log" not in audit
    assert "eq('id',user.id)" not in audit
    assert "created_by" not in audit
    assert "is_admin" not in audit


def test_audit_log_discloses_that_generic_undo_has_no_database_support() -> None:
    audit = (ROOT / "legacy" / "js" / "audit-trail.js").read_text(encoding="utf-8")
    assert "التراجع العام غير متاح" in audit
    assert "undo_factory_record_change" not in audit


def test_production_details_open_as_full_floating_dialog() -> None:
    assert "function showProductionDetails(id){poView(id);}" in LEGACY_JS
    assert "sh(header+summary" in LEGACY_JS
    assert "factory-production-summary" in LEGACY_JS
    assert "توزيع الألوان والمقاسات والمستلم" in LEGACY_JS
    assert "تفاصيل المواد والمخازن والتكاليف" in LEGACY_JS
    assert "factoryBarcodeIcon" in LEGACY_JS
    assert "dialog.ms-dialog-wide" in LEGACY_CSS


def test_production_distribution_clear_requires_confirmation_when_dirty() -> None:
    assert "function clearProductionGrid()" in LEGACY_JS
    assert "hasValues&&!confirm(" in LEGACY_JS
    assert "PS.cs=[];PS.zs=[];PS.grid={}" in LEGACY_JS
    assert "تفريغ التوزيع" in LEGACY_JS


def test_back_button_uses_return_label_without_cancel_wording() -> None:
    start = LEGACY_JS.index("const bk=")
    end = LEGACY_JS.index(";", start) + 1
    back_button = LEGACY_JS[start:end]
    assert "رجوع</span></button>" in back_button
    assert "رجوع / إلغاء" not in back_button


def test_invoice_reference_is_rendered_saved_and_reloaded() -> None:
    app = LEGACY_JS.replace("\\", "")
    assert 'class="row doc-row doc-row-head doc-row-invoice-head"' in app
    assert 'id="dr"' in app
    assert 'D.ref=$("#dr")?.value.trim()||""' in app
    write = (ROOT / "legacy" / "js" / "write-bridge.js").read_text(encoding="utf-8")
    read = (ROOT / "legacy" / "js" / "read-bridge.js").read_text(encoding="utf-8")
    assert "reference: doc.ref || ''" in write
    assert "ref: inv.reference || ''" in read


def test_invoice_reference_is_supported_by_database_migration() -> None:
    migration = (ROOT / "supabase" / "migrations" / "20261125130000_invoice_reference.sql").read_text(encoding="utf-8")
    assert "ADD COLUMN IF NOT EXISTS reference text NOT NULL DEFAULT ''" in migration
    assert "private.save_invoice_draft" in migration
    assert "public.create_invoice_return" in migration
    assert "NOTIFY pgrst, 'reload schema'" in migration


def test_partner_forms_use_compact_responsive_floating_layout() -> None:
    assert 'dlg.className="ms-dialog"' in LEGACY_JS
    assert '(opts.partner?" ms-dialog-partner":"")' in LEGACY_JS
    assert 'sh(fields,title,{modal:true,partner:true})' in LEGACY_JS
    partner_source = LEGACY_JS.replace("\\", "")
    assert 'class="row partner-contact-row"' in partner_source
    assert 'class="row partner-address-row"' in partner_source
    assert 'class="row partner-geo-add-row"' in partner_source
    assert ".partner-address-row{grid-template-columns" in LEGACY_CSS
    assert "dialog.ms-dialog-partner" in LEGACY_CSS


def test_item_form_has_compact_identity_pricing_and_image_rows() -> None:
    assert 'class="row item-identity-row"' in LEGACY_JS
    assert 'class="row item-classification-row"' in LEGACY_JS
    assert 'class="row item-price-row"' in LEGACY_JS
    assert 'class="row item-opening-image-row' in LEGACY_JS
    assert "اقتراح السعر" in LEGACY_JS
    assert "duplicateSku" in LEGACY_JS


def test_employee_form_has_per_screen_read_write_and_separate_delete_controls() -> None:
    assert 'class="row employee-contact-row"' in LEGACY_JS
    assert 'class="row employee-account-image-row' in LEGACY_JS
    assert 'class="employee-screen-permissions"' in LEGACY_JS
    assert 'data-mode="read"' in LEGACY_JS
    assert 'data-mode="write"' in LEGACY_JS
    assert 'id="e-delete"' in LEGACY_JS
    assert "صلاحية حذف الحركات منفصلة" in LEGACY_JS


def test_settings_consolidate_screen_sidebar_and_layout_controls() -> None:
    start = LEGACY_JS.index("function vSet()")
    end = LEGACY_JS.index("let managerImportState", start)
    settings = LEGACY_JS[start:end]
    assert "الألوان والمظهر" in settings
    assert settings.index("بيانات الشركة") < settings.index("الألوان والمظهر") < settings.index("إدارة الحسابات والمواد")
    assert "إدارة الحسابات والمواد" in settings
    assert "هامش الربح المقترح" in settings
    assert "الأدوات والمظهر" in settings
    assert "toolsAppearanceForm()" in settings
    tools = LEGACY_JS[LEGACY_JS.index("function toolsAppearanceForm()"):LEGACY_JS.index("function sidebarOrderForm()")]
    assert "vScreens()" in tools
    assert "sidebarOrderRows()" in tools
    assert "layoutFormHtml()" in tools
    assert "saveSidebarOrder(false)" in tools


def test_financial_statement_groups_and_accounts_restore_expansion_state() -> None:
    preview = (ROOT / "legacy" / "js" / "preview-ui.js").read_text(encoding="utf-8")
    assert "financialDetailsOpen('group',type,true)" in preview
    assert "financialDetailsOpen('node',a.id,false)" in preview
    assert "data-fin-group-id" in preview
    assert "data-fin-node-id" in preview
    assert "document.addEventListener('toggle'" in preview
    assert "statementVisible(account,from,to)" in preview
    assert "Math.abs(accountTotal(account,from,to))>1e-8||statementHasActivity" in preview


def test_table_toolbar_avoids_duplicate_search_and_excel_and_restores_columns() -> None:
    assert "screenSearch=!!filterControls?.querySelector" in LEGACY_JS
    assert "screenExport=!!root.querySelector" in LEGACY_JS
    assert "needSearch=!screenSearch,needExport=!screenExport" in LEGACY_JS
    assert "data-columns-reset" in LEGACY_JS
    assert "استعادة الأعمدة الافتراضية" in LEGACY_JS
    assert "factory-table-summary" in LEGACY_JS
    supabase = (ROOT / "legacy" / "js" / "supabase.js").read_text(encoding="utf-8")
    assert "window.__factoryAuthUserId = user.id" in supabase
    assert 'userKey=String(window.__factoryAuthUserId||"local")' in LEGACY_JS


def test_statement_visibility_uses_raw_ledger_activity_not_display_rounding() -> None:
    start = LEGACY_JS.index("function factoryHasAccountMovement(")
    end = LEGACY_JS.index("const it_=", start)
    helper = LEGACY_JS[start:end]
    assert "ledgerByAccount()" in helper
    assert "Number(l.dr)||0" in helper
    assert "Number(l.cr)||0" in helper
    assert "1e-9" in helper
    assert "factoryStatementAccountVisible(account,balance,from,to)" in helper


def test_quick_period_order_precedes_date_range_and_clear_actions() -> None:
    start = LEGACY_JS.index("function factoryFbar(k,cfg)")
    end = LEGACY_JS.index("function filterAdvancedToggle", start)
    builder = LEGACY_JS[start:end]
    actions = builder[builder.index("const actions="):builder.index("const advPanel=")]
    assert actions.index("periods") < actions.index("filter-date-toggle") < actions.index("filter-clear")
    toggle = LEGACY_JS[LEGACY_JS.index("function toggleFilterDates("):LEGACY_JS.index("function fbarType(")]
    assert 'btn.textContent=open?"إخفاء الفترة":"تحديد الفترة"' in toggle
    assert "⌃" not in toggle and "⌄" not in toggle


def test_table_search_is_labeled_as_table_scoped_search() -> None:
    assert 'placeholder="بحث داخل الجدول" aria-label="بحث داخل الجدول"' in LEGACY_JS


def test_production_order_code_and_description_share_a_responsive_row() -> None:
    start = LEGACY_JS.index("function poForm(")
    end = LEGACY_JS.index("function applyG()", start)
    form = LEGACY_JS[start:end]
    assert 'class="row production-order-meta-row"' in form
    assert 'class="production-code-field"' in form
    assert 'class="production-description-field"' in form
    assert 'onchange="toggleProductionCodeMode(this.value)"' in form
    assert "function toggleProductionCodeMode(mode)" in LEGACY_JS
    assert '.fpage .row.production-order-meta-row{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,2fr)' in PREVIEW_UI_CSS
    assert '@media(max-width:700px){.fpage .row.production-order-meta-row{grid-template-columns:minmax(0,1fr)}}' in PREVIEW_UI_CSS


def test_searchable_select_lists_escape_scroll_container_clipping() -> None:
    start = LEGACY_JS.index("function factoryEnhanceCombos(root)")
    end = LEGACY_JS.index("function factoryEnh()", start)
    combo = LEGACY_JS[start:end]
    assert 'list.style.position="fixed"' in combo
    assert "window.addEventListener(\"scroll\",reposition,true)" in combo
    assert "window.addEventListener(\"resize\",reposition)" in combo
    assert "window.removeEventListener(\"scroll\",reposition,true)" in combo
    fc_start = LEGACY_CSS.index(".fc>.fc-list{")
    fc_end = LEGACY_CSS.index("}", fc_start)
    assert "position:fixed" in LEGACY_CSS[fc_start:fc_end]


def test_unified_controls_use_one_height_and_align_date_boxes() -> None:
    assert "--ms-control-h: 42px;" in LEGACY_TABLES_CSS
    assert "--ms-button-h: 36px;" in LEGACY_TABLES_CSS
    assert "height: var(--ms-button-h) !important;" in LEGACY_TABLES_CSS
    assert "height: var(--ms-control-h) !important;" in LEGACY_TABLES_CSS
    assert 'direction: ltr !important;' in LEGACY_TABLES_CSS
    assert ".factory-date-display" in LEGACY_TABLES_CSS
    assert "grid-template-columns: repeat(auto-fit" in LEGACY_TABLES_CSS


def test_invoice_filters_order_periods_then_range_clear_and_export() -> None:
    start = LEGACY_JS.index("function fbar(k,cfg)")
    end = LEGACY_JS.index("function toggleFilterDates", start)
    fbar = LEGACY_JS[start:end]
    assert "periods+(hasD?" in fbar
    assert "filter-date-toggle" in fbar
    assert "filter-clear" in fbar
    assert "filter-export" in fbar
    assert "async function factoryExportCurrentTable()" in LEGACY_JS


def test_reports_have_collapsed_date_range_and_quick_periods() -> None:
    start = LEGACY_JS.index("function vRep(){")
    end = LEGACY_JS.index("async function loadSqlReport", start)
    reports = LEGACY_JS[start:end]
    assert 'class="g filter-quick-period' in reports
    assert 'id="report-date-panel" class="filter-date-panel" hidden' in reports
    assert "function toggleReportDates(btn)" in LEGACY_JS
    assert "R.quickPeriod=k" in LEGACY_JS


def test_ledger_movement_details_use_draggable_outside_closable_window() -> None:
    start = LEGACY_JS.index("function refView(id,src)")
    end = LEGACY_JS.index("function delRef(", start)
    detail = LEGACY_JS[start:end]
    assert 'className="ms-floating-backdrop"' in detail
    assert 'className="ms-floating-window"' in detail
    assert 'if(e.target===backdrop)close()' in detail
    assert 'head.addEventListener("pointermove"' in detail
    assert ".ms-floating-backdrop" in LEGACY_TABLES_CSS


def test_native_dialogs_are_draggable_and_close_on_backdrop_click() -> None:
    assert "All native app dialogs share outside-click dismissal" in LEGACY_JS
    assert 'dialog instanceof HTMLDialogElement' in LEGACY_JS
    assert 'dialog.close()' in LEGACY_JS
    assert 'dialog.ms-dialog .ms-dialog-head' in LEGACY_TABLES_CSS
    assert '#app .filter-card { padding: 8px !important;' in LEGACY_TABLES_CSS


def test_consolidated_application_css_has_one_authoritative_mobile_control_layer() -> None:
    index_html = (ROOT / "legacy" / "index.html").read_text(encoding="utf-8")
    service_worker = (ROOT / "legacy" / "sw.js").read_text(encoding="utf-8")
    assert "./css/app.css?v=3" in index_html
    assert "@import" not in APP_CSS
    assert "Base shell and shared components" in APP_CSS
    assert "Dashboard components" in APP_CSS
    assert "--ms-control-h:38px;--ms-button-h:32px" in APP_CSS
    assert "body.factory-preview-viewport{--ms-control-h:38px;--ms-button-h:32px}" in APP_CSS
    assert "const VERSION = 'factory-v228';" in service_worker


def test_new_operational_forms_do_not_prepopulate_values_or_choices() -> None:
    assert '<input id="cp" type="number" min="1" placeholder="عدد النسخ"' in LEGACY_JS
    assert '<input id="ct-date" type="date" aria-label="تاريخ التحويل">' in LEGACY_JS
    assert '<input id="wdt" type="date" aria-label="تاريخ الهالك">' in LEGACY_JS
    assert '<input id="sm-date" type="date" aria-label="تاريخ حركة المخزون">' in LEGACY_JS
    assert 'value="${p.date||""}"' in LEGACY_JS
    assert 'value="${td()}"' not in LEGACY_JS
    assert '<option value="">— اختر المخزن الفرعي —</option>' in LEGACY_JS
    assert '<option value="">— اختر طريقة الكود —</option>' in LEGACY_JS
    assert '<option value="">— اختر مخزن استلام الإنتاج —</option>' in LEGACY_JS
    assert '<option value="">— اختر مخزن الخامات —</option>' in LEGACY_JS
    assert '<option value="">— اختر نوع الحركة —</option>' in LEGACY_JS
    assert '<option value="">— اختر الحساب —</option>' in LEGACY_JS
    assert 'if(!mode||!$("#pwh").value)' in LEGACY_JS
    assert 'if(!id&&!Number($("#a0")?.value))' in LEGACY_JS


def test_existing_document_and_production_choices_are_restored_only_for_edits() -> None:
    doc = LEGACY_JS[LEGACY_JS.index("function docForm("):LEGACY_JS.index("function fillIt()", LEGACY_JS.index("function docForm("))]
    assert '${p.cat=="mfg"?"selected":""}' in doc
    assert '${p.cat=="sup"?"selected":""}' in doc
    assert '${D.dest=="wh"?"selected":""}' in doc
    po = LEGACY_JS[LEGACY_JS.index("function poForm("):LEGACY_JS.index("function applyG()", LEGACY_JS.index("function poForm("))]
    assert 'pre.id&&String(pre.no||"").startsWith("PO-")' in po


def test_mobile_shell_uses_a_bounded_two_row_toolbar() -> None:
    assert 'grid-template-areas:' in APP_CSS
    assert '"menu back title net theme theme"' in APP_CSS
    assert '"forward who who accent logout logout"' in APP_CSS
    assert '#tabs{display:flex' in APP_CSS


def test_dashboard_kpis_are_content_cards_not_fixed_height_buttons() -> None:
    assert '.dash-kpi-title,.dash-kpi-value,.dash-kpi-note{position:static!important' in APP_CSS
    assert 'button.dash-kpi{position:relative' in APP_CSS
    assert 'height:auto!important;max-height:none!important' in APP_CSS


def test_application_loads_one_authoritative_stylesheet() -> None:
    html = (ROOT / "legacy" / "index.html").read_text(encoding="utf-8")
    assert 'css/app.css?v=4' in html
    assert 'css/dashboard.css' not in html
    assert 'css/tables.css' not in html
    assert 'css/preview-ui.css' not in html
