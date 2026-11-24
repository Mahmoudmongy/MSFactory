"""Regression checks for the shipped MS-Factory screen and dialog experience.

The frontend is a no-build ES module assembled at runtime, so these checks
protect the navigation and accessibility contracts that are otherwise easy
to regress without a visible build error.
"""
from __future__ import annotations

from pathlib import Path

STATIC = Path(__file__).resolve().parent.parent / "static"
APP_JS = (STATIC / "app.js").read_text(encoding="utf-8")
CSS = (STATIC / "styles.css").read_text(encoding="utf-8")
LEGACY_JS = (STATIC.parent / "legacy" / "js" / "app.js").read_text(encoding="utf-8")
LEGACY_CSS = (STATIC.parent / "legacy" / "css" / "style.css").read_text(encoding="utf-8")
LEGACY_TABLES_CSS = (STATIC.parent / "legacy" / "css" / "tables.css").read_text(encoding="utf-8")
LEGACY_DASHBOARD_CSS = (STATIC.parent / "legacy" / "css" / "dashboard.css").read_text(encoding="utf-8")
LEGACY_DASHBOARD_JS = (STATIC.parent / "legacy" / "js" / "dashboard.js").read_text(encoding="utf-8")


def test_every_primary_screen_is_reachable_from_the_router() -> None:
    router = APP_JS[APP_JS.index("function route()") : APP_JS.index("// Global click delegation")]
    routes = {
        "dashboard": "renderDashboard",
        "invoices": "renderInvoices",
        "payments": "renderPayments",
        "production": "renderProduction",
        "contacts": "renderContacts",
        "reports": "renderReports",
        "statements": "renderStatements",
        "ledger": "renderLedger",
        "accounts": "renderAccounts",
        "inventory": "renderInventory",
        "journal": "renderJournal",
        "settings": "renderSettings",
        "periods": "renderPeriods",
        "import": "renderImport",
        "team": "renderTeam",
        "timeline": "renderTimeline",
        "assistant": "renderAssistant",
    }
    for route, renderer in routes.items():
        assert f'case "{route}"' in router, f"route {route} is missing"
        assert f"function {renderer}" in APP_JS, f"screen {renderer} is missing"


def test_nested_screens_and_subviews_remain_routable() -> None:
    router = APP_JS[APP_JS.index("function route()") : APP_JS.index("// Global click delegation")]
    for fragment in (
        'param === "new"',
        'sub === "edit"',
        "renderInvoiceDetail(param)",
        "renderWorkOrderDetail(param)",
        "renderContactDetail(param)",
        "renderReport(param)",
        "renderItemCard(Number(sub))",
        "renderJournalForm()",
    ):
        assert fragment in router


def test_sheets_and_confirmations_are_accessible_keyboard_dialogs() -> None:
    assert "function activateDialog(" in APP_JS
    assert 'role="dialog" aria-modal="true"' in APP_JS
    assert 'event.key === "Escape"' in APP_JS
    assert 'event.key !== "Tab"' in APP_JS
    assert "previousFocus.focus({ preventScroll: true })" in APP_JS
    assert 'data-sheet-close' in APP_JS
    assert 'aria-describedby="${messageId}"' in APP_JS


def test_skip_link_targets_the_screen_without_breaking_hash_routing() -> None:
    assert 'class="skip-link" href="#main-content"' in APP_JS
    assert 'skipLink.addEventListener("click"' in APP_JS
    assert "event.preventDefault();" in APP_JS
    assert 'id="main-content" tabindex="-1"' in APP_JS


def test_mobile_navigation_is_scrollable_and_touch_friendly() -> None:
    mobile = CSS[CSS.index("@media (max-width: 860px)") : CSS.index("@media (min-width: 861px)")]
    assert ".tabbar" in mobile
    assert "overflow-x: auto" in mobile
    assert "min-width: 68px" in mobile
    assert "scroll-snap-type" in mobile


def test_dialogs_adapt_to_desktop_and_respect_reduced_motion() -> None:
    assert ".sheet-backdrop { align-items: center;" in CSS
    assert ".sheet {\n    border-radius: var(--radius-lg);" in CSS
    assert "@media (prefers-reduced-motion: reduce)" in CSS
    assert ":focus-visible" in CSS


def test_action_bar_uses_theme_surface_instead_of_forcing_white() -> None:
    start = CSS.index(".action-bar {")
    block = CSS[start : CSS.index("}", start)]
    assert "background: var(--surface)" in block
    assert "rgba(255, 255, 255" not in block


