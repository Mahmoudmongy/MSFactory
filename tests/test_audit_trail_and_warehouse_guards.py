"""Regression contracts for the audit log and warehouse editor fixes."""
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
AUDIT = (ROOT / "legacy/js/audit-trail.js").read_text(encoding="utf-8")
APP = (ROOT / "legacy/js/app.js").read_text(encoding="utf-8")
BRIDGE = (ROOT / "legacy/js/write-bridge.js").read_text(encoding="utf-8")
SUPABASE = (ROOT / "legacy/js/supabase.js").read_text(encoding="utf-8")
READ_BRIDGE = (ROOT / "legacy/js/read-bridge.js").read_text(encoding="utf-8")
ENHANCEMENTS = (ROOT / "legacy/js/ui/enhancements.js").read_text(encoding="utf-8")
OVERLAYS = (ROOT / "legacy/css/overlays.css").read_text(encoding="utf-8")


def test_audit_details_are_structured_and_not_raw_json():
    assert "function renderPayload(" in AUDIT
    assert "factory-audit-payload-row" in AUDIT
    assert "JSON.stringify" not in AUDIT
    assert "factory-audit-entity" in AUDIT and "factory-audit-from" in AUDIT


def test_invoice_void_blocks_active_payment_allocations_and_returns_before_rpc():
    source = BRIDGE
    start = source.index("} else if (source === 'doc') {")
    end = source.index("\n    } else {", start)
    body = source[start:end]
    assert "const hasActivePayment" in body
    assert "(state.vch || []).some(voucher => Number((voucher.alloc || {})[String(invoice.id)] || 0) > 0)" in body
    assert "const hasActiveReturn" in body
    assert "window.factoryHasActiveInvoiceReturn(invoice, state)" in body


def test_audit_invoice_reversal_is_hidden_while_payments_or_returns_are_active():
    start = AUDIT.index("function auditActions(")
    body = AUDIT[start:AUDIT.index("async function loadRows()", start)]
    assert "Number(record.paid||0)>0" in body
    assert "(v.alloc||{})[String(record.id)]" in body
    assert "window.factoryHasActiveInvoiceReturn(record,state)" in body
    assert "!hasActivePayment&&!hasActiveReturn" in body


def test_audit_rows_offer_safe_actions_and_only_delete_drafts():
    assert "data-audit-action=\"reverse\"" in AUDIT
    assert "window.delRef(source,Number(id),button.dataset.screen)" in AUDIT
    assert "data-audit-action=\"delete-draft\"" in AUDIT
    assert "statusValue==='draft'||statusValue==='0'" in AUDIT


def test_warehouse_editor_is_null_safe_and_server_first():
    start = APP.index("async function saveWh(id)")
    body = APP[start:APP.index("function addWh()", start)]
    assert 'field=$("#wn2")' in body
    assert "if(!field)" in body
    assert body.index("if(!field)") < body.index("field.value")
    assert 'await apiJson("/inventory/warehouses/"+Number(w.cloudId||w.id)' in body
    assert body.index("if(error)throw error") < body.index("w.name=data?.name||n")
    assert "sv()" not in body


def test_warehouse_add_waits_for_write_bridge_commit_before_success_feedback():
    start = APP.index("function factoryAddWh()")
    body = APP[start:APP.index("addWh=factoryAddWh", start)]
    assert "S.wh.push({id:uid(),name:n,parentId:parent})" in body
    assert body.index('toast("تمت إضافة المخزن")') < body.rindex("cl()")
    bridge_start = BRIDGE.index("wrapSave('addWh'")
    bridge_body = BRIDGE[bridge_start:BRIDGE.index("// --- sales and purchase invoices", bridge_start)]
    assert "watch: ['wh']" in bridge_body
    assert "request: () => json('/inventory/warehouses', 'POST'" in bridge_body
    wrapper_start = BRIDGE.index("function wrapSave(name,")
    wrapper_body = BRIDGE[wrapper_start:BRIDGE.index("async function runWork", wrapper_start)]
    assert wrapper_body.index("await writeQueue.enqueue(name, work, runWork)") < wrapper_body.index("ui.commit()")
    assert "restoreMutationSnapshot(state, snapshot)" in wrapper_body
    assert "ui.discard()" in wrapper_body


