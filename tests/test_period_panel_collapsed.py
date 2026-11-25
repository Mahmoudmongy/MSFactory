"""The period panel must start collapsed and stay hideable.

The live `fbar` builder emitted `<div class="filter-date-panel" hidden" ...>`
— a stray quote after `hidden`. The parser then read the attribute as
`hidden"`, so the panel never matched `[hidden]`, never got `display:none`, and
every screen opened with an empty date strip taking up room.
"""

import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
APP = ROOT / "legacy" / "js" / "app.js"


def _app_source():
    return APP.read_text(encoding="utf-8")


def test_no_stray_quote_after_hidden_attribute():
    """`+'" aria-hidden="'` glues a quote onto the attribute list.

    The good form is `+' aria-hidden="'`: the attribute text ends, then the
    next attribute is concatenated. A leading quote makes the parser read the
    attribute name as `hidden"`.
    """
    source = _app_source()
    assert "\'\" aria-hidden" not in source
    assert source.count("+' aria-hidden") >= 3


def test_every_period_panel_is_hidden_when_collapsed():
    """Each builder must emit the bare `hidden` attribute, not `hidden"`."""
    source = _app_source()
    panels = [m.start() for m in re.finditer(r'class="filter-date-panel"', source)]
    assert panels, "no period panel markup found"
    for start in panels:
        snippet = source[max(0, start - 80) : start + 120]
        if 'id="report-date-panel"' in snippet:
            assert "hidden" in snippet
            assert "function toggleReportDates(btn)" in source
            assert "panel.hidden=!open" in source
        else:
            assert re.search(r"dateOpen\s*\?\s*['\"]['\"]\s*:\s*['\"]hidden['\"]", snippet), (
                f"panel does not toggle a hidden attribute: {snippet[:90]}"
            )
        assert "\'\" aria-hidden" not in snippet, (
            f"stray quote after hidden: {snippet[:90]}"
        )


def test_collapse_is_the_default_state():
    """`_dateOpen` must be falsy by default so panels start closed."""
    source = _app_source()
    assert "const hasD=cfg.some(c=>c[0]===\"from\"),dateOpen=!!FL[k]._dateOpen;" in source
