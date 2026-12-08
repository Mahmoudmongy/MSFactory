"""Regression checks for the shipped MS-Factory screen and dialog experience.

The frontend is a no-build ES module assembled at runtime, so these checks
protect the navigation and accessibility contracts that are otherwise easy
to regress without a visible build error.
"""
from __future__ import annotations

import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent


def read(path: str) -> str:
    return (ROOT / path).read_text(encoding="utf-8")
LEGACY_JS = (ROOT / "legacy" / "js" / "app.js").read_text(encoding="utf-8")
LEGACY_TABS_JS = (ROOT / "legacy" / "js" / "ui" / "tabs.js").read_text(encoding="utf-8")
LEGACY_SIDEBAR_JS = (ROOT / "legacy" / "js" / "ui" / "sidebar.js").read_text(encoding="utf-8")
LEGACY_HOME_JS = (ROOT / "legacy" / "js" / "ui" / "screens" / "home.js").read_text(encoding="utf-8")
LEGACY_BANK_JS = (ROOT / "legacy" / "js" / "ui" / "screens" / "bank.js").read_text(encoding="utf-8")
LEGACY_PRODUCTION_JS = (ROOT / "legacy" / "js" / "ui" / "screens" / "production.js").read_text(encoding="utf-8")
LEGACY_STOCK_JS = (ROOT / "legacy" / "js" / "ui" / "screens" / "stock.js").read_text(encoding="utf-8")
LEGACY_EMPLOYEES_JS = (ROOT / "legacy" / "js" / "ui" / "screens" / "employees.js").read_text(encoding="utf-8")
LEGACY_SETTINGS_JS = (ROOT / "legacy" / "js" / "ui" / "screens" / "settings.js").read_text(encoding="utf-8")
LEGACY_PARTIES_JS = (ROOT / "legacy" / "js" / "ui" / "screens" / "parties.js").read_text(encoding="utf-8")
LEGACY_COA_JS = (ROOT / "legacy" / "js" / "ui" / "screens" / "chart-of-accounts.js").read_text(encoding="utf-8")
LEGACY_ASSISTANT_JS = (ROOT / "legacy" / "js" / "ui" / "screens" / "assistant.js").read_text(encoding="utf-8")
LEGACY_JOURNAL_JS = (ROOT / "legacy" / "js" / "ui" / "screens" / "journal.js").read_text(encoding="utf-8")
LEGACY_TIMELINE_JS = (ROOT / "legacy" / "js" / "ui" / "screens" / "timeline.js").read_text(encoding="utf-8")
LEGACY_DOCUMENTS_JS = (ROOT / "legacy" / "js" / "ui" / "screens" / "documents.js").read_text(encoding="utf-8")
LEGACY_VOUCHERS_JS = (ROOT / "legacy" / "js" / "ui" / "screens" / "vouchers.js").read_text(encoding="utf-8")
LEGACY_STATEMENTS_JS = (ROOT / "legacy" / "js" / "ui" / "screens" / "statements.js").read_text(encoding="utf-8")
LEGACY_REPORTS_JS = (ROOT / "legacy" / "js" / "ui" / "screens" / "reports.js").read_text(encoding="utf-8")
LEGACY_SCREEN_MANAGEMENT_JS = (ROOT / "legacy" / "js" / "ui" / "screens" / "screen-management.js").read_text(encoding="utf-8")
LEGACY_ENHANCEMENTS_JS = (ROOT / "legacy" / "js" / "ui" / "enhancements.js").read_text(encoding="utf-8")
LEGACY_DIALOGS_JS = (ROOT / "legacy" / "js" / "ui" / "dialogs.js").read_text(encoding="utf-8")
LEGACY_DIALOGS_CSS = (ROOT / "legacy" / "css" / "dialogs.css").read_text(encoding="utf-8")
LEGACY_CSS = (ROOT / "legacy" / "css" / "style.css").read_text(encoding="utf-8")
LEGACY_TABLES_CSS = (ROOT / "legacy" / "css" / "tables.css").read_text(encoding="utf-8")
LEGACY_DASHBOARD_CSS = (ROOT / "legacy" / "css" / "screens" / "dashboard.css").read_text(encoding="utf-8")
LEGACY_DASHBOARD_JS = (ROOT / "legacy" / "js" / "ui" / "screens" / "dashboard.js").read_text(encoding="utf-8")



def _pos(html: str, path: str) -> int:
    """Position of an asset reference, ignoring its cache-busting suffix."""
    match = re.search(re.escape(path) + r"(\?v=[^\"']*)?[\"']", html)
    assert match, f"{path} is not referenced"
    return match.start()


def _ref(html: str, path: str) -> bool:
    """True when the asset is referenced, whatever its cache-busting suffix."""
    return re.search(re.escape(path) + r"(\?v=[^\"']*)?[\"']", html) is not None

def test_legacy_workspace_tabs_are_keyboard_operable() -> None:
    assert 'class="tb ${active?"on":""}" aria-pressed="${active}"' in LEGACY_TABS_JS
    assert 'class="tb-close" aria-label="إغلاق تبويب' in LEGACY_TABS_JS
    assert 'class="tb-group"' in LEGACY_TABS_JS
    assert "#tabs .tb-group" in LEGACY_CSS
    assert "#tabs .tb:focus-visible" in LEGACY_CSS


def test_legacy_sidebar_links_are_real_keyboard_links() -> None:
    # Link markup belongs to the extracted sidebar component; keyboard event
    # handling and the mobile inert-state contract remain in the app shell.
    assert 'data-nav-id="${t[0]}"' in LEGACY_SIDEBAR_JS
    assert "handleNavClick(event, '${t[0]}')" in LEGACY_SIDEBAR_JS
    assert 'aria-current="page"' in LEGACY_SIDEBAR_JS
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


def test_sidebar_renderer_isolated_from_business_application() -> None:
    assert "function factoryRenderSidebar()" in LEGACY_SIDEBAR_JS
    assert "function nav(){return factoryRenderSidebar();}" in LEGACY_JS
    index = (ROOT / "legacy" / "index.html").read_text(encoding="utf-8")
    sw = (ROOT / "legacy" / "sw.js").read_text(encoding="utf-8")
    assert _pos(index, "./js/ui/sidebar.js") < _pos(index, "./js/app.js")
    assert _ref(sw, "./js/ui/sidebar.js")


def test_home_screen_renderer_is_a_separate_ui_component() -> None:
    assert "function factoryRenderHomeScreen()" in LEGACY_HOME_JS
    assert "function vHome(){return factoryRenderHomeScreen();}" in LEGACY_JS
    index = (ROOT / "legacy" / "index.html").read_text(encoding="utf-8")
    sw = (ROOT / "legacy" / "sw.js").read_text(encoding="utf-8")
    assert _pos(index, "./js/ui/screens/home.js") < _pos(index, "./js/app.js")
    assert _ref(sw, "./js/ui/screens/home.js")


def test_cash_screen_renderer_is_a_separate_ui_component() -> None:
    assert "function factoryRenderBankScreen()" in LEGACY_BANK_JS
    assert "function vBank(){return factoryRenderBankScreen();}" in LEGACY_JS
    index = (ROOT / "legacy" / "index.html").read_text(encoding="utf-8")
    sw = (ROOT / "legacy" / "sw.js").read_text(encoding="utf-8")
    assert _pos(index, "./js/ui/screens/bank.js") < _pos(index, "./js/app.js")
    assert _ref(sw, "./js/ui/screens/bank.js")


def test_production_and_inventory_renderers_are_separate_ui_components() -> None:
    assert "function factoryRenderProductionScreen()" in LEGACY_PRODUCTION_JS
    assert "function vProd(){return factoryRenderProductionScreen();}" in LEGACY_JS
    assert "function factoryRenderStockScreen()" in LEGACY_STOCK_JS
    assert "function vStock(){return factoryRenderStockScreen();}" in LEGACY_JS
    index = (ROOT / "legacy" / "index.html").read_text(encoding="utf-8")
    sw = (ROOT / "legacy" / "sw.js").read_text(encoding="utf-8")
    for asset in ("production.js", "stock.js"):
        path = f"./js/ui/screens/{asset}"
        assert _pos(index, path) < _pos(index, "./js/app.js")
        assert _ref(sw, path)


def test_employee_screen_renderer_is_separate_from_permission_operations() -> None:
    assert "function factoryRenderEmployeeScreen()" in LEGACY_EMPLOYEES_JS
    assert "function vEmp(){return factoryRenderEmployeeScreen();}" in LEGACY_JS
    index = (ROOT / "legacy" / "index.html").read_text(encoding="utf-8")
    sw = (ROOT / "legacy" / "sw.js").read_text(encoding="utf-8")
    assert _pos(index, "./js/ui/screens/employees.js") < _pos(index, "./js/app.js")
    assert _ref(sw, "./js/ui/screens/employees.js")


def test_settings_screen_renderer_is_a_separate_ui_component() -> None:
    assert "function factoryRenderSettingsScreen()" in LEGACY_SETTINGS_JS
    assert "function vSet(){return factoryRenderSettingsScreen();}" in LEGACY_JS
    index = (ROOT / "legacy" / "index.html").read_text(encoding="utf-8")
    sw = (ROOT / "legacy" / "sw.js").read_text(encoding="utf-8")
    assert _pos(index, "./js/ui/screens/settings.js") < _pos(index, "./js/app.js")
    assert _ref(sw, "./js/ui/screens/settings.js")


def test_customer_and_supplier_screen_renderer_is_separate() -> None:
    assert "function factoryRenderPartyScreen(isCustomer)" in LEGACY_PARTIES_JS
    assert "function vParty(c){return factoryRenderPartyScreen(c);}" in LEGACY_JS
    index = (ROOT / "legacy" / "index.html").read_text(encoding="utf-8")
    sw = (ROOT / "legacy" / "sw.js").read_text(encoding="utf-8")
    assert _pos(index, "./js/ui/screens/parties.js") < _pos(index, "./js/app.js")
    assert _ref(sw, "./js/ui/screens/parties.js")


def test_chart_of_accounts_screen_renderer_is_separate() -> None:
    assert "function factoryRenderChartOfAccountsScreen()" in LEGACY_COA_JS
    assert "function vCoa(){return factoryRenderChartOfAccountsScreen();}" in LEGACY_JS
    index = (ROOT / "legacy" / "index.html").read_text(encoding="utf-8")
    sw = (ROOT / "legacy" / "sw.js").read_text(encoding="utf-8")
    assert _pos(index, "./js/ui/screens/chart-of-accounts.js") < _pos(index, "./js/app.js")
    assert _ref(sw, "./js/ui/screens/chart-of-accounts.js")


def test_assistant_screen_renderer_is_a_separate_ui_component() -> None:
    assert "function factoryRenderAssistantScreen()" in LEGACY_ASSISTANT_JS
    assert "function vAi(){return factoryRenderAssistantScreen();}" in LEGACY_JS
    index = (ROOT / "legacy" / "index.html").read_text(encoding="utf-8")
    sw = (ROOT / "legacy" / "sw.js").read_text(encoding="utf-8")
    assert _pos(index, "./js/ui/screens/assistant.js") < _pos(index, "./js/app.js")
    assert _ref(sw, "./js/ui/screens/assistant.js")


def test_journal_screen_renderer_is_a_separate_ui_component() -> None:
    assert "function factoryRenderJournalScreen()" in LEGACY_JOURNAL_JS
    assert "function vJe(){return factoryRenderJournalScreen();}" in LEGACY_JS
    index = (ROOT / "legacy" / "index.html").read_text(encoding="utf-8")
    sw = (ROOT / "legacy" / "sw.js").read_text(encoding="utf-8")
    assert _pos(index, "./js/ui/screens/journal.js") < _pos(index, "./js/app.js")
    assert _ref(sw, "./js/ui/screens/journal.js")


