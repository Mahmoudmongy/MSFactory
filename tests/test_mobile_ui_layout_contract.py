import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]


def _closing_brace(css: str, open_brace: int) -> int:
    """Index of the `}` closing the `{` at open_brace."""
    depth = 0
    for index in range(open_brace, len(css)):
        if css[index] == "{":
            depth += 1
        elif css[index] == "}":
            depth -= 1
            if depth == 0:
                return index
    return len(css)


def _rules(css: str, selector: str) -> list[tuple[str, bool]]:
    """Declarations for every rule matching selector, with its media-query status.

    A substring search cannot tell a base rule from a responsive override, and
    that distinction is the whole point of these contracts.
    """
    css = re.sub(r"/\*.*?\*/", "", css, flags=re.S)
    media = [
        (m.start(), _closing_brace(css, m.end() - 1))
        for m in re.finditer(r"@media[^{]*\{", css)
    ]
    return [
        (
            m.group(2),
            any(start <= m.start() <= end for start, end in media),
        )
        for m in re.finditer(r"([^{}]+)\{([^{}]*)\}", css)
        if not m.group(1).strip().startswith("@media")
        and selector in [part.strip() for part in m.group(1).split(",")]
    ]


def _base(css: str, selector: str) -> list[str]:
    return [body for body, in_media in _rules(css, selector) if not in_media]


def _responsive(css: str, selector: str) -> list[str]:
    return [body for body, in_media in _rules(css, selector) if in_media]


def test_home_summary_fits_two_rows_on_standard_phones() -> None:
    """Nine tiles must fit in two rows, and no label may break mid-word.

    The earlier two-column layout spent four rows of screen before any figure
    was readable. The grid is now five columns, which keeps two rows while the
    label still wraps on a word boundary.
    """
    css = (ROOT / "legacy" / "css" / "msfactory-rebuild.css").read_text(encoding="utf-8")

    base = _base(css, ".mf-home-grid")
    assert base, "home grid needs a base definition"
    assert "display:grid" in base[0]

    assert any(
        "repeat(5,minmax(0,1fr))" in body for body in _responsive(css, ".mf-home-grid")
    ), "standard phone widths must fit the tiles in five columns / two rows"

    # Buttons inherit white-space:nowrap; without an explicit override the
    # label is clipped instead of wrapping to its second line.
    assert "white-space:normal" in css, "tile labels must be allowed to wrap"

    # Check only the home-tile rules; unrelated components may wrap long identifiers.
    home_tile_rules = (
        _base(css, ".mf-home-card")
        + _base(css, ".mf-home-label")
        + _base(css, ".mf-home-card strong")
    )
    assert home_tile_rules, "home tile typography rules must exist"
    assert all("overflow-wrap:anywhere" not in body for body in home_tile_rules)
    assert any("overflow-wrap:break-word" in body for body in home_tile_rules)


def test_dashboard_kpis_fit_two_rows_and_match_the_summary_tiles() -> None:
    """Dashboard metrics follow the reference's two-column mobile / four-column desktop grid.

    Tiles also share the summary screen's typography and metric treatment while
    retaining the dashboard's denser, responsive layout.
    """
    css = (ROOT / "legacy" / "css" / "screens" / "dashboard.css").read_text(encoding="utf-8")

    assert ".dash-kpis{display:grid;grid-template-columns:repeat(2,minmax(0,1fr))" in css
    assert ".dash-kpis{grid-template-columns:repeat(4,minmax(0,1fr));gap:14px" in css
    assert "min-height:143px;padding:17px" in css
    assert "min-height:118px" in css
    # A fixed 132px tile floor forced the extra rows this layout removes.
    assert "min-height:132px" not in css
    assert "min-height:120px" not in css

    kpi_start = css.index("#cn main .dash-kpi{")
    kpi_end = css.index(".dash-kpi-warn", kpi_start)
    kpi_rules = css[kpi_start:kpi_end]
    assert "overflow-wrap:anywhere" not in kpi_rules
    assert "overflow-wrap:break-word" in kpi_rules
    assert "overflow-wrap:break-word" in css

    # style.css sizes .dash-kpi-* at #cn main specificity, so the compact
    # metrics must match it to take effect.
    assert "#cn main .dash-kpi-title" in css
    assert "#cn main .dash-kpi-value" in css


