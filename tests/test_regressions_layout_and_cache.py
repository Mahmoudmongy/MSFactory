"""Static regressions for the layout screen, the shared escaper, and the
offline precache. These read the source only, so they run without a database."""
import re
from pathlib import Path

LEGACY = Path(__file__).resolve().parents[1] / "legacy"


def _src(*parts):
    return (LEGACY.joinpath(*parts)).read_text(encoding="utf-8")


def test_the_layout_screen_can_actually_move_and_place_blocks():
    home = _src("js", "ui", "screens", "home.js")
    for name in ("moveSection(", "move(", "setPlace("):
        assert name in home, f"layout screen calls {name} but it is not defined"


def test_every_page_asset_is_in_the_offline_precache():
    pages = [
        _src("index.html"),
        _src("auth.html"),
        _src("change-password.html"),
    ]
    sw = _src("sw.js")
    page = set()
    pending = []
    for html in pages:
        page.update(re.findall(r'(?:src|href)="\./([^"]+\.(?:js|css))\?v=\d+"', html))
        for source in re.findall(r'<script\b[^>]*\bsrc=["\']([^"\']+)["\']', html):
            path = source.split("?", 1)[0]
            if path.endswith((".js", ".mjs")):
                pending.append(LEGACY / path.removeprefix("./"))
    core = re.search(r"const CORE = \[(.*?)\];", sw, re.S)
    assert core, "Service Worker CORE cache list is missing"
    cached = set(re.findall(r"'\./([^']+\.(?:js|css))\?v=\d+'", core.group(1)))

    # CORE must also contain versioned static-module dependencies that are not
    # referenced directly by the HTML pages (for example, supabase.js).
    seen = set()
    import_pattern = re.compile(r"""(?:from\s+|import\s*(?:\(\s*)?)["'](\.{1,2}/[^"']+)["']""")
    while pending:
        source_path = pending.pop()
        if source_path in seen or not source_path.is_file():
            continue
        seen.add(source_path)
        source = source_path.read_text(encoding="utf-8")
        for specifier in import_pattern.findall(source):
            target = (source_path.parent / specifier.split("?", 1)[0]).resolve()
            if target.suffix not in (".js", ".mjs") or not target.is_file():
                continue
            pending.append(target)
            relative = target.relative_to(LEGACY.resolve()).as_posix()
            if relative in cached:
                page.add(relative)

    assert not page - cached, f"not precached: {sorted(page - cached)}"
    assert not cached - page, f"stale in precache: {sorted(cached - page)}"

def test_the_layout_rows_have_a_card_style():
    css = _src("css", "msfactory-rebuild.css")
    assert ".factory-layout-row{" in css
    assert "factory-layout-name" in css


def test_the_show_hide_checkbox_is_a_usable_touch_target():
    css = _src("css", "msfactory-rebuild.css")
    rule = re.search(r"#m \.factory-layout-toggle input\[type=checkbox\]\{([^}]*)\}", css)
    assert rule, "the checkbox rule must outrank the #m 20px pin"
    # The box itself is small so the row stays one line; the label around it is
    # the tap target and must still clear the 24px WCAG minimum.
    toggle = re.search(r"\.factory-layout-toggle\{([^}]*)\}", css).group(1)
    height = re.search(r"min-height:(\d+)px", toggle)
    assert height and int(height.group(1)) >= 24, "the label is the tap target and must be >= 24px"
    assert "!important" not in rule.group(1) or "18px" in rule.group(1)


def test_the_summary_sections_follow_the_saved_order_and_skip_hidden():
    home = _src("js", "ui", "screens", "home.js")
    assert "homeSectionBlocks" in home
    assert "HOME_SECTION_ORDER" in home


def test_a_shared_escaper_exists_for_the_classic_screen_scripts():
    app = _src("js", "app.js")
    assert re.search(r"window\.esc\s*=", app)
    assistant = _src("js", "ui", "screens", "assistant.js")
    assert "esc(" in assistant


def test_the_import_history_read_does_not_block_startup():
    history = _src("js", "manager-history.js")
    ready = re.search(r'addEventListener\("factory-database-ready".*', history).group(0)
    assert "idle(" in ready, "the history read must wait for idle time"


def test_the_summary_period_row_reads_left_to_right_on_the_user_left_edge():
    home = _src("js", "ui", "screens", "home.js")
    css = _src("css", "msfactory-rebuild.css")
    # The row follows the Arabic reading order (today first) and hugs the user's
    # physical left edge. In an LTR flex container that means row-reverse: the
    # first button sits rightmost, so the eye still starts at "today".
    # The DOM order below is that reading order, first to last.
    labels = ["اليوم", "الأسبوع", "الشهر", "تحديد الفترة", "مسح الفلاتر", "تصدير (Excel)"]
    block = home.split("function homeActionButtons(", 1)[1].split("\n}", 1)[0]
    positions = [block.find(w) for w in labels]
    assert all(p >= 0 for p in positions), f"missing button label in {labels}"
    assert positions == sorted(positions), f"wrong label order, found {positions}"
    rule = re.search(r"\.home-period-card \.home-period-actions\{([^}]*)\}", css).group(1)
    assert "justify-content:flex-end" in rule.replace(" ", "") or "justify-content: flex-end" in rule
    assert "row-reverse" in rule
    assert "direction:ltr" in rule.replace(" ", "")


