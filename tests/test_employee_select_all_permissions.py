from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
APP = (ROOT / "legacy" / "js" / "app.js").read_text(encoding="utf-8")


def test_select_all_only_changes_screen_visibility_permissions():
    start = APP.index("function toggleAllEmployeePermissions(")
    end = APP.index("async function saveE(", start)
    body = APP[start:end]
    assert 'document.querySelectorAll(".employee-screen-permissions .pm")' in body
    assert 'document.querySelectorAll(".pm")' not in body
    assert "syncEmployeeAccess();" in body
    assert 'value!=="edit"' not in body
    assert 'value!=="del"' not in body


def test_write_and_delete_permissions_remain_separate_explicit_controls():
    start = APP.index("function eForm(")
    end = APP.index("/* Read-write versus read-only", start)
    form = APP[start:end]
    assert 'class="pm" value="edit"' in form
    assert 'class="pm" value="del"' in form
    assert "employee-screen-permissions" in form