def test_form_rows_use_stretched_equal_height_controls_not_bottom_alignment() -> None:
    css = (ROOT / "legacy" / "css" / "style.css").read_text(encoding="utf-8")
    block = css[css.index(".fpage .row{"):css.index("/* ==== Centred dialog", css.index(".fpage .row{"))]
    assert "align-items:stretch" in block
    assert "min-height:42px;height:42px" in block
    assert "min-height:2.7em" in block
    assert "align-items:end" not in block


def test_dashboard_period_fields_have_one_grid_definition() -> None:
    """The period editor must have exactly one container definition in the cascade.

    It previously had four: a flex row here, a second flex row lower in this
    file, a grid in screens/dashboard.css and a phone override. The last one in
    load order won, so the other three were dead code that still read as the
    real design and misled every later change. The check now spans every
    stylesheet instead of trusting one file.
    """
    sheets = sorted((ROOT / "legacy" / "css").rglob("*.css"))

    # Only the container rule counts: `.dash-period-fields .dash-period-field`
    # styles a child, not the editor itself.
    def container_rules(css: str) -> list[tuple[str, bool]]:
        return list(_rules(css, ".dash-period-fields"))

    def is_container(body: str) -> bool:
        return "display:" in body

    found: list[tuple[str, str]] = []
    for sheet in sheets:
        for body, _ in container_rules(sheet.read_text(encoding="utf-8")):
            if is_container(body):
                found.append((sheet.name, body))

    assert len(found) == 1, f"expected exactly one editor definition, found {found}"

    name, body = found[0]
    # The approved editor is a flex row: from, to and apply share one line.
    # A grid definition here is what put apply on its own full-width row.
    assert "display:flex" in body, f"{name} must define the editor as a flex row"
    assert "display:grid" not in body


def test_tile_figures_share_one_baseline_and_survive_large_amounts() -> None:
    """Every tile in a row must print its figure on the same line.

    Labels vary between one and two lines, so a free-flowing column pushed some
    numbers up and others down. The label now reserves a two-line box and the
    value is pinned to the bottom. Large balances are shortened to thousands /
    millions and step down a font size instead of overflowing the tile.
    """
    rebuild = (ROOT / "legacy" / "css" / "msfactory-rebuild.css").read_text(encoding="utf-8")
    dash = (ROOT / "legacy" / "css" / "screens" / "dashboard.css").read_text(encoding="utf-8")
    app = (ROOT / "legacy" / "js" / "app.js").read_text(encoding="utf-8")
    home = (ROOT / "legacy" / "js" / "ui" / "screens" / "home.js").read_text(encoding="utf-8")

    # Pin the figure to the bottom of the tile.
    assert ".mf-home-card strong{margin-top:auto" in rebuild
    value_rules = re.findall(r"#cn main \.dash-kpi-value\{([^}]*)\}", dash)
    assert any("margin-top:auto" in rule for rule in value_rules)

    # Reserve a fixed two-line label box so rows line up.
    assert "min-height:calc(2 * 1.35em)" in rebuild
    assert "min-height:calc(2 * 1.25em)" in dash

    # Shortened formatter exists and handles each magnitude.
    assert "fshort=n=>" in app
    for unit in ("ألف", "مليون", "مليار"):
        assert unit in app[app.index("fshort=n=>"):][:400]

    # Long figures shrink a step rather than overflowing.
    assert "strong.fit-sm" in rebuild
    assert ".dash-kpi-value.fit-sm" in dash
    assert "fit-sm" in home