def test_movement_detail_pages_offer_contextual_edit_actions():
    assert "function invoiceEditAction(d,screenOverride)" in APP
    assert "editRef('doc'," in APP
    assert "editRef('po'," in APP
    assert "editRef('${src}'," in APP
    assert "تأكيد التراجع" in APP
    assert "لا يمكن التراجع." not in APP


def test_audit_guidance_matches_the_available_safe_actions():
    assert "الحذف يقتصر على المسودات غير المرحلة" in AUDIT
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
    assert "SELECT i.default_warehouse_id FROM public.items i" in sql
    assert "warehouse_id=v_wh AND company_id=p_company_id" not in sql


def test_issued_purchase_invoice_edit_is_idempotent_across_the_whole_transaction():
    sql = (ROOT / "supabase/migrations/20261201210000_edit_issued_purchase_invoices.sql").read_text(encoding="utf-8")
    branch = sql[sql.index("IF v_old_kind='purchase' AND v_new_kind='purchase' AND v_old_status='issued' THEN"):]
    outer_key = branch.index("v_outer_key:=")
    cached_return = branch.index("IF v_outer_status>0 THEN RETURN v_outer_body::jsonb; END IF;")
    reversal = branch.index("v_reversal:=private.void_invoice_screen_internal(")
    reissue = branch.index("v_issue:=private.issue_invoice_screen_internal(")
    cache_response = branch.index("UPDATE public.idempotency_keys SET response_status=200,response_body=v_response::text")
    assert outer_key < cached_return < reversal < reissue < cache_response
    assert "endpoint<>'invoice.update'" in branch


def test_audit_log_has_permission_aware_edit_actions_and_uses_the_master_period():
    assert "data-audit-action=\"edit\"" in AUDIT
    assert "window.editRef(source,Number(id),button.dataset.screen)" in AUDIT
    assert "window.delRef(source,Number(id),button.dataset.screen)" in AUDIT
    assert "data-screen=\"'+esc(permissionScreen)+'\"" in AUDIT
    assert "window.factoryCan('edit',permissionScreen)" in AUDIT
    assert "window.factoryCan('del',permissionScreen)" in AUDIT
    assert "record.reversed_at||record.reversedAt" in AUDIT
    assert ":source==='po'?Number(record.st)===1" in AUDIT
    assert "returnInvoice=source==='doc'&&['sales_return','purchase_return','sret','pret']" in AUDIT
    assert "['sales_return', 'purchase_return', 'sret', 'pret']" in (ROOT / "legacy/js/write-bridge.js").read_text(encoding="utf-8")
    assert "function resetAuditPeriod()" in AUDIT
    assert "z-index:99990" in AUDIT
    assert "z-index:100510" not in AUDIT
    assert "window.factoryReportingPeriod()" in AUDIT
    assert "window.factoryResetAuditPeriod=resetAuditPeriod" in AUDIT
    assert "resetAuditPeriod();" in AUDIT
    assert "function auditUserLabel(userId)" in AUDIT
    assert "auditUserLabel(row.user_id)" in AUDIT
    assert "اسم المستخدم أو معرّفه" in AUDIT
    assert "التراجع ليس عامًا" in AUDIT
    assert "' + auditActions(row) + '" in AUDIT
    css = (ROOT / "legacy/css/overlays.css").read_text(encoding="utf-8")
    assert "#factory-audit-panel .factory-audit-payload-row" in css
    assert "#factory-audit-panel .factory-audit-detail-actions" in css
    assert "@media(max-width:640px)" in css
    assert "window.factoryResetAuditPeriod()" in APP
    assert "window.factoryCan=can" in APP


def test_purchase_invoice_edit_blocks_live_payment_allocations_even_if_cached_paid_total_is_zero():
    sql = (ROOT / "supabase/migrations/20261201210000_edit_issued_purchase_invoices.sql").read_text(encoding="utf-8")
    guard = sql[sql.index("IF COALESCE(v_invoice.amount_paid,0)>0"):]
    guard = guard[:guard.index("  IF EXISTS(")]
    assert "public.payment_allocations pa" in guard
    assert "pa.invoice_id=p_invoice_id" in guard
    assert "pa.reversed_at IS NULL" in guard
    assert "payment.reversed_at IS NULL" in guard


