# FOLLOW-UP-ISSUES.md

> **سجل متابعة تاريخي ومحدث جزئياً — 1 ديسمبر 2026.** الحالات القديمة في هذا السجل لا تمثل الحالة الحالية إلا إذا وُسمت صراحةً بأنها مغلقة. المرجع الحالي هو [دليل المشروع](docs/PROJECT_GUIDE_AR.md) و[تقرير الأداء](docs/PERFORMANCE-AND-CLEANUP-2026-12-01.md).


Issues found during the Supabase Auth / Cloudflare Workers Static Assets migration. This log is not a reason to stop the migration; each item is revisited after the current migration slice is complete.

## FU-001 — Historical Manager.io panel targets a different schema
- **Evidence:** `legacy/js/manager-history.js` queries `customers`, `suppliers`, `products`, `inventory_location_balances`, `manager_inventory_cost_history`, `manager_inventory_write_offs`, `manager_invoice_source_lines`, `manager_voucher_lines`, `manager_accounts`, `manager_ledger_transactions`, `manager_journal_entries`, and other tables using a `user_id` filter.
- **Cross-check:** The active SQLAlchemy model registry in `app/db/models/__init__.py` exposes a different normalized schema (`contacts`, `items`, `accounts`, `journal_entries`, `stock_movements`, etc.); those Manager-prefixed tables are not part of its model registry.
- **Impact:** The historical panel will not work against a fresh Supabase schema unless its data model is migrated or the panel is explicitly mapped to the normalized schema. It must not silently be removed.
- **Reproduction:** Open the Manager.io history panel after Supabase schema setup and inspect its Supabase query errors / missing relation names.
- **Status:** Open — schema mapping and data-source decision required.

## FU-002 — Legacy write bridge covers only a subset of operational writes
- **Evidence:** `legacy/js/write-bridge.js` currently wraps contacts, warehouses, invoices, manual journal entries, items, accounts, damage write-offs, payments, and company settings. The API router also exposes imports, reports, team, documents, and production endpoints; the UI contains returns and production workflows.
- **Impact:** A direct-Supabase adapter cannot be declared feature-complete merely because the bootstrap reads are migrated. Every save, edit, reverse, delete, import, and stock/production action needs an explicit database/RPC path and acceptance test.
- **Reproduction:** Trace each UI save handler and confirm whether it invokes a wrapper or still only mutates the in-memory state.
- **Status:** Open — tracked by the feature-to-acceptance matrix.

## FU-003 — Existing browser verification script is a demo-API integration test
- **Evidence:** `scripts/check_legacy.py` requires `MSFACTORY_DEMO_EMAIL`, `MSFACTORY_DEMO_PASSWORD`, and a running HTTP API at `LEGACY_BASE`; it logs in through the previous backend assumptions.
- **Impact:** It cannot validate the new Supabase Auth + RLS architecture as written, and should not be run with hard-coded demo credentials.
- **Reproduction:** Run `python scripts/check_legacy.py` without those environment variables; it exits before browser verification.
- **Status:** Open — replace with isolated Supabase Auth/RLS integration tests and Preview E2E using disposable test users.

## FU-004 — Supabase Auth email/redirect configuration is a remote dashboard setting
- **Evidence:** The connected Supabase management actions can read the new project's URL and publishable key, tables, migrations, and health, but do not expose the Auth URL configuration / SMTP settings update action.
- **Impact:** Password-recovery delivery and the Pages redirect allowlist cannot be claimed verified until the new Pages URL is known and Auth settings are checked.
- **Reproduction:** Inspect Supabase Authentication → URL Configuration and SMTP settings in the new project's dashboard.
- **Status:** Open — verify before Preview acceptance.