def test_sidebar_mode_button_renders_one_legible_glyph() -> None:
    """The mode button must draw exactly one icon, visible in both themes.

    Two bugs met here: `::before` (☰) stayed on while `::after` (☷) was added
    for icons-only, so the button showed "☰☷"; and the glyph was hard-coded
    `color:#fff` while `--side` is `#fff` in the light theme, making it
    invisible. The glyph now comes only from CSS and follows the sidebar's own
    text token.
    """
    css = (ROOT / "legacy" / "css" / "style.css").read_text(encoding="utf-8")
    rebuild = (ROOT / "legacy" / "css" / "msfactory-rebuild.css").read_text(encoding="utf-8")
    app = (ROOT / "legacy" / "js" / "app.js").read_text(encoding="utf-8")

    # Only one pseudo-element may supply the glyph.
    assert 'icons-only .sb-mode:after{content:"☷"' not in css
    assert '#sb .sb-mode:before{content:"☰"' in css

    # The light theme paints the sidebar white, so a white glyph vanishes.
    assert "--side:#fff" in rebuild
    assert "--side-bd:" in rebuild and "--side-btn:" in rebuild
    assert "--side-bd:" in css  # dark theme override

    start = css.index("#sb .sb-mode{width:34px")
    sb_css = css[start:css.index("}", start) + 1]
    assert "color:var(--side-tx" in sb_css
    assert "color:#fff" not in sb_css

    # The glyph lives in CSS only; a text node would duplicate it.
    assert '>☰</button>' not in app
    assert 'b.textContent="☰"' not in app


def test_floating_dialog_preserves_the_scroll_position_behind_it() -> None:
    """Closing a dialog must return to the row the user tapped.

    Two things threw the offset away: `sh()` ended with `scrollTo(0,0)`, and the
    modal lock used `overflow:hidden` on body, which resets the page to the top.
    The offset is now captured on open, the body is pinned with an explicit
    `top` while open, and the offset is restored after the panel leaves the
    layout.
    """
    dialogs = (ROOT / "legacy" / "js" / "ui" / "dialogs.js").read_text(encoding="utf-8")
    css = (ROOT / "legacy" / "css" / "dialogs.css").read_text(encoding="utf-8")
    app = (ROOT / "legacy" / "js" / "app.js").read_text(encoding="utf-8")

    # The dialog must not jump the page to the top when it opens.
    assert ";scrollTo(0,0)" not in dialogs
    assert "function rememberScroll()" in dialogs
    assert "t.restoreScroll=rememberScroll()" in dialogs
    # Pinned body keeps the background from jumping while the panel is open.
    assert 'document.body.style.top=(-y)+"px"' in dialogs
    assert 'document.body.style.top=""' in dialogs
    assert "position:fixed" in css[css.index("body.factory-modal-active"):][:200]
    # Restoration runs on the close path, not only when a fallback tab exists.
    assert "t.restoreScroll?.()" in app


def test_desktop_reuses_the_phone_tile_layout_instead_of_widening_it() -> None:
    """Dashboard metrics follow the reference's four-column desktop grid.

    The summary remains a separate five-column strip; the dashboard uses four
    desktop columns and two mobile columns so each metric remains readable.
    """
    rebuild = (ROOT / "legacy" / "css" / "msfactory-rebuild.css").read_text(encoding="utf-8")
    dash = (ROOT / "legacy" / "css" / "screens" / "dashboard.css").read_text(encoding="utf-8")

    # Every .mf-home-grid rule must agree on five columns; a later three-column
    # override is what produced the tall desktop layout.
    grids = re.findall(r"\.mf-home-grid\{[^}]*\}", rebuild)
    assert grids, "no .mf-home-grid rule found"
    # Four columns is the deliberate very-narrow fallback (<=359px).
    for rule in grids:
        cols = re.search(r"grid-template-columns:([^;}]+)", rule)
        if cols:
            allowed = ("repeat(5,minmax(0,1fr))", "repeat(4,minmax(0,1fr))")
            assert cols.group(1) in allowed, rule

    desktop = dash[dash.index("@media(min-width:760px){"):]
    assert "repeat(4,minmax(0,1fr))" in desktop
    assert "repeat(5,minmax(0,1fr))" not in desktop
    assert "min-height:143px" in dash
    assert "font-size:27px" in dash