def test_timeline_screen_renderer_is_a_separate_ui_component() -> None:
    assert "function factoryRenderTimelineScreen()" in LEGACY_TIMELINE_JS
    assert "function vTl(){return factoryRenderTimelineScreen();}" in LEGACY_JS
    index = (ROOT / "legacy" / "index.html").read_text(encoding="utf-8")
    sw = (ROOT / "legacy" / "sw.js").read_text(encoding="utf-8")
    assert _pos(index, "./js/ui/screens/timeline.js") < _pos(index, "./js/app.js")
    assert _ref(sw, "./js/ui/screens/timeline.js")


def test_invoice_and_return_screens_are_separate_ui_components() -> None:
    assert "function vDocs(t){return factoryRenderDocumentsScreen(t);}" in LEGACY_JS
    assert "function vDocs(t)" not in LEGACY_DOCUMENTS_JS
    assert "function vDocs(t)" not in LEGACY_JS[LEGACY_JS.index("function vDocs(t){")+1:]
    assert "function vVch(dir){return factoryRenderVouchersScreen(dir);}" in LEGACY_JS
    assert "function vVch(dir)" not in LEGACY_VOUCHERS_JS
    index = (ROOT / "legacy" / "index.html").read_text(encoding="utf-8")
    sw = (ROOT / "legacy" / "sw.js").read_text(encoding="utf-8")
    for asset in ("documents.js", "vouchers.js"):
        path = f"./js/ui/screens/{asset}"
        assert _pos(index, path) < _pos(index, "./js/app.js")
        assert _ref(sw, path)


def test_financial_statements_renderer_is_a_separate_ui_component() -> None:
    assert "function factoryRenderStatementsScreen()" in LEGACY_STATEMENTS_JS
    assert "function vStatements(){return factoryRenderStatementsScreen();}" in LEGACY_JS
    index = (ROOT / "legacy" / "index.html").read_text(encoding="utf-8")
    sw = (ROOT / "legacy" / "sw.js").read_text(encoding="utf-8")
    assert _pos(index, "./js/ui/screens/statements.js") < _pos(index, "./js/app.js")
    assert _ref(sw, "./js/ui/screens/statements.js")


def test_reports_screen_renderer_is_a_separate_ui_component() -> None:
    assert "function factoryRenderReportsScreen()" in LEGACY_REPORTS_JS
    assert "function vRep(){return factoryRenderReportsScreen();}" in LEGACY_JS
    index = (ROOT / "legacy" / "index.html").read_text(encoding="utf-8")
    sw = (ROOT / "legacy" / "sw.js").read_text(encoding="utf-8")
    assert _pos(index, "./js/ui/screens/reports.js") < _pos(index, "./js/app.js")
    assert _ref(sw, "./js/ui/screens/reports.js")


def test_sidebar_screen_management_renderer_is_separate() -> None:
    assert "function factoryRenderScreenManagementScreen(withBack=false)" in LEGACY_SCREEN_MANAGEMENT_JS
    assert "function vScreens(withBack=false){return factoryRenderScreenManagementScreen(withBack);}" in LEGACY_JS
    index = (ROOT / "legacy" / "index.html").read_text(encoding="utf-8")
    sw = (ROOT / "legacy" / "sw.js").read_text(encoding="utf-8")
    assert _pos(index, "./js/ui/screens/screen-management.js") < _pos(index, "./js/app.js")
    assert _ref(sw, "./js/ui/screens/screen-management.js")


def test_shared_dom_enhancements_are_separate_from_business_core() -> None:
    assert "function factoryEnh()" in LEGACY_ENHANCEMENTS_JS
    assert "function factoryEnhanceCombos(root)" in LEGACY_ENHANCEMENTS_JS
    assert "function factoryEnhanceNameSelects(root)" in LEGACY_ENHANCEMENTS_JS
    assert "function factoryEnhanceNameSelects(root)" not in LEGACY_JS
    assert "const DATE_BOX_DISPLAY=" in LEGACY_ENHANCEMENTS_JS
    assert "function factoryRefreshEndDates()" in LEGACY_ENHANCEMENTS_JS
    assert "function factoryStartDayRollover()" in LEGACY_ENHANCEMENTS_JS
    assert "function tableSync(root)" in LEGACY_ENHANCEMENTS_JS
    assert "function normalizeTable(t)" in LEGACY_ENHANCEMENTS_JS
    assert "function tableLabels(t)" in LEGACY_ENHANCEMENTS_JS
    assert "const tableSyncObserver=new MutationObserver" in LEGACY_ENHANCEMENTS_JS
    assert "function tableSync(root)" not in LEGACY_JS
    assert "function enh(){return factoryEnh();}" in LEGACY_JS
    assert "enh=factoryEnh" not in LEGACY_JS
    assert "factorySelectObserver.observe(document.body" in LEGACY_JS
    index = (ROOT / "legacy" / "index.html").read_text(encoding="utf-8")
    sw = (ROOT / "legacy" / "sw.js").read_text(encoding="utf-8")
    assert _pos(index, "./js/ui/enhancements.js") < _pos(index, "./js/app.js")
    assert _ref(sw, "./js/ui/enhancements.js")


def test_legacy_browser_smoke_uses_username_and_covers_ai() -> None:
    smoke = (ROOT / "scripts" / "check_legacy.py").read_text(encoding="utf-8")
    assert 'os.environ["MSFACTORY_DEMO_USERNAME"]' in smoke
    assert 'page.fill("#auth-username", USERNAME)' in smoke
    assert '("ai", "المساعد الذكي")' in smoke


def test_legacy_tab_renderer_does_not_join_the_joined_html_string() -> None:
    draw_tabs = LEGACY_TABS_JS
    assert '$g("#tabs").innerHTML=TB.map(t=>{' in draw_tabs
    assert '}).join("")' in draw_tabs
    assert 'U(TB,t=>' not in draw_tabs
    index = (ROOT / "legacy" / "index.html").read_text(encoding="utf-8")
    sw = (ROOT / "legacy" / "sw.js").read_text(encoding="utf-8")
    assert _pos(index, "./js/ui/tabs.js") < _pos(index, "./js/app.js")
    assert _ref(sw, "./js/ui/tabs.js")


def test_table_headers_use_the_program_brand_color() -> None:
    assert "table th{background:var(--pr-fill);color:var(--on-pr)}" in LEGACY_CSS
    assert "background: var(--pr-fill) !important;" in LEGACY_TABLES_CSS
    assert ".factory-voucher-split th" in LEGACY_TABLES_CSS


def test_selected_filter_controls_use_the_program_brand_color() -> None:
    assert 'button.g.on,button.g[aria-pressed="true"]' in LEGACY_CSS
    assert '.filter-card button[aria-pressed="true"]' in LEGACY_CSS


def test_date_inputs_do_not_use_blue_focus_glow_and_home_period_requires_apply() -> None:
    assert 'box-shadow:none!important' in LEGACY_CSS
    assert 'home-period-apply' in LEGACY_HOME_JS
    assert 'el.hasAttribute("data-home-period-field")' not in LEGACY_JS[LEGACY_JS.index('document.addEventListener("focusout",event=>'):LEGACY_JS.index('function vHome()')]


def test_legacy_date_filters_allow_native_keyboard_entry_and_explicit_apply() -> None:
    assert 'data-filter-date-field="1" type="date"' in LEGACY_JS
    assert 'type="number" inputmode="decimal"' in LEGACY_JS
    assert 'type="search" inputmode="search"' in LEGACY_JS
    assert 'inputmode="none"' not in LEGACY_JS
    assert 'filter-date-apply' in LEGACY_JS
    focusout_start = LEGACY_JS.index("function factoryHandleGlobalSearchEvent(event)")
    focusout_end = LEGACY_JS.index("function clearFactoryFilters(k)", focusout_start)
    assert "factorySearchApply(input)" in LEGACY_JS[focusout_start:focusout_end]
    assert "commitFilterDateGroup" not in LEGACY_JS[focusout_start:focusout_end]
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
    assert "background-color: var(--pr-fill) !important;" in LEGACY_TABLES_CSS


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
    assert "data-period-apply" in (ROOT / "legacy" / "js" / "ui" / "screens" / "dashboard.js").read_text(encoding="utf-8")
    dashboard = (ROOT / "legacy" / "js" / "ui" / "screens" / "dashboard.js").read_text(encoding="utf-8")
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
    assert "function factorySyncDateBoxes(" in LEGACY_ENHANCEMENTS_JS
    assert "factory-date-display" in LEGACY_ENHANCEMENTS_JS
    # The native text must be invisible, otherwise two dates are drawn.
    assert ".factory-date-native{" in LEGACY_CSS
    native = LEGACY_CSS.split(".factory-date-native{")[1].split("}")[0]
    assert "color:transparent!important" in native
    # The layer must not swallow taps: the picker still has to open.
    layer = LEGACY_CSS.split(".factory-date-display{")[1].split("}")[0]
    assert "pointer-events:none" in layer
    # And it must be inserted around the input, never around the whole label.
    sync = LEGACY_ENHANCEMENTS_JS.split("function factorySyncDateBoxes(")[1].split("\n}")[0]
    assert 'document.createElement("span")' in sync
    assert "box.appendChild(el)" in sync


def test_selects_are_typed_into_in_place_not_a_second_box_above_them() -> None:
    """One field per select that filters its own options, plus no duplicate box."""
    assert "factoryInstallSelectSearch" not in LEGACY_JS
    assert "اكتب هنا لتصفية القائمة" not in LEGACY_JS
    assert "factory-select-search-control" not in LEGACY_JS
    assert ".factory-select-search-control" not in LEGACY_CSS
    filter_css = read("legacy/css/msfactory-rebuild.css")
    assert ".filter-card .filter-actions" in filter_css


def test_combobox_keeps_the_native_select_for_existing_callers() -> None:
    """Callers read and assign select.value; the enhancement must not break that."""
    assert "function factoryEnhanceCombos(root)" in LEGACY_ENHANCEMENTS_JS
    assert 'select.classList.add("fc-native")' in LEGACY_ENHANCEMENTS_JS
    assert ".fc>.fc-native{" in LEGACY_CSS
    assert "factoryEnhanceCombos(root);" in LEGACY_ENHANCEMENTS_JS


def test_form_controls_cannot_overflow_their_cell() -> None:
    """min-width:auto on a grid child lets a long value push the control off-screen."""
    assert ".row>*,.filter-card .filter-controls>*{min-width:0}" in LEGACY_CSS
    assert "input,select,textarea{font-size:15px;width:100%;max-width:100%;min-width:0" in LEGACY_CSS


def test_dashboard_filter_selected_state_uses_program_color() -> None:
    assert ".dash-period-bar .dash-period-chip.is-on" in LEGACY_DASHBOARD_CSS



def test_applying_home_period_closes_the_panel_like_the_dashboard() -> None:
    """Applying is the end of the edit, so the panel folds away.

    The summary and the dashboard render the same period bar and must behave
    the same way; leaving one open and closing the other made the identical
    button look unreliable.
    """
    start = LEGACY_JS.index("function commitHomePeriod(card)")
    end = LEGACY_JS.index('document.addEventListener("input"', start)
    commit = LEGACY_JS[start:end]
    assert "closeHomePeriod(card)" in commit
    assert "same behaviour as the dashboard" in commit