def test_rpc_array_payloads_are_type_checked_before_array_length_is_evaluated():
    work_order = (ROOT / "supabase/migrations/20261201190000_update_draft_work_orders.sql").read_text(encoding="utf-8")
    journal = (ROOT / "supabase/migrations/20261201200000_update_manual_journal_entries.sql").read_text(encoding="utf-8")
    work_type = work_order.index("IF jsonb_typeof(p_payload->'outputs') IS DISTINCT FROM 'array' THEN")
    work_length = work_order.index("IF jsonb_array_length(p_payload->'outputs')=0 THEN")
    journal_type = journal.index("IF v_date IS NULL OR jsonb_typeof(p_payload->'lines') IS DISTINCT FROM 'array' THEN")
    journal_length = journal.index("IF jsonb_array_length(p_payload->'lines')<2 THEN")
    assert work_type < work_length
    assert journal_type < journal_length


def test_reversals_and_draft_deletes_wait_for_server_success_before_refresh_or_success_notice():
    source = (ROOT / "legacy/js/write-bridge.js").read_text(encoding="utf-8")
    start = source.index("function wrapDocumentDelete()")
    end = source.index("/** Install the wrappers.", start)
    wrapper = source[start:end]
    assert "await writeQueue.enqueue(operation, work, runWork)" in wrapper
    assert "window.factoryCan('del', permissionScreen)" in wrapper
    assert "source === 'je' && permissionScreen === 'bank'" in wrapper
    assert "? 'bank'" in wrapper
    assert "cp.permissions?.[effectPermission] !== true" in wrapper
    assert "source !== 'vch' && cp.permissions?.inventory" not in wrapper
    assert "const refreshed = await refreshFromServer()" in wrapper
    assert wrapper.index("await writeQueue.enqueue(operation, work, runWork)") < wrapper.index("const refreshed = await refreshFromServer()")
    assert wrapper.index("const refreshed = await refreshFromServer()") < wrapper.index("notify(successMessage)")
    assert "original.call(this" not in wrapper
    assert "void writeQueue.enqueue" not in wrapper
    assert "The write queue reports the server error" in wrapper


def test_generic_journal_reversal_is_limited_to_unlinked_manual_entries():
    bridge = (ROOT / "legacy/js/write-bridge.js").read_text(encoding="utf-8")
    assert "entry.source_type !== 'manual'" in bridge
    assert "Number(entry.sourceId || entry.source_id || 0) !== 0" in bridge
    assert "record.source_type==='manual'&&!Number(record.sourceId||record.source_id||0)" in AUDIT


def test_wrapped_mutations_wait_for_database_before_success_toasts_or_form_close():
    app = (ROOT / "legacy/js/app.js").read_text(encoding="utf-8")
    source = BRIDGE
    assert "window.__factoryDeferredToasts" in app
    assert "window.__factoryDeferredCloses" in app
    assert "window.__factoryShowToastNow=showToastNow" in app
    assert "typeof window.__factoryShowToastNow === 'function'" in source

    start = source.index("function wrapSave(name,")
    end = source.index("async function runWork", start)
    wrapper = source[start:end]
    assert "const wrapped = function" in wrapper
    assert "return serializeUiMutation(async () => {" in wrapper
    assert "await invokeWithUiContext(context, () => original.apply(this, args))" in wrapper
    assert "await writeQueue.enqueue(name, work, runWork)" in wrapper
    assert wrapper.index("await writeQueue.enqueue(name, work, runWork)") < wrapper.index("ui.commit()")
    assert "void writeQueue.enqueue" not in wrapper

    for name in ("wrapBizSave", "wrapProfitMarginSave", "wrapProductionAction", "wrapProductionCost", "wrapScreenVisibilitySave"):
        start = source.index("function " + name + "(")
        end = source.find("\nfunction ", start + 10)
        if end < 0:
            end = len(source)
        body = source[start:end]
        assert "beginWriteUiDeferral(context)" in body, name
        assert "serializeUiMutation(async () => {" in body, name
        assert "await writeQueue.enqueue" in body, name
        assert "ui.commit()" in body, name

    assert "if(Array.isArray(deferred))" in app
    assert "if(Array.isArray(deferred))" in app[app.index("const closePageNow="):]
    assert "const target=window.__factoryActiveWriteUi?.tab||CUR,close=()=>closePageNow(target)" in app
    assert "await writeQueue.enqueue(operation, work, runWork)" in source
    assert "captureMutationSnapshot" in source
    assert "mutationSnapshotChanged" in source
    assert "restoreMutationSnapshot" in source
    assert "writeQueue.needsReconciliation" in source
    assert "window.__factoryCaptureUiContext" in app
    assert "window.__factoryRunWithUiContext" in app
    assert "window.__factoryActiveWriteUi?.tab||CUR" in app
    assert "tab: context?.cur || window.__factoryGetCurrentTab?.() || null" in source