def test_search_and_excel_share_one_row_with_matching_corners() -> None:
    """The Excel button must sit beside the search field, not below it.

    Four separate rules disagreed: the base rule wrapped, two later blocks gave
    the input a 100%/240px flex-basis, and `align-items:center` left the button
    2px low and 4px short. Search and button now share a single non-wrapping
    row with the same 10px radius.
    """
    tables = (ROOT / "legacy" / "css" / "tables.css").read_text(encoding="utf-8")
    style = (ROOT / "legacy" / "css" / "style.css").read_text(encoding="utf-8")
    rebuild = (ROOT / "legacy" / "css" / "msfactory-rebuild.css").read_text(encoding="utf-8")

    for sheet in (tables, style, rebuild):
        at = sheet.find(".factory-table-tools")
        assert at != -1
        assert "flex-wrap: wrap" not in sheet[at:][:200]
    # No rule targeting the toolbar may force the search field onto its own line.
    toolbar = list(re.findall(r"[^{}]*\.factory-table-tools[^{}]*\{[^}]*\}", tables))
    assert toolbar, "no toolbar rule found"
    joined = "".join(toolbar)
    for bad in ("flex: 1 1 100%", "flex-basis: 100%", "flex: 1 1 240px", "min-width: min(220px, 100%)"):
        assert bad not in joined, bad
    # Shared row geometry.
    at = rebuild.index(".factory-table-tools{")
    assert "flex-wrap:nowrap" in rebuild[at:rebuild.index("}", at) + 1]
    assert "align-items: stretch" in tables[tables.index("#cn main .factory-table-tools {"):][:120]
    assert "border-radius: 10px" in tables[tables.index("#cn main .factory-table-tools input[data-factory-global-search]"):][:400]


def test_invoice_prints_settlement_with_dates_and_balance_due() -> None:
    """A partly-paid invoice must show what was paid, when, and what remains.

    The print template closed with a bare total, so an invoice with payments
    against it still looked unpaid when handed to the customer.
    """
    app = (ROOT / "legacy" / "js" / "app.js").read_text(encoding="utf-8")

    assert "function docSettlementHtml(d)" in app
    assert "${docSettlementHtml(d)}" in app
    # Each applied voucher is listed with its date and reference.
    assert "v.alloc[d.id]" in app
    assert "dfm(v.date)" in app
    # The closing line is the outstanding balance, or an explicit "paid" mark.
    assert "المتبقي بعد السداد" in app
    assert "الإجمالي النهائي (مسددة)" in app
    # The balance reuses the same paid/remaining maths as the documents list.
    assert "paidOf(d)" in app


def test_boot_screen_matches_the_original_card() -> None:
    """The boot screen is the bordered card from the retired preview-ui.css.

    An intermediate redesign replaced it with a bare centred row, then with a
    card carrying a progress bar. The screen the user asked for is the original:
    logo in a tinted 42px tile, name above the phase line, dots at the far edge.
    """
    css = (ROOT / "legacy" / "css" / "style.css").read_text(encoding="utf-8")

    screen_at = css.index("#factory-boot-screen{")
    screen = css[screen_at:css.index("}", screen_at) + 1]
    assert "display:flex" in screen
    assert "align-items:center" in screen
    assert "justify-content:center" in screen

    card_at = css.index(".factory-boot-card{")
    card = css[card_at:css.index("}", card_at) + 1]
    assert "display:flex" in card
    assert "border:1px solid var(--bd)" in card
    assert "border-radius:14px" in card
    assert "box-shadow:0 8px 30px" in card

    img_at = css.index(".factory-boot-card img{")
    img = css[img_at:css.index("}", img_at) + 1]
    assert "width:42px" in img
    assert "height:42px" in img

    dots_at = css.index(".factory-boot-card .boot-dots{")
    assert "margin-inline-start:auto" in css[dots_at:css.index("}", dots_at) + 1]

    # The progress bar belonged to the redesign and must stay gone.
    assert "factory-boot-card::after" not in css


def test_arabic_text_never_gets_a_line_box_shorter_than_its_glyphs() -> None:
    """Naskh glyphs are taller than 1em, so a tight line box clips them.

    ``#ttl`` sat at line-height 1.3 inside ``overflow:hidden``: the line box was
    18px while the glyph box was 21px, so the tops and tails of the letters were
    cut and the title read as broken text. Any rule that clips Arabic must keep
    at least 1.4 of leading.
    """
    css = (ROOT / "legacy" / "css" / "msfactory-rebuild.css").read_text(encoding="utf-8")

    title_at = css.index("#top h1{")
    title = css[title_at:css.index("}", title_at) + 1]
    assert "line-height:1.5" in title

    label_at = css.index(".mf-home-label{font-size:12px")
    label = css[label_at:css.index("}", label_at) + 1]
    assert "line-height:1.45" in label
    assert "overflow:hidden" in label


