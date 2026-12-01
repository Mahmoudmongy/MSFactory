"""Regression contracts for the audit log and warehouse editor fixes."""
from pathlib import Path
import re

ROOT = Path(__file__).resolve().parents[1]
AUDIT = (ROOT / "legacy/js/audit-trail.js").read_text(encoding="utf-8")
APP = (ROOT / "legacy/js/app.js").read_text(encoding="utf-8")


def test_audit_details_are_structured_and_not_raw_json():
    assert "function renderPayload(" in AUDIT
    assert "factory-audit-payload-row" in AUDIT
    assert "JSON.stringify" not in AUDIT
    assert "factory-audit-entity" in AUDIT and "factory-audit-from" in AUDIT


def test_audit_rows_offer_safe_actions_and_only_delete_drafts():
    assert "data-audit-action=\"reverse\"" in AUDIT
    assert "window.delRef(source,Number(id))" in AUDIT
    assert "data-audit-action=\"delete-draft\"" in AUDIT
    assert "window.delGo('doc',Number(id))" in AUDIT
    assert "String(record.st||record.status||'').toLowerCase()==='draft'" in AUDIT


def test_warehouse_editor_checks_the_field_before_reading_value():
    start = APP.index("function saveWh(id)")
    body = APP[start:APP.index("function addWh()", start)]
    assert 'field=$("#wn2")' in body
    assert "if(!field)" in body
    assert body.index("if(!field)") < body.index("field.value")
    assert "const previousName=w.name" in body
