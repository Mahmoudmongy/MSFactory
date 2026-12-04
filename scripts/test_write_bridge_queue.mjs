import test from 'node:test';
import assert from 'node:assert/strict';
import { createWriteQueue } from '../legacy/js/write-bridge-queue.mjs';

test('failed save refreshes persisted state before the next queued write', async () => {
  const events = [];
  let refreshCount = 0;
  const queue = createWriteQueue({
    refresh: async () => { events.push('refresh'); refreshCount++; return true; },
    notify: () => events.push('notify'),
    onError: () => {},
  });

  const first = queue.enqueue('first', [], async () => {
    events.push('first');
    throw new Error('denied');
  });
  const second = queue.enqueue('second', [], async () => events.push('second'));

  await assert.rejects(first, /denied/);
  await second;
  assert.deepEqual(events, ['first', 'refresh', 'notify', 'second']);
  assert.equal(refreshCount, 1);
  assert.equal(queue.needsReconciliation, false);
});

test('failed refresh blocks later writes until a successful reconciliation', async () => {
  const events = [];
  let refreshResults = [false, false, true];
  const queue = createWriteQueue({
    refresh: async () => { events.push('refresh'); return refreshResults.shift(); },
    notify: () => events.push('notify'),
    onError: () => {},
  });

  const first = queue.enqueue('first', [], async () => {
    events.push('first');
    throw new Error('offline');
  });
  const second = queue.enqueue('second', [], async () => events.push('second'));
  const third = queue.enqueue('third', [], async () => events.push('third'));

  await assert.rejects(first, /offline/);
  await assert.rejects(second, /إيقاف الحفظ/);
  await third;
  assert.deepEqual(events, ['first', 'refresh', 'notify', 'refresh', 'notify', 'refresh', 'third']);
  assert.equal(queue.needsReconciliation, false);
});

test('offline writes are rejected before queueing and never replay on reconnect', async () => {
  const events = [];
  let online = false;
  const queue = createWriteQueue({
    refresh: async () => { events.push('refresh'); return true; },
    notify: (message) => events.push(message),
    onError: () => {},
    isOnline: () => online,
  });

  await assert.rejects(
    queue.enqueue('offline', [], async () => events.push('offline-write')),
    /انقطع الاتصال بالإنترنت/,
  );
  assert.equal(events.some((event) => event === 'offline-write'), false);
  assert.equal(events.some((event) => event === 'refresh'), false);

  online = true;
  await queue.enqueue('online', [], async () => events.push('online-write'));
  assert.deepEqual(events.slice(-1), ['online-write']);
  assert.equal(events.includes('offline-write'), false);
});