def test_summary_action_buttons_are_configurable_too():
    home = _src("js", "ui", "screens", "home.js")
    # the six period/action buttons must come from prefs, not a frozen string
    assert "homeActionButtons(" in home
    assert "actionOrder" in home and "actionHidden" in home
    for key in ("export", "period", "clear", "month", "week", "today"):
        assert key + ':' in home, f"action {key} missing from the button map"
    # and the layout API must expose the four operations the screen calls
    for fn in ("moveAction", "setActionVisible", "resetActions", "actions()"):
        assert fn in home, f"factorySummaryLayout.{fn} missing"


def test_dashboard_kpi_tiles_are_individually_configurable():
    dash = _src("js", "ui", "screens", "dashboard.js")
    titles = dash.split("const DASH_KPI_TITLES = {", 1)[1].split("};", 1)[0]
    keys = re.findall(r"(k[A-Za-z]+):\s*\[", titles)
    assert len(keys) >= 10, f"expected 10 dashboard KPIs, found {len(keys)}"
    assert "dashKpiOrder" in dash and "dashKpiLayout" in dash
    for fn in ("moveKpi", "setKpiOrder", "setKpiVisible", "resetKpis", "kpis:"):
        assert fn in dash, f"factoryDashLayout.{fn} missing"
    # the grid must render from the saved order, not the hardcoded sequence,
    # and must ask the shared predicate so it agrees with the settings checkbox
    assert "order.filter((k) => dashKpiShown(k, prefs))" in dash


def test_every_summary_indicator_is_individually_configurable():
    home = _src("js", "ui", "screens", "home.js")
    # each tile needs a stable key, a label, and a value in the same array
    cards = home.split("const cards=[", 1)[1].split("\n ];", 1)[0]
    keys = re.findall(r'\["([A-Za-z]+)","[^"]+",', cards)
    assert len(keys) >= 20, f"expected at least 20 indicators, found {len(keys)}"
    assert len(set(keys)) == len(keys), "duplicate indicator keys"
    # the grid must render from saved prefs, not a hardcoded map over all cards
    assert "homeMetricPrefs().order" in home
    # and every key must have a title, or the layout screen shows the raw key
    titles = home.split("const HOME_METRIC_TITLES={", 1)[1].split("};", 1)[0]
    for key in keys:
        assert f"{key}:" in titles, f"indicator {key} has no title"


def test_the_layout_screen_keeps_each_row_to_one_line():
    css = _src("css", "msfactory-rebuild.css")
    # reorder controls live behind a per-row disclosure
    app = _src("js", "app.js")
    # The arrows sit beside the switch on the same line: no disclosure step.
    assert "factory-layout-controls" in app
    assert "data-layout-expand" not in app, "the caret step was removed on purpose"
    assert app.count('class="g factory-layout-arrow"') == 2
    # the collapsed row must not be taller than the switch it contains
    rule = re.search(r"#m \.factory-layout-row button\.factory-layout-arrow\{([^}]*)\}", css).group(1)
    assert "30px!important" in rule, "the arrow must be pinned against the 44px global"
    # name, switch and both arrows share one flex line
    assert ".factory-layout-row{display:flex" in css.replace("\n", "")


def test_layout_groups_collapse_so_the_screen_fits_one_viewport():
    app = _src("js", "app.js")
    # only the first group starts open; the rest cost one tap, not a scroll
    assert app.count('factory-layout-group"${open?" open":""}') == 1
    # exactly one group opens by default; the other four cost one tap each
    assert app.count(",true)}") == 1, "exactly one group should start open"
    assert app.count(",false)}") == 4, "the remaining groups should start collapsed"


def test_the_menu_button_opens_in_one_press_then_collapses_to_icons():
    app = _src("js", "app.js")
    # the edge-swipe strip used to cover the button and eat the first tap
    assert "swipeEdge.style.zIndex = '1'" in app
    assert "bgBtn.style.zIndex = '2'" in app
    # press 1 opens, press 2 switches to icons, press 3 closes
    assert "if (!sb.classList.contains('open')) { openSB(); return; }" in app
    assert "if (!sb.classList.contains('icons-only')) { toggleSidebarMode(); return; }" in app
    # and the stored icon mode must survive on a phone
    assert 'const mode=stored==="icons"?"icons":"list";' in app
    assert 'isMobile()?"list":stored' not in app, "forcing list mode undid the icon toggle"