def test_period_buttons_use_the_requested_left_to_right_order_and_sit_on_the_left_edge() -> None:
    """Every screen uses export, clear, period, year, month, week, today."""
    css = (ROOT / "legacy" / "css" / "msfactory-rebuild.css").read_text(encoding="utf-8")
    at = css.index(".home-period-card .home-period-actions{")
    row = css[at:css.index("}", at) + 1]
    assert "flex-direction:row" in row
    assert "direction:ltr" in row
    assert "justify-content:flex-start" in row
    assert "width:100%" in row

    home = (ROOT / "legacy" / "js" / "ui" / "screens" / "home.js").read_text(encoding="utf-8")
    order = [
        home.index('>تصدير (Excel)<'),
        home.index('>مسح الفلاتر<'),
        home.index("تحديد الفترة"),
        home.index('>السنة<'),
        home.index('>الشهر<'),
        home.index('>الأسبوع<'),
        home.index('>اليوم<'),
    ]
    assert order == sorted(order), "summary actions must be emitted in the exact requested order"

    dash = (ROOT / "legacy" / "js" / "ui" / "screens" / "dashboard.js").read_text(encoding="utf-8")
    start = dash.index("function periodBar()")
    end = dash.index("function wirePeriodBar()", start)
    period = dash[start:end]
    positions = [
        period.index("data-period-export"),
        period.index("data-period-reset"),
        period.index("data-period-toggle"),
        period.index('["year","month","week","today"]'),
    ]
    assert positions == sorted(positions)

    app = (ROOT / "legacy" / "js" / "app.js").read_text(encoding="utf-8")
    assert 'dateOpen?"إخفاء الفترة":"تحديد الفترة"' in app
    assert "⌃ إخفاء الفترة" not in app and "⌄ تحديد الفترة" not in app
    filter_start = css.index(".filter-card .filter-actions{")
    filter_rule = css[filter_start:css.index("}", filter_start)]
    assert "direction:ltr" in filter_rule
    assert "flex-direction:row" in filter_rule
    assert "justify-content:flex-start" in filter_rule


def test_same_function_buttons_share_one_size_on_both_screens() -> None:
    """The dashboard and the summary render the same period controls.

    The phone touch rule in tables.css forces 44px on every button, which wrapped
    six chips onto three rows. Both screens opt out to one shared size, declared
    once so the two can never drift apart again.
    """
    tables = (ROOT / "legacy" / "css" / "tables.css").read_text(encoding="utf-8")
    at = tables.index(".dash-period-actions button,\n  .dash-period-presets .dash-period-chip,")
    exempt = tables[at:tables.index("}", at) + 1]
    for prop in (
        "min-height: 40px !important",
        "height: 40px !important",
        "font-size: 12.5px !important",
        "padding: 5px 10px !important",
        "border-radius: 8px !important",
        "font-weight: 600 !important",
    ):
        assert prop in exempt, prop
    assert ".home-period-card .home-period-actions .g" in exempt


def test_recent_movements_stay_compact_on_a_phone() -> None:
    """Each movement was a 274px tower: six stacked labelled rows, seven of them.

    The phone card now lays its pairs out in two columns, drops the redundant
    trailing action cell (the row itself is the tap target), and keeps a line
    box tall enough for naskh.
    """
    css = (ROOT / "legacy" / "css" / "msfactory-rebuild.css").read_text(encoding="utf-8")
    at = css.index(".mf-home-recent .factory-table-scroll > table.l > tbody > tr{")
    row = css[at:css.index("}", at) + 1]
    assert "repeat(2,minmax(0,1fr))" in row

    cell_at = css.index(".mf-home-recent .factory-table-scroll > table.l > tbody > tr > td{")
    cell = css[cell_at:css.index("}", cell_at) + 1]
    assert "line-height:1.45" in cell

    assert ".mf-home-recent-open-col{display:none" in css

    js = (ROOT / "legacy" / "js" / "ui" / "screens" / "home.js").read_text(encoding="utf-8")
    assert 'data-label="التاريخ"' in js
    assert 'data-label="المبلغ"' in js