def test_database_first_mode_blocks_local_only_stock_recalculation_and_excel_imports():
    recalc = APP[APP.index("function recalc(){"):APP.index("function itemForm(", APP.index("function recalc(){"))]
    assert recalc.index("if(window.__factoryDatabaseFirstReady)") < recalc.index("S.items.forEach")
    import_go = APP[APP.index("function importGo(){"):APP.index("/* ---- settings ---- */", APP.index("function importGo(){"))]
    assert 'if(window.__factoryDatabaseFirstReady)' in import_go
    assert import_go.index('if(window.__factoryDatabaseFirstReady)') < import_go.index('const ok=WZ.out')
    full_import = APP[APP.index("function importFullConfirm(){"):APP.index("function impCheck(", APP.index("function importFullConfirm(){"))]
    assert full_import.index('if(window.__factoryDatabaseFirstReady)') < full_import.index('for(const [k,v]')
    assert "'saveSidebarAndScreens'" in BRIDGE


def test_print_templates_persist_as_local_preferences_without_false_cloud_success():
    save = APP[APP.index("function tplSave(){"):APP.index("function tplReset(){", APP.index("function tplSave(){"))]
    reset = APP[APP.index("function tplReset(){"):APP.index("/* ---- print preview pages", APP.index("function tplReset(){"))]
    assert 'localStorage.setItem("factory-print-templates"' in save
    assert 'localStorage.setItem("factory-print-templates"' in reset
    assert "sv()" not in save and "sv()" not in reset
    assert "على هذا الجهاز" in save and "على هذا الجهاز" in reset
    assert 'localStorage.getItem("factory-print-templates")' in APP


def test_work_order_edit_idempotency_key_is_stable_across_write_queue_retries():
    start = BRIDGE.index("wrapSave('savePO'")
    end = BRIDGE.index("function wrapProductionAction", start)
    planner = BRIDGE[start:end]
    key = planner.index("const idempotencyKey =")
    request = planner.index("request: async () =>")
    payload = planner.index("idempotency_key: idempotencyKey")
    assert key < request < payload
    assert "Date.now().toString(36)" in planner[key:request]


def test_audit_overlay_styles_have_one_authoritative_stylesheet():
    dialogs = (ROOT / "legacy/css/dialogs.css").read_text(encoding="utf-8")
    overlays = (ROOT / "legacy/css/overlays.css").read_text(encoding="utf-8")
    assert "#factory-audit-panel .factory-audit-filters" not in dialogs
    assert "#factory-audit-panel .factory-audit-filters" in overlays
    assert "window.factoryEnsureOverlayStyles?.();" in AUDIT


def test_invoice_edit_actions_respect_active_returns_and_purchase_allocations():
    start = APP.index("function invoiceEditAction(")
    end = APP.index("function inv(id)", start)
    helper = APP[start:end]
    assert "const hasActiveReturn=factoryHasActiveInvoiceReturn(d,S)" in helper
    assert "const hasActivePayment=" in helper
    assert "!hasActiveReturn" in helper
    assert "!hasActivePayment&&!hasActiveReturn" in helper


