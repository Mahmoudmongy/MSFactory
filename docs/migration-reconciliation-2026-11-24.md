# MSFactory migration reconciliation — 2026-11-24

> **لقطة تاريخية مؤرخة.** هذه الوثيقة تحفظ نتيجة الفحص في تاريخها ولا تمثل حالة الفروع أو إعدادات النشر أو سجلات Supabase الحالية. راجع [دليل المشروع الحالي](PROJECT_GUIDE_AR.md) و[تقرير الأداء](UI-PERFORMANCE-AUDIT-2026-11-26.md) قبل اتخاذ أي قرار تنفيذي.


## Scope

Compared all 36 migration rows from the secondary Supabase connection's MSFactory project (`wgdldjvmjrvpzqivauii`) against all 48 SQL files in the PR branch's `supabase/migrations/` directory. Comparison used normalized line endings and outer whitespace only; SQL content was not rewritten.

## Results

- Remote applied history: **36** rows.
- Active local migration files: **48**.
- Exact SQL matches: **26** remote rows.
- Remote rows without a byte-equivalent local SQL file: **10**.
- Local duplicate SQL bodies: none were found in the earlier SHA-256 audit.
- Repeated local version prefixes remain distinct SQL changes and are not deletion candidates.

The exact remote SQL for all 36 applied rows is preserved in `supabase/migration-recovery/`. That directory is intentionally outside the active `supabase/migrations/` path.

## Exact matches (26)

| Remote version | Remote name | Exact local file |
|---|---|---|
| 20261122132855 | 202611220001_supabase_auth_schema_rls | 202611220001_supabase_auth_schema_rls.sql |
| 20261122134521 | 202611220002_atomic_journal | 202611220002_atomic_journal.sql |
| 20261122134526 | 202611220003_tenant_integrity | 202611220003_tenant_integrity.sql |
| 20261122134529 | 202611220004_invoice_draft_rpcs | 202611220004_invoice_draft_rpcs.sql |
| 20261122134534 | 202611220005_atomic_payments | 202611220005_atomic_payments.sql |
| 20261122134852 | 202611220006_atomic_invoice_issue | 202611220006_atomic_invoice_issue.sql |
| 20261122134856 | 202611220007_atomic_invoice_returns | 202611220007_atomic_invoice_returns.sql |
| 20261122134901 | 202611220008_atomic_production_workflows | 202611220008_atomic_production_workflows.sql |
| 20261122134906 | 202611220009_work_order_extra_costs | 202611220009_work_order_extra_costs.sql |
| 20261122134920 | 202611220011_atomic_stock_damage_reversal | 202611220011_atomic_stock_damage_reversal.sql |
| 20261122134925 | 202611220012_atomic_item_variants | 202611220012_atomic_item_variants.sql |
| 20261122134930 | 202611220013_atomic_payment_reversal | 202611220013_atomic_payment_reversal.sql |
| 20261122134935 | 202611220014_atomic_invoice_void | 202611220014_atomic_invoice_void.sql |
| 20261122134953 | 202611220016_atomic_warehouse_update | 202611220016_atomic_warehouse_update.sql |
| 20261122134956 | 202611220017_atomic_account_maintenance | 202611220017_atomic_account_maintenance.sql |
| 20261122135000 | 202611220018_contact_location_trade_fields | 202611220018_contact_location_trade_fields.sql |
| 20261122135005 | 202611220019_atomic_contact_maintenance | 202611220019_atomic_contact_maintenance.sql |
| 20261122135010 | 202611220020_employee_profiles_permissions | 202611220020_employee_profiles_permissions.sql |
| 20261122135019 | 202611220021_fiscal_period_lifecycle | 202611220021_fiscal_period_lifecycle.sql |
| 20261122135024 | 202611220022_last_owner_protection | 202611220022_last_owner_protection.sql |
| 20261122135031 | 202611220024_item_groups_units_variants_maintenance | 202611220024_item_groups_units_variants_maintenance.sql |
| 20261122135036 | 202611220025_sql_reporting_rpcs | 202611220025_sql_reporting_rpcs.sql |
| 20261122135040 | 202611220026_manager_import_staging | 202611220026_manager_import_staging.sql |
| 20261123092136 | username_login_service_role_read_repair | 202611230001_username_login_service_role_read_repair.sql |
| 20261123163516 | manager_import_account_mapping_editor | 202611230007_manager_import_account_mapping_editor.sql |
| 20261123165716 | manager_journal_line_contact_editor | 202611230008_manager_journal_line_contact_editor.sql |

## Remote rows with no exact local SQL match (10)

These are preserved verbatim in the recovery directory. Do not treat the similarly named local file as equivalent without reviewing the SQL diff.