def test_print_preview_buttons_keep_their_labels_inside_the_border() -> None:
    """The five preview actions must not be split into equal slivers.

    ``.factory-modal-panel .row:has(.factory-modal-back)>button`` in dialogs.css
    sets ``flex:1 1 0``. The preview renders inside that modal, so the row was
    split into five equal 47px boxes; "مشاركة ملف PDF" needs 58px and spilled out
    of its own border. Each button now keeps its intrinsic width, the row hugs
    the left edge, and the whole set is scaled down as one piece.
    """
    css = (ROOT / "legacy" / "css" / "dialogs.css").read_text(encoding="utf-8")

    row_at = css.index(".factory-modal-panel .ph .row{")
    row = css[row_at:css.index("}", row_at) + 1]
    assert "justify-content:flex-end" in row
    assert "flex-wrap:wrap" in row

    btn_at = css.index(".factory-modal-panel .ph .row>button{")
    btn = css[btn_at:css.index("}", btn_at) + 1]
    assert "flex:0 1 auto" in btn
    assert "white-space:nowrap" in btn
    # Scaled down proportionally: height 44->30 and label 13.5->11.5 is the
    # same ~0.68/0.85 step, so the button keeps its shape.
    assert "height:30px!important" in btn
    assert "font-size:11.5px!important" in btn
    # Naskh needs the leading or the tails clip inside the button.
    assert "line-height:1.5" in btn


def test_both_screens_describe_a_movement_the_same_way() -> None:
    """The summary and the dashboard show the same rows, so they share a shape.

    The summary used its own ``mf-home-section-head`` and a plain table, which
    gave a 43px header and 88px rows; the dashboard used ``factory-panel-head``
    and 168px rows. Both now use the shared panel head and the same stacked-card
    layout, so a movement takes the same room on either screen.
    """
    home = (ROOT / "legacy" / "js" / "ui" / "screens" / "home.js").read_text(encoding="utf-8")
    dash = (ROOT / "legacy" / "js" / "ui" / "screens" / "dashboard.js").read_text(encoding="utf-8")

    # Same header component and same table class on both screens.
    assert '<div class="factory-panel-head"><b>أحدث الحركات</b>' in home
    assert 'class="l dash-table"' in home
    assert "function recentPanel()" in dash
    assert "factory-panel-head" in dash
    assert "window.factoryRecentActivityTable" in dash
    assert "factoryRecentActivityTable(recentRows" in home

    # The dashboard rows carry the labels its card layout prints.
    for label in ("التاريخ", "النوع", "المرجع", "الطرف"):
        assert f"data-label=\"' + esc(L('{label}'" in dash, label

    rebuild = (ROOT / "legacy" / "css" / "msfactory-rebuild.css").read_text(encoding="utf-8")
    # 26px button + 7px padding + 1px border matches the dashboard's 34px head.
    # The selector appears twice (a later rule sets the padding), so take the
    # last declaration, which is the one that wins the cascade.
    at = rebuild.rindex(".mf-home-recent .factory-panel-head{")
    head = rebuild[at:rebuild.index("}", at) + 1]
    assert "padding-bottom:7px" in head

    dashboard_css = (ROOT / "legacy" / "css" / "screens" / "dashboard.css").read_text(encoding="utf-8")
    assert "table.dash-table>tbody>tr{" in dashboard_css
    assert "repeat(2,minmax(0,1fr))" in dashboard_css


def test_table_toolbar_and_header_share_one_sticky_scroll_container():
    source = (ROOT / "legacy" / "js" / "ui" / "enhancements.js").read_text(encoding="utf-8")
    assert "t.createTHead()" in source
    assert "data-factory-table-tools-for" in source
    assert "host.insertBefore(bar,t)" in source
    assert "columnDefaultHidden" in source
    css = (ROOT / "legacy" / "css" / "msfactory-rebuild.css").read_text(encoding="utf-8")
    assert ".factory-table-scroll .factory-table-tools" in css
    assert "position:sticky!important" in css
    assert "top:46px!important" in css