## FU-005 — Former Container runtime files (CLOSED — 1 December 2026)
- **Evidence:** `Dockerfile`, `server.py`, `cloudflare/worker.js`, and Python application packages remain in Git history and the working tree. The Pages build does not invoke them.
- **Impact:** They are not required by the new static deployment, but deleting them before all feature parity checks would destroy useful migration references.
- **Reproduction:** Inspect Cloudflare Pages build command and `scripts/build_static.sh`; neither starts FastAPI nor builds a Container.
- **Status:** Closed for deployment artifacts: Dockerfile, .dockerignore, render.yaml, scripts/start.sh, app/seed.py, scripts/seed_demo.py, and cloudflare/worker.js were removed from the active tree after confirming Workers Static Assets is the only deployment path and replacing the old startup test with an absence guard. The legacy app/ source remains for Python tests and migration references; this does not make it a deployment target.

## FU-006 — Employee provisioning needs remote function deployment and invite lifecycle
- **Evidence:** The branch now includes `supabase/functions/create-employee-account/index.ts`, company-scoped `employee_profiles`, atomic `create_employee_membership()`, explicit `membership_permissions`, `update_employee_profile()`, and audited permission changes. The browser's `saveE` uses the new Edge Function and RPCs; Deno type-check and PostgreSQL permission tests are part of CI.
- **Impact:** Employee creation still fails on the new Supabase project until the Edge Function is deployed. Password invitation/acceptance and last-owner protection are not implemented.
- **Reproduction:** On a Preview project with migrations but without the function deployed, create an employee login from إدارة الموظفين.
- **Status:** Code implemented and CI-covered; remote Edge Function deployment, real Auth invitation/password recovery, employee deactivation, private ID-image upload and invitation acceptance remain unverified/open; last-owner removal is blocked and tested.

## FU-007 — Manager.io import needs a protected server-side HTTP boundary
- **Evidence:** The existing integration in `app/services/manager_client.py` fetches an external Manager.io API using a user-supplied base URL and API key. PR #4 contains an unmerged hardening change for HTTPS-only production URLs, hostname allowlisting, private/reserved-IP rejection, DNS validation, redirect rejection, response-size limits, and secret-safe errors.
- **Impact:** A static browser client must not expose the Manager API key or make arbitrary server-side URL fetches. The import feature cannot be moved to browser-only code without exposing credentials and creating an SSRF/CORS problem.
- **Reproduction:** Trace the Manager.io import action from the UI to `ManagerClient`; it requires server-side HTTP behavior and the current new Supabase project has no corresponding Edge Function.
- **Status:** Open — implement a narrowly scoped Supabase Edge Function (or another explicitly approved free serverless boundary), port the relevant PR #4 safeguards, and test allowlisted and rejected destinations. PR #4 remains unmerged and its final CI status is not green/verified.

## FU-008 — Stock valuation must follow the existing company-wide FIFO layer model
- **Evidence:** `app/repositories/inventory.py::StockLayerRepository.on_hand_rows` calculates per-warehouse quantities from `stock_movements`, company-wide inventory value from `stock_layers`, then prorates that value across warehouses. `StockLayerRepository.consume` also consumes the company-wide item/variant layer pool (FIFO or weighted average), not layers filtered by warehouse.
- **Impact:** The initial `stock_on_hand` SQL view in the new RLS template groups remaining layers by warehouse, which would misstate per-warehouse quantity/value after transfers and diverge from existing reports.
- **Reproduction:** Transfer stock between two warehouses, then compare per-warehouse stock quantity/value from the Python repository with the SQL view.
- **Status:** Implemented and CI-verified on PR head `d0a8890` — `stock_on_hand` derives warehouse quantities from movements and prorates company-wide layer value; a 10-unit receipt split 6/4 across warehouses is tested for expected values 60/40.

## FU-009 — PostgreSQL CI healthcheck probed a non-existent default database
- **Evidence:** The service is initialized with `POSTGRES_DB=msfactory_test`, but the health command was `pg_isready -U msfactory`, which probes database `msfactory` by default. PostgreSQL logs repeated `FATAL: database "msfactory" does not exist` even though the service became ready.
- **Impact:** No test failure was caused, but the healthcheck was probing the wrong database and emitted misleading errors.
- **Reproduction:** Read the PostgreSQL service container logs from CI run `44969009968`.
- **Status:** Resolved — CI run `44969463183` passed with `pg_isready -U msfactory -d msfactory_test` and no missing-database fatal log.

