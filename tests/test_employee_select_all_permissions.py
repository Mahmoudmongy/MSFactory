from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
APP = (ROOT / "legacy" / "js" / "app.js").read_text(encoding="utf-8")
READ_BRIDGE = (ROOT / "legacy" / "js" / "read-bridge.js").read_text(encoding="utf-8")
SUPABASE = (ROOT / "legacy" / "js" / "supabase.js").read_text(encoding="utf-8")


def test_select_all_only_changes_screen_access_and_defaults_to_read_only():
    start = APP.index("function toggleAllEmployeePermissions(")
    end = APP.index("async function saveE(", start)
    body = APP[start:end]
    assert "employeePermissionScreens().map(([screen])=>screen)" in body
    assert 'setEmployeeScreenAccess(screen,"read",!all)' in body
    assert 'id="e-delete"' in APP


def test_each_screen_has_mutually_exclusive_read_or_write_choice():
    assert 'data-mode="read"' in APP
    assert 'data-mode="write"' in APP
    assert "function setEmployeeScreenAccess(screen,mode,checked)" in APP
    assert "if(!key||cloudCan(key)!==true)return false" in APP
    start = APP.index("function setEmployeeScreenAccess(")
    end = APP.index("function readEmployeeScreenAccessForm(", start)
    setter = APP[start:end]
    assert "box.checked=!!checked&&box.dataset.mode===mode" in setter


def test_delete_is_separate_and_not_implicitly_granted_by_write():
    start = APP.index("function eForm(")
    end = APP.index("function toggleEmployeeAccount()", start)
    form = APP[start:end]
    assert 'id="e-delete"' in form
    assert "حذف الحركات — صلاحية منفصلة" in form
    save = APP[APP.index("async function saveE("):APP.index("/* ===== settings ===== */")]
    assert '...($("#e-delete")?.checked?["del"]:[])' in save
    assert 'delete:selected.includes("del")&&writable' in APP


def test_screen_access_is_persisted_and_restored_for_local_and_cloud_users():
    assert "screenAccess};" in APP
    assert "employeeCloudPermissions(data.perm,data.screenAccess)" in APP
    assert "screen_access:normalizedScreenAccess" in APP
    assert '["rep","tl","ai","statements"]' in APP
    assert "screenAccess: employee.permissions?.screen_access" in READ_BRIDGE
    assert "const screenAccess = employeeProfile?.permissions?.screen_access;" in SUPABASE
    assert "screen_access: screenAccess && typeof screenAccess === 'object' ? screenAccess : null" in SUPABASE


def test_old_employee_permission_records_keep_compatible_defaults():
    start = APP.index("function employeeScreenAccess(e)")
    end = APP.index("function setEmployeeScreenAccess(", start)
    helper = APP[start:end]
    assert 'screen==="statements"?"rep":screen' in helper
    assert 'permissions.includes("edit")?"write":"read"' in helper