def test_dashboard_chart_labels_scale_with_their_card_width():
    css = (ROOT / "legacy" / "css" / "screens" / "dashboard.css").read_text(encoding="utf-8")
    assert "container-type:inline-size" in css
    assert "3cqw" in css and "2.6cqw" in css


def test_form_controls_match_fc_input_height_and_settings_icon_inherits_sidebar_color():
    css = (ROOT / "legacy" / "css" / "msfactory-rebuild.css").read_text(encoding="utf-8")
    assert "#m .fpage .fc>.fc-input" in css
    assert "height:38px!important" in css
    assert "height:40px!important" in css
    assert "#sb a .nav-ico{color:inherit!important" in css


def test_optional_columns_are_listed_without_becoming_visible_by_default():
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

    enhancer = (ROOT / "legacy" / "js" / "ui" / "enhancements.js").read_text(encoding="utf-8")
    assert 'headers.filter(x=>x.dataset.columnDefaultHidden!=="true")' in enhancer
    assert 'headers[i].dataset.columnDefaultHidden!=="true"' in enhancer


def test_filter_fields_use_the_same_compact_height_as_fc_input():
    css = (ROOT / "legacy" / "css" / "msfactory-rebuild.css").read_text(encoding="utf-8")
    assert "#m .filter-card .filter-value-field>input" in css
    assert "#m .filter-card .fc>.fc-input" in css
    assert "height:38px!important" in css
    assert "height:40px!important" in css


def test_first_sticky_header_cell_uses_the_same_offset_as_other_columns():
    css = (ROOT / "legacy" / "css" / "msfactory-rebuild.css").read_text(encoding="utf-8")
    tables = (ROOT / "legacy" / "css" / "tables.css").read_text(encoding="utf-8")
    assert "--factory-table-summary-height:46px" in css
    assert "--factory-table-summary-height:48px" in css
    assert "top: var(--factory-table-summary-height, 0px) !important" in tables
    assert "top:46px!important" in css


def test_inventory_statements_and_assistant_layouts_reflow_on_phone():
    css = (ROOT / "legacy" / "css" / "msfactory-rebuild.css").read_text(encoding="utf-8")
    assert "@media(max-width:640px){" in css
    assert ".factory-stock-filter-main{grid-template-columns:minmax(0,1fr)}" in css
    assert ".factory-stock-filter-extra{grid-template-columns:repeat(2,minmax(0,1fr))}" in css
    assert ".factory-statements-grid{gap:var(--sp-4)}" in css
    assert ".ai-prompts{grid-template-columns:minmax(0,1fr)}" in css
    assert ".ai-partner-lookup{grid-template-columns:minmax(0,1fr)}" in css
    assert ".ai-ask textarea,.ai-submit{grid-column:1}" in css


def test_stock_and_production_action_icons_stay_horizontal_and_compact():
    screens = ROOT / "legacy" / "js" / "ui" / "screens"
    stock = (screens / "stock.js").read_text(encoding="utf-8")
    production = (screens / "production.js").read_text(encoding="utf-8")
    css = (ROOT / "legacy" / "css" / "msfactory-rebuild.css").read_text(encoding="utf-8")
    assert 'class="factory-action-column"><span class="factory-row-actions">' in stock
    assert "factory-production-table" in production
    assert 'class="factory-action-column"' in production
    assert production.count('factory-icon-action') >= 6
    assert stock.count('factory-icon-action') >= 3
    assert 'flex-flow:row nowrap' in css
    assert 'factory-production-table td.factory-action-column{min-width:232px}' in css
    assert 'factory-stock-table td.factory-action-column{min-width:136px}' in css


def test_document_date_input_and_select_controls_share_aligned_dimensions():
    css = (ROOT / "legacy" / "css" / "msfactory-rebuild.css").read_text(encoding="utf-8")
    assert '#m .row.doc-row{display:grid;' in css
    # The sizing rule must skip checkbox and radio: as a descendant selector it
    # stretched a 16px checkbox to the full track (823px) before the exclusion.
    assert '#m .row.doc-row input:not([type=checkbox]):not([type=radio]),' in css
    assert '#m .row.doc-row select' in css
    assert 'height:var(--ctl-h,42px)' in css
    assert '#m .row.doc-row input[type=date]{direction:ltr;text-align:left}' in css