## FU-010 — Legacy save bridge does not roll back optimistic UI mutations
- **Evidence:** `legacy/js/write-bridge.js::wrapSave` calls the original screen handler synchronously, then queues the Supabase write. `runWork` reports an error and returns, but it does not restore the prior in-memory arrays or prevent later queued writes from running against the failed optimistic state.
- **Impact:** A failed network/RLS/database write can leave the visible screen showing data that was never persisted. The user may believe an invoice/contact/item was saved when it was not.
- **Reproduction:** Temporarily deny the relevant Supabase write permission or disconnect the network, save a new record, then inspect the screen state before a fresh reload.
- **Status:** Partially fixed — `legacy/js/write-bridge-queue.mjs` now serializes writes, refreshes the persisted state after a failed save, and blocks queued writes while offline until reconciliation succeeds. Regression coverage is in `scripts/test_write_bridge_queue.mjs` and runs in CI. The legacy click handlers remain synchronous, and a real browser/Preview regression test is still required before this issue can be closed.

## FU-011 — Legacy delete action removes operational rows only from browser state
- **Evidence:** `legacy/js/app.js::delGo` queues a localStorage tombstone, reverses in-memory arrays, and calls `sv()`; it does not call Supabase. The write bridge previously wrapped save handlers only and had no delete wrapper.
- **Impact:** Deleted records can reappear after the next Supabase hydration, while the UI can claim deletion succeeded without changing the database. For issued invoices, local deletion also bypasses the accounting and stock reversal requirements.
- **Reproduction:** Delete an invoice from the timeline, reload the app, and compare the invoice list with the pre-reload state.
- **Status:** Draft deletion, issued invoice void/reversal, payment/batch reversal, contact/account/warehouse deletion safeguards and production cancellation now have database paths. Remaining legacy deletes for unsupported record types are still blocked rather than locally erased. Full CI passed on PR head `d0a8890`; Preview/browser acceptance remains pending.

## FU-012 — Receipt/payment write path had no database RPC
- **Evidence:** `legacy/js/supabase.js::apiJson` routes `POST /payments` to `public.create_payment`, but the migration chain did not define that function. The receipt/payment screen could therefore load but failed on its first save.
- **Impact:** Receipts and payments could not persist; invoice allocations, contact balances and the journal could diverge if implemented as separate browser writes.
- **Fix in progress:** Migration `202611220005_atomic_payments.sql` adds transactional RPCs for single payments and split-account batches, oldest-first invoice allocation, invoice paid/partially-paid status, balanced journal posting, idempotency and audit logging. The voucher screen now sends all cash-account splits through one batch transaction. `scripts/test_supabase_migration.py` covers FIFO, overpayment, replay, split-batch rollback, and viewer denial.
- **Status:** Full CI run `45015054843` passed atomic single/batch payment creation, FIFO allocation, batch reversal, reversal idempotency, invoice paid-balance restoration, retained allocation history, journal linkage and viewer denial (403 tests, 88.44% coverage). Browser Preview acceptance remains pending. Payment editing must use reversal plus a replacement voucher rather than row mutation.

## FU-013 — Invoice drafts were persisted without issuing the accounting/stock event
- **Evidence:** The legacy invoice screen posts its local journal and stock effect during save, but the Supabase write bridge previously only created/updated a database draft. No database issue RPC existed, so cloud records remained drafts and did not create the matching ledger or stock movement.
- **Impact:** Reloaded invoice status and reports could diverge from the legacy screen; inventory and the general ledger were missing the invoice event.
- **Fix in progress:** Migration `202611220006_atomic_invoice_issue.sql` adds `public.issue_invoice()`: row-locks the draft, checks open fiscal period and tenant references, consumes FIFO or weighted-average stock layers, writes stock movements/consumptions, freezes cost origin splits, posts the balanced journal through the shared journal core, updates invoice status and audit log in one transaction. The write bridge now calls the issue RPC after the draft save.
- **Status:** Full CI run `45015054843` passed invoice issue, sales/purchase void, idempotency, paid/returned-invoice guards, warehouse-move rejection and reversal-date preservation. Payment reversal is implemented separately in `202611220013`. Browser Preview acceptance remains pending.