def test_high_volume_operational_lists_have_live_search() -> None:
    screens = (
        ("async function renderInvoices()", "async function openReturnSheet"),
        ("async function renderPayments(", "async function printDocument"),
        ("async function renderContacts()", "async function renderContactDetail"),
        ("async function renderProduction()", "async function renderWorkOrderForm"),
    )
    for start_marker, end_marker in screens:
        start = APP_JS.index(start_marker)
        end = APP_JS.index(end_marker, start)
        screen = APP_JS[start:end]
        assert "data-list-search" in screen
        assert "data-search-row" in screen
        assert "bindListSearch(document.querySelector(\".screen\"))" in screen


def test_list_search_normalizes_common_arabic_variants() -> None:
    helper = APP_JS[APP_JS.index("function bindListSearch(") : APP_JS.index("/**", APP_JS.index("function bindListSearch("))]
    assert '.normalize("NFKC")' in helper
    assert "replace(/[أإآ]/g, \"ا\")" in helper  # noqa: RUF001 - Arabic normalization is intentional
    assert "replace(/ى/g, \"ي\")" in helper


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
    smoke = (STATIC.parent / "scripts" / "check_legacy.py").read_text(encoding="utf-8")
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


def test_table_headers_use_the_program_brand_color_in_both_interfaces() -> None:
    assert "th { background: var(--brand-700)" in CSS
    assert "table th{background:var(--pr);color:#fff}" in LEGACY_CSS
    assert "background: var(--pr) !important;" in LEGACY_TABLES_CSS
    assert ".factory-voucher-split th" in LEGACY_TABLES_CSS


def test_selected_filter_controls_use_the_program_brand_color() -> None:
    assert '.subtabs__btn[aria-pressed="true"]' in CSS
    assert 'button.g.on,button.g[aria-pressed="true"]' in LEGACY_CSS
    assert '.filter-card button[aria-pressed="true"]' in LEGACY_CSS


def test_date_inputs_do_not_use_blue_focus_glow_and_home_period_requires_apply() -> None:
    assert '.input[type="date"]:focus-visible' in CSS
    assert 'box-shadow: none;' in CSS[CSS.index('.input[type="date"]:focus,'):]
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
    assert "data-period-apply" in (STATIC.parent / "legacy" / "js" / "dashboard.js").read_text(encoding="utf-8")
    dashboard = (STATIC.parent / "legacy" / "js" / "dashboard.js").read_text(encoding="utf-8")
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


def test_dashboard_filter_selected_state_uses_program_color() -> None:
    assert ".dash-period-bar .dash-period-chip.is-on" in LEGACY_DASHBOARD_CSS



def test_applying_home_period_preserves_the_user_selected_open_state() -> None:
    start = LEGACY_JS.index("function commitHomePeriod(card)")
    end = LEGACY_JS.index('document.addEventListener("input"', start)
    commit = LEGACY_JS[start:end]
    assert "HOME_PERIOD_OPEN=false" not in commit
    assert "closeHomePeriod(card)" not in commit
    assert "Keep the panel in the exact state selected by the user" in commit



LEGACY_AUTH_HTML = (STATIC.parent / "legacy" / "auth.html").read_text(encoding="utf-8")
LEGACY_AUTH_JS = (STATIC.parent / "legacy" / "js" / "auth.js").read_text(encoding="utf-8")
LEGACY_DATABASE_FIRST = (STATIC.parent / "legacy" / "js" / "database-first.js").read_text(encoding="utf-8")
LEGACY_SUPABASE_JS = (STATIC.parent / "legacy" / "js" / "supabase.js").read_text(encoding="utf-8")
LEGACY_CHANGE_PASSWORD_JS = (STATIC.parent / "legacy" / "js" / "change-password.js").read_text(encoding="utf-8")
PREVIEW_LOGIN_FUNCTION = (STATIC.parent / "supabase" / "functions" / "username-login-preview" / "index.ts").read_text(encoding="utf-8")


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
    assert 'Math.abs(cashT)>.005?lr("النقد وما في حكمه"' in block
    assert 'Math.abs(re)>.005?lr("الأرباح المحتجزة"' in block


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
    assert 'Math.abs(B(a))>.005' in income
    assert 'Math.abs(B(a))>.005' in balance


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

    move = LEGACY_JS[LEGACY_JS.index("function moveSidebarOrder(") : LEGACY_JS.index("function saveSidebarOrder()")]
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
    source = LEGACY_JS[LEGACY_JS.index("const dateCol=headers.findIndex(") : LEGACY_JS.index("if(pref.sort&&pref.sort.ci<headers.length)sort(")]
    assert "else if(dateCol>=0)sort(dateCol,-1,false)" in LEGACY_JS, "the date column must sort descending by default"