def test_printing_offers_several_paper_sizes():
    app = _src("js", "app.js")
    for paper in ('"a4"', '"a4l"', '"a5"', '"thermal80"', '"thermal58"'):
        assert paper in app, f"paper size {paper} missing"
    # a bare "80mm auto" is invalid and silently prints Letter
    assert "80mm auto" not in app
    assert "80mm 297mm" in app
    # the @page rule is rewritten from the chosen size, and printing applies it
    assert 'size:"+spec.css' in app
    assert "function printDocument()" in app and "applyPaper(currentPaper())" in app


def test_layout_rows_can_be_dragged_as_well_as_moved_with_the_arrows():
    app = _src("js", "app.js")
    css = _src("css", "msfactory-rebuild.css")
    # every row carries a grip and is natively draggable, while keeping the arrows
    assert 'class="factory-layout-grip"' in app
    assert 'draggable="true"' in app
    assert app.count('class="g factory-layout-arrow"') == 2, "arrows must stay"
    # mouse path: HTML5 drag events
    assert "addEventListener('dragstart'" in app
    assert "addEventListener('drop'" in app
    # touch path: a finger never fires HTML5 drag, so pointer events mirror it
    assert "addEventListener('pointerdown'" in app
    assert "pointerType==='mouse'" in app, "touch path must ignore the mouse"
    # the grip must not pan the page while dragging
    grip = re.search(r"\.factory-layout-grip\{([^}]*)\}", css).group(1)
    assert "touch-action:none" in grip
    # a drop target is visible while dragging
    assert ".factory-layout-row.is-drop-target{" in css


def test_every_drag_scope_has_a_whole_order_setter():
    app = _src("js", "app.js")
    # a drop writes the full order, so each scope needs a setter, not just move()
    assert "setSections" in app and "setMetricOrder" in app and "setActionOrder" in app
    home = _src("js", "ui/screens/home.js")
    assert "setActionOrder(keys)" in home
    dash = _src("js", "ui/screens/dashboard.js")
    assert "setKpiOrder(keys)" in dash


def test_reordering_redraws_the_open_layout_screen_in_place():
    app = _src("js", "app.js")
    # sh() always opens a new tab; reordering must reuse the open one or the
    # list doubles with every arrow press
    assert "const markup=`<h3>ترتيب العرض</h3>" in app
    assert "factory-modal-panel .fpage" in app
    assert "body.innerHTML=markup" in app


def test_a_dashboard_indicator_checkbox_agrees_with_the_dashboard():
    dash = _src("js", "ui/screens/dashboard.js")
    # one predicate answers "is it showing" for both the grid and the checkbox;
    # two definitions made new tiles render hidden while their box looked checked
    assert "function dashKpiShown(key, prefs)" in dash
    assert "dashKpiShown(k, prefs)" in dash, "the grid must use the shared predicate"
    assert "kpiVisible: (key) => dashKpiShown(key)" in dash, "the checkbox must too"
    assert "DASH_KPI_DEFAULT" in dash


def test_dashboard_period_buttons_stay_packed_on_the_left():
    """margin-inline-start:auto pushed the reset button, and the preset chips
    after it, to the far right of an LTR bar — the row looked split in two."""
    tables = _src("css", "tables.css")
    # the file declares .dash-period-reset twice; only the last one matters
    resets = re.findall(r"\.dash-period-reset\s*\{([^}]*)\}", tables)
    assert resets, "the reset button lost its rule"
    assert "margin-inline-start: auto" not in resets[-1], "this shoved the row to the right"
    assert "margin-inline-start: 0" in resets[-1]

    dash = _src("css", "screens", "dashboard.css")
    bar = re.search(r"\.dash-period-actions\{([^}]*)\}", dash).group(1)
    assert "direction:ltr" in bar and "justify-content:flex-start" in bar
    presets = re.search(r"\.dash-period-actions \.dash-period-presets\{([^}]*)\}", dash).group(1)
    assert "margin-inline-start:0" in presets


def test_dashboard_apply_button_sits_beside_the_date_boxes():
    rebuild = _src("css", "msfactory-rebuild.css")
    # the row is flex so the three controls share one line
    fields = re.search(r"\.dash-period-fields\{([^}]*)\}", rebuild).group(1)
    assert "flex" in fields
    # dates must not grow to fill the panel, or they push apply onto its own row
    field = re.search(r"\.dash-period-fields \.dash-period-field\{([^}]*)\}", rebuild).group(1)
    assert "flex:0 1 168px" in field, "a growing date box separates the boxes"
    # msfactory-rebuild.css loads after dashboard.css, so the phone rule lives here
    assert "max-width:520px" in rebuild
    narrow = rebuild.split("@media(max-width:520px){", 1)[1]
    assert "flex:0 0 auto" in narrow, "apply must keep its width, not wrap"