## FU-014 — Sales/purchase returns were local-only
- **Evidence:** The legacy UI supported `sret` and `pret`, but the Supabase write bridge only mapped sales and purchase invoices. It also discarded invoice-line IDs and variant IDs needed to prove which original line was being returned.
- **Impact:** Returns could be visible in the local UI but would not persist as source-linked credit/debit notes, stock movements, or journal entries.
- **Fix in progress:** Migration `202611220007_atomic_invoice_returns.sql` adds `create_invoice_return()`, locks the source invoice and line, enforces remaining returnable quantity, creates an immutable issued return, mirrors stock movement, preserves manufactured/purchased cost origin on sales returns, posts a balanced journal, and writes an audit event. Read/write bridges now preserve source line and variant references and route returns to the RPC.
- **Status:** CI runs 113 and 115 passed the migration, RLS and integration tests, including partial return, idempotent replay, excess quantity rejection, cost restoration, balanced journal, viewer denial, and frontend bridge wiring. Full suite: 403 passed, 88.44% coverage. Preview acceptance and concurrent-return browser/API stress tests remain. Issued returns are immutable; corrections require a new opposite transaction.

## FU-015 — Production work orders and extra costs were local-only
- **Evidence:** The legacy `savePO`, `adv`, `confRcv`, `saveX` and delete flows previously changed browser state without an atomic cloud lifecycle. The old work-order schema also represented only one output variant.
- **Impact:** Production orders, material consumption, finished-goods receipts, extra manufacturing costs, and cancellation could diverge from cloud stock and the general ledger; colour/size output rows could not be represented faithfully.
- **Fix in progress:** Migrations `202611220008_atomic_production_workflows.sql` and `202611220009_work_order_extra_costs.sql` add multi-variant `work_order_outputs`, material warehouse selection, `work_order_costs`, and atomic create/start/complete/cancel/add-cost RPCs. The bridge creates output item variants, persists orders, starts material FIFO/weighted-average consumption, posts WIP, allocates additional expenses into finished-goods cost, receives per-variant layers, and reverses material/extra-cost WIP on cancellation. Read bridge hydrates outputs and extra costs; cancelled orders are hidden from the active list.
- **Status:** CI run 148 passed all migration/RLS and production integration tests; the full suite passed 403 tests with 88.44% coverage. Browser Preview acceptance is pending. Existing-order editing is intentionally blocked until a safe update/reversal path is added; raw-material variant selection currently follows the best-stocked legacy variant rule rather than a new explicit selector.


## FU-016 — Damaged-stock write-off lacked a valid permission and cost-method parity
- **Evidence:** The stock-damage migration used permission names `inventory:manage` and `inventory:view`, but the authorization matrix exposes `stock:manage` and `stock:view`. As a result, valid storekeeper/accountant roles could not execute the write-off, and the event read policy did not match any role grant. The RPC also consumed FIFO layers unconditionally while the service supports weighted-average costing.
- **Impact:** The damaged-stock screen could fail for authorized users, its event table could be unreadable, and weighted-average companies could record a different loss value from the configured costing method.
- **Fix in progress:** Corrected permissions to `stock:manage` / `stock:view` in both damage and reversal RPCs; added weighted-average pool valuation and revaluation of remaining layers; aligned idempotency key length with the database column; routed the legacy damage endpoint to `record_inventory_damage()`; added PostgreSQL integration checks for idempotent stock movements, balanced stock-damage journal, warehouse quantities, weighted-average cost and viewer denial.
- **Status:** Damage write-off/reversal and cost-method parity are covered by the current PostgreSQL suite; receipt, issue, transfer and adjustment workflows remain separate gaps. Preview acceptance and a live Supabase role test remain pending.