def test_applying_dashboard_period_closes_the_panel() -> None:
    start = LEGACY_DASHBOARD_JS.index("if (e.target.closest('[data-period-apply]'))")
    end = LEGACY_DASHBOARD_JS.index("const preset = e.target.closest", start)
    apply = LEGACY_DASHBOARD_JS[start:end]
    assert "fields.hidden = true" in apply
    assert "DASH_PERIOD_OPEN = false" in apply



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
    statements = LEGACY_STATEMENTS_JS
    timeline = LEGACY_TIMELINE_JS
    assert 'class="filter-date-panel"' in statements
    assert 'filter-date-toggle' in statements
    assert 'data-filter-group=' in statements
    assert 'fbar(key,' in timeline
    assert 'function factoryFbar(k,cfg)' in LEGACY_JS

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


def test_balance_sheet_keeps_cash_and_retained_earnings_when_they_have_activity() -> None:
    start = LEGACY_JS.index("function bsHtml(")
    block = LEGACY_JS[start:LEGACY_JS.index("function vStatements()", start)]
    assert 'Math.abs(cashT)>1e-9||cashActivity' in block
    assert 'Math.abs(re)>1e-9||incomeExpenseActivity' in block


def test_summary_detail_keys_use_the_card_heading_not_its_position() -> None:
    source = LEGACY_ENHANCEMENTS_JS
    start = source.index('root.querySelectorAll(".summary-details")')
    end = source.index('root.querySelectorAll("[data-factory-global-search]")', start)
    block = source[start:end]
    assert 'd.closest(".sc")' in block
    assert 'cardEl?.querySelector(".sh b")' in block
    assert 'k="factory-summary-open:"+((CUR&&CUR.sid)||tab)+":"+title;' in block
    assert '":"+i+":"' not in block

def test_startup_render_cannot_block_listener_registration() -> None:
    assert 'try{migrate();applyPref();netUp();go("home");}catch(err)' in LEGACY_JS
    assert 'document.addEventListener("toggle"' in LEGACY_ENHANCEMENTS_JS

def test_financial_statements_keep_zero_balance_accounts_with_actual_activity() -> None:
    income = LEGACY_JS[LEGACY_JS.index("function isHtml("):LEGACY_JS.index("let HOME_PERIOD_OVERRIDE")]
    balance = LEGACY_JS[LEGACY_JS.index("function bsHtml("):LEGACY_JS.index("function vStatements(")]
    assert "factoryStatementAccountVisible(a,B(a),fr,to)" in income
    assert 'factoryStatementAccountVisible(a,B(a),"",to)' in balance
    activity_start = LEGACY_JS.index("function factoryHasAccountMovement(")
    activity_end = LEGACY_JS.index("function factoryStatementAccountVisible(", activity_start)
    activity = LEGACY_JS[activity_start:activity_end]
    assert "Math.abs(Number(l.dr)||0)>1e-9" in activity
    assert "Math.abs(Number(l.cr)||0)>1e-9" in activity
    assert "(!from||l.d>=from)" in activity
    assert "(!to||l.d<=to)" in activity

def test_filter_date_fields_have_a_single_non_overlapping_responsive_layout() -> None:
    assert ".filter-date-panel .filter-date-field" in LEGACY_CSS
    assert "grid-template-columns:minmax(0,1fr)" in LEGACY_CSS
    assert "direction:ltr;text-align:center" in LEGACY_CSS
    assert ".filter-actions{grid-column:1/-1" in LEGACY_CSS


def test_warehouse_tree_uses_nested_rows_without_repeating_parent_names() -> None:
    source = LEGACY_ENHANCEMENTS_JS
    start = source.index("function warehouseTreeHtml(parent,level)")
    end = source.index("function warehouseParentOptions", start)
    renderer = source[start:end]
    assert 'factoryEsc(w.name||"")' in renderer
    assert "whPath(w.id)" not in renderer
    assert "warehouseTreeHtml(w.id,level+1)" in renderer
    assert 'data-warehouse-level=' in renderer

def test_filter_controls_share_available_horizontal_space_before_wrapping() -> None:
    assert "grid-template-columns:repeat(auto-fit,minmax(min(100%,155px),1fr))!important" in LEGACY_CSS
    assert ".filter-card>.filter-controls>.factory-global-search" in LEGACY_CSS
    assert "grid-column:auto!important" in LEGACY_CSS
    filter_css = read("legacy/css/msfactory-rebuild.css")
    assert ".filter-card .filter-actions" in filter_css
    assert "@media(max-width:420px)" in LEGACY_CSS

def test_boot_branding_cache_waits_for_database_hydration() -> None:
    """A cached DB-confirmed logo survives the empty startup shell."""
    start = LEGACY_JS.index("function cachePublicFactoryBranding()")
    block = LEGACY_JS[start : LEGACY_JS.index("function nav()", start)]
    assert "!S?.__hydrated" in block
    assert "previous.logo" in block
    replace = LEGACY_JS[LEGACY_JS.index("window.__factoryReplaceArrays=") : LEGACY_JS.index("const sv=")]
    assert "S.__hydrated=true" in replace
    assert "cachePublicFactoryBranding()" in replace
    assert "resetAsk" not in LEGACY_JS and "resetAll" not in LEGACY_JS
    assert "mgr6-cloud-effect-tombstones" not in LEGACY_JS


def test_new_document_and_production_forms_do_not_preselect_choices() -> None:
    doc_start = LEGACY_JS.index("function docForm(")
    doc_block = LEGACY_JS[doc_start : LEGACY_JS.index("function fillIt()", doc_start)]
    assert '<select id="fa"><option value="">— اختر حساب البند —</option>' in doc_block
    add_f = LEGACY_JS[LEGACY_JS.index("function addF()") : LEGACY_JS.index("async function scanCam()")]
    assert 'if(!a){toast("اختر حساب البند أولًا");return}' in add_f
    fill = LEGACY_ENHANCEMENTS_JS[LEGACY_ENHANCEMENTS_JS.index("function fillProductionMaterialItems()") : LEGACY_ENHANCEMENTS_JS.index("function addProductionMaterial()")]
    assert "'<option value=\"\">— اختر المادة —</option>'" in fill
    po_start = LEGACY_JS.index("function poForm(")
    po_block = LEGACY_JS[po_start : LEGACY_JS.index("function applyG()", po_start)]
    assert '<select id="xa"><option value="">— اختر حساب التكلفة —</option>' in po_block
    add_x = LEGACY_JS[LEGACY_JS.index("function addX()") : LEGACY_JS.index("function drawP()")]
    assert 'if(!a){toast("اختر حساب التكلفة أولًا");return}' in add_x
    save_x = LEGACY_JS[LEGACY_JS.index("async function saveX(") : LEGACY_JS.index("async function saveX(")+900]
    assert 'if(!a){toast("اختر حساب التكلفة أولًا");return}' in save_x

def test_combobox_proxies_inherit_the_select_prompt_as_their_hint() -> None:
    """The visible field of every picker was a bare empty box.

    Selects are replaced by a text input for type-to-filter; the proxy carried
    no placeholder, so a picker the user had not touched showed nothing at all.
    """
    start = LEGACY_ENHANCEMENTS_JS.index("function factoryEnhanceCombos(")
    block = LEGACY_ENHANCEMENTS_JS[start : start + 3000]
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
    assert rows.count("factoryAttr(key)") == 3, "the selector and both arrows must use the attribute-safe helper"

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
    assert "else if(dateCol>=0)sort(dateCol,-1,false)" in LEGACY_ENHANCEMENTS_JS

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
    assert _ref(index_html, "./js/ui/screens/dashboard.js")
    assert _ref(index_html, "./js/app.js")
    assert _ref(index_html, "./js/database-first.js")
    database_first = (ROOT / "legacy" / "js" / "database-first.js").read_text(encoding="utf-8")
    assert _ref(database_first, "./read-bridge.js")
    assert _ref(database_first, "./write-bridge.js")
    assert _ref(index_html, "./js/error-tracker.js")
    assert re.search(r"const VERSION = 'factory-v\d+';", service_worker)
    assert "preview-ui.js" not in index_html
    assert "preview-ui.css" not in index_html
    assert "preview-ui" not in service_worker
    write_bridge = (ROOT / "legacy" / "js" / "write-bridge.js").read_text(encoding="utf-8")
    lifecycle = (ROOT / "legacy" / "js" / "lifecycle.js").read_text(encoding="utf-8")
    assert _ref(write_bridge, "./read-bridge.js")
    assert _ref(lifecycle, "./read-bridge.js")
    assert "'./js/error-redaction.mjs'" in service_worker

def test_employee_screen_access_maps_to_legacy_capability_groups() -> None:
    assert 'emp:"team"' in LEGACY_JS
    assert 'team:selected.includes("emp")' in LEGACY_JS
    assert "if (['read','write'].includes(screenAccess.emp)) allowed.add('team');" in LEGACY_SUPABASE_JS
    assert "if (['bank','coa','je','set'].some((screen) => ['read','write'].includes(screenAccess[screen])))" in LEGACY_SUPABASE_JS


LEGACY = ROOT / "legacy"


def test_manager_history_details_render_the_selected_job_report():
    source = (LEGACY / "js" / "manager-history.js").read_text(encoding="utf-8")

    assert "jobReport(activeJob)" in source
    assert "activeJob.window.arError(report" not in source


def test_manager_history_startup_read_is_admin_scoped_and_selects_needed_fields():
    source = (LEGACY / "js" / "manager-history.js").read_text(encoding="utf-8")

    assert "context.legacyProfile?.is_admin" in source
    assert 'select("id,business_name,business_key,status,created_at,started_at,report")' in source


def test_manager_import_iso_date_regex_matches_digit_groups():
    source = (LEGACY / "js" / "manager-local-import.js").read_text(encoding="utf-8")

    assert r"/^\d{4}-\d{2}-\d{2}(?:T|$)/" in source
    assert r"/^\\d{4}-\\d{2}-\\d{2}(?:T|$)/" not in source



def test_manager_history_script_version_matches_page_and_service_worker():
    index_html = (LEGACY / "index.html").read_text(encoding="utf-8")
    service_worker = (LEGACY / "sw.js").read_text(encoding="utf-8")

    assert _ref(index_html, "./js/manager-history.js")
    assert _ref(service_worker, "'./js/manager-history.js")
    assert "manager-history.js?v=7" not in index_html
    assert "manager-history.js?v=7" not in service_worker

def test_manager_history_defers_payload_transfer_and_html_until_needed():
    source = (LEGACY / "js" / "manager-history.js").read_text(encoding="utf-8")

    assert 'select("id,entity,external_key,label")' in source
    assert 'select("payload")' in source
    assert 'select("id,payload")' in source
    assert "loadPayload(row,row.jobId)" in source
    assert "loadPayloadsForSearch(activeJob.id)" in source
    assert "stagedRowsById.get(details.dataset.rowId)" in source
    assert "target.innerHTML=renderPayload(payload,row.entity)" in source
    assert "rowSearchCache.get(row)" in source
    assert "rowSearchCache.delete(row)" in source
    assert 'select("id,entity,external_key,label,payload")' not in source


WORKFLOWS = ROOT / ".github" / "workflows"


def test_preview_deploy_rejects_refs_that_do_not_contain_main():
    source = (WORKFLOWS / "deploy-preview.yml").read_text(encoding="utf-8")

    assert "git fetch origin --no-tags +refs/heads/main:refs/remotes/origin/main +refs/heads/preview:refs/remotes/origin/preview" in source
    assert "git merge-base --is-ancestor origin/main \"$TESTED_SHA\"" in source
    assert "current_preview=\"$(git rev-parse origin/preview)\"" in source
    assert "MSFACTORY_CLOUDFLARE_ACCOUNT_ID" in source
    assert 'grep -Fq "$MSFACTORY_CLOUDFLARE_ACCOUNT_ID" /tmp/cloudflare-whoami.txt' in source
    assert "Set the repository variable MSFACTORY_CLOUDFLARE_ACCOUNT_ID" in source
    assert "d6d9e923e57e3b039156162fc231617e" not in source
    assert "b104119c82a95a362525a2c1467cf7e0" not in source

