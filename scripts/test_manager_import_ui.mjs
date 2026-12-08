import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const source = await readFile(new URL("../legacy/js/manager-local-import.js", import.meta.url), "utf8");
const history = await readFile(new URL("../legacy/js/manager-history.js", import.meta.url), "utf8");
const legacyApp = await readFile(new URL("../legacy/js/app.js", import.meta.url), "utf8");
const readBridge = await readFile(new URL("../legacy/js/read-bridge.js", import.meta.url), "utf8");
const archiveGuard = await readFile(new URL("../supabase/migrations/20261125002010_guard_manager_import_archive_reconciliation.sql", import.meta.url), "utf8");
const stockReconcile = await readFile(new URL("../supabase/migrations/20261125002012_fix_manager_import_stock_reconciliation_report.sql", import.meta.url), "utf8");
const accountMapsReadRpc = await readFile(new URL("../supabase/migrations/20261125001502_20261125100002_manager_import_account_maps_read_rpc.sql", import.meta.url), "utf8");
const accountMapsDirectSelect = await readFile(new URL("../supabase/migrations/20261125002656_20261125002020_revoke_manager_import_account_maps_direct_select.sql", import.meta.url), "utf8");

test("Manager import UI runs the four safe posting stages in order", () => {
  const steps = [
    "import_manager_transactions",
    "value_manager_import_stock",
    "allocate_manager_import_payments",
    "reconcile_manager_import_stock",
  ];
  const positions = steps.map((name) => source.indexOf(name));
  assert.ok(positions.every((position) => position >= 0));
  assert.deepEqual(positions, [...positions].sort((a, b) => a - b));
});

test("Manager import UI refreshes authenticated application data after posting", () => {
  assert.match(source, /window\.__factoryDatabaseSyncNow\?\.\(\)/);
  assert.match(source, /renderOperationalLinks\(box\)/);
  for (const page of ["sale", "pur", "sret", "pret", "py", "je", "stock", "prod", "bank"]) {
    assert.ok(source.includes('["' + ({
      sale: "فواتير المبيعات", pur: "فواتير المشتريات", sret: "مرتجعات المبيعات", pret: "مرتجعات المشتريات", py: "السندات",
      je: "القيود اليومية", stock: "حركة المخزون", prod: "أوامر الإنتاج", bank: "البنوك",
    }[page]) + '","' + page + '"]'));
  }
});

test("Manager source copies cannot be deleted while source transactions exist", () => {
  const archiveStart = source.indexOf("async function archiveImportCopy");
  const archiveEnd = source.indexOf("function ensurePanel", archiveStart);
  const archive = source.slice(archiveStart, archiveEnd);
  assert.match(archive, /if\(transactionCount>0\)/);
  assert.match(archive, /لا تحذف نسخة Manager/);
});

test("Completed import summary exposes inventory variance and unallocated vouchers", () => {
  assert.match(source, /ledger_to_stock_variance/);
  assert.match(source, /unallocated_total/);
  assert.match(source, /renderFinancialImportSummary/);
});

test("Manager import summary discloses SQLite decode and item-setup limitations", () => {
  assert.match(source, /manager_database_note/);
  assert.match(source, /item_setup_note/);
});