## FU-017 — Item creation could commit the parent before its variants
- **Evidence:** The browser adapter inserted the item through PostgREST, then inserted its variants in a second request. A variant constraint or network failure after the first request left a parent item without the requested variants. Barcode uniqueness was not enforced at database level.
- **Impact:** Partially-created catalogue records could be mistaken for complete items; concurrent barcode creation could introduce ambiguous scan results.
- **Fix in progress:** Migration `202611220012_atomic_item_variants.sql` adds `create_item_with_variants()` so item and variant rows share one transaction, validates unit/group/tax/warehouse tenant references, and adds a company-wide unique index for non-empty barcodes. The legacy item creation route now calls the RPC. PostgreSQL tests cover rollback after a variant-code collision, successful multi-variant creation, barcode index presence and viewer denial.
- **Status:** CI run 188 passed the disposable-PostgreSQL migration/RLS integration suite, including atomic item/variant creation, duplicate-code rollback, barcode index and viewer denial. Full suite passed 403 tests at 88.44% coverage. Preview acceptance remains pending. Item updates, variant maintenance, groups and units CRUD are still incomplete.

## FU-027 — Damaged-stock events were not persisted or safely reversible
- **Evidence:** The legacy `saveWo` bridge called `record_inventory_damage`, but the RPC was missing. The damaged-warehouse event was not hydrated back into the legacy write-off list, and deleting a local event did not reverse the inventory transfer or journal.
- **Impact:** Damaged quantities could not be moved reliably into the dedicated damaged warehouse, and local deletion could not restore stock or reverse the damaged-asset reclassification.
- **Fix in progress:** Migration `202611220010_atomic_stock_damage.sql` creates the dedicated `DMG` warehouse, damage event, FIFO layer consumption, source and damaged warehouse movements, balanced damaged-asset journal, audit and idempotency. Migration `202611220011_atomic_stock_damage_reversal.sql` safely restores original cost layers to the source warehouse, reverses the original journal, marks the event reversed and prevents a second reversal. The read bridge hydrates active events and hides the DMG warehouse from normal pickers; delete now invokes reversal rather than deleting the event.
- **Status:** Full CI run `45015054843` passed damage write-off, weighted-average valuation, permission, idempotency and reversal tests. The form exposes a colour/size selector and the bridge maps it to the saved variant. Browser Preview acceptance remains pending.


## FU-018 — Production output variants could receive duplicate fallback barcodes when the item SKU was blank
- **Evidence:** The production bridge built every output variant code and barcode directly from `item.sku`. When a new finished-good item had no SKU, each order could generate values such as `-1` and `-2`, which collide under the new company-wide barcode unique index.
- **Impact:** Production order creation could fail at the item/variant persistence step or create ambiguous scanner identifiers in older non-constrained deployments.
- **Fix in progress:** The production bridge now derives a stable item code from the SKU, existing item code, or a deterministic `WOI-<local-item/order-id>` fallback, and uses it for the item plus every variant code/barcode. The Node bridge suite now asserts this fallback.
- **Status:** Static bridge regression test passed in full CI run `45015054843`; a real multi-variant production order with a blank SKU and Preview acceptance remain pending.


## FU-019 — Split vouchers were displayed as separate payments and could not be safely reversed as one document
- **Evidence:** The batch RPC persisted one payment row per cash/bank account, but rows had no common batch identifier. The read bridge displayed them as separate vouchers, and no safe reversal endpoint existed.
- **Impact:** A user could not reliably recognize the original split voucher or reverse all of its cash-account legs together; deleting a single leg would leave the voucher and ledger partially posted.
- **Fix in progress:** Migration `202611220013_atomic_payment_reversal.sql` adds `batch_key`, `reversed_at` and reversal journal references; updates the batch RPC to stamp every leg with the same key; adds a single RPC that reverses all legs and journals in one transaction, restores invoice balances/statuses and is idempotent. The read bridge groups split legs into one voucher and the delete action now calls reversal. Payment allocation rows are retained with reversal timestamps/journal references for audit.
- **Status:** Full CI run `45015054843` passed split-voucher batch persistence, whole-batch reversal, invoice allocation restoration and retained allocation history. Live Preview acceptance is pending.