def test_preview_deploy_rechecks_main_before_applying_production_migrations():
    workflow = read(".github/workflows/deploy-preview.yml")
    step = workflow.split("Reconfirm Preview head immediately before applying Production migrations", 1)[1].split(
        "Apply and verify pending Production database migrations", 1
    )[0]
    assert "+refs/heads/main:refs/remotes/origin/main" in step
    assert 'git merge-base --is-ancestor origin/main "$TESTED_SHA"' in step


def test_preview_deploy_runs_only_after_successful_ci_for_current_preview_head():
    source = (WORKFLOWS / "deploy-preview.yml").read_text(encoding="utf-8")
    ci = (WORKFLOWS / "ci.yml").read_text(encoding="utf-8")

    assert "workflow_run:" in source
    assert 'workflows: ["CI"]' in source
    assert "branches: [preview]" in source
    assert "github.event.workflow_run.conclusion == 'success'" in source
    assert "github.event.workflow_run.event == 'push'" in source
    assert "github.event.workflow_run.head_branch == 'preview'" in source
    assert "ref: ${{ github.event.workflow_run.head_sha }}" in source
    assert 'if [ "$current_preview" != "$TESTED_SHA" ]' in source
    assert "This stale deployment is blocked" in source
    assert "Reconfirm Preview head immediately before applying Production migrations" in source
    assert "Preview changed during the build" in source
    assert "'preview'," in ci
    assert "on:\n  push:" not in source


def test_production_deploy_requires_current_main_and_live_supabase_target():
    source = (WORKFLOWS / "deploy-production.yml").read_text(encoding="utf-8")

    assert "workflow_dispatch" not in source
    assert "github.event.workflow_run.event == 'push'" in source
    assert "github.event.workflow_run.head_branch == 'main'" in source
    assert "git merge-base --is-ancestor origin/main HEAD" in source
    assert "git fetch origin --no-tags +refs/heads/main:refs/remotes/origin/main" in source
    assert "lwdoxnetioqtgmkloygp.supabase.co" in source
    assert "wgdldjvmjrvpzqivauii.supabase.co" in source
    assert "MSFACTORY_CLOUDFLARE_ACCOUNT_ID" in source
    assert 'grep -Fq "$MSFACTORY_CLOUDFLARE_ACCOUNT_ID" /tmp/cloudflare-whoami.txt' in source
    assert "Set the repository variable MSFACTORY_CLOUDFLARE_ACCOUNT_ID" in source
    assert "d6d9e923e57e3b039156162fc231617e" not in source
    assert "b104119c82a95a362525a2c1467cf7e0" not in source


def test_vendored_supabase_client_matches_locked_dependency_version():
    lock = json.loads((ROOT / "cloudflare" / "package-lock.json").read_text(encoding="utf-8"))
    version = lock["packages"]["node_modules/@supabase/supabase-js"]["version"]
    vendor = (ROOT / "legacy" / "vendor" / "supabase-js.mjs").read_text(encoding="utf-8")

    assert f'var Li="{version}"' in vendor


def test_screen_modules_keep_business_mutations_in_the_application_layer() -> None:
    """Extracted renderers must not run app-dependent business code before app.js."""
    assert "saveJ=function" not in LEGACY_JOURNAL_JS
    assert "localAssistantAnswer=function" not in LEGACY_JOURNAL_JS
    assert "function saveJ()" in LEGACY_JS
    assert "oldLedger=old?S.L.filter" in LEGACY_JS
    assert "function localAssistantAnswer(" in LEGACY_JS
    assert LEGACY_JS.index("function localAssistantAnswer(") < LEGACY_JS.index(
        "const factoryAssistantAnswerBeforeOrderCost=localAssistantAnswer;"
    )
    assert "function employeeView(" in LEGACY_EMPLOYEES_JS
    assert "function openAssistantPartnerStatement(" in LEGACY_JS
    assert "function assistantQuickProductionCost(" in LEGACY_JS
    assert "function openAssistantPartnerStatement(" not in LEGACY_ASSISTANT_JS
    assert "function assistantQuickProductionCost(" not in LEGACY_ASSISTANT_JS


def test_retired_preview_shell_is_removed_and_main_screen_modules_are_direct() -> None:
    index_html = (ROOT / "legacy" / "index.html").read_text(encoding="utf-8")
    service_worker = (ROOT / "legacy" / "sw.js").read_text(encoding="utf-8")
    assert "preview-ui.js" not in index_html
    assert "preview-ui.css" not in index_html
    assert "preview-ui" not in service_worker
    assert not (ROOT / "legacy" / "js" / "preview-ui.js").exists()
    assert not (ROOT / "legacy" / "css" / "preview-ui.css").exists()
    assert not (ROOT / "preview.html").exists()
    assert not (ROOT / "legacy" / "css" / "dashboard.css").exists()
    assert (ROOT / "legacy" / "js" / "ui" / "screens" / "dashboard.js").exists()
    assert (ROOT / "legacy" / "css" / "screens" / "dashboard.css").exists()
    assert "window.factoryPreviewRenderers" not in LEGACY_HOME_JS
    assert "window.factoryPreviewRenderers" not in LEGACY_STATEMENTS_JS
    assert "window.factoryPreviewRenderers" not in LEGACY_DOCUMENTS_JS
    assert "window.factoryPreviewRenderers" not in LEGACY_VOUCHERS_JS
    assert "function factoryRenderHomeScreen()" in LEGACY_HOME_JS
    assert "function factoryRenderStatementsScreen()" in LEGACY_STATEMENTS_JS
    assert "function factoryRenderDocumentsScreen(t)" in LEGACY_DOCUMENTS_JS
    assert "function factoryRenderVouchersScreen(dir)" in LEGACY_VOUCHERS_JS
    assert "function factoryRenderSidebar()" in LEGACY_SIDEBAR_JS
    assert "window.factorySidebarOrder=factorySidebarOrder" in LEGACY_SIDEBAR_JS
    assert "referenceGroups" not in LEGACY_SIDEBAR_JS
    assert "function factoryAppearance()" in LEGACY_SETTINGS_JS



def test_extracted_screens_keep_required_runtime_dependencies() -> None:
    """Screen modules must retain the app helpers they call after extraction."""
    for name in (
        "factoryCoaChildren", "factoryCoaTreeBalance", "showProductionDetails",
        "renderProductionDetails", "exportCashMovements", "printAllStockLabels",
        "stockScanStop", "stockScanOpen", "stockScanFind", "stockScanCamera",
        "stockMovementChooser", "openStockMovement", "exportActiveTable",
    ):
        assert f"function {name}(" in LEGACY_JS or f"async function {name}(" in LEGACY_JS
    assert 'let factoryProductionSelection="";' in LEGACY_JS
    assert "let FACTORY_STOCK_SCAN_STREAM=null,FACTORY_STOCK_SCAN_ACTIVE=false;" in LEGACY_JS
    assert "const EMP_PERMISSION_TEMPLATES={" in LEGACY_JS
    assert "let managerImportState={businesses:[],selected:null,lastResult:null};" in LEGACY_JS
    assert "const dlines=" in LEGACY_JS
    assert "let PVR={rows:[],cols:[]};" in LEGACY_JS
    assert "const PD={" in LEGACY_JS


def test_business_mutations_stay_out_of_ui_enhancements() -> None:
    for name in ("factorySaveAcc", "factorySaveAccName", "factoryAddWh"):
        assert f"function {name}(" in LEGACY_JS or f"async function {name}(" in LEGACY_JS
        assert f"function {name}(" not in LEGACY_ENHANCEMENTS_JS
        assert f"async function {name}(" not in LEGACY_ENHANCEMENTS_JS
    for name in ("factoryVParty", "factoryVCoa", "factoryDrawP", "accountRow", "accountTreeBalance"):
        assert f"function {name}(" not in LEGACY_ENHANCEMENTS_JS
    assert "saveAcc=factorySaveAcc;" in LEGACY_JS
    assert "saveAccName=factorySaveAccName;" in LEGACY_JS
    assert "saveWh=factorySaveWh;" not in LEGACY_JS
    assert "function factorySaveWh(" not in LEGACY_JS
    assert "addWh=factoryAddWh;" in LEGACY_JS
    assert "function factoryDelRef(" in LEGACY_ENHANCEMENTS_JS
    assert "function factoryDelRef(" not in LEGACY_JS
    assert "delRef=factoryDelRef;" in LEGACY_JS
    assert "delRef=factoryDelRef;" not in LEGACY_ENHANCEMENTS_JS
    assert "undoRef(" not in LEGACY_JS
    bridge = read("legacy/js/write-bridge.js")
    assert "function wrapDocumentDelete()" in bridge
    assert "window.delGo = wrapped" in bridge
    assert "await writeQueue.enqueue(operation, work, runWork)" in bridge



def test_document_review_helpers_have_one_owner_before_app_runtime() -> None:
    for name in ("partyPhone", "partnerReferenceExists", "unlinkedPartyRows", "unlinkedPartyReview"):
        assert f"function {name}(" in LEGACY_DOCUMENTS_JS
        assert f"function {name}(" not in LEGACY_JS
    for name in ("reviewDateSortKey", "reviewHtmlEscape", "reviewInlineArg", "jsArg"):
        assert f"const {name}=" in LEGACY_DOCUMENTS_JS
        assert f"const {name}=" not in LEGACY_JS
    index = (ROOT / "legacy" / "index.html").read_text(encoding="utf-8")
    assert _pos(index, "./js/ui/screens/documents.js") < _pos(index, "./js/app.js")


def test_searchable_dropdowns_are_portalled_and_positioned_outside_modal_clipping():
    start = LEGACY_ENHANCEMENTS_JS.index("function factoryEnhanceNameSelects(root)")
    end = LEGACY_ENHANCEMENTS_JS.index("const DATE_BOX_DISPLAY", start)
    enhancer = LEGACY_ENHANCEMENTS_JS[start:end]
    overlays = read("legacy/css/overlays.css")
    assert 'list.dataset.factoryDropdownPortal="1"' in enhancer
    assert 'list.style.position="fixed"' in enhancer
    assert 'list.style.zIndex="100150"' in enhancer
    assert 'list.style.top=showAbove?"auto"' in enhancer
    assert 'window.visualViewport?.addEventListener("resize",onViewportChange)' in enhancer
    assert "factoryEnsureOverlayStyles();" in enhancer
    assert ".factory-search-options{" in overlays
    assert 'event.target?.closest?.("[data-factory-dropdown-portal]")' in LEGACY_DIALOGS_JS

def test_invoice_editor_uses_a_compact_responsive_dialog():
    assert "factory-modal-invoice" in LEGACY_DIALOGS_JS
    assert ".factory-modal-panel.factory-modal-invoice" in LEGACY_DIALOGS_CSS
    assert "width:min(880px,calc(100vw - 28px))" in LEGACY_DIALOGS_CSS


def test_nested_modal_back_and_outside_dismissal_preserve_parent_context():
    assert "if(CUR!==t)return false" in LEGACY_DIALOGS_JS
    assert "closeTab(target)" in LEGACY_DIALOGS_JS
    assert "t.restoreScroll=rememberScroll()" in LEGACY_DIALOGS_JS