def test_eligible_manager_sales_invoices_are_editable_but_still_server_guarded():
    start = APP.index("function invoiceEditAction(")
    end = APP.index("function inv(id)", start)
    helper = APP[start:end]
    assert 'd.manager_read_only===true&&d.manager_editable===true' in helper
    assert '["issued","partially_paid","paid"].includes(status)' in helper
    assert 'd.t==="pur"&&status==="issued"&&!d.manager_read_only' in helper
    assert "previousDoc?.manager_read_only === true && previousDoc?.manager_editable === true" in BRIDGE


def test_audit_entity_filter_targets_stock_damage_and_keeps_legacy_work_orders():
    assert '<option value="stock_damage">الهالك</option>' in AUDIT
    assert "entity==='production_order'?['production_order','work_order'].includes(row.entity_type)" in AUDIT
    assert '<option value="work_order">الهالك</option>' not in AUDIT


def test_audit_action_filter_normalizes_edit_post_and_reversal_action_names():
    assert "update:['update','edit']" in AUDIT
    assert "issue:['issue','post']" in AUDIT
    assert "reverse:['reverse','reversal','void','cancel']" in AUDIT
    assert "const actionMatch=!action||(action==='reverse'" in AUDIT
    assert "actionTerms.reverse.some(term=>actionName.includes(term))" in AUDIT
    assert "/عكس|reversal/i.test(String(row.summary||''))" in AUDIT
    assert "(actionTerms[action]||[action]).some(term=>actionName.includes(term))" in AUDIT


def test_audit_reversal_actions_only_include_unlinked_manual_journal_lines():
    assert "line.src==='je'" in AUDIT
    assert "record.source_type==='manual'&&!Number(record.sourceId||record.source_id||0)" in AUDIT


def test_active_stock_damage_events_are_reversible_without_ledger_line_projection():
    assert ":source==='wo'?true" in AUDIT
    assert "reverseInventoryDamage" in BRIDGE

def test_reversed_vouchers_are_not_offered_for_editing_from_audit_log():
    start = AUDIT.index("}else if(source==='vch'&&!record.manager_read_only){")
    end = AUDIT.index("\n    }\n  }\n  if(posted", start)
    branch = AUDIT[start:end]
    assert "if(!reversed)" in branch
    assert "A reversed voucher cannot be edited" in branch
    assert "disabled title=" in branch


def test_audit_actions_are_localized_and_journal_reversals_match_reverse_filter():
    assert "'invoice.manager_import.edit':['تعديل فاتورة مبيعات مستوردة'" in AUDIT
    assert "'work_order.update':['تعديل أمر إنتاج'" in AUDIT
    assert "'payment.reverse':['عكس سند'" in AUDIT
    assert "action==='reverse'" in AUDIT
    assert "/عكس|reversal/i.test(String(row.summary||''))" in AUDIT


def test_stock_movement_audit_rows_open_a_read_only_movement_detail():
    read = READ_BRIDGE
    audit = AUDIT
    assert "sourceType: m.source_type || ''" in read
    assert "sourceId: m.source_id ?? null" in read
    assert "stock_movement:{source:'mv',collection:'mv'}" in audit
    assert "function viewStockMovement(id)" in APP
    assert "window.viewStockMovement=viewStockMovement" in APP
    assert "if(source==='mv')window.viewStockMovement?.(Number(id))" in audit


def test_bootstrap_projects_stock_movement_id_and_source_for_audit_lookup():
    bootstrap = (ROOT / "supabase/migrations/20261201220000_bootstrap_invoice_journal_links.sql").read_text(encoding="utf-8")
    assert "'id',sm.id" in bootstrap
    assert "'source_id',sm.source_id" in bootstrap
    assert "stock_movement:{source:'mv',collection:'mv'}" in AUDIT


