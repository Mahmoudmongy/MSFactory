"""Regression contracts for the audit log and warehouse editor fixes."""
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
AUDIT = (ROOT / "legacy/js/audit-trail.js").read_text(encoding="utf-8")
APP = (ROOT / "legacy/js/app.js").read_text(encoding="utf-8")
BRIDGE = (ROOT / "legacy/js/write-bridge.js").read_text(encoding="utf-8")
SUPABASE = (ROOT / "legacy/js/supabase.js").read_text(encoding="utf-8")
READ_BRIDGE = (ROOT / "legacy/js/read-bridge.js").read_text(encoding="utf-8")


def test_audit_details_are_structured_and_not_raw_json():
    assert "function renderPayload(" in AUDIT
    assert "factory-audit-payload-row" in AUDIT
    assert "JSON.stringify" not in AUDIT
    assert "factory-audit-entity" in AUDIT and "factory-audit-from" in AUDIT


def test_audit_rows_offer_safe_actions_and_only_delete_drafts():
    assert "data-audit-action=\"reverse\"" in AUDIT
    assert "window.delRef(source,Number(id))" in AUDIT
    assert "data-audit-action=\"delete-draft\"" in AUDIT
    assert "String(record.st||record.status||'').toLowerCase()==='draft'" in AUDIT


def test_warehouse_editor_is_null_safe_and_server_first():
    start = APP.index("async function saveWh(id)")
    body = APP[start:APP.index("function addWh()", start)]
    assert 'field=$("#wn2")' in body
    assert "if(!field)" in body
    assert body.index("if(!field)") < body.index("field.value")
    assert 'await apiJson("/inventory/warehouses/"+Number(w.cloudId||w.id)' in body
    assert body.index("if(error)throw error") < body.index("w.name=data?.name||n")
    assert "sv()" not in body


def test_movement_detail_pages_offer_contextual_edit_actions():
    assert "function invoiceEditAction(d)" in APP
    assert "editRef('doc'," in APP
    assert "editRef('po'," in APP
    assert "editRef('${src}'," in APP
    assert "تأكيد التراجع" in APP
    assert "لا يمكن التراجع." not in APP


def test_audit_guidance_matches_the_available_safe_actions():
    assert "الحذف الفعلي متاح للمسودات غير المرحلة فقط" in AUDIT
    assert "التراجع العام غير متاح حاليًا" not in AUDIT


def test_manual_journal_reversal_is_server_first_and_audited():
    assert "reverseJournalEntry" in BRIDGE
    assert "journal-reverse:" in BRIDGE
    assert "reverse_journal_entry" in SUPABASE
    assert "path.match(/^\\\\/journal\\\\/(\\\\d+)\\\\/reverse$/)" not in SUPABASE
    assert "v_entry.source_type IS DISTINCT FROM 'manual'" in (
        ROOT / "supabase/migrations/20261201200000_update_manual_journal_entries.sql"
    ).read_text(encoding="utf-8")


def test_manual_journals_hydrate_with_editable_source_and_database_identity():
    start = READ_BRIDGE.index("function mapJournal(rows)")
    body = READ_BRIDGE[start:READ_BRIDGE.index("function mapDamageEvents", start)]
    assert "['manual','reversal'].includes(entry.source_type) ? 'je'" in body
    assert "cloudId: String(entry.id)" in body
    assert "source_type: entry.source_type || ''" in body
    assert "reversed_by_entry_id: entry.reversed_by_entry_id ?? null" in body


def test_draft_work_order_keeps_finished_goods_warehouse_separate_from_material_warehouses():
    sql = (ROOT / "supabase/migrations/20261201190000_update_draft_work_orders.sql").read_text(encoding="utf-8")
    assert "v_finished_wh integer" in sql
    assert "v_finished_wh:=v_wh" in sql
    assert "warehouse_id=v_finished_wh" in sql
    assert "      v_finished_wh," in sql
    assert "warehouse_id=v_wh AND company_id=p_company_id" not in sql