def test_sidebar_drawer_breakpoint_matches_javascript_and_releases_layout_width():
    assert "window.innerWidth <= 860" in LEGACY_JS
    assert "@media(max-width:860px)" in LEGACY_CSS
    drawer_start = LEGACY_CSS.index("@media(max-width:860px)")
    drawer = LEGACY_CSS[drawer_start:]
    assert "#app{display:flex" in LEGACY_CSS
    assert "#sb{position:fixed" in drawer
    assert "#sb.open{transform:none}" in drawer
    assert "#cn{width:100%;min-width:0" in drawer


def test_customer_supplier_statement_has_running_debit_credit_and_document_actions():
    assert "function partnerStatementActions(row)" in LEGACY_JS
    assert "actionSrc" in LEGACY_JS and "actionId" in LEGACY_JS
    assert "<th>مدين</th><th>دائن</th><th>الرصيد</th>" in LEGACY_JS
    assert "إجراءات" in LEGACY_JS
    assert "invoiceEditAction(record)" in LEGACY_JS
    assert "factoryPermissionScreenForSource(src,record?.id)" in LEGACY_JS
    assert 'can("del",permissionScreen)' in LEGACY_JS
    assert "delRef('vch'," in LEGACY_JS and "delRef('je'," in LEGACY_JS
    assert "factory-party-statement-summary" in LEGACY_JS
    assert "function mapJournal(rows)" in (ROOT / "legacy/js/read-bridge.js").read_text(encoding="utf-8")


def test_warehouse_name_edit_uses_one_guarded_server_first_handler():
    start = LEGACY_JS.index("async function saveWh(id)")
    end = LEGACY_JS.index("function addWh()", start)
    handler = LEGACY_JS[start:end]
    assert 'const w=S.wh.find' in handler
    assert 'field=$("#wn2")' in handler
    assert 'if(!field){' in handler
    assert 'apiJson("/inventory/warehouses/"' in handler
    assert 'await sv()' not in handler
    assert '$("#wnparent2").value' not in handler
    assert "function factorySaveWh(" not in LEGACY_JS


def test_action_icons_have_semantic_color_and_motion_states():
    css = read("legacy/css/msfactory-rebuild.css")
    assert 'button.dataset.factoryActionIcon=name' in LEGACY_ENHANCEMENTS_JS
    for action in ("view", "edit", "delete", "undo", "print", "start", "deliver"):
        assert f'.factory-icon-action[data-factory-action-icon="{action}"]' in css
    assert ".factory-icon-action:hover" in css
    assert ".factory-icon-action:focus-visible" in css
    assert "prefers-reduced-motion:reduce" in css


def test_settings_screen_uses_compact_content_driven_groups():
    css = read("legacy/css/msfactory-rebuild.css")
    screen = read("legacy/js/ui/screens/settings.js")
    assert "factory-settings-groups" in screen
    assert ".factory-settings-groups{display:grid" in css
    assert ".factory-settings-group{display:flex;flex-direction:column;gap:12px;min-width:0;min-height:0" in css
    assert "align-content:start" in css


def test_reports_catalogue_is_searchable_and_groups_collapse_when_empty():
    reports = read("legacy/js/ui/screens/reports.js")
    css = read("legacy/css/msfactory-rebuild.css")
    assert "function factoryFilterReports(value)" in reports
    assert 'oninput="factoryFilterReports(this.value)"' in reports
    assert "group.hidden=visible===0" in reports
    assert ".factory-report-group[hidden]" in css


def test_assistant_uses_in_screen_partner_and_work_order_selectors():
    assistant = read("legacy/js/ui/screens/assistant.js")
    app = read("legacy/js/app.js")
    assert "assistant-partner-kind" in assistant and "assistant-partner-id" in assistant
    assert "assistant-production-order" in assistant
    assert "function assistantQuickProductionCost()" in app
    assert "prompt(" not in assistant


def test_manager_import_party_statements_resolve_source_documents_by_journal_id():
    read_bridge = read("legacy/js/read-bridge.js")
    app = read("legacy/js/app.js")
    assert "jeId: inv.journal_entry_id ?? null" in read_bridge
    assert "['manual','reversal'].includes(entry.source_type)" in read_bridge
    assert 'sourceType==="manager_import"' in app
    assert 'String(x.jeId)===String(journal?.id||"")' in app
    assert "actionSrc=doc?\"doc\":voucher?\"vch\":journal?(sourceType===\"manager_import\"?\"manager_import\":\"je\"):row.src" in app
    assert "partnerStatementActions(row)" in app


def test_account_tree_cards_follow_visible_rows_and_expansion_state():
    screen = read("legacy/js/ui/screens/chart-of-accounts.js")
    css = read("legacy/css/msfactory-rebuild.css")
    assert "factory-coa-section" in screen
    assert "toggleAccountTree" in screen
    assert "localStorage" in screen
    section_start = css.index(".factory-coa-section{")
    section_rule = css[section_start:css.index("}", section_start)]
    assert "height:auto!important" in section_rule
    assert "min-height:0!important" in section_rule
    assert "align-self:start" in section_rule
    assert '.factory-coa-section .account-tree-toggle[aria-expanded="true"]' in css
    assert ".factory-coa-section>.factory-table-scroll{height:auto!important;max-height:none!important" in css


def test_global_form_density_scales_down_with_viewport_width():
    css = read("legacy/css/msfactory-rebuild.css")
    assert "--fs-md:clamp(13px" in css
    assert "--ctl-h:clamp(37px" in css
    assert "@media(max-width:480px)" in css
    assert "--tbl-cell-x:7px" in css


def test_movement_detail_shows_edit_button_or_explicit_eligibility_reason():
    app = read("legacy/js/app.js")
    assert 'class="g factory-icon-action" onclick="editRef(\'doc\'' in app
    assert "فاتورة الشراء مرتبطة بسداد" in app
    assert "لا يمكن تعديل أمر إنتاج بدأ التنفيذ أو اكتمل" in app
    assert "editableRecord" in app and "التعديل غير متاح" in app


def test_report_search_shows_an_empty_state_when_no_results_match():
    reports = read("legacy/js/ui/screens/reports.js")
    assert 'id="factory-report-empty"' in reports
    assert 'empty.hidden=count>0' in reports


def test_filter_row_order_actions_and_session_period_visibility():
    app = read("legacy/js/app.js")
    css = read("legacy/css/msfactory-rebuild.css")
    start = app.index("function factoryFbar(k,cfg)")
    end = app.index("function filterAdvancedToggle", start)
    fbar = app[start:end]
    assert 'if(typeof FL[k]._dateOpen!=="boolean")FL[k]._dateOpen=false;' in fbar
    assert "dateOpen=!!FL[k]._dateOpen" in fbar
    assert 'mainCfg.filter(c=>c[1]!=="date"' in fbar
    assert 'search+fields+\'<div class="filter-actions">\'+actions+\'</div>' in fbar
    assert 'class="row filter-controls">' in fbar
    assert "filter-actions" in fbar and "dateToggle+periods" in fbar
    assert 'class="g filter-clear"' in fbar
    assert "clearFactoryFilters" in fbar
    assert "commitFilterDateGroup" in fbar
    assert "function persistFilterDateUi(key,open)" in app
    assert "persistFilterDateUi(key,open);" in app
    assert "FILTER_DATE_UI_KEY" not in app
    assert ".filter-card .filter-actions" in css
    assert "flex:1 1 100%!important;width:100%!important;margin-inline-start:0!important" in css
    assert ".filter-card .filter-controls{grid-template-columns" not in css
    assert "grid-column:span 2!important;align-items:flex-end!important" not in css
    assert ".filter-value-field.factory-global-search::before" in css
    assert "height:38px!important" in css

def test_shared_filter_renderer_has_no_legacy_duplicate():
    app = read("legacy/js/app.js")
    assert "function fbar(k,cfg)" not in app
    assert "var fbar=factoryFbar;" in app


def test_date_and_searchable_select_wrappers_do_not_stretch_form_rows_on_desktop() -> None:
    css = read("legacy/css/msfactory-rebuild.css")
    for root in ("#cn main", "#m"):
        assert f"{root} .fpage .factory-date-box" in css
        assert f"{root} .fpage .factory-date-box>input" in css
        assert f"{root} .fpage .row>div>.factory-search-select" in css
        assert f"{root} .fpage .field-pair>.factory-search-select" in css
    assert "flex:0 0 auto!important" in css
    assert "margin-block:0" in css

def test_shared_filter_renderer_offers_year_preset_for_every_screen() -> None:
    app = read("legacy/js/app.js")
    start = app.index("function factoryFbar(k,cfg)")
    end = app.index("function filterAdvancedToggle", start)
    renderer = app[start:end]
    assert '[["y","السنة"],["m","الشهر"],["w","الأسبوع"],["d","اليوم"]]' in renderer
    assert 'const actions=exportButton+clearButton+dateToggle+periods;' in renderer
    assert "filter-export" in renderer
    assert 'const offset=(k==="d"||k==="w"||k==="m"||k==="y")' in app
    assert 'if(k==="y")' in app


def test_searchable_dropdowns_portal_above_modal_overflow_and_follow_mobile_viewport():
    enhancer = read("legacy/js/ui/enhancements.js")
    dialogs = read("legacy/js/ui/dialogs.js")
    rebuild_css = read("legacy/css/msfactory-rebuild.css")
    assert 'list.dataset.factoryDropdownPortal="1"' in enhancer
    assert 'document.body.appendChild(list)' in enhancer
    assert 'list.style.position="fixed"' in enhancer
    assert 'list.style.zIndex="100150"' in enhancer
    assert 'window.visualViewport?.addEventListener("resize",onViewportChange)' in enhancer
    assert 'window.visualViewport?.removeEventListener("resize",onViewportChange)' in enhancer
    app = read("legacy/js/app.js")
    assert 'node.querySelector?.("select")' in app
    assert "records.some(r=>r.addedNodes.length)" not in app
    assert 'event.target?.closest?.("[data-factory-dropdown-portal]")' in dialogs
    assert "z-index:100000!important" in LEGACY_DIALOGS_CSS
    assert "z-index:100200" in rebuild_css
    assert "z-index:100300!important" in rebuild_css
    overlays_css = read("legacy/css/overlays.css")
    assert '[dir="ltr"] .factory-search-options button{text-align:left}' in overlays_css


def test_new_item_form_requires_an_explicit_active_leaf_warehouse():
    form = LEGACY_JS[LEGACY_JS.index("function itemForm("):LEGACY_JS.index("function saveItem(")]
    assert '<option value="" ${!i||!i.wh?"selected":""}>اختر المخزن الافتراضي</option>' in form
    assert "S.wh.filter(w=>!w.isGroup&&(w.active||(i&&i.wh==w.id)))" in form
    save = LEGACY_JS[LEGACY_JS.index("function saveItem("):LEGACY_JS.index("function wForm(")]
    assert 'if(!o.wh){toast("اختر المخزن الافتراضي");return}' in save


def test_journal_reversal_uses_only_the_exact_screen_and_delete_permissions():
    start = LEGACY_JS.index("function delGo(")
    body = LEGACY_JS[start:LEGACY_JS.index("function tpr(", start)]
    assert 'if(!can("del"))return;' in body
    assert "effectPermission" not in body
    assert "cp.permissions" not in body

    ref_start = LEGACY_JS.index("function delRef(")
    ref_body = LEGACY_JS[ref_start:LEGACY_JS.index("function delGo(", ref_start)]
    assert 'if(!can("del",targetScreen))return;' in ref_body
    assert "window.__factoryPermissionScreenOverride=targetScreen" in ref_body