test('legacy save handlers including company settings use the reconciled queue', async () => {
  const { readFile } = await import('node:fs/promises');
  const source = await readFile(new URL('../legacy/js/write-bridge.js', import.meta.url), 'utf8');
  assert.match(source, /writeQueue\.enqueue\(name, work, runWork\)/);
  assert.match(source, /await writeQueue\.enqueue\('saveBiz', \[/);
  assert.match(source, /beginWriteUiDeferral\(context\)/);
  assert.match(source, /serializeUiMutation\(async \(\) =>/);
  assert.match(source, /ui\.commit\(\)/);
  assert.doesNotMatch(source, /pending\s*=\s*pending/);
});

test('invoice draft deletion uses the protected RPC and issued invoices are not erased locally', async () => {
  const { readFile } = await import('node:fs/promises');
  const bridge = await readFile(new URL('../legacy/js/write-bridge.js', import.meta.url), 'utf8');
  const client = await readFile(new URL('../legacy/js/supabase.js', import.meta.url), 'utf8');
  assert.match(bridge, /function wrapDocumentDelete\(\)/);
  assert.match(bridge, /const status = String\(invoice\.status \?\? invoice\.st \?\? ''\)\.toLowerCase\(\)/);
  assert.match(bridge, /if \(status === 'draft' \|\| status === '0'\)/);
  assert.match(bridge, /\/invoices\/\$\{serverRef\(invoice\)\}\/void/);
  assert.match(bridge, /amount_paid \|\| invoice\.paid_amount/);
  assert.match(bridge, /await writeQueue\.enqueue\(operation, work, runWork\)/);
  assert.match(bridge, /const refreshed = await refreshFromServer\(\)/);
  assert.match(client, /rpc\('delete_invoice_draft'/);
  assert.match(client, /method === 'DELETE'/);
});


test('invoice issue and return paths preserve source line identity and use atomic RPCs', async () => {
  const { readFile } = await import('node:fs/promises');
  const bridge = await readFile(new URL('../legacy/js/write-bridge.js', import.meta.url), 'utf8');
  const client = await readFile(new URL('../legacy/js/supabase.js', import.meta.url), 'utf8');
  const reader = await readFile(new URL('../legacy/js/read-bridge.js', import.meta.url), 'utf8');
  assert.match(bridge, /\/invoices\/\$\{invoiceId\}\/issue/);
  assert.match(bridge, /json\('\/invoice-returns', 'POST'/);
  assert.match(bridge, /source_line_id:\s*Number\(line\.sourceLineId \|\| line\.cloudLineId\)/);
  assert.match(bridge, /variant_id:/);
  assert.match(client, /rpc\('issue_invoice'/);
  assert.match(client, /rpc\('create_invoice_return'/);
  assert.match(reader, /cloudLineId:\s*l\.id/);
  assert.match(reader, /sourceLineId:\s*l\.source_line_id/);
});


test('item writes persist the model description and image URL returned by bootstrap', async () => {
  const { readFile } = await import('node:fs/promises');
  const bridge = await readFile(new URL('../legacy/js/write-bridge.js', import.meta.url), 'utf8');
  const reader = await readFile(new URL('../legacy/js/read-bridge.js', import.meta.url), 'utf8');
  assert.match(bridge, /wrapSave\('saveItem'/);
  assert.match(bridge, /description:\s*row\.model\s*\|\|\s*''/);
  assert.match(bridge, /image_url:\s*row\.img\s*\|\|\s*''/);
  assert.match(bridge, /wholesale_price:\s*Number\(row\.wholesale\)/);
  assert.match(bridge, /opening_quantity:\s*openingQuantity/);
  assert.match(bridge, /opening_unit_cost:\s*openingUnitCost/);
  assert.match(bridge, /idempotency_key:\s*`item-create:\$\{row\.id\}`/);
  assert.match(bridge, /openingMovement\.cloudId = String\(data\.opening_balance\.id\)/);
  assert.match(reader, /img:\s*txt\(row\.image_url\)/);
  assert.match(reader, /model:\s*txt\(row\.description\)/);
  assert.match(reader, /manager_editable:\s*inv\.manager_editable === true/);
  assert.match(reader, /wholesale:\s*Number\(row\.wholesale_price\)/);
  const migration = await readFile(new URL('../supabase/migrations/20261202210000_create_item_opening_balance_and_wholesale_price.sql', import.meta.url), 'utf8');
  assert.match(migration, /public\.record_manual_stock_movement/);
  assert.match(migration, /inventory\.item\.create/);
  assert.match(migration, /wholesale_price/);
});

test('production work orders persist their multi-variant outputs and lifecycle through RPCs', async () => {
  const { readFile } = await import('node:fs/promises');
  const bridge = await readFile(new URL('../legacy/js/write-bridge.js', import.meta.url), 'utf8');
  const client = await readFile(new URL('../legacy/js/supabase.js', import.meta.url), 'utf8');
  const reader = await readFile(new URL('../legacy/js/read-bridge.js', import.meta.url), 'utf8');
  assert.match(bridge, /wrapSave\('savePO'/);
  assert.match(bridge, /wrapProductionAction\('adv'/);
  assert.match(bridge, /wrapProductionAction\('confRcv'/);
  assert.match(bridge, /wrapProductionCost\(\)/);
  assert.match(bridge, /const itemCode = String\(item\.sku \|\| item\.code \|\|/);
  assert.match(bridge, /code: itemCode \+ '-' \+ String\(index \+ 1\)/);
  assert.match(bridge, /barcode: itemCode \+ '-' \+ String\(index \+ 1\)/);
  assert.match(bridge, /production\/work-orders/);
  assert.match(client, /rpc\('create_work_order'/);
  assert.match(client, /rpc\('update_work_order'/);
  assert.match(client, /method === 'PATCH'/);
  assert.match(bridge, /json\('\/production\/work-orders\/' \+ serverRef\(order\), 'PATCH', payload\)/);
  assert.match(client, /rpc\('start_work_order'/);
  assert.match(client, /rpc\('complete_work_order'/);
  assert.match(client, /rpc\('cancel_work_order'/);
  assert.match(client, /rpc\('add_work_order_cost'/);
  const bootstrapMigration = await readFile(new URL('../supabase/migrations/20261125002004_factory_load_bootstrap.sql', import.meta.url), 'utf8');
  assert.match(bootstrapMigration, /'costs', COALESCE\([\s\S]*?FROM public\.work_order_costs AS wc/);
  const invoiceJournalLinkMigration = await readFile(new URL('../supabase/migrations/20261201220000_bootstrap_invoice_journal_links.sql', import.meta.url), 'utf8');
  assert.match(invoiceJournalLinkMigration, /'journal_entry_id',i\.journal_entry_id/);
  assert.ok(invoiceJournalLinkMigration.includes("REVOKE ALL ON FUNCTION public.factory_load_bootstrap(integer) FROM PUBLIC, anon"));
  assert.ok(invoiceJournalLinkMigration.includes("GRANT EXECUTE ON FUNCTION public.factory_load_bootstrap(integer) TO authenticated"));
  assert.match(bootstrapMigration, /'outputs', COALESCE\([\s\S]*?FROM public\.work_order_outputs AS oo/);
  assert.match(reader, /subs: \(o\.outputs \|\| \[\]\)/);
  assert.match(reader, /x: \(o\.costs \|\| \[\]\)/);
  assert.match(reader, /filter\(\(w\) => w\.code !== 'DMG'\)/);
  assert.match(bridge, /stock-damage:/);
  assert.match(client, /rpc\('record_inventory_damage'/);
});


test('manual journal entries support complete audited edits while imported journals stay protected', async () => {
  const { readFile } = await import('node:fs/promises');
  const bridge = await readFile(new URL('../legacy/js/write-bridge.js', import.meta.url), 'utf8');
  const client = await readFile(new URL('../legacy/js/supabase.js', import.meta.url), 'utf8');
  const migration = await readFile(new URL('../supabase/migrations/20261201200000_update_manual_journal_entries.sql', import.meta.url), 'utf8');
  assert.match(bridge, /wrapSave\('saveJ'/);
  assert.match(bridge, /json\('\/journal\/' \+ serverRef\(row\), 'PATCH', payload\)/);
  assert.match(client, /rpc\('update_journal_entry'/);
  assert.match(migration, /v_entry\.source_type IS DISTINCT FROM 'manual'/);
  assert.match(migration, /reversed_by_entry_id IS NOT NULL/);
  assert.match(migration, /journal_entry\.update/);
  assert.match(migration, /jsonb_build_object\([\s\S]*'before'[\s\S]*'after'/);
});

test('issued purchase invoice edits reverse and repost stock and journals atomically', async () => {
  const { readFile } = await import('node:fs/promises');
  const bridge = await readFile(new URL('../legacy/js/write-bridge.js', import.meta.url), 'utf8');
  const migration = await readFile(new URL('../supabase/migrations/20261201210000_edit_issued_purchase_invoices.sql', import.meta.url), 'utf8');
  assert.match(bridge, /invoice-edit:/);
  assert.match(migration, /v_old_kind='purchase' AND v_new_kind='purchase' AND v_old_status='issued'/);
  assert.match(migration, /private\.void_invoice_screen_internal/);
  assert.match(migration, /private\.update_invoice_draft_screen_internal/);
  assert.match(migration, /private\.issue_invoice_screen_internal/);
  assert.match(migration, /v_total_qty<v_line\.quantity/);
  assert.match(migration, /invoice\.edit\.reversal/);
});

test('damaged-stock bridge maps the selected colour/size variant and calls the atomic RPC', async () => {
  const { readFile } = await import('node:fs/promises');
  const bridge = await readFile(new URL('../legacy/js/write-bridge.js', import.meta.url), 'utf8');
  const client = await readFile(new URL('../legacy/js/supabase.js', import.meta.url), 'utf8');
  assert.match(bridge, /const selectedVariant = \$\('#wv'\)\?\.value/);
  assert.match(bridge, /String\(variant\.v \|\| '-'\) === String\(selectedVariant \|\| '-'\)/);
  assert.match(bridge, /idempotency_key: 'stock-damage:' \+ String\(row\.id\)/);
  assert.match(client, /rpc\('record_inventory_damage'/);
});

test('item creation uses one RPC for the parent and all variants', async () => {
  const { readFile } = await import('node:fs/promises');
  const client = await readFile(new URL('../legacy/js/supabase.js', import.meta.url), 'utf8');
  const migration = await readFile(new URL('../supabase/migrations/20261122134925_202611220012_atomic_item_variants.sql', import.meta.url), 'utf8');
  assert.match(client, /rpc\('create_item_with_variants'/);
  assert.match(migration, /CREATE OR REPLACE FUNCTION public\.create_item_with_variants/);
  assert.match(migration, /uq_item_variants_company_barcode/);
  assert.match(migration, /GRANT EXECUTE ON FUNCTION public\.create_item_with_variants/);
});

test('split receipts remain one voucher and reverse atomically through the payment RPC', async () => {
  const { readFile } = await import('node:fs/promises');
  const bridge = await readFile(new URL('../legacy/js/write-bridge.js', import.meta.url), 'utf8');
  const client = await readFile(new URL('../legacy/js/supabase.js', import.meta.url), 'utf8');
  const reader = await readFile(new URL('../legacy/js/read-bridge.js', import.meta.url), 'utf8');
  const migration = await readFile(new URL('../supabase/migrations/20261122134930_202611220013_atomic_payment_reversal.sql', import.meta.url), 'utf8');
  assert.match(migration, /UPDATE public\.payments SET batch_key=v_key/);
  assert.match(migration, /CREATE OR REPLACE FUNCTION public\.reverse_payment/);
  assert.match(migration, /reversal_journal_id/);
  assert.match(client, /rpc\('reverse_payment'/);
  assert.match(reader, /p\.batch_key \? 'batch:' \+ p\.batch_key/);
  assert.match(reader, /filter\(\(row\) => !row\.reversed_at\)/);
  assert.match(reader, /allocations \|\| \[\]\)\.filter\(\(row\) => !row\.reversed_at\)/);
  assert.match(migration, /payment_allocations[\s\S]*?ADD COLUMN reversed_at timestamptz/);
  assert.match(bridge, /if \(source === 'vch'\)/);
  assert.match(bridge, /payments\/\$\{serverRef\(voucher\)\}\/reverse/);
});

test('issued invoice deletion is routed to atomic stock and journal reversal', async () => {
  const { readFile } = await import('node:fs/promises');
  const bridge = await readFile(new URL('../legacy/js/write-bridge.js', import.meta.url), 'utf8');
  const client = await readFile(new URL('../legacy/js/supabase.js', import.meta.url), 'utf8');
  const migration = await readFile(new URL('../supabase/migrations/20261122134935_202611220014_atomic_invoice_void.sql', import.meta.url), 'utf8');
  assert.match(client, /rpc\('void_invoice'/);
  assert.match(bridge, /invoices\/\$\{serverRef\(invoice\)\}\/void/);
  assert.match(migration, /CREATE OR REPLACE FUNCTION public\.void_invoice/);
  assert.match(migration, /source_type.*invoice_reversal/);
  assert.match(migration, /'adjustment_in'/);
  assert.match(migration, /'adjustment_out'/);
  assert.match(migration, /Reverse allocated receipts\/payments before voiding this invoice/);
  assert.match(migration, /active return/);
});

test('damage events are read, hidden from normal warehouse pickers, and reversed atomically', async () => {
  const { readFile } = await import('node:fs/promises');
  const bridge = await readFile(new URL('../legacy/js/write-bridge.js', import.meta.url), 'utf8');
  const client = await readFile(new URL('../legacy/js/supabase.js', import.meta.url), 'utf8');
  const reader = await readFile(new URL('../legacy/js/read-bridge.js', import.meta.url), 'utf8');
  assert.match(bridge, /inventory\/damage-events\/\$\{serverRef\(damage\)\}\/reverse/);
  assert.match(client, /rpc\('reverse_inventory_damage'/);
  assert.match(client, /rows\('stock_damage_events'/);
  assert.match(reader, /function mapDamageEvents/);
  assert.match(reader, /wo: mapDamageEvents\(data\.damageEvents \|\| \[\]\)/);
});

test('item edits and variant additions use tenant-checked atomic RPCs', async () => {
  const { readFile } = await import('node:fs/promises');
  const client = await readFile(new URL('../legacy/js/supabase.js', import.meta.url), 'utf8');
  const migration = await readFile(new URL('../supabase/migrations/20261125002002_202611220015_atomic_item_maintenance.sql', import.meta.url), 'utf8');
  assert.match(client, /rpc\('update_item'/);
  assert.match(client, /rpc\('add_item_variant'/);
  assert.match(migration, /CREATE OR REPLACE FUNCTION public\.update_item/);
  assert.match(migration, /CREATE OR REPLACE FUNCTION public\.add_item_variant/);
  assert.match(migration, /private\.has_permission\(p_company_id,'item:manage'\)/);
  assert.match(migration, /Barcode is already assigned to another variant in this company/);
  assert.match(migration, /audit_logs/);
});

test('master-record lifecycle supports warehouse rename, deactivate and safe delete fallback', async () => {
  const { readFile } = await import('node:fs/promises');
  const bridge = await readFile(new URL('../legacy/js/write-bridge.js', import.meta.url), 'utf8');
  const app = await readFile(new URL('../legacy/js/app.js', import.meta.url), 'utf8');
  const client = await readFile(new URL('../legacy/js/supabase.js', import.meta.url), 'utf8');
  const lifecycle = await readFile(new URL('../legacy/js/lifecycle.js', import.meta.url), 'utf8');
  const warehouseMigration = await readFile(new URL('../supabase/migrations/20261122134953_202611220016_atomic_warehouse_update.sql', import.meta.url), 'utf8');
  assert.match(app, /async function saveWh\(id\)/);
  assert.match(app, /if\(!field\)/);
  assert.match(app, /apiJson\(\"\/inventory\/warehouses\/\"/);
  assert.doesNotMatch(app, /function factorySaveWh\(/);
  assert.doesNotMatch(bridge, /wrapSave\('saveWh'/);
  assert.ok(client.includes("path.match(/^\\/inventory\\/warehouses\\/(\\d+)$/)"));
  assert.match(client, /rpc\('create_warehouse'/);
  assert.match(client, /rpc\('update_warehouse'/);
  assert.match(client, /rpc\('delete_warehouse'/);
  assert.match(warehouseMigration, /CREATE OR REPLACE FUNCTION public\.create_warehouse/);
  assert.match(warehouseMigration, /CREATE OR REPLACE FUNCTION public\.update_warehouse/);
  assert.match(warehouseMigration, /CREATE OR REPLACE FUNCTION public\.delete_warehouse/);
  assert.match(warehouseMigration, /Moving this warehouse would create a parent cycle/);
  assert.match(warehouseMigration, /warehouse:manage/);
  assert.match(client, /rpc\('delete_warehouse'/);
  assert.match(client, /rpc\('delete_contact'/);
  assert.match(client, /rpc\('delete_account'/);
  assert.match(client, /\['23503','23505'\]\.includes\(error\?\.code\)\) wrapped\.status = 409/);
  assert.match(lifecycle, /error\.status === 409/);
});

test('chart-of-accounts create and update use hierarchy-safe audited RPCs', async () => {
  const { readFile } = await import('node:fs/promises');
  const client = await readFile(new URL('../legacy/js/supabase.js', import.meta.url), 'utf8');
  const migration = await readFile(new URL('../supabase/migrations/20261122134956_202611220017_atomic_account_maintenance.sql', import.meta.url), 'utf8');
  assert.match(client, /rpc\('create_account'/);
  assert.match(client, /rpc\('update_account'/);
  assert.match(client, /rpc\('delete_account'/);
  assert.match(migration, /CREATE OR REPLACE FUNCTION public\.create_account/);
  assert.match(migration, /CREATE OR REPLACE FUNCTION public\.update_account/);
  assert.match(migration, /CREATE OR REPLACE FUNCTION public\.delete_account/);
  assert.match(migration, /Moving this account would create a parent cycle/);
  assert.match(migration, /cannot change after journal activity/);
  assert.match(migration, /audit_logs/);
});

test('customer and supplier location and trade type survive Supabase reload', async () => {
  const { readFile } = await import('node:fs/promises');
  const bridge = await readFile(new URL('../legacy/js/write-bridge.js', import.meta.url), 'utf8');
  const client = await readFile(new URL('../legacy/js/supabase.js', import.meta.url), 'utf8');
  const reader = await readFile(new URL('../legacy/js/read-bridge.js', import.meta.url), 'utf8');
  const migration = await readFile(new URL('../supabase/migrations/20261122135000_202611220018_contact_location_trade_fields.sql', import.meta.url), 'utf8');
  const contactRpcMigration = await readFile(new URL('../supabase/migrations/20261122135005_202611220019_atomic_contact_maintenance.sql', import.meta.url), 'utf8');
  assert.match(client, /rpc\('create_contact'/);
  assert.match(client, /rpc\('update_contact'/);
  assert.match(client, /rpc\('delete_contact'/);
  assert.match(contactRpcMigration, /CREATE OR REPLACE FUNCTION public\.create_contact/);
  assert.match(contactRpcMigration, /CREATE OR REPLACE FUNCTION public\.update_contact/);
  assert.match(contactRpcMigration, /CREATE OR REPLACE FUNCTION public\.delete_contact/);
  assert.match(contactRpcMigration, /contact:manage/);
  assert.match(contactRpcMigration, /audit_logs/);
  assert.match(bridge, /governorate: row\.gov/);
  assert.match(bridge, /city: row\.city/);
  assert.match(bridge, /trade_type: row\.type === 'w' \? 'w' : 'r'/);
  assert.match(client, /governorate:body\.governorate/);
  assert.match(reader, /gov: c\.governorate/);
  assert.match(reader, /adr: c\.address/);
  assert.match(reader, /type: c\.trade_type === 'w' \? 'w' : 'r'/);
  assert.match(migration, /ck_contacts_trade_type/);
});

test('employee profiles and custom permissions use Auth, RLS and private document storage', async () => {
  const { readFile } = await import('node:fs/promises');
  const client = await readFile(new URL('../legacy/js/supabase.js', import.meta.url), 'utf8');
  const reader = await readFile(new URL('../legacy/js/read-bridge.js', import.meta.url), 'utf8');
  const app = await readFile(new URL('../legacy/js/app.js', import.meta.url), 'utf8');
  const migration = await readFile(new URL('../supabase/migrations/20261122135010_202611220020_employee_profiles_permissions.sql', import.meta.url), 'utf8');
  const edge = await readFile(new URL('../supabase/functions/create-employee-account/index.ts', import.meta.url), 'utf8');
  assert.match(client, /membership_permissions/);
  assert.match(client, /employee_profiles/);
  assert.match(client, /rpc\('create_employee_profile'/);
  assert.match(client, /rpc\('update_employee_profile'/);
  assert.match(app, /rpc\("update_employee_permissions"/);
  assert.match(reader, /employee\.permissions\?\.selected/);
  assert.match(app, /e-username/);
  assert.match(app, /create-employee-account/);
  assert.match(app, /employee-documents/);
  assert.match(migration, /CREATE TABLE public\.employee_profiles/);
  assert.match(migration, /CREATE TABLE public\.membership_permissions/);
  assert.match(migration, /CREATE OR REPLACE FUNCTION public\.create_employee_membership/);
  assert.match(migration, /CREATE OR REPLACE FUNCTION private\.has_permission/);
  assert.match(migration, /document:delete/);
  assert.match(migration, /employee-documents/);
  assert.match(migration, /customer:view/);
  assert.match(migration, /supplier:view/);
  const contactMigration = await readFile(new URL('../supabase/migrations/20261122135005_202611220019_atomic_contact_maintenance.sql', import.meta.url), 'utf8');
  assert.match(contactMigration, /private\.can_manage_contact/);
  assert.match(contactMigration, /customer:manage/);
  assert.match(contactMigration, /supplier:manage/);
  assert.match(edge, /auth\.admin\.createUser/);
  assert.match(edge, /email: syntheticLoginEmail\(username\)/);
  assert.match(edge, /email_confirm: true/);
  assert.match(edge, /user_metadata: \{ full_name: fullName, username, login_method: "username" \}/);
  assert.doesNotMatch(edge, /inviteUserByEmail|validatedInviteRedirect|invitation_sent/);
  assert.match(edge, /create_employee_membership/);
  assert.match(edge, /Only a company owner or administrator/);
  assert.doesNotMatch(edge, /update_employee_permissions/);
});

test('fiscal period lifecycle is loaded and managed through the permission-checked RPC', async () => {
  const { readFile } = await import('node:fs/promises');
  const client = await readFile(new URL('../legacy/js/supabase.js', import.meta.url), 'utf8');
  const app = await readFile(new URL('../legacy/js/app.js', import.meta.url), 'utf8');
  const migration = await readFile(new URL('../supabase/migrations/20261122135019_202611220021_fiscal_period_lifecycle.sql', import.meta.url), 'utf8');
  assert.match(client, /path\.match\(\/\^\\\/fiscal-periods/);
  assert.match(client, /set_fiscal_period_status/);
  assert.match(app, /function periodForm\(\)/);
  assert.match(app, /setFiscalPeriodStatus/);
  assert.match(migration, /private\.has_permission\(p_company_id,'period:manage'\)/);
  assert.match(migration, /fiscal_period\.create/);
  assert.match(migration, /fiscal_period\.close/);
  assert.match(migration, /fiscal_period\.reopen/);
  const bootstrapMigration = await readFile(new URL('../supabase/migrations/20261125002004_factory_load_bootstrap.sql', import.meta.url), 'utf8');
  assert.match(bootstrapMigration, /'periods', COALESCE\([\s\S]*?FROM public\.fiscal_periods AS fp/);
});

test('bootstrap reads paginate every tenant table beyond the PostgREST row cap', async () => {
  const { readFile } = await import('node:fs/promises');
  const client = await readFile(new URL('../legacy/js/supabase.js', import.meta.url), 'utf8');
  assert.match(client, /const BOOTSTRAP_PAGE_SIZE = 1000/);
  assert.match(client, /for \(let from = 0; ; from \+= BOOTSTRAP_PAGE_SIZE\)/);
  assert.match(client, /\.range\(from, from \+ BOOTSTRAP_PAGE_SIZE - 1\)/);
  assert.match(client, /\.order\('variant_id'/);
  assert.match(client, /\.order\('warehouse_id'/);
});


test('manual stock movement UI and API use the atomic company-scoped RPC', async () => {
  const { readFile } = await import('node:fs/promises');
  const app = await readFile(new URL('../legacy/js/app.js', import.meta.url), 'utf8');
  const client = await readFile(new URL('../legacy/js/supabase.js', import.meta.url), 'utf8');
  const migration = await readFile(new URL('../supabase/migrations/20261125002017_optional_variant_manual_movements.sql', import.meta.url), 'utf8');
  assert.match(app, /function manualStockMoveForm/);
  assert.match(app, /function saveManualStockMove/);
  assert.match(client, /rpc\('record_manual_stock_movement'/);
  assert.match(migration, /CREATE OR REPLACE FUNCTION public\.record_manual_stock_movement/);
  assert.match(migration, /private\.post_journal_entry_core/);
  assert.match(migration, /stock_consumptions/);
  assert.match(migration, /transfer_out/);
  assert.match(migration, /adjustment_out/);
  assert.match(migration, /idempotency_keys/);
});

test('item groups, units and variants are maintained through audited tenant-scoped RPCs', async () => {
  const { readFile } = await import('node:fs/promises');
  const app = await readFile(new URL('../legacy/js/app.js', import.meta.url), 'utf8');
  const stock = await readFile(new URL('../legacy/js/ui/screens/stock.js', import.meta.url), 'utf8');
  const client = await readFile(new URL('../legacy/js/supabase.js', import.meta.url), 'utf8');
  const migration = await readFile(new URL('../supabase/migrations/20261122135031_202611220024_item_groups_units_variants_maintenance.sql', import.meta.url), 'utf8');
  // The inventory masters screen was extracted from app.js into stock.js.
  assert.match(stock, /function itemGroupForm/);
  assert.match(app, /editItemVariant/);
  assert.match(client, /rpc\('create_item_group'/);
  assert.match(client, /rpc\('create_unit'/);
  assert.match(client, /rpc\('update_item_variant'/);
  assert.match(migration, /CREATE OR REPLACE FUNCTION public\.create_item_group/);
  assert.match(migration, /CREATE OR REPLACE FUNCTION public\.update_item_group/);
  assert.match(migration, /CREATE OR REPLACE FUNCTION public\.create_unit/);
  assert.match(migration, /CREATE OR REPLACE FUNCTION public\.update_unit/);
  assert.match(migration, /CREATE OR REPLACE FUNCTION public\.update_item_variant/);
  assert.match(migration, /Cannot deactivate a variant with stock on hand/);
});

test('database-side reports are permission checked and reachable from the report UI', async () => {
  const { readFile } = await import('node:fs/promises');
  const app = await readFile(new URL('../legacy/js/app.js', import.meta.url), 'utf8');
  const client = await readFile(new URL('../legacy/js/supabase.js', import.meta.url), 'utf8');
  const migration = await readFile(new URL('../supabase/migrations/20261122135036_202611220025_sql_reporting_rpcs.sql', import.meta.url), 'utf8');
  assert.match(app, /loadSqlReport/);
  assert.match(client, /rpc\('get_trial_balance'/);
  assert.match(client, /rpc\('get_profit_loss'/);
  assert.match(client, /rpc\('get_balance_sheet'/);
  assert.match(client, /rpc\('get_stock_valuation'/);
  assert.match(migration, /private\.has_permission\(p_company_id,'report:view'\)/);
  assert.match(migration, /SECURITY INVOKER/);
});


test('Manager.io is restricted to the Manager Cloud origin and staged per tenant', async () => {
  const { readFile } = await import('node:fs/promises');
  const app = await readFile(new URL('../legacy/js/app.js', import.meta.url), 'utf8');
  const edge = await readFile(new URL('../supabase/functions/manager-import/index.ts', import.meta.url), 'utf8');
  const history = await readFile(new URL('../legacy/js/manager-history.js', import.meta.url), 'utf8');
  const migration = await readFile(new URL('../supabase/migrations/20261122135040_202611220026_manager_import_staging.sql', import.meta.url), 'utf8');
  assert.match(app, /managerImportForm/);
  assert.match(app, /runManagerImport/);
  assert.match(edge, /https:\/\/cloud\.manager\.io/);
  assert.match(edge, /MAX_PAGES = 50/);
  assert.match(edge, /Only a company owner or administrator/);
  assert.match(edge, /manager_import_staging/);
  assert.match(history, /manager_import_staging/);
  assert.match(history, /\.eq\("company_id",context\.company\.id\)/);
  assert.match(migration, /ENABLE ROW LEVEL SECURITY/);
  assert.match(migration, /settings:manage/);
});

test('static entrypoint routes to the Supabase Auth application, not the retired FastAPI SPA', async () => {
  const { readFile } = await import('node:fs/promises');
  const build = await readFile(new URL('../scripts/build_static.sh', import.meta.url), 'utf8');
  assert.match(build, /Workers Static Assets/);
  assert.match(build, /app\/index\.html/);
  assert.match(build, /The previous root/);
});


test('posted split receipt/payment edits replace journals and allocations atomically', async () => {
  const { readFile } = await import('node:fs/promises');
  const bridge = await readFile(new URL('../legacy/js/write-bridge.js', import.meta.url), 'utf8');
  const client = await readFile(new URL('../legacy/js/supabase.js', import.meta.url), 'utf8');
  const app = await readFile(new URL('../legacy/js/app.js', import.meta.url), 'utf8');
  const migration = await readFile(new URL('../supabase/migrations/20261129230000_atomic_payment_batch_edit.sql', import.meta.url), 'utf8');
  const createMigration = await readFile(new URL('../supabase/migrations/20261203010000_support_explicit_payment_batch_allocations.sql', import.meta.url), 'utf8');
  assert.match(bridge, /detectUpdates:\s*true/);
  assert.match(bridge, /updated\.filter\(\(c\) => c\.key === 'vch'\)/);
  assert.match(bridge, /json\('\/payments\/batch\/' \+ paymentId, 'PATCH', payload\)/);
  assert.match(bridge, /const allocations = Object\.entries\(row\.alloc \|\| \{\}\)/);
  assert.match(bridge, /allocations,/);
  assert.match(bridge, /reference: \[row\.title, row\.desc\]\.filter\(Boolean\)\.join\(' — '\)/);
  assert.match(bridge, /ربط السند بأمر إنتاج غير مدعوم/);
  assert.match(client, /rpc\('update_payment_batch'/);
  assert.match(migration, /CREATE OR REPLACE FUNCTION private\.update_payment_batch_screen_internal/);
  assert.match(migration, /CREATE OR REPLACE FUNCTION public\.update_payment_batch/);
  assert.match(migration, /DELETE FROM public\.payment_allocations\s+WHERE company_id=p_company_id AND payment_id=ANY\(v_new_payment_ids\)/);
  assert.doesNotMatch(migration, /DELETE FROM public\.payments/);
  assert.doesNotMatch(migration, /DELETE FROM public\.payment_allocations\s+WHERE company_id=p_company_id AND payment_id=ANY\(v_payment_ids\)/);
  assert.match(migration, /reverses_entry_id/);
  assert.match(migration, /reversed_by_entry_id=v_reversal_id/);
  assert.match(migration, /reversed_at=now\(\),reversal_journal_id=v_reversal_id/);
  assert.doesNotMatch(migration, /DELETE FROM public\.journal_entries/);
  assert.match(migration, /Manager\.io-imported payments are protected from editing/);
  assert.match(migration, /closed accounting period cannot be edited/);
  assert.match(migration, /payment\.update/);
  assert.match(createMigration, /CREATE OR REPLACE FUNCTION private\.create_payment_batch_screen_internal/);
  assert.match(createMigration, /IF p_payload \? 'allocations' THEN/);
  assert.match(createMigration, /Selected invoice allocations exceed the voucher total/);
  assert.match(createMigration, /'batch_key',v_key/);
  assert.match(app, /cloudId:old\?\.cloudId/);
});


test('failed optimistic accounting and production writes snapshot the ledger before reconciliation', async () => {
  const { readFile } = await import('node:fs/promises');
  const source = await readFile(new URL('../legacy/js/write-bridge.js', import.meta.url), 'utf8');
  const section = (start, end) => {
    const from = source.indexOf(start);
    assert.notEqual(from, -1, `missing write adapter: ${start}`);
    const to = end ? source.indexOf(end, from + start.length) : source.length;
    assert.notEqual(to, -1, `missing next adapter: ${end}`);
    return source.slice(from, to);
  };
  for (const [start, end] of [
    ["wrapSave('saveDoc'", "wrapSave('savePO'"],
    ["wrapSave('saveJ'", "wrapSave('saveCashTransfer'"],
    ["wrapSave('saveCashTransfer'", "wrapSave('saveItem'"],
    ["wrapSave('saveItem'", "wrapSave('saveAcc'"],
    ["wrapSave('saveWo'", "wrapSave('saveV'"],
    ["wrapSave('saveV'", null],
  ]) {
    const adapter = section(start, end);
    assert.match(adapter, /watch:\s*\[[^\]]*'L'/, `${start} must snapshot ledger membership`);
    assert.match(adapter, /rollbackKeys:\s*\[[^\]]*'L'/, `${start} must restore ledger row values`);
  }
  assert.match(source, /captureMutationSnapshot\(state,\s*\['po',\s*'items',\s*'mv',\s*'accts',\s*'wo',\s*'je',\s*'L'\],\s*\['po',\s*'items',\s*'accts',\s*'L'\]\)/);
  assert.match(source, /captureMutationSnapshot\(state,\s*\['po',\s*'L'\],\s*\['po',\s*'L'\]\)/);
});


test('item edits route to the tenant-checked RPC and preserve model and image fields', async () => {
  const { readFile } = await import('node:fs/promises');
  const client = await readFile(new URL('../legacy/js/supabase.js', import.meta.url), 'utf8');
  const bridge = await readFile(new URL('../legacy/js/write-bridge.js', import.meta.url), 'utf8');
  const reader = await readFile(new URL('../legacy/js/read-bridge.js', import.meta.url), 'utf8');
  assert.ok(client.includes("path.match(/^\\/inventory\\/items\\/(\\d+)$/)"), 'item PATCH route must match a numeric item id');
  assert.match(client, /method === 'PATCH'[\s\S]*?rpc\('update_item'/);
  assert.match(client, /p_item_id:Number\(match\[1\]\)/);
  assert.match(bridge, /description:\s*row\.model\s*\|\|\s*''/);
  assert.match(bridge, /image_url:\s*row\.img\s*\|\|\s*''/);
  assert.match(reader, /img:\s*txt\(row\.image_url\)/);
  assert.match(reader, /model:\s*txt\(row\.description\)/);
});


test('damage linked to a work order is rejected rather than silently misposted', async () => {
  const { readFile } = await import('node:fs/promises');
  const bridge = await readFile(new URL('../legacy/js/write-bridge.js', import.meta.url), 'utf8');
  const start = bridge.indexOf("wrapSave('saveWo'");
  const end = bridge.indexOf("wrapSave('saveV'", start);
  assert.notEqual(start, -1);
  assert.notEqual(end, -1);
  const adapter = bridge.slice(start, end);
  assert.match(adapter, /if \(Number\(row\?\.po\) > 0\)/);
  assert.match(adapter, /لم يتم حفظ الحركة/);
  assert.match(adapter, /data: null, error: new Error\(message\)/);
});


test('invoice bridge preserves free-line accounts and blocks unsupported invoice paths', async () => {
  const { readFile } = await import('node:fs/promises');
  const bridge = await readFile(new URL('../legacy/js/write-bridge.js', import.meta.url), 'utf8');
  const app = await readFile(new URL('../legacy/js/app.js', import.meta.url), 'utf8');
  const reader = await readFile(new URL('../legacy/js/read-bridge.js', import.meta.url), 'utf8');
  const bootstrap = await readFile(new URL('../supabase/migrations/20261203000000_bootstrap_manager_sales_editability.sql', import.meta.url), 'utf8');
  assert.match(bridge, /account_id:\s*line\.a\s*\?\s*serverIdOf\(accounts\s*\|\|\s*\[\],\s*line\.a\)/);
  assert.match(bridge, /لا يمكن إنشاء صنف جديد من داخل فاتورة المشتريات/);
  assert.match(bridge, /توجيه فاتورة مشتريات مباشرة إلى أمر إنتاج غير مدعوم/);
  assert.match(bridge, /due_date: doc\.due \? day\(doc\.due\) : null/);
  assert.doesNotMatch(bridge, /reference: doc\.ref \|\| ''/);
  assert.doesNotMatch(reader, /ref: inv\.reference \|\| ''/);
  assert.doesNotMatch(bootstrap, /'reference',i\.reference/);
  assert.match(bridge, /إرفاق صورة بالفاتورة غير مدعوم/);
  assert.match(bridge, /إرفاق صورة بالسند غير مدعوم/);
  assert.match(bridge, /work-order-output-item:/);
  assert.match(bridge, /const allocations = Object\.entries\(row\.alloc \|\| \{\}\)/);
  assert.match(bridge, /allocations,/);
  assert.doesNotMatch(app, /i=\{id:itemId,cloudId:String\(itemId\)/);
});
