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