def test_permission_context_follows_nested_modal_pages_and_returns_to_parent():
    app = read("legacy/js/app.js")
    assert "const can=(p,screenOverride)=>" in app
    assert "screenOverride||window.__factoryPermissionScreenOverride||tab" in app
    assert "if(cp?.is_admin)return true;" in app
    assert "permissionScreen:window.__factoryPermissionScreenOverride||null" in app
    assert "window.__factoryPermissionScreenOverride=t.permissionScreen||null" in app
    assert "function editRef(src,id,screenOverride)" in app
    assert "window.factoryPermissionScreenForSource=factoryPermissionScreenForSource" in app
    assert "function delRef(src,id,screenOverride)" in app
    assert 'window.__factoryPermissionScreenOverride=null;render()' in app


def test_assistant_requires_partner_choice_and_includes_completed_production_orders():
    assistant = read("legacy/js/ui/screens/assistant.js")
    app = read("legacy/js/app.js")
    assert '<option value="">— اختر عميلًا —</option>' in assistant
    assert 'const orders=(S.po||[]).slice().sort(' in assistant
    assert 'filter(o=>Number(o.st)<2)' not in assistant
    assert 'kind==="supplier"?"— اختر موردًا —":"— اختر عميلًا —"' in app


def test_searchable_combo_cleanup_uses_one_shared_detach_observer():
    js = read("legacy/js/ui/enhancements.js")
    start = js.index("function factoryEnhanceCombos(")
    end = js.index("\nfunction ", start + 10)
    combo = js[start:end]
    assert "const factoryComboCleanupRegistry = new Set();" in js
    assert "factoryComboCleanupObserver=new MutationObserver" in js
    assert "const selectObserver=new MutationObserver" in combo
    assert "selectObserver.disconnect();" in combo
    assert "factoryRegisterComboCleanup(cleanupIfDetached);" in combo
    assert "factoryUnregisterComboCleanup(cleanupIfDetached);" in combo
    assert "detachedObserver" not in combo


def test_rebuild_overlay_and_sidebar_styles_have_one_authoritative_owner():
    style = read("legacy/css/style.css")
    rebuild = read("legacy/css/msfactory-rebuild.css")
    assert ".factory-zero-account-toggle{" not in style
    assert ".factory-zero-account-toggle{" in rebuild
    assert ".fc-list[data-factory-dropdown-portal]" in style
    assert ".fc-list[data-factory-dropdown-portal]" not in rebuild
    assert "#app.sidebar-hidden #sb" not in style
    assert "#app.sidebar-hidden #sb" not in rebuild
    assert "#sb.icons-only{" in style
    assert "#sb.icons-only .sb-nav-scroll>a" in rebuild


def test_dark_mode_uses_contrast_safe_filter_and_action_colours():
    css = read("legacy/css/msfactory-rebuild.css")
    assert 'filter-quick-period.on{background:var(--pr-fill,var(--pr));color:var(--on-pr,#fff)' in css
    for action in ("view", "edit", "delete", "undo", "print", "start", "deliver", "cost", "restore", "open"):
        assert f':root:not([data-theme="light"]) .factory-icon-action[data-factory-action-icon="{action}"]' in css

def test_named_search_dropdown_shows_all_choices_when_opened():
    start = LEGACY_ENHANCEMENTS_JS.index("function factoryEnhanceNameSelects(root)")
    end = LEGACY_ENHANCEMENTS_JS.index("const DATE_BOX_DISPLAY", start)
    body = LEGACY_ENHANCEMENTS_JS[start:end]
    open_start = body.index("const openList=()=>")
    open_end = body.index('input.addEventListener("focus",openList)', open_start)
    assert 'draw("");' in body[open_start:open_end]
    assert "draw(input.value)" not in body[open_start:open_end]


def test_summary_period_actions_follow_exact_requested_left_to_right_order():
    home = read("legacy/js/ui/screens/home.js")
    assert 'return [html.export,html.clear,html.period,html.year,html.month,html.week,html.today].join("");' in home
    assert 'order=["export","period","clear"' not in home
    assert 'const prefs=readHomePrefs(),saved=(prefs.actionOrder||[])' not in home

    css = read("legacy/css/msfactory-rebuild.css")
    assert ".home-period-card .home-period-actions" in css
    assert "justify-content:flex-start;direction:ltr;flex-direction:row" in css
    assert "--filter-clear-bg:#fce7f3" in css
    assert "--filter-clear-bg:#4a2036" in css


def test_dashboard_period_actions_match_exact_left_to_right_order():
    dashboard = read("legacy/js/ui/screens/dashboard.js")
    start = dashboard.index("function periodBar()")
    end = dashboard.index("function wirePeriodBar()", start)
    period = dashboard[start:end]
    positions = [
        period.index("data-period-export"),
        period.index("data-period-reset"),
        period.index("data-period-toggle"),
        period.index('["year","month","week","today"]'),
    ]
    assert positions == sorted(positions)

    css = read("legacy/css/msfactory-rebuild.css")
    assert "flex-direction:row-reverse" not in css
    assert "flex-direction:row-reverse" not in read("legacy/css/style.css")


def test_generic_filter_toolbar_has_exact_order_and_shares_one_row_when_space_allows():
    app = read("legacy/js/app.js")
    start = app.index("function factoryFbar(k,cfg)")
    end = app.index("function filterAdvancedToggle", start)
    renderer = app[start:end]
    assert '[["y","السنة"],["m","الشهر"],["w","الأسبوع"],["d","اليوم"]]' in renderer
    assert 'const actions=exportButton+clearButton+dateToggle+periods;' in renderer
    assert "filter-export" in renderer

    css = read("legacy/css/msfactory-rebuild.css")
    assert ".filter-card .filter-controls{display:flex;flex-wrap:wrap;align-items:center" in css
    assert ".filter-card .filter-controls>.filter-actions{flex:0 1 auto" in css
    assert "background:var(--filter-clear-bg);color:var(--filter-clear-text)" in css

def test_named_search_selects_share_the_detach_cleanup_observer():
    js = read("legacy/js/ui/enhancements.js")
    start = js.index("function factoryEnhanceNameSelects(root)")
    end = js.index("const DATE_BOX_DISPLAY", start)
    enhancer = js[start:end]
    assert "factoryRegisterComboCleanup(cleanupIfDetached);" in enhancer
    assert "factoryUnregisterComboCleanup(cleanupIfDetached);" in enhancer
    assert "new MutationObserver" not in enhancer
    assert "cleanupObserver" not in enhancer


def test_dark_theme_surfaces_and_primary_buttons_have_clear_contrast():
    style = read("legacy/css/style.css")
    rebuild = read("legacy/css/msfactory-rebuild.css")
    tokens = read("legacy/css/design-tokens.css")
    assert "--bg:#1a2936;--card:#243440" in style
    assert "--bd:#40515f" in style
    assert "--bg:#1a2936;--card:#243440" in rebuild
    assert "--brand-soft:#2a4052" in rebuild
    assert "--brand-soft:#2a4052" in tokens
    assert ":root:not([data-theme=\"light\"]) button:not(.g):not(.factory-icon-action)" in rebuild
    assert "box-shadow:0 2px 6px rgba(0,0,0,.28)" in rebuild


def test_audit_filter_toolbar_keeps_the_required_left_to_right_order() -> None:
    audit = read("legacy/js/audit-trail.js")
    css = read("legacy/css/msfactory-rebuild.css")
    start = audit.index("'<div class=\"factory-audit-filter-actions\">")
    end = audit.index("'<div class=\"factory-audit-date-panel\"", start)
    toolbar = audit[start:end]
    controls = [
        'id="factory-audit-export"',
        'id="factory-audit-clear"',
        'id="factory-audit-period-toggle"',
        'data-audit-period="y"',
        'data-audit-period="m"',
        'data-audit-period="w"',
        'data-audit-period="d"',
    ]
    positions = [toolbar.index(control) for control in controls]
    assert positions == sorted(positions)
    action_start = css.index(".factory-audit-filter-actions{")
    action_end = css.index("}", action_start)
    assert "direction:ltr" in css[action_start:action_end]
    assert ".factory-audit-filter-actions>.filter-clear{" in css
    assert "var(--filter-clear-bg" in css


def test_shared_filter_bars_keep_ltr_order_and_clear_to_the_accounting_period() -> None:
    app = read("legacy/js/app.js")
    home = read("legacy/js/ui/screens/home.js")
    css = read("legacy/css/msfactory-rebuild.css")

    start = app.index("function factoryFbar(k,cfg)")
    end = app.index("function filterAdvancedToggle", start)
    builder = app[start:end]
    assert "const actions=exportButton+clearButton+dateToggle+periods;" in builder

    assert 'return [html.export,html.clear,html.period,html.year,html.month,html.week,html.today].join("");' in home
    assert ".filter-card .filter-actions{display:flex" in css
    assert "direction:ltr" in css
    assert ".home-period-card .home-period-actions{display:flex" in css
    assert "--filter-clear-bg:#fce7f3" in css
    assert "--filter-clear-bg:#4a2036" in css

    clear_start = app.index("function clearFactoryFilters(k)")
    clear_end = app.index("function factoryFbar(k,cfg)", clear_start)
    clear_logic = app[clear_start:clear_end]
    assert "const period=factoryReportingPeriod()" in clear_logic
    assert "FL[k]={from:period.from,to:period.to" in clear_logic
    reset_start = app.index("function factoryResetAllPeriodOverrides()")
    reset_end = app.index("function clearHomeFilters()", reset_start)
    reset_logic = app[reset_start:reset_end]
    for fragment in (
        "delete FL[key].from",
        "delete FL[key].to",
        "TL={...TL,from:period.from,to:period.to}",
        "R={...R,from:period.from,to:period.to}",
        "window.factoryResetDashboardPeriod()",
        "window.factoryResetAuditPeriod()",
    ):
        assert fragment in reset_logic

    statements_start = app.index("function updateStatements(options={})")
    statements_end = app.index("function factorySetReportingPeriodPreset", statements_start)
    assert "factoryResetAllPeriodOverrides();" in app[statements_start:statements_end]


def test_dashboard_month_axis_uses_compact_mmm_yy_labels_in_ltr() -> None:
    dashboard = read("legacy/js/ui/screens/dashboard.js")
    assert "const monthsShortAr = ['ينا', 'فبر', 'مار', 'أبر', 'ماي', 'يون', 'يول', 'أغس', 'سبت', 'أكت', 'نوف', 'ديس']" in dashboard
    assert "monthShortName(first.getMonth())+'-'+String(first.getFullYear()).slice(-2)" in dashboard
    assert dashboard.count('class="dash-tick" direction="ltr"') >= 4


def test_audit_filter_css_has_one_authoritative_toolbar_definition() -> None:
    css = read("legacy/css/msfactory-rebuild.css")
    assert css.count(".factory-audit-filter-actions{display:flex") == 1
    assert css.count(".factory-audit-filters{display:flex") == 1
    assert ".factory-audit-filter-fields>input[type=search]" in css
    assert ".factory-audit-filter-fields>select" in css
    assert "@media(max-width:680px){.factory-audit-filter-fields" not in css


def test_warehouse_filter_dropdown_shows_only_the_warehouse_name() -> None:
    app = read("legacy/js/app.js")
    assert "S.wh.map(w=>[w.id,whName(w.id)])" in app
    assert "S.wh.map(w=>[w.id,whPath(w.id)])" not in app