def test_manual_stock_movements_open_read_only_details_from_the_audit_log():
    sql = (ROOT / "supabase/migrations/20261201220000_bootstrap_invoice_journal_links.sql").read_text(encoding="utf-8")
    assert "stock_movement:{source:'mv',collection:'mv'}" in AUDIT
    assert "if(source==='mv')window.viewStockMovement?.(Number(id))" in AUDIT
    assert "function viewStockMovement(id)" in APP
    assert "window.viewStockMovement=viewStockMovement" in APP
    assert "الحركة محفوظة كسجل مخزون غير قابل للحذف المباشر" in APP
    overlays = (ROOT / "legacy/css/overlays.css").read_text(encoding="utf-8")
    assert "factory-stock-movement-detail" in APP
    assert "factory-stock-movement-detail-row" in overlays
    assert "'variant_id',sm.variant_id" in sql
    assert "'reversed_by_movement_id',sm.reversed_by_movement_id" in sql
    start = READ_BRIDGE.index("function mapMovements(rows)")
    body = READ_BRIDGE[start:READ_BRIDGE.index("/** Build", start + 30)]
    assert "variantLabel" in body
    assert "unitCost: num(m.unit_cost)" in body
    assert "reversedByMovementId: m.reversed_by_movement_id ?? null" in body

def test_audit_reversal_confirmation_uses_the_database_first_delete_adapter():
    start = ENHANCEMENTS.index("function factoryDelRef(src,id,screenOverride)")
    end = ENHANCEMENTS.index("\n}", start) + 2
    body = ENHANCEMENTS[start:end]
    assert 'can("del",targetScreen)' in body
    assert 'onclick="delGo(' in body
    assert "undoRef(" not in body
    assert "async function undoRef(" not in APP


def test_manual_journal_actions_require_the_same_permission_as_the_database():
    assert 'if((screen==="je"||screen==="bank")&&(p==="edit"||p==="del"))' in APP
    assert 'cloudCan(screen==="je"?"journal:manage":"bank")===true' in APP
    assert "journal:manage" in BRIDGE
    assert "const isBankTransfer = source === 'je' && permissionScreen === 'bank';" in BRIDGE
    assert "? (isBankTransfer ? 'bank' : 'journal:manage')" in BRIDGE
    assert "cp.permissions?.[effectPermission] !== true" in BRIDGE


def test_stock_movement_audit_actions_remain_view_only():
    assert "['doc','vch','po','je','wo'].includes(source)" in AUDIT
    assert "الحركة محفوظة كسجل مخزون غير قابل للحذف المباشر" in APP


def test_audit_panel_can_load_its_lazy_overlay_stylesheet():
    assert "window.factoryEnsureOverlayStyles = factoryEnsureOverlayStyles;" in ENHANCEMENTS
    assert "window.factoryEnsureOverlayStyles?.();" in AUDIT

def test_bank_and_journal_permissions_match_the_server_guards():
    supabase = (ROOT / "legacy/js/supabase.js").read_text(encoding="utf-8")
    assert "permissions.bank = bankWrite;" in supabase
    assert "permissions['journal:manage'] = hasDirectPermission('journal:manage');" in supabase
    assert "permissions.delete = hasDirectPermission('document:delete');" in supabase
    assert "return allowed&&(p!==\"del\"||cloudCan(\"delete\")===true);" in APP


def test_cash_only_journal_entries_keep_bank_context_and_are_not_edited_as_manual_journals():
    bootstrap = (ROOT / "supabase/migrations/20261201220000_bootstrap_invoice_journal_links.sql").read_text(encoding="utf-8")
    assert "'is_cash_only',private.journal_entry_is_cash_only(p_company_id,je.id)" in bootstrap
    assert "'reversed_by_entry_id',je.reversed_by_entry_id" in bootstrap
    assert "'reverses_entry_id',je.reverses_entry_id" in bootstrap
    assert "is_cash_only: entry.is_cash_only === true" in READ_BRIDGE
    assert "reversed_by_entry_id: entry.reversed_by_entry_id ?? null" in READ_BRIDGE
    assert "reverses_entry_id: entry.reverses_entry_id ?? null" in READ_BRIDGE
    assert 'row?.is_cash_only===true||row?.source_type==="cash_transfer"?"bank":"je"' in APP
    assert "record.source_type==='manual'&&!Number(record.sourceId||record.source_id||0)&&!record.is_cash_only" in AUDIT