## FU-020 — Issued invoice deletion had no safe stock/journal reversal path
- **Evidence:** The legacy delete adapter correctly blocked issued invoices, but no Supabase RPC existed to reverse the posted journal and stock effects. Simply deleting an issued invoice would leave receivables/payables, revenue/expense, inventory and COGS inconsistent.
- **Impact:** Users could delete drafts only; issued sales/purchase invoices could not be cancelled through the online workflow. Voiding a paid invoice or an invoice with active returns would also corrupt settlement/return history.
- **Fix in progress:** Migration `202611220014_atomic_invoice_void.sql` adds `void_invoice()`, invoice void metadata, a distinct `invoice_reversal` journal source, exact sales-stock restoration at original cost, and purchase reversal that consumes only the original invoice receipt layers (rejecting already-consumed/transferred stock). It rejects paid invoices, issued returns and source invoices with active returns. The API route and delete bridge now call the RPC; drafts still use draft-only deletion.
- **Status:** Full CI run `45015054843` passed sale/purchase void, paid-invoice denial, active-return denial, issued-return denial, warehouse-move guard and reversal tests. Preview acceptance remains pending.

## FU-021 — Item edits and added variants bypassed atomic maintenance
- **Evidence:** Item creation used `create_item_with_variants()`, but edits used a direct PostgREST table update and production-added variants were inserted directly into `item_variants`. Those paths did not share the same tenant-reference validation and audit behavior as item creation.
- **Impact:** Catalogue updates could bypass consistent validation/audit handling, and variant creation had no single database-owned permission gate beyond table policies.
- **Fix in progress:** Migration `202611220015_atomic_item_maintenance.sql` adds `update_item()` and `add_item_variant()` RPCs. They enforce `item:manage`, lock the parent item, validate company-owned unit/group/tax/warehouse references, reject negative prices and duplicate company barcodes/codes, set `has_variants`, and append audit events. The Supabase adapter routes PATCH item and POST variant through these RPCs.
- **Status:** Full CI run `45015054843` passed item update, variant addition, duplicate barcode rollback, negative price rejection, cross-company warehouse rejection, viewer denial and bridge-routing tests. Variant edit/deactivate, groups and units CRUD remain partial; Preview acceptance is pending.

## FU-022 — Warehouse lifecycle controls were not persisted by the Supabase adapter
- **Evidence:** The legacy warehouse screen could add a warehouse, but its rename/reparent handler only mutated local state; the lifecycle screen called PATCH/DELETE endpoints that had no warehouse implementation. Contact/account/warehouse hard-delete failures also did not consistently surface as HTTP-style 409 conflicts for the safe-deactivation fallback.
- **Impact:** Warehouse edits could revert after reload, and users could not reliably deactivate or remove unused master records without orphaning historical references.
- **Fix in progress:** `saveWh` now writes through the bridge to `/inventory/warehouses/{id}`. Migration `202611220016_atomic_warehouse_update.sql` adds `create_warehouse()`, `update_warehouse()` and `delete_warehouse()` with tenant-scoped active-group parent validation, invalid leaf/foreign-parent rejection, self/descendant cycle prevention, child-aware group deactivation and audit logging. The Supabase adapter routes all warehouse lifecycle writes through RPCs; contact/account/warehouse deletes use audited RPCs and FK conflicts map to status 409 so the existing lifecycle UI offers deactivation instead.
- **Status:** Full migration/RLS suite and Node adapter tests passed in CI run `45015054843`; Preview acceptance remains pending.