def test_production_order_details_show_the_warehouse_name_not_its_path() -> None:
    app = read("legacy/js/app.js")
    start = app.index("function poRows(o)")
    end = app.index("const poHead", start)
    rows = app[start:end]
    assert "type:whName(o.wh)" in rows
    assert "type:whn(o.wh)" not in rows
    css = read("legacy/css/msfactory-rebuild.css")
    assert ".factory-production-detail .factory-table-scroll{display:block;width:max-content;max-width:100%;overflow:auto}" in css
    assert ".factory-production-detail .factory-table-scroll table{width:max-content!important;min-width:0!important;table-layout:auto}" in css


def test_mobile_sidebar_expanded_state_matches_the_actual_drawer_state() -> None:
    app = read("legacy/js/app.js")
    start = app.index("function applySidebarVisibility()")
    end = app.index("function toggleSidebarVisibility()", start)
    visibility = app[start:end]
    assert 'const expanded=mobile?Boolean($g("#sb")?.classList.contains("open")):!hidden;' in visibility
    assert 'button.setAttribute("aria-expanded",String(expanded))' in visibility
    assert 'button.setAttribute("aria-expanded",String(!hidden))' not in visibility


def test_mobile_settings_sidebar_icon_has_no_dark_tile_background() -> None:
    css = read("legacy/css/msfactory-rebuild.css")
    mobile_start = css.index("@media(max-width:760px){\n #app")
    mobile_end = css.index("\n}", mobile_start)
    mobile_rules = css[mobile_start:mobile_end]
    assert '#sb .sb-nav-scroll>a[data-nav-id="set"] .nav-icon-tile{background:transparent;border-color:transparent;box-shadow:none}' in mobile_rules


def test_item_group_management_exposes_create_edit_delete_through_the_write_bridge() -> None:
    stock = read("legacy/js/ui/screens/stock.js")
    bridge = read("legacy/js/write-bridge.js")
    assert "window.__factoryCreateItemGroup" in stock
    assert "editStockItemGroup" in stock
    assert "deleteStockItemGroup" in stock
    assert "window.__factoryInventoryMutation = (path, method, payload = {}) => serializeUiMutation(async () => {" in bridge
    assert "window.__factoryUpdateItemGroup = async (payload) => {" in bridge
    assert "window.__factoryDeleteItemGroup = async (groupId) => {" in bridge
    assert "window.__factoryInventoryMutation('/inventory/groups/' + id, 'PATCH'," in bridge
    assert "window.__factoryInventoryMutation('/inventory/groups/' + id, 'DELETE'," in bridge
    assert 'name:row.name||cleanName,name_ar:cleanName,code:cleanCode' in stock
    assert 'const groupManagerButton=(window.factoryCanManageItemGroups?.()??can("edit"))?' in stock
    assert "return ph(N.stock,groupManagerButton+editActions+" in stock
    migration = read("supabase/migrations/20261122135031_202611220024_item_groups_units_variants_maintenance.sql")
    assert "private.has_permission(p_company_id,'item:manage')" in migration


def test_partner_statement_screen_shows_newest_movements_first_and_closing_total_last() -> None:
    ui = read("legacy/js/ui/enhancements.js")
    start = ui.index("function factoryDrillPartner(id,from,to,kind)")
    end = ui.index("\ndrillPartner=factoryDrillPartner;", start)
    screen = ui[start:end]
    assert "const body=[...statement.rows].reverse().map(row=>" in screen
    assert screen.index("const body=") < screen.index("const closingRow=") < screen.index("const table=")
    assert "+openingRow+closingRow+'</tbody></table></div>'" in screen


def test_partner_statement_party_kind_controls_due_direction_and_survives_period_actions() -> None:
    app = read("legacy/js/app.js")
    ui = read("legacy/js/ui/enhancements.js")
    assert "dueDirection=sign===1?-1:1" in app
    assert "dueFromParty=Math.max(0,running*dueDirection)" in app
    assert "dueToParty=Math.max(0,-running*dueDirection)" in app
    assert 'function partnerStatementDueLabel(value,sign=1)' in app
    assert 'sign===1?"مستحق للطرف":"مستحق من الطرف"' in app
    assert 'function stmtHtml(pid,from="",to="",kind)' in app
    assert "partnerStatementSign(pid,kind)" in app
    assert "stmtHtml(id,from,to,kind)" in app
    assert "function factoryDrillPartner(id,from,to,kind)" in ui
    assert 'if(from==="customer"||from==="supplier")' in ui
    assert 'kind=kind||saved.kind||""' in ui
    assert 'factoryDrillPartner(id,saved.from||"",saved.to||"",saved.kind||"")' in ui
    assert 'factoryDrillPartner(id,"","",saved.kind||"")' in ui
    assert 'jsArg(kind)' in ui
    parties = read("legacy/js/ui/screens/parties.js")
    assert "drillPartner(" in parties
    assert '"customer"' in parties and '"supplier"' in parties


def test_financial_zero_balance_toggle_is_compact_on_mobile_and_hides_zero_accounts() -> None:
    app = read("legacy/js/app.js")
    assert "function factoryStatementAccountVisible(account,balance,from,to)" in app
    assert "return factoryShowZeroAccounts()||Math.abs(Number(balance)||0)>1e-9;" in app
    css = read("legacy/css/msfactory-rebuild.css")
    assert "@media(max-width:700px){.factory-zero-account-toggle{width:max-content;max-width:100%;margin:4px 0 0;padding:5px 8px;gap:6px;font-size:11.5px;justify-self:start}" in css


def test_chart_of_accounts_mobile_tree_uses_compact_hierarchical_rows() -> None:
    css = read("legacy/css/msfactory-rebuild.css")
    assert '@media(max-width:700px){\n .factory-coa-section .factory-table-scroll{overflow-x:hidden}' in css
    assert '.factory-coa-section .factory-table-scroll table.l{width:100%;min-width:0!important;table-layout:fixed}' in css
    assert '.factory-coa-section .factory-table-scroll table.l tbody tr{display:grid;grid-template-columns:minmax(0,1fr) auto;grid-template-areas:"name name" "currency balance" "actions actions";' in css
    assert '.factory-coa-section .account-tree-toggle{flex:0 0 28px}' in css


def test_receipt_and_payment_forms_use_scoped_compact_responsive_layout() -> None:
    app = read("legacy/js/app.js")
    start = app.index("function vForm(dir,p)")
    end = app.index("/* ---------- voucher draft", start)
    form = app[start:end]
    assert 'class="factory-voucher-form"' in form
    assert form.count("</div>`);") == 1
    css = read("legacy/css/msfactory-rebuild.css")
    assert ".factory-voucher-form .doc-row-amount{grid-template-columns:repeat(4,minmax(0,1fr))}" in css
    assert "@media(max-width:620px){\n .factory-voucher-form .doc-row-amount{grid-template-columns:repeat(2,minmax(0,1fr))}" in css
    assert ".factory-voucher-form input:not([type=checkbox]),.factory-voucher-form select{width:100%;min-width:0;height:36px;min-height:36px;" in css


def test_journal_view_and_edit_actions_use_the_correct_source_and_permission_route() -> None:
    journal = read("legacy/js/ui/screens/journal.js")
    app = read("legacy/js/app.js")
    assert 'onclick="openRef(' in journal and 'jsArg("je")' in journal
    assert 'onclick="editRef(' in journal and 'jsArg("je")' in journal
    start = app.index("function editRef(src,id,screenOverride)")
    end = app.index("// Ledger rows carry", start)
    edit_route = app[start:end]
    assert "const targetScreen=screenOverride||factoryPermissionScreenForSource(src,id);" in edit_route
    assert 'if(!can("edit",targetScreen))return;' in edit_route
    assert 'else if(src=="je"||src=="manager_import")editJ(id)' in edit_route


def test_customer_supplier_form_ratios_and_mobile_flags_match_requested_layout() -> None:
    parties = read("legacy/js/ui/screens/parties.js")
    assert "factory-party-row factory-party-primary" in parties
    assert "factory-party-row factory-party-address" in parties
    assert "factory-party-row factory-party-flags" in parties
    css = read("legacy/css/msfactory-rebuild.css")
    assert ".factory-party-primary{grid-template-columns:minmax(0,3fr) minmax(0,2fr) minmax(0,1fr)}" in css
    assert ".factory-party-address{grid-template-columns:minmax(0,2fr) minmax(0,3fr) auto}" in css
    assert ".factory-party-flags{grid-template-columns:repeat(4,minmax(0,1fr));gap:5px}" in css
    assert ".factory-party-check{justify-content:center;gap:3px;padding:5px 2px;font-size:11px;white-space:nowrap}" in css


def test_customer_supplier_location_add_button_is_enabled_only_for_new_values() -> None:
    app = read("legacy/js/app.js")
    start = app.index("function updateGeoAddButton()")
    end = app.index("function gvChg(", start)
    logic = app[start:end]
    assert "const hasGov=Object.prototype.hasOwnProperty.call(S.geo||{},gov);" in logic
    assert "const hasCity=hasGov&&(S.geo[gov]||[]).some(" in logic
    assert "const canAdd=!!gov&&(!hasGov||(!!city&&!hasCity));" in logic
    assert "button.disabled=!canAdd;" in logic


def test_invoice_date_and_multi_item_editor_use_ltr_date_and_compact_all_line_rows() -> None:
    app = read("legacy/js/app.js")
    start = app.index("function docForm(t,p)")
    end = app.index("function fillIt()", start)
    form = app[start:end]
    assert '<input id="dd" type="date" dir="ltr" style="text-align:left"' in form
    draw_start = app.index("drawL = function(){")
    draw_end = app.index("})();", draw_start)
    draw = app[draw_start:draw_end]
    assert '<table class="l factory-document-lines-table">' in draw
    assert "U(D.lines,(l,i)=>" in draw
    assert "D.lines.slice" not in draw
    css = read("legacy/css/msfactory-rebuild.css")
    assert ".factory-document-lines{width:100%;max-width:100%;min-width:0;overflow-x:auto;" in css
    assert ".factory-document-lines-table{width:100%;min-width:620px;table-layout:fixed;" in css


def test_invoice_item_selection_populates_category_warehouse_unit_and_barcode() -> None:
    app = read("legacy/js/app.js")
    start = app.index("function unitSet()")
    end = app.index("function addBc()", start)
    selection = app[start:end]
    assert 'const itemType=String(i.itemType||"product").toLowerCase();' in selection
    assert 'if(tab&&$("#ct"))$("#ct").value=tab;' in selection
    assert 'if(i.wh&&$("#ty")' in selection
    assert 'const barcode=variantRow?.barcode||stockCode||i.sku||"";' in selection
    assert 'u.value=i.unit;u.disabled=true;' in selection


def test_invoice_editor_places_discount_before_model_image_in_rtl_and_protects_imported_purchases() -> None:
    app = read("legacy/js/app.js")
    start = app.index("function docForm(t,p)")
    end = app.index("function fillIt()", start)
    form = app[start:end]
    media = form.split('class="row doc-row doc-row-media')[1].split('<div id="ls"')[0]
    non_return = media[media.index(":`<div><label>"):]
    assert non_return.index("خصم مبيعات") < non_return.index("صورة الموديل")
    assert 'dir="ltr" style="text-align:left"' in form
    edit_start = app.index("function editDoc(id)")
    edit_end = app.index("function docForm(t,p)", edit_start)
    edit = app[edit_start:edit_end]
    assert "if(d.manager_read_only&&!d.manager_editable)" in edit
    assert "هذه الفاتورة المستوردة لا تستوفي شروط التعديل الآمن" in edit