| Remote version | Remote name | Local situation |
|---|---|---|
| 20261122134910 | 202611220010_atomic_stock_damage | Local same-purpose stock-damage file differs. |
| 20261122134942 | 202611220015_atomic_item_maintenance | Local same-purpose item-maintenance file differs. |
| 20261122135026 | 202611220023_manual_stock_movements | Local same-purpose manual-stock-movement file differs. |
| 20261122145202 | factory_load_bootstrap | Local same-purpose bootstrap file differs. |
| 20261122165139 | profiles_username_auth | Local username-auth file differs. |
| 20261122165950 | username_login_service_role_read | No exact local file; a later repair migration exists locally. |
| 20261123103827 | manager_file_staging_and_mapping | Local same-purpose file differs. |
| 20261123110249 | manager_import_approval_safe_master_data | No exact one-to-one local file; approval logic is represented differently. |
| 20261123110320 | manager_import_approval_role_guard | No exact one-to-one local file; approval logic is represented differently. |
| 20261123125027 | guard_manager_import_archive | Local same-purpose archive guard file differs. |

## Triage of the important SQL differences

The 10 non-matches are not 10 redundant files. Several local versions contain real later behavior:

- **Stock damage:** the original local alternative was excluded because it recreated `stock_damage_events` already created by the recovered remote migration. A new forward-only migration `20261124120023_stock_damage_source_warehouse_costing.sql` now replaces only `record_inventory_damage` and scopes FIFO consumption, valuation, and weighted-average revaluation to the selected source warehouse (while allowing unassigned legacy layers). The live function was confirmed to lack that filter before this forward fix; it has not been deployed.
- **Manual stock movements:** the local version adds the same source-warehouse FIFO filtering and changes the insufficient-stock error to refer to the source warehouse. The live `record_manual_stock_movement` function contains the warehouse filter.
- **Item maintenance:** the local version handles legacy invalid item types by falling back to `purchased`; the live `update_item` function contains this compatibility behavior.
- **Archive guard:** the local version includes the controlled-financial-import completion gate. The live `archive_manager_import_copy` function checks both `financial_import` and valuation reconciliation. Do not replace it with the older remote SQL.
- **Factory bootstrap:** the local file is substantially expanded (more than twice the remote SQL line count) and returns additional company-scoped related data. The live function differs from both stored versions; it must be compared semantically before choosing the clean replay implementation.
- **Username login service-role read:** the local file is a later repair, not a duplicate of the earlier remote grant migration. Preserve both in chronological order.
- **Profiles username auth:** the observed local/remote difference is comment/formatting-level; no functional SQL change was identified in the line comparison.
- **Manager staging and approval:** the local staging file has additional indexing/formatting differences. The local approval file is not a one-to-one replacement for either of the two remote approval migrations. The live `approve_manager_import` function differs from all three candidates but currently includes membership validation, owner/admin authorization and master-data creation. Do not replay or replace it blindly.

## Classification of the 14 additional local migrations

These 14 files do not correspond one-to-one with any of the 36 remote history rows. They are **not safe deletion candidates**:

| Local migration | Live schema check | Decision |
|---|---|---|
| `202611230004_manager_import_archive_counters.sql` | `archive_manager_import_copy` exists in live schema. | Preserve until its counter changes are reconciled with the live function. |
| `202611230006_guard_manager_import_archive_reconciliation.sql` | Live archive function includes financial-import and valuation gates. | Preserve; this behavior is present live but absent from the older remote version. |
| `202611230006_manager_import_post_transactions.sql` | `manager_import_account_maps`, `manager_import_postings`, `manager_import_amount`, and `import_manager_transactions` exist. | Preserve as part of clean replay history; not a disposable duplicate. |
| `202611230007_fix_manager_import_stock_reconciliation_report.sql` | `reconcile_manager_import_stock` exists. | Preserve until the exact live/reporting definition is reconciled. |
| `202611230007_manager_import_stock_layers.sql` | `value_manager_import_stock` exists. | Preserve as a schema-history dependency. |
| `202611230008_manager_import_payment_allocations.sql` | `allocate_manager_import_payments` exists. | Preserve as a schema-history dependency. |
| `202611230009_manager_import_stock_reconciliation.sql` | `reconcile_manager_import_stock` exists. | Preserve; compare against the earlier report-fix migration before consolidation. |
| `202611230010_manager_item_master_decode.sql` | `manager_import_item_master` exists. | Preserve; already reflected in live schema but not represented as a remote migration row. |
| `202611230011_manager_contact_master_decode.sql` | `manager_import_contact_master` is absent. | **Pending and needed** unless the contact decoding feature is intentionally removed. |
| `202611230012_items_item_type_integrity.sql` | No matching item-type constraint was found on `public.items`. | **Pending and needed** after checking existing legacy data compatibility. |
| `202611240001_runtime_error_log.sql` | `runtime_errors` and `log_runtime_error` are absent. | **Pending and needed** for runtime error logging. |
| `202611240002_optional_variant_manual_movements.sql` | Live manual-movement RPC still rejects an item with zero active variants; the local version explicitly permits a null variant for such items and uses `IS NOT DISTINCT FROM` for ledger matching. | **Pending functional fix; keep.** |
| `202611240003_manager_import_zero_value_history.sql` | Live importer differs from this version; the local version preserves zero-value source/journal history without creating zero-total operational invoices/payments. | **Pending functional fix; keep.** |
| `202611240004_stock_on_hand_view_least_privilege.sql` | Live view still grants `REFERENCES`, `TRIGGER` and `TRUNCATE` to `anon` and `authenticated`. | **Pending security fix; keep.** |