## FU-023 — Chart-of-accounts CRUD bypassed hierarchy and audit rules
- **Evidence:** The chart screen created accounts with direct PostgREST INSERT and renamed/activated accounts with direct UPDATE. Tenant triggers checked only parent company ownership; they did not require an active group parent, prevent hierarchy cycles, protect groups with children, or prevent reclassification after posted journal activity.
- **Impact:** Invalid account trees and historical financial-statement reclassification could be introduced through master-data edits.
- **Fix in progress:** Migration `202611220017_atomic_account_maintenance.sql` adds `create_account()`, `update_account()` and `delete_account()` RPCs with `account:manage`, active group-parent validation, recursive cycle prevention, child/group constraints, protection of account type/currency/posting status after journal activity, and before/after audit snapshots. The Supabase adapter now routes account create and PATCH through these RPCs; existing delete fallback remains FK-protected.
- **Status:** PostgreSQL integration and Node adapter tests passed in CI run `45015054843`; Preview acceptance remains pending.

## FU-024 — Customer/supplier location and trade classification were lost on reload
- **Evidence:** The legacy contact form saves governorate, city, address and wholesale/retail classification, but the Supabase contact schema lacked governorate/city/trade type. The write bridge omitted those values and the read bridge hard-coded retail and empty address/location.
- **Impact:** Customer/supplier profiles lost operational delivery and commercial classification data after a database refresh.
- **Fix in progress:** Migration `202611220018_contact_location_trade_fields.sql` adds `governorate`, `city` and constrained `trade_type` (`r`/`w`). Migrations `202611220019_atomic_contact_maintenance.sql` adds `create_contact()` and `update_contact()` RPCs with contact:manage, duplicate name/phone guards, validated credit/payment terms and before/after audit snapshots. The contact write bridge and Supabase adapter route create/update through these RPCs; the read bridge hydrates governorate, city, trade type and maps `address` back to the legacy `adr` property.
- **Status:** PostgreSQL persistence and Node round-trip mapping tests passed in CI run `45015054843`; Preview acceptance remains pending. Migration `202611220019_atomic_contact_maintenance.sql` also adds `delete_contact()` with before-image audit logging; FK references still block deletion and the transaction rolls back the audit insert when deletion is rejected.

## FU-025 — Employee records and custom login permissions were local-only
- **Evidence:** The original employee form called a missing `create-employee-account` Edge Function and `update_employee_permissions` RPC; `saveE()` otherwise changed only local state and the read bridge returned blank employee details.
- **Implemented in code:** Migration `202611220020_employee_profiles_permissions.sql` adds company-scoped `employee_profiles`, `membership_permissions`, custom-role-aware `private.has_permission()`, manager-only RLS, employee CRUD/permission RPCs, private `employee-documents` Storage and a separate `document:delete` permission. The Edge Function `supabase/functions/create-employee-account/index.ts` verifies an owner/admin session, creates an Auth user using a real employee email, then calls `create_employee_membership()` to atomically create the company membership/profile, permission grants and audit events. The employee UI now requires email for login/recovery, persists profile/contact fields and selected permissions, uploads ID images to private Storage, and hydrates profile/auth details on reload. Customer and supplier view/manage grants are separate in RLS and contact RPCs.
- **Security tests added:** PostgreSQL tests cover profile create/update, duplicate usernames, owner-managed permission grants, custom-role permission evaluation, customer-only visibility and write denial for suppliers, and prevention of self/owner/admin permission changes. Node adapter tests and Deno type-check are included in CI.
- **Status:** Auth provisioning, employee profiles, custom permission/RLS tests, Edge Function Deno type-check and last-owner protection passed full CI run `45015054843`. Remote Edge Function deployment, real Auth/password recovery, employee deactivation, private ID-image upload/signed URL, invitation acceptance and Preview acceptance remain open; employee management is not production-ready until those checks pass.