def test_invoice_editor_renders_all_line_items_in_a_compact_table() -> None:
    app = read("legacy/js/app.js")
    start = app.index("drawL = function(){")
    end = app.index("})();", start)
    draw = app[start:end]
    assert 'class="l factory-document-lines-table"' in draw
    assert "U(D.lines,(l,i)=>" in draw
    assert "D.lines.slice" not in draw
    css = read("legacy/css/msfactory-rebuild.css")
    assert ".factory-document-lines-table th,.factory-document-lines-table td{padding:5px 6px;line-height:1.25;" in css


def test_production_editing_is_limited_to_unstarted_orders_and_start_checks_stock_by_warehouse_and_variant() -> None:
    app = read("legacy/js/app.js")
    edit_start = app.index("function editPO(id)")
    edit_end = app.index("function poForm(pre)", edit_start)
    edit = app[edit_start:edit_end]
    assert "if(o.manager_read_only)" in edit
    assert "if(Number(o.st)!==0)" in edit
    form_start = app.index("function poForm(pre)")
    form_end = app.index("const sp_=", form_start)
    assert "الأمر مبدوء/مسلّم" not in app[form_start:form_end]
    start = app.index("async function adv(id)")
    end = app.index("function xForm(id)", start)
    advance = app[start:end]
    assert "const requestedByWarehouse=new Map();" in advance
    assert "const available=stockAt(entry.item,entry.warehouseId);" in advance
    assert "entry.qty>available+.000001" in advance
    assert "const variants=new Map();" in advance
    assert "const candidates=[...variants.entries()].filter(([,qty])=>qty>.000001).sort((a,b)=>b[1]-a[1]);" in advance
    assert "materialEffects.forEach(m=>stk(d,m.i,m.v,-m.qty,-m.cost" in advance


def test_dashboard_manufacturing_chart_drilldown_opens_the_source_stock_movement() -> None:
    dashboard = read("legacy/js/ui/screens/dashboard.js")
    assert 'data-dash-open="mv" data-dash-open-id="' in dashboard
    assert "const movementId = m.id ?? m.cloudId ?? '';" in dashboard
    assert "if (source === 'mv' && typeof viewStockMovement === 'function') viewStockMovement(id);" in dashboard
    assert "openBucketDrill(" in dashboard
    assert "data-dash-bucket" in dashboard


def test_runtime_error_tracker_records_http_failures_with_method_status_and_redacted_context() -> None:
    tracker = read("legacy/js/error-tracker.js")
    assert "response.status >= 500 || response.status === 429" in tracker
    assert "severity: response.status >= 500 ? 'error' : 'warning'" in tracker
    assert "context: { request: requestUrl, method, status: response.status }" in tracker
    assert "context: { request: requestUrl, method }" in tracker
    assert "sanitizeContext(options.context || {})" in tracker
    assert "redactUrl(location.href)" in tracker
    redaction = read("legacy/js/error-redaction.mjs")
    assert "export function sanitizeContext(value, depth = 0)" in redaction
    assert "SENSITIVE_KEYS.test(key) ? '[REDACTED]'" in redaction


def test_filter_clear_action_has_theme_aware_hover_focus_and_disabled_states() -> None:
    css = read("legacy/css/msfactory-rebuild.css")
    assert ":root{--filter-clear-bg:#fce7f3" in css
    assert ':root[data-theme="dark"]{--filter-clear-bg:#4a2036' in css
    assert ".filter-card .filter-actions .filter-clear:hover:not(:disabled)" in css
    assert ".filter-card .filter-actions .filter-clear:focus-visible" in css
    assert ".filter-card .filter-actions .filter-clear:disabled" in css


def test_partner_statement_hides_invoice_reversal_with_allocations_or_active_returns_and_reversed_vouchers() -> None:
    app = read("legacy/js/app.js")
    start = app.index("function partnerStatementActions(row)")
    end = app.index("function partnerStatementSign", start)
    actions = app[start:end]
    assert "const hasActivePayment=" in actions
    assert "const hasActiveReturn=" in actions
    assert "factoryHasActiveInvoiceReturn(record,state)" in actions
    assert 'const reversible=status==="issued"&&!hasActivePayment&&!hasActiveReturn;' in actions
    assert 'const reversed=!!(record.reversed_at||record.reversedAt||record.reversed_by_payment_id||record.reversedByPaymentId);' in actions
    assert "if(!reversed&&can(\"del\",permissionScreen))" in actions
    assert "delRef('doc'," in actions and "delRef('vch'," in actions


def test_partner_statement_ui_has_debit_credit_document_columns_and_closing_row_last() -> None:
    ui = read("legacy/js/ui/enhancements.js")
    start = ui.index("function factoryDrillPartner(id,from,to,kind)")
    end = ui.index("\ndrillPartner=factoryDrillPartner;", start)
    screen = ui[start:end]
    assert "const sign=partnerStatementSign(id,kind);" in screen
    assert "<th>رقم المستند</th><th>نوع الحركة</th>" in screen
    assert "<th>مدين</th><th>دائن</th><th>الرصيد الجاري</th>" in screen
    assert 'class="l factory-partner-statement-table"' in screen
    assert '<tr class="factory-statement-closing">' in screen
    assert "+openingRow+closingRow+'</tbody></table></div>'" in screen
    enhancer = ui[ui.index("function factoryEnh()"):]
    assert 'fixed=all.filter(r=>r!==hd&&r.matches?.(".factory-statement-opening,.factory-statement-closing"))' in enhancer
    assert '!fixed.includes(r)' in enhancer
    assert 'fixed.includes(r)' in enhancer
    css = read("legacy/css/msfactory-rebuild.css")
    assert ".factory-partner-statement-table{width:100%;min-width:940px;table-layout:auto}" in css


def test_partner_statement_includes_payment_allocation_invoice_references() -> None:
    app = read("legacy/js/app.js")
    start = app.index("function partnerStatementRows(pid)")
    end = app.index("function partnerStatementActions(row)", start)
    rows = app[start:end]
    assert "const allocationDetail=voucher?Object.entries(voucher.alloc||{})" in rows
    assert "const linked=(S.docs||[]).find(item=>String(item.id)===String(invoiceId))" in rows
    assert 'allocationDetail?"تخصيصات: "+allocationDetail:""' in rows


def test_partner_statement_long_details_do_not_force_tall_rows() -> None:
    ui = read("legacy/js/ui/enhancements.js")
    assert 'class="factory-partner-statement-description" title="' in ui
    css = read("legacy/css/msfactory-rebuild.css")
    assert ".factory-partner-statement-description{display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:2;" in css
    assert "max-height:2.7em" in css



def test_row_action_icon_enhancement_maps_account_activation_to_toggle_icon():
    source = (ROOT / "legacy/js/ui/enhancements.js").read_text(encoding="utf-8")
    assert "toggle:'<path d=\"M12 2v10\"/>" in source
    assert "/تفعيل|إيقاف|تعطيل|activate|deactivate|enable|disable/" in source



def test_partner_statement_and_invoice_editor_share_active_return_guard() -> None:
    app = read("legacy/js/app.js")
    start = app.index("function factoryHasActiveInvoiceReturn(")
    end = app.index("function invoiceEditAction(", start)
    helper = app[start:end]
    assert 'if(status==="void")return false;' in helper
    assert 'if(["void","reversed","cancelled"].includes(status))return false;' not in helper
    assert "sourceLineIds" in helper
    assert "line.sourceLineId??line.source_line_id" in helper
    assert "factoryHasActiveInvoiceReturn(d,S)" in app
    migration = read("supabase/migrations/20261204000000_manager_import_sales_invoice_editability_guards.sql")
    assert "AND child.status<>'void'" in migration
    assert "child_line.source_line_id IN" in migration
    assert "current_journal.reversed_by_entry_id IS NULL" in migration
    assert "current_journal.reverses_entry_id IS NULL" in migration
    assert "current_journal.entry_date=i.issue_date" in migration
    assert "current_journal.source_type='manager_import'" in migration
    assert "current_journal.source_type='invoice'" in migration
    assert "source_journal.reversed_by_entry_id IS NULL" in migration
    assert "source_journal.reversed_by_entry_id IS NOT NULL" in migration
    assert "reversal.source_type='invoice_reversal'" in migration
    assert "round(COALESCE(sum(jl.debit),0),2)" in migration
    assert "a.code NOT IN" in migration
    audit = read("legacy/js/audit-trail.js")
    write_bridge = read("legacy/js/write-bridge.js")
    assert "String(item.st??item.status??'').toLowerCase()!=='void'" in audit
    assert "String(row.st ?? row.status ?? '').toLowerCase() !== 'void'" in write_bridge


def test_redundant_responsive_and_print_css_overrides_are_not_reintroduced():
    css = read("legacy/css/msfactory-rebuild.css")
    assert "@media(max-width:420px){.factory-accent-choices{grid-template-columns:repeat(2,minmax(0,1fr))}}" not in css
    stock_rule = css.index(".factory-stock-filter-extra{grid-template-columns:repeat(2,minmax(0,1fr))}")
    narrow_stock = css.index("@media(max-width:640px){", stock_rule)
    narrow_stock_end = css.index("\n}", narrow_stock)
    assert ".factory-stock-filter-extra{grid-template-columns:repeat(2,minmax(0,1fr))}" not in css[narrow_stock:narrow_stock_end]
    print_rule = css.index("@media print{", css.index("Printing happens inside scrollable app shells"))
    print_end = css.index("\n}", print_rule)
    assert "#pr tr{break-inside:avoid!important;page-break-inside:avoid!important}" not in css[print_rule:print_end]

    dialogs = read("legacy/css/dialogs.css")
    narrow_modal = dialogs.index("@media(max-width:420px)")
    narrow_modal_end = dialogs.index("\n}", narrow_modal)
    assert ".factory-modal-backdrop{padding:10px}" not in dialogs[narrow_modal:narrow_modal_end]


def test_shared_filter_toolbar_preserves_left_to_right_action_order_on_every_screen():
    app = read("legacy/js/app.js")
    start = app.index("function factoryFbar(k,cfg)")
    end = app.index("function filterAdvancedToggle", start)
    shared = app[start:end]
    assert "const actions=exportButton+clearButton+dateToggle+periods;" in shared
    assert shared.index('["y","السنة"]') < shared.index('["m","الشهر"]') < shared.index('["w","الأسبوع"]') < shared.index('["d","اليوم"]')
    css = read("legacy/css/msfactory-rebuild.css")
    toolbar_start = css.index("#cn main .filter-card .filter-controls>.filter-actions")
    toolbar_rule = css[toolbar_start:css.index("}", toolbar_start)]
    assert "display:flex!important" in toolbar_rule
    assert "direction:ltr" in toolbar_rule


def test_partner_statement_excel_export_includes_opening_and_closing_balances():
    app = read("legacy/js/app.js")
    enhancer = read("legacy/js/ui/enhancements.js")
    assert "async function xl(table,rows,fixedRows=[])" in app
    assert 'row.classList.contains("factory-statement-opening")' in app
    assert 'row.classList.contains("factory-statement-closing")' in app
    assert "if(i===6)" in app
    assert "data.push(summaryRow(opening))" in app
    assert "data.push(summaryRow(closing))" in app
    assert 'onclick=()=>xl(t,rows,fixed)' in enhancer
    assert 'fixed=all.filter(r=>r!==hd&&r.matches?.(".factory-statement-opening,.factory-statement-closing"))' in enhancer


def test_company_branding_updates_visible_shell_after_database_hydration() -> None:
    replace = LEGACY_JS.split("window.__factoryReplaceArrays=", 1)[1].split("const sv=", 1)[0]
    assert "brandLogo()" in replace
    assert 'getElementById("top-brand-logo")' in replace
    assert 'querySelectorAll("#sb .br img")' in replace
    assert "syncBrandIcons()" in replace
    assert 'getElementById("top-brand-name")' in replace