test("Manager history distinguishes saved source files from posted operational records", () => {
  assert.match(history, /تظهر كذلك في شاشات الفواتير والسندات والقيود والمخزون والإنتاج/);
  assert.match(history, /ترحيل شاشات التشغيل: مكتمل/);
  assert.match(history, /stock_valuation\?\.reconciliation===\"variance_requires_review\"/);
  assert.match(history, /ledger_to_stock_variance/);
  assert.doesNotMatch(history, /لا تمثل قيودًا أو أرصدة مرحّلة/);
});

test("Manager settings directs users to the completed operational import instead of claiming it is preview-only", () => {
  assert.match(legacyApp, /افتح لوحة الاستيراد لمراجعة آخر عملية وروابط الحركات المرحّلة/);
  assert.match(legacyApp, /نتيجة الترحيل، أو ارفع نسخة جديدة عند الحاجة/);
  assert.doesNotMatch(legacyApp, /المعاينة محلية للقراءة فقط ولا تحفظ أي بيانات/);
});

test("Manager import completion keeps unresolved stock valuation visible", () => {
  assert.match(source, /zero_quantity_nonzero_value_items/);
  assert.match(source, /تم الترحيل — مراجعة المخزون مطلوبة/);
  assert.match(source, /مطابقة المخزون بحاجة إلى مراجعة/);
});

test("Imported Manager records retain source-protection metadata in the legacy UI", () => {
  assert.match(readBridge, /manager_read_only: inv\.source_type === 'manager_import'/);
  assert.match(readBridge, /manager_read_only: String\(p\.batch_key \|\| ''\)\.startsWith\('manager-import:'\)/);
  assert.match(readBridge, /manager_read_only: entry\.source_type === 'manager_import'/);
  assert.match(readBridge, /manager_read_only: m\.source_type === 'manager_import'/);
  assert.match(readBridge, /manager_read_only: String\(o\.number \|\| ''\)\.startsWith\('MGR-WO-'\)/);
});

test("Manager source archive requires completed stock and item reconciliation", () => {
  assert.match(archiveGuard, /v_valuation->>'reconciliation'/);
  assert.match(archiveGuard, /v_financial->>'item_setup_status'/);
  assert.match(archiveGuard, /negative_stock_items/);
  assert.match(archiveGuard, /zero_quantity_nonzero_value_items/);
  assert.match(archiveGuard, /ledger_to_stock_variance/);
});

test("Stock reconciliation preserves Manager item-master decode metadata", () => {
  assert.match(stockReconcile, /coalesce\(report->'financial_import','\{\}'::jsonb\) \|\|/);
  assert.match(stockReconcile, /coalesce\(report->'financial_import'->'stock_valuation','\{\}'::jsonb\) \|\|/);
  assert.doesNotMatch(stockReconcile, /'item_setup_status','pending'/);
  assert.doesNotMatch(stockReconcile, /'manager_database_semantic_decode','not_performed'/);
});
test("Manager account mappings are read through an owner/admin-guarded RPC", () => {
  assert.match(source, /supabase\.rpc\("get_manager_import_account_maps"/);
  assert.doesNotMatch(source, /supabase\.from\("manager_import_account_maps"\)/);
  assert.match(accountMapsReadRpc, /private\.current_profile_id\(\)/);
  assert.match(accountMapsReadRpc, /v_role.*IN \('owner', 'admin'\)/s);
  assert.match(accountMapsReadRpc, /REVOKE ALL ON FUNCTION public\.get_manager_import_account_maps\(integer\) FROM PUBLIC/);
  assert.match(accountMapsReadRpc, /GRANT EXECUTE ON FUNCTION public\.get_manager_import_account_maps\(integer\) TO authenticated, service_role/);
  assert.match(accountMapsDirectSelect, /REVOKE ALL ON public\.manager_import_account_maps FROM anon, authenticated/);
  assert.match(accountMapsDirectSelect, /GRANT SELECT ON public\.manager_import_account_maps TO service_role/);
});

test("Imported Manager sales invoices use the controlled edit path while other imported documents remain protected", async () => {
  assert.match(readBridge, /manager_read_only: inv\.source_type === 'manager_import' \|\| String\(inv\.notes \|\| ''\)\.startsWith\('مستورد من Manager\.io'\)/);
  assert.match(readBridge, /manager_editable: inv\.manager_editable === true/);
  assert.match(readBridge, /warehouseId: l\.warehouse_id \?\? inv\.warehouse_id \?\? 0/);
  assert.match(readBridge, /Math\.max\(0, num\(inv\.discount_total\) - importedLineDiscount\)/);
  const editStart = legacyApp.indexOf("function editDoc(");
  const editEnd = legacyApp.indexOf("function docForm(", editStart);
  assert.ok(editStart >= 0 && editEnd > editStart, "Invoice editor handler is missing");
  const editHandler = legacyApp.slice(editStart, editEnd);
  assert.match(editHandler, /if\(d\.manager_read_only&&!d\.manager_editable\)/);
  assert.match(editHandler, /managerImportedEdit:!!d\.manager_editable/);
  assert.match(editHandler, /lockContact:!!d\.manager_editable&&Number\(d\.paid\|\|0\)>0/);
  assert.match(editHandler, /مرتجعات Manager تُصحح بمستند عكسي مستقل/);
  const docFormStart = legacyApp.indexOf("function docForm(");
  const docFormEnd = legacyApp.indexOf("function ", docFormStart + 20);
  const docForm = legacyApp.slice(docFormStart, docFormEnd > docFormStart ? docFormEnd : undefined);
  assert.match(docForm, /D\.managerImportedEdit\?"disabled":""/);
  assert.match(docForm, /D\.lockContact\?"disabled":""/);
  assert.ok(docForm.includes('<select id="ct" ${D.managerImportedEdit?"disabled":""}>'));
  assert.match(docForm, /<input id="dn".*D\.managerImportedEdit\?"disabled":""/);
  assert.match(docForm, /فاتورة مستوردة: يمكن تعديل الكميات والأسعار والخصومات/);

  const writeBridge = await readFile(new URL("../legacy/js/write-bridge.js", import.meta.url), "utf8");
  assert.match(writeBridge, /manager-invoice-edit:/);
  assert.match(writeBridge, /discount_total: Number\(doc\.disc\) \|\| 0/);
  assert.match(writeBridge, /previousDoc\?\.manager_editable === true/);

  const editMigration = await readFile(new URL("../supabase/migrations/20261201110000_edit_manager_imported_sales_invoices.sql", import.meta.url), "utf8");
  const protectionMigration = await readFile(new URL("../supabase/migrations/20261130180000_protect_manager_imported_documents.sql", import.meta.url), "utf8");
  const bootstrapMigration = await readFile(new URL("../supabase/migrations/20261203000000_bootstrap_manager_sales_editability.sql", import.meta.url), "utf8");
  const guardMigration = await readFile(new URL("../supabase/migrations/20261204000000_manager_import_sales_invoice_editability_guards.sql", import.meta.url), "utf8");
  assert.match(editMigration, /private\.update_manager_import_sales_invoice_internal/);
  assert.match(editMigration, /private\.rebuild_manager_import_stock_layers/);
  assert.match(editMigration, /p_edited_staging_id bigint/);
  assert.match(editMigration, /FIFO cost of a later imported sale/);
  assert.match(editMigration, /private\.post_journal_entry_core/);
  assert.match(editMigration, /payment_allocations/);
  assert.match(editMigration, /stock_consumptions/);
  assert.match(editMigration, /v_paid>v_total/);
  assert.match(editMigration, /invoice\.manager_import\.update/);
  assert.match(editMigration, /Manager.io-imported invoices are protected from editing unless/);
  assert.match(bootstrapMigration, /CREATE OR REPLACE FUNCTION private\.manager_import_sales_invoice_editable/);
  assert.match(bootstrapMigration, /i\.kind='sales'/);
  assert.match(bootstrapMigration, /manager_editable',private\.manager_import_sales_invoice_editable\(p_company_id,i\.id\)/);
  assert.match(guardMigration, /child\.return_of_id=p_invoice_id/);
  assert.match(guardMigration, /child_line\.source_line_id IN/);
  assert.match(guardMigration, /COALESCE\(v_item\.has_variants,FALSE\)/);
  assert.ok(guardMigration.includes("IF v_variant_id IS NULL THEN"));
  assert.ok(guardMigration.includes("ELSIF NOT EXISTS(SELECT 1 FROM public.item_variants"));
  assert.match(guardMigration, /variant_id IS NOT DISTINCT FROM v_variant_id/);
  assert.match(protectionMigration, /Manager.io-imported invoices are protected from deletion/);
  assert.match(protectionMigration, /Manager.io-imported invoices are protected from voiding/);
});