## FU-026 — Fiscal-period close/reopen controls
- **Evidence:** Migration 202611220021_fiscal_period_lifecycle.sql adds permission-checked, row-locked, audited and idempotent period transitions. The Supabase bootstrap now loads fiscal_periods; the Settings UI exposes create/open/close/reopen controls; the API adapter calls set_fiscal_period_status().
- **Impact:** Period status can now be managed from the application, while PostgreSQL blocks journal posting into closed periods.
- **Verification:** The disposable PostgreSQL migration/RLS suite passed after adding close, reopen, repeated-close idempotency, closed-period posting rejection and missing period:manage permission coverage. The browser adapter regression test and classic-script syntax check are in the current CI run.
- **Status:** Database, browser read/write adapter, Settings UI and regression tests passed full CI run `45015054843`; Cloudflare Preview acceptance remains pending.

## Implementation update — 2026-11-22 (PR #5)

The following follow-up work was committed to `refactor/supabase-auth-cloudflare-free`; these items are code changes, not claims of remote production acceptance.

- **FU-001 — Partially addressed:** `legacy/js/manager-history.js` now reads company-scoped `import_jobs` and `manager_import_staging`, not the obsolete Manager-prefixed tables or `user_id` filters. It displays staged source rows and explicitly labels them as not posted. Normalized historical import and operational mapping are still open.
- **FU-002 — Partially addressed:** migration `202611220023_manual_stock_movements.sql` and the stock UI add atomic receipt, issue, transfer and count-adjustment operations; migrations `202611220024` and `202611220025` add item master-data maintenance and SQL report RPCs. CI integration tests were added; Preview acceptance is still required.
- **FU-003 — Deployment entrypoint corrected:** `scripts/build_static.sh` now makes the public root route to `/app/index.html`, which loads the Supabase Auth + RLS application. The previous `static/app.js` root SPA used the retired FastAPI API and is no longer the deployed entrypoint.
- **FU-004 — Partially addressed:** `supabase/config.toml` now includes local and Workers/Pages redirect patterns for `/app/auth.html` and `/app/change-password.html`. These are repository settings only; remote Supabase Auth URL/SMTP settings have not been applied or verified.
- **FU-006 — Code implemented, remote acceptance open:** employee provisioning now uses `inviteUserByEmail`, validates a same-origin `/app/change-password.html` redirect, creates the employee membership atomically, and rolls back the invited Auth user if membership creation fails. The Edge Function still needs deployment; SMTP, invitation acceptance, real sign-in, deactivation and private document upload/signed URL must be tested on Preview.
- **FU-007 — Partially addressed:** new `manager-import` Edge Function only calls the fixed Manager Cloud origin, requires owner/admin membership, caps pagination, supports preview and private per-company staging, and does not persist the API key. This is not yet a normalized import into contacts, items, invoices, vouchers, inventory or journals. Mapping, deduplication, reconciliation, apply/rollback and real Manager API acceptance remain open.
- **Cloudflare deployment blocker:** the new GitHub Preview workflow builds successfully but the repository secret `CLOUDFLARE_API_TOKEN` currently authenticates to old account `b104119c82a95a362525a2c1467cf7e0`, while the approved target is `d6d9e923e57e3b039156162fc231617e`. Wrangler preflight now rejects this mismatch before upload. The secret must be replaced with a token created/scoped in the approved account.

The remote Supabase project remains uninitialized at the last successful inspection. No production migrations, Edge Functions, or Production Worker were deployed by this update. CI success on disposable PostgreSQL does not replace remote Auth/RLS or browser acceptance.

### CI verification update

- Commit `fe1d82a7f0d146ae39046ce6cb1f3290484bdc76` passed GitHub Actions CI run [45022467166](https://github.com/Mahmoudmongy/MSFactory/actions/runs/45022467166): 403 tests passed, 88.44% coverage; frontend build, module checks, write-bridge tests, Deno type-check, lint, all SQL migrations, 35 RLS-protected tables, and disposable PostgreSQL inventory/report/Manager staging integration checks passed.
- This is automated CI evidence only. It does not establish live Supabase Auth/SMTP, live Storage, Manager Cloud credentials, Cloudflare Preview deployment, or browser acceptance.