def test_cash_transfer_post_and_reverse_helpers_accept_bank_screen_write():
    sql = (ROOT / "supabase/migrations/20261201200000_update_manual_journal_entries.sql").read_text(encoding="utf-8")
    post = sql[sql.index("CREATE OR REPLACE FUNCTION private.post_journal_entry_screen_internal"):]
    reverse = sql[sql.index("CREATE OR REPLACE FUNCTION private.reverse_journal_entry_screen_internal"):]
    assert "COALESCE(p_idempotency_key,'') LIKE 'cash-transfer:%'" in post
    assert "private.has_screen_access(p_company_id,'bank','write')" in post
    assert "private.journal_entry_is_cash_only(p_company_id,p_entry_id)" in reverse
    assert "private.has_screen_access(p_company_id,'bank','write')" in reverse
    assert "REVOKE ALL ON FUNCTION private.post_journal_entry_screen_internal" in sql
    assert "REVOKE ALL ON FUNCTION private.reverse_journal_entry_screen_internal" in sql


def test_stock_movement_detail_modal_uses_global_responsive_styles():
    assert ".factory-stock-movement-detail{" in OVERLAYS
    assert ".factory-stock-movement-detail-row{" in OVERLAYS
    assert "factory-stock-movement-detail" in APP


def test_journal_screen_and_edit_entry_flow_hide_source_linked_or_reversed_journals():
    journal = (ROOT / "legacy/js/ui/screens/journal.js").read_text(encoding="utf-8")
    assert 'j.source_type==="manual"&&!Number(j.sourceId||j.source_id||0)' in journal
    assert '!j.reverses_entry_id&&!j.reversed_by_entry_id' in journal
    assert 'j.source_type!=="manual"||Number(j.sourceId||j.source_id||0)!==0' in APP
    assert 'record.source_type!=="manual"||Number(record.sourceId||record.source_id||0)!==0' in APP
    assert 'record.source_type==="manual"&&!record.manager_read_only&&!Number(record.sourceId||record.source_id||0)' in APP
    assert '!record.reverses_entry_id&&!record.reversed_by_entry_id' in APP
    assert "previous.source_type !== 'manual' || Number(previous.sourceId || previous.source_id || 0) !== 0" in BRIDGE
    assert 'source_type:"manual",sourceId:0,is_cash_only:false' in APP
    assert 'source_type:"manual",sourceId:0,is_cash_only:true' in APP



def test_shared_active_return_guard_covers_direct_and_linked_issued_returns():
    helper_start = APP.index("function factoryHasActiveInvoiceReturn(")
    helper = APP[helper_start:APP.index("function invoiceEditAction(", helper_start)]
    assert 'if(status==="void")return false;' in helper
    assert 'if(["void","reversed","cancelled"].includes(status))return false;' not in helper
    assert "sourceLineIds" in helper
    assert "line.sourceLineId??line.source_line_id" in helper
    assert "window.factoryHasActiveInvoiceReturn=factoryHasActiveInvoiceReturn" in helper
    assert "window.factoryHasActiveInvoiceReturn(invoice, state)" in BRIDGE
    assert "window.factoryHasActiveInvoiceReturn(record,state)" in AUDIT


def test_timeline_uses_source_specific_safe_actions_and_maps_damage_ledger_source():
    timeline = (ROOT / "legacy/js/ui/screens/timeline.js").read_text(encoding="utf-8")
    assert 'x.source==="wo"?"wo"' in timeline
    assert "partnerStatementActions({actionId:x.id,actionSrc:x.source,record:sourceRow})" in timeline
    assert 'Number(sourceRow?.st)===0' in timeline
    assert 'Number(sourceRow?.st)===1' in timeline
    assert 'x.source!=="wo"&&x.source!=="undo"' not in timeline


def test_manager_invoice_bootstrap_editability_matches_the_server_return_guard():
    bootstrap_guard = (ROOT / "supabase/migrations/20261204000000_manager_import_sales_invoice_editability_guards.sql").read_text(encoding="utf-8")
    server_guard = (ROOT / "supabase/migrations/20261201110000_edit_manager_imported_sales_invoices.sql").read_text(encoding="utf-8")
    assert "AND child.status<>'void'" in bootstrap_guard
    assert "AND child.status<>'void'" in server_guard
    assert "child.status NOT IN ('void','reversed','cancelled')" not in bootstrap_guard