Several of these objects already exist in production even though their migration names are absent from the 36-row ledger. This means production schema changes were applied outside the recorded migration chain. Their SQL is still required to reproduce the schema from an empty database.

## Live Supabase advisor snapshot

Read-only Supabase advisors at 2026-11-24 21:11 UTC reported:

### Security
- **4 INFO:** RLS is enabled but no policies exist on `idempotency_keys`, `manager_import_item_master`, `manager_import_postings`, and `sequences`. This may be intentional for internal tables accessed only through controlled functions, but the access path must be verified.
- **51 WARN:** authenticated users can execute `SECURITY DEFINER` functions. These are not automatically exploitable; each function must be checked for explicit tenant membership, role checks, input validation and safe `search_path`. Do not blanket-revoke EXECUTE from all RPCs.
- **1 WARN:** Auth leaked-password protection is disabled.

### Performance
- **12 WARN:** multiple permissive SELECT policies across business tables.
- **2 WARN:** RLS policies re-evaluate auth/current_setting expressions per row.
- **58 INFO:** foreign keys without covering indexes.
- **34 INFO:** indexes reported unused. Do not drop these blindly; this is a recently created project and usage counters may not yet reflect normal workloads.

These findings are a separate live-security/performance workstream. No advisor remediation was applied.

## Decision and next steps

1. Keep all 48 active local SQL files unchanged until each is classified against the recovered remote SQL and the live schema.
2. Treat the warehouse filters, legacy item-type fallback, archive financial/valuation gates, optional-variant fix, zero-value history fix, runtime-error logging, contact master and stock-view privilege correction as behavior to preserve.
3. Compare the remaining local SQL with live object definitions and dependencies; identify true forward deltas versus alternative versions of applied migrations.
4. Create a new active migration sequence with unique 14-digit timestamps only after the clean replay design is proven. Do not simply append all 22 nonmatching local files: some may duplicate remote effects or contain non-idempotent DDL.
5. Replay the proposed active sequence on a disposable PostgreSQL database and compare the resulting schema to the live schema.
6. Only then decide whether remote migration history needs repair. Do not apply migrations or run `migration repair` against the live project as part of this audit.

## Change boundary

The recovery commits only add an archived copy of remote SQL and this comparison report. They do not change active migrations, production database schema/data/history, Supabase Auth/Edge Functions, Cloudflare Worker configuration or deployments.


## Replay validation update — 2026-11-24 21:37 UTC

The proposed recovered-history replay has now passed on a **disposable PostgreSQL 17 database** in GitHub Actions run [#863](https://github.com/Mahmoudmongy/MSFactory/actions/runs/45492254697), commit `9364c94b84a9bd4ac68ed17a3a8de19f0597c229`.

- The test replayed the 36 recovered remote SQL statements plus 23 uniquely versioned reconciliation-candidate migrations (59 migrations total).
- All CI checks passed, including frontend/Worker checks, Edge Function type-check, lint, tenant/RLS migration tests, recovered-history replay, and Python coverage (80% minimum).
- The first replay attempt exposed an undocumented dependency: the historical `manager_import_account_mapping_editor` migration uses `manager_import_account_maps` and `manager_import_postings`, although their creation is not present in the 36-row remote migration ledger. Both tables do exist in the live project. A small idempotent prerequisite migration (`20261123150000_manager_import_posting_prerequisites.sql`) now recreates that missing history dependency before the historical editor migration in a clean replay.
- A second replay exposed that the local alternative stock-damage migration tried to create `stock_damage_events` a second time even though the exact recovered remote migration already creates it. That duplicate alternative remains excluded; migration 23 safely replaces only the existing damage RPC without recreating the table.
- Current directory counts: 48 active local migrations (unchanged), 36 exact recovery files, and 22 replay-candidate migrations. All 58 recovery + candidate version prefixes are unique.

This result proves that the recovered history plus the staged forward set can build a database from empty PostgreSQL. It does **not yet prove byte-for-byte schema parity with the live Supabase project**, and it does not authorize a production `db push`. Active migrations and the live database remain unchanged.

A schema-manifest export is now being added to CI so the clean replay's tables, columns, constraints, indexes, views, functions, policies, triggers and grants can be compared against a read-only manifest collected from the live project. The migration promotion and any production migration execution remain blocked until that comparison and a final dependency/security review pass.