def test_stock_and_production_print_actions_use_distinct_svg_icons():
    screens = ROOT / "legacy" / "js" / "ui" / "screens"
    stock = (screens / "stock.js").read_text(encoding="utf-8")
    production = (screens / "production.js").read_text(encoding="utf-8")
    assert 'title="عرض توزيع المخزون"' in stock
    assert 'title="عرض حركة الصنف"' in stock
    assert stock.count('<svg viewBox="0 0 24 24"') >= 2
    assert 'title="طباعة باركود الأمر"' in production
    assert 'title="طباعة أمر الإنتاج"' in production
    assert production.count('<svg viewBox="0 0 24 24"') >= 2


def test_screen_date_filters_follow_the_financial_statements_period():
    app = (ROOT / "legacy" / "js" / "app.js").read_text(encoding="utf-8")
    reports = (ROOT / "legacy" / "js" / "ui" / "screens" / "reports.js").read_text(encoding="utf-8")
    assert 'const period=factoryReportingPeriod();return i==="from"?period.from:i==="to"?period.to:""' in app
    assert 'fbar("reports",[["from","date"' in reports


def test_portalled_dropdowns_track_and_cleanup_mobile_visual_viewport_events():
    source = (ROOT / "legacy/js/ui/enhancements.js").read_text(encoding="utf-8")
    start = source.index("function factoryEnhanceCombos(")
    end = source.index("function factoryEnhanceRowActionIcons(", start)
    combo = source[start:end]
    assert "window.visualViewport?.addEventListener('resize',onViewportChange)" in combo
    assert "window.visualViewport?.addEventListener('scroll',onViewportChange)" in combo
    assert "window.visualViewport?.removeEventListener('resize',onViewportChange)" in combo
    assert "window.visualViewport?.removeEventListener('scroll',onViewportChange)" in combo


def test_completed_or_manager_production_orders_do_not_show_unsupported_actions():
    production = (ROOT / "legacy/js/ui/screens/production.js").read_text(encoding="utf-8")
    assert "Number(o.st)===0&&!o.manager_read_only" in production
    assert 'can("del")&&Number(o.st)<2&&!o.manager_read_only' in production


def test_searchable_dropdowns_measure_available_space_from_visual_viewport():
    source = (ROOT / "legacy/js/ui/enhancements.js").read_text(encoding="utf-8")
    assert "viewport?.height||window.innerHeight" in source
    assert "viewport?.width||window.innerWidth" in source


def test_sidebar_uses_per_screen_icon_colors_and_a_larger_company_logo():
    sidebar = (ROOT / "legacy/js/ui/sidebar.js").read_text(encoding="utf-8")
    css = (ROOT / "legacy/css/msfactory-rebuild.css").read_text(encoding="utf-8")
    assert 'const iconColor=t[1].match(/--icon-color:' in sidebar
    assert 'style="--nav-icon-color:${iconColor}"' in sidebar
    assert "#sb .sb-nav-scroll>a .nav-icon-tile .nav-ico{color:var(--icon-color,var(--nav-icon-color))!important" in css
    assert "#sb .sb-nav-scroll>a.on .nav-icon-tile{background:color-mix(in srgb,var(--nav-icon-color) 24%" in css
    assert "#sb .br img{width:112px;height:54px" in css


def test_top_brand_logo_is_compact_and_cannot_expand_from_intrinsic_image_size() -> None:
    css = (ROOT / "legacy" / "css" / "msfactory-rebuild.css").read_text(encoding="utf-8")
    base_at = css.index("#top #top-brand-logo{")
    base = css[base_at:css.index("}", base_at) + 1]
    assert "width:30px" in base and "height:30px" in base
    assert "max-width:30px" in base and "max-height:30px" in base
    assert "object-fit:contain" in base

    mobile_at = css.index("#top #top-brand-logo{", base_at + 1)
    mobile = css[mobile_at:css.index("}", mobile_at) + 1]
    assert "width:28px" in mobile and "height:28px" in mobile

    narrow_at = css.index("#top #top-brand-logo{", mobile_at + 1)
    narrow = css[narrow_at:css.index("}", narrow_at) + 1]
    assert "width:26px" in narrow and "height:26px" in narrow
