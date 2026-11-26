# Live Supabase schema reconciliation — 2026-11-24

> **لقطة تاريخية مؤرخة.** هذه الوثيقة تحفظ نتيجة الفحص في تاريخها ولا تمثل حالة الفروع أو إعدادات النشر أو سجلات Supabase الحالية. راجع [دليل المشروع الحالي](PROJECT_GUIDE_AR.md) و[تقرير الأداء](UI-PERFORMANCE-AUDIT-2026-11-26.md) قبل اتخاذ أي قرار تنفيذي.


## Scope and safety

Read-only audit of the connected **MSFactory** Supabase project (the non-Primary account selected by the project owner). No production DDL, DML, migration-history repair, Auth configuration, or deployment was performed during this audit.

The recovered production migration ledger contains **36 applied versions**. The branch now contains a canonical **59-file** active migration chain: the 36 recovered migrations plus 23 forward deltas. The clean replay of the recovered history plus forward deltas passed in GitHub Actions run 875; run 884 is re-running the full CI after subsequent test and workflow fixes.

## Clean replay versus live schema

The clean replay manifest (run 875) and live catalog counts were compared:

| Object category | Clean replay | Live | Difference |
|---|---:|---:|---:|
| Columns | 481 | 452 | -29 |
| Constraints | 185 | 175 | -10 |
| Indexes | 150 | 145 | -5 |
| Views | 1 | 1 | 0 |
| Functions / procedures | 73 | 72 | -1 |
| RLS policies (including Storage objects) | 60 | 57 | -3 |
| Triggers | 38 | 38 | 0 |
| Sequences | 41 | 39 | -2 |
| Table privileges | 386 | 495 | +109 |
| Routine privileges | 143 | 140 | -3 |

The 29-column difference is fully explained by two absent tables:
- `public.manager_import_contact_master` (12 columns)
- `public.runtime_errors` (17 columns)

The remaining constraint/index/sequence/policy differences are concentrated in these missing objects plus the separate item-type integrity delta. Function counts alone do not capture replaced function bodies; direct definition checks also found stale live RPC bodies described below. The privilege totals include Supabase/platform role grants; they must not be treated as a blanket instruction to revoke privileges.

## Confirmed live differences requiring controlled reconciliation

1. **Manager contact master decode — forward migration 17**
   - `public.manager_import_contact_master` is absent from live.
   - The migration creates a protected staging/audit table and enriches only empty contact address/phone fields from the verified Manager source.
   - The migration contains real contact data. It has not been replayed against production in this audit.

2. **Manager item type integrity — forward migration 18**
   - Live contains **71** Manager-imported items whose `item_type` is still `product`. The companion `manager_import_item_master` table already exists with 68 decoded rows; 67 of the 71 imported items have inventory tracking enabled and 4 remain disabled.
   - Live `update_item` still rejects `product` as an invalid type, so even a name-only edit of an existing imported item fails. The canonical forward chain includes the corrected RPC, which permits an existing `product` row to remain `product` while editing other fields, but prevents assigning `product` to a new or previously classified item.
   - The updated item-type migration does **not** bulk-change the 71 rows. It adds `items_item_type_allowed` while temporarily permitting the legacy `product` value, and adds a trigger that prevents new `product` assignments or reclassification back to `product`. Existing rows remain intact until an authorized user classifies them.
   - The records are still catalog-only imports with no imported stock balance or prices. Their names include both finished garments and raw materials/accessories, so assigning all of them to `purchased` would be unsafe. The revised migration preserves their current values and defers classification without blocking the schema guard.

3. **Runtime error log — forward migration 19**
   - `public.runtime_errors` and `public.log_runtime_error(...)` are absent from live.
   - The branch migration now requires an authenticated active profile, validates company membership, validates message/severity, uses an empty search path, and revokes anonymous/public execution.
   - This migration has been hardened and covered by disposable-PostgreSQL integration tests; it has not been deployed to production.

4. **Manager stock reconciliation status — forward migration 15**
   - Live `reconcile_manager_import_stock` reports stock/ledger variance, but its current definition does not persist the `item_setup_status` and `item_setup_note` fields included in the forward migration.
   - This means the newer item-setup readiness signal is not yet reflected in the live RPC.

5. **Optional variant manual movements — forward migration 20**
   - Live `record_manual_stock_movement` has variant handling, but does not contain the newer NULL-safe variant matching (`IS NOT DISTINCT FROM`) from the forward migration.
   - This remains a compatibility delta for items with no color/size variants.

6. **Zero-value Manager history — forward migration 21**
   - Live `import_manager_transactions` does not include the `zero_value_invoices_kept_as_history` and `zero_value_payments_kept_as_history` behavior.
   - The forward migration preserves zero-value source documents without creating zero-value operational invoices/payment vouchers. This is a material import-accounting behavior and must be deployed in the correct migration order.

7. **Stock view least privilege — forward migration 22**
   - Live `public.stock_on_hand` has the required SELECT grant for authenticated users, but also has non-SELECT `REFERENCES`, `TRIGGER`, and `TRUNCATE` grants for `anon` and `authenticated`.
   - The forward migration removes those unnecessary grants and keeps authenticated SELECT. This delta is confirmed by the live privilege catalog.

8. **Damage costing warehouse scope — forward migration 23**
   - Live `record_inventory_damage` validates available stock in the selected source warehouse, but its FIFO layer draw, total valuation, and weighted-average revaluation are not filtered to that warehouse.
   - The new forward migration replaces only this RPC; it does not recreate `stock_damage_events`. FIFO/valuation now use the selected source warehouse plus unassigned legacy layers, and weighted-average revaluation is restricted to the same scope.
   - This fixes a stock-costing error where damage in one warehouse could consume another warehouse's cost layers. It has passed disposable PostgreSQL replay but has not been applied to live.

## Security-advisor observations

The live Security Advisor reports:
- 4 RLS-enabled tables without policies (INFO): `idempotency_keys`, `manager_import_item_master`, `manager_import_postings`, and `sequences`.
- 51 authenticated-callable SECURITY DEFINER RPC warnings.
- Leaked-password protection disabled.

The 51 RPC warnings are not automatically proof of exploitable access: many RPCs are intended authenticated business operations and have tenant/role checks. Do **not** mass-revoke SECURITY DEFINER functions or move them without reviewing each function's authorization contract and the frontend call path. The RLS-without-policy tables are generally internal/privileged tables and require a role-by-role access review rather than adding broad policies.

## Safe next sequence

1. Complete the CI run and keep the canonical 59-file chain only after all checks pass.
2. Prepare a reviewed, forward-only production reconciliation plan for the confirmed deltas; compare full function definitions and privilege grants before any apply.
3. Resolve the 71 `product` item classifications before running the item-type data normalization. Preserve existing IDs, stock movements, journal entries, and source links.
4. Apply only verified missing changes in a controlled window, then verify live schema, RLS, RPC authorization, Manager import history, stock valuation, and accounting balances.
5. Repair/align migration history only after the live schema has been proven to match each corresponding migration. Do not run a blind `db push` against the current 36-version ledger.

## Current production state

This audit did **not** alter production data or schema. The 36-version remote migration ledger remains unchanged. The branch contains the canonical migration chain and test fixes, but PR #12 remains a draft and no production Worker deployment was made.
