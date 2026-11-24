# Live schema reconciliation — 2026-11-25

## Scope and safety

Target: Supabase project `wgdldjvmjrvpzqivauii` (the secondary/non-Primary connection).

This pass was read-only against the live database. No live migration was applied, no migration-history row was inserted/repaired, and no production data was changed.

## Migration chain and replay

- Live Supabase migration ledger: 36 applied migration records.
- Canonical active repository directory: 60 SQL migrations.
- The 60-file chain consists of the 36 recovered migrations (with their exact remote versions) followed by 24 forward migrations with unique versions.
- The original local migration set is retained under `supabase/migration-legacy-2026-11-24/`.
- Reconciliation candidate set: 24 forward migrations.
- The 24 candidate files are byte-for-byte identical to their matching active migration files (verified by Git blob SHA), and every candidate file has a matching active migration filename.
- GitHub Actions run 903, SHA `3881a45be3bde9098f8a93f6f6bee85090d2e2bf`, passed. In particular:
  - recovered history + the then-current 23 forward deltas replayed successfully on a disposable PostgreSQL database; the 24-file chain is being revalidated after the additional approval-preservation migration and search_path hardening.
  - schema manifest export succeeded;
  - frontend/Worker validation, Supabase Edge Function type-check, lint, migration/RLS integration tests, and other CI checks passed.

## Live schema versus clean replay

| Object category | Live Supabase | Clean replay |
|---|---:|---:|
| Columns | 452 | 481 |
| Constraints | 175 | 185 |
| Indexes | 145 | 150 |
| Views | 1 | 1 |
| Functions/procedures | 72 | 74 |
| RLS policies | 57 | 60 |
| Triggers | 38 | 39 |
| Table privileges | 495 | 386 |
| Routine privileges | 140 | 144 |
| Sequences | 39 | 41 |

The column-count difference of 29 is accounted for by two tables absent from live Supabase:
- `public.manager_import_contact_master` (12 columns)
- `public.runtime_errors` (17 columns)

Additional confirmed missing objects:
- `private.guard_legacy_item_type()`
- `public.log_runtime_error(integer, varchar, text, text, text, varchar, text, text, varchar, jsonb)`
- `public.items` check constraint `items_item_type_allowed`
- `public.items` trigger `guard_legacy_item_type`

Two more forward migrations are also confirmed pending:
- `20261124120022_stock_on_hand_view_least_privilege.sql`: live `stock_on_hand` still grants `REFERENCES`, `TRIGGER`, and `TRUNCATE` to `anon`, `authenticated`, and `service_role`; the candidate migration revokes those unnecessary view privileges while retaining authenticated SELECT.
- `20261124120023_stock_damage_source_warehouse_costing.sql`: the live `record_inventory_damage` function still consumes FIFO layers across all warehouses and updates weighted-average layers across all warehouses. The candidate version restricts both operations to the selected source warehouse (while allowing legacy layers with NULL warehouse attribution). This is a material inventory-costing correctness fix and must be applied after its exact function review.

The live database has 71 existing `items.item_type = 'product'` rows and no invalid item-type values. The item-type migration explicitly preserves those 71 legacy rows while preventing new rows or reclassification back to the legacy value.

The `runtime_errors` forward migration adds three RLS policies and a guarded logging RPC. Its migration and authorization tests passed in the disposable replay.

## Exact structural-delta accounting

The live-vs-replay count differences are now reconciled by table, not just aggregate totals:

| Missing live object | Columns | Constraints | Indexes | Policies | Sequences | Functions | Triggers |
|---|---:|---:|---:|---:|---:|---:|---:|
| `manager_import_contact_master` | 12 | 5 | 2 | 0 | 1 | 0 | 0 |
| `runtime_errors` | 17 | 4 | 3 | 3 | 1 | 1 | 0 |
| `items` legacy-type guard | 0 | 1 | 0 | 0 | 0 | 1 | 1 |
| **Total** | **29** | **10** | **5** | **3** | **2** | **2** | **1** |

The table-by-table constraint and index counts for all other existing public tables match the clean replay. The policy count difference is exactly the three missing `runtime_errors` policies. The trigger difference is exactly the missing legacy-item-type guard. This closes the structural-count reconciliation; it does not replace function-definition comparison or RLS/grant semantic review.

## Contact-master migration data impact

The contact-master migration is now schema-only. It creates the protected staging table but does not seed names, telephone numbers, addresses, or modify existing contacts. The data enrichment logic was removed from the active, candidate, and legacy migration copies because this GitHub repository is public. Customer/supplier master data must be imported through the authenticated application from private storage, not embedded in SQL source.

## Remaining reconciliation gates

1. Compare exact definitions (not only counts) for all existing functions, constraints, indexes, triggers, policies, views, and grants.
2. Resolve why live table privileges exceed clean replay by 109 entries and why routine privileges differ by 4. Do not blindly revoke grants: SECURITY DEFINER RPCs and service-role access require explicit review.
3. Produce a precise disposition for each of the 23 forward migrations:
   - already present and definition-equivalent in live schema;
   - partially present and requiring a safe forward-only repair;
   - genuinely absent and safe to apply.
4. Only then reconcile the remote migration ledger for already-present changes and apply the genuinely missing migrations in dependency order.
5. Re-run live schema and security-advisor checks after any approved production change.

## Decision

The canonical 59-migration chain is syntactically/replay validated, but production migration reconciliation is **not yet complete**. Do not run a blanket `db push`, and do not mark all 23 forward migrations as applied until exact object and privilege comparisons are complete.

## Privilege-count interpretation

The raw privilege totals are not directly comparable as a security verdict: the live Supabase project uses `postgres` as the owner of public objects and has a production default-privilege ACL that grants `DELETE, REFERENCES, TRIGGER, TRUNCATE` to `service_role` for newly created public tables. The disposable replay uses a different owner role and does not reproduce this Supabase platform default ACL. Therefore the large service-role count delta is partly an environment/owner-default difference, not proof of 109 individually misconfigured grants.

The explicit `stock_on_hand` API-role grants above are different: they are on the view itself and are directly targeted by the pending least-privilege migration. The broader default ACL should be reviewed separately and must not be revoked without checking service-role workflows and Supabase platform expectations.

## Updated disposition

At least seven forward migrations are now confirmed as not fully reflected in live schema:
1. `20261124120017_manager_contact_master_decode.sql` — absent table; the safe migration now creates schema only and leaves all existing contact data unchanged.
2. `20261124120018_items_item_type_integrity.sql` — absent check constraint, guard function, and trigger; 71 legacy rows require preservation.
3. `20261124120019_runtime_error_log.sql` — absent table and logging RPC.
4. `20261124120020_optional_variant_manual_movements.sql` — live `record_manual_stock_movement` still rejects an item with zero active variants and values FIFO layers across all warehouses; candidate supports NULL variants and limits consumption to the source warehouse.
5. `20261124120021_manager_import_zero_value_history.sql` — live `import_manager_transactions` has none of the zero-value invoice/payment history markers; candidate preserves zero-value journal lines and source documents without creating zero-total operational invoices/payments.
6. `20261124120022_stock_on_hand_view_least_privilege.sql` — unnecessary view privileges remain for `anon`, `authenticated`, and `service_role`.
7. `20261124120023_stock_damage_source_warehouse_costing.sql` — live damage-posting function consumes/updates FIFO layers across warehouses; candidate scopes the valuation to the selected source warehouse.

A definition-hash comparison against the latest clean-replay manifest also found that these 10 existing live functions are not definition-equivalent to the final replay:
- `public.update_item`
- `public.factory_load_bootstrap`
- `public.approve_manager_import`
- `public.archive_manager_import_copy`
- `public.allocate_manager_import_payments`
- `public.import_manager_transactions`
- `public.reconcile_manager_import_stock`
- `public.value_manager_import_stock`
- `public.record_manual_stock_movement`
- `public.record_inventory_damage`

A direct `pg_proc.prosrc` comparison separates configuration-only changes from business-logic changes:

| Function | Live body vs replay body | Additional difference |
|---|---|---|
| `archive_manager_import_copy` | Exact match | Live `search_path=public`; replay pins empty path |
| `allocate_manager_import_payments` | Exact match | Live `search_path=public`; replay pins empty path |
| `value_manager_import_stock` | Exact match | Live `search_path=public`; replay pins empty path |
| `approve_manager_import` | Different (live body 5,693 chars; replay 6,034) | Replay preserves unmapped rows for explicit classification |
| `import_manager_transactions` | Different (live 33,094; replay 34,506) | Replay preserves zero-value source documents/journal history |
| `reconcile_manager_import_stock` | Different (live 4,853; replay 5,298) | Replay includes the newer reconciliation/report safeguards |
| `update_item` | Different (live 5,611; replay 5,835) | Item-update behavior differs |
| `factory_load_bootstrap` | Different (live 5,556; replay 6,476) | SECURITY INVOKER function; bootstrap behavior differs |
| `record_manual_stock_movement` | Different (live 14,064; replay 14,516) | Replay supports optional variants and source-warehouse FIFO |
| `record_inventory_damage` | Different (live 9,764; replay 9,929) | Replay scopes costing to the source warehouse |

The six exposed Manager import SECURITY DEFINER RPCs still have `search_path=public` in live production. The three configuration-only cases above can be hardened without changing their function bodies; the three other Manager RPCs have actual business-logic changes. The item, bootstrap, manual-movement, and damage functions also have business-logic differences. Two additional functions are absent entirely: `private.guard_legacy_item_type()` and `public.log_runtime_error(...)`.

The exact semantic delta for each business-logic change must be reviewed before deciding whether the corresponding forward migration can be applied as-is. These changes affect item classification, import approval, transaction posting, stock reconciliation, manual stock movement, and damage costing.

This is not yet a complete per-file disposition of the remaining forward migrations. Exact object-definition, RLS policy, and grant comparisons remain required before reconciling the migration ledger.

## Live Supabase security-advisor snapshot

The live security advisor reported:
- 4 RLS-enabled tables with no policies: `idempotency_keys`, `manager_import_item_master`, `manager_import_postings`, and `sequences`. These may intentionally be inaccessible to API roles, but access paths through service-role RPCs need explicit verification.
- 51 SECURITY DEFINER functions executable by `authenticated`. This warning is not, by itself, proof of a vulnerability because these are intended RPC endpoints; each function still needs review for authentication, tenant/role/permission checks, and safe search_path.
- 1 Auth warning: leaked/compromised-password protection is disabled.

The performance advisor also reports 12 tables with multiple permissive SELECT policies and 34 unused indexes. These are follow-up optimization items, not reasons to drop indexes or policies automatically.

A source-level spot check found several exposed SECURITY DEFINER Manager import RPCs still configured with `search_path=public` (`approve_manager_import`, `archive_manager_import_copy`, `import_manager_transactions`, `reconcile_manager_import_stock`, `value_manager_import_stock`, and `allocate_manager_import_payments`). Their forward migration definitions should be reviewed for full schema qualification and moved to an empty search_path where safe. Do not blanket-revoke authenticated EXECUTE on business RPCs: their authorization logic must be verified function by function.

## Additional forward approval safeguard and SECURITY DEFINER hardening

A new forward migration, `20261125100001_manager_import_approval_preserve_unclassified_items.sql`, was added after the 23-file candidate replay. It replaces the Manager approval RPC so unmatched catalog rows remain `unmapped` for explicit classification; it does not create a new item with the legacy generic `product` type. The canonical chain now contains 24 forward migrations.

The forward migration copies for the exposed Manager import SECURITY DEFINER RPCs were also hardened to use an empty `search_path` rather than `public`. All referenced application relations in those function bodies are schema-qualified; built-in functions resolve through PostgreSQL's implicit `pg_catalog`. This change is being checked by the disposable replay before it can be considered validated.

The live production functions still retain their previous definitions until a controlled migration rollout occurs.

## Public-repository privacy remediation

The repository visibility is public. A previous revision of the contact-master SQL migration contained customer/supplier names, phone numbers, and addresses. Those values have been removed from all current active, candidate, and legacy file copies. The current files on the preview branch, PR #11, and PR #12 are sanitized; the main branch does not contain this migration. The PR #11 and PR #12 heads have been consolidated onto single commits so their own prior branch commits are no longer in their current branch ancestry. However, the preview branch still has the older history in its ancestry, and GitHub may retain cached commit/raw views and pull-request diff references.

Known commits that introduced or copied the data:
- `527612389e3d5279ca87fdc175be585a008b61e9` — original customer/supplier enrichment migration.
- `fcca6f1bc04a909d85ac5602e1c6468b52dc17e9` — follow-up change retaining the source rows.
- `ac73c48b9a2593c57736c6137e94613106b62a1a` — reconciliation-candidate copy.
- `953a10a5ebd2ab00d43fc72950f1ffb5c330977c` — promotion into active/legacy migration copies.

Known affected pull requests to mention to GitHub Support: #10 (merged after the original data commit), #11, and #12. GitHub Support should be asked to dereference affected PR diff references, purge cached views, and garbage-collect the sensitive historical Git objects. The GitHub documentation explains that force-pushing alone does not remove cached views or references held by pull requests. No contact data should be reintroduced into public source files.

## Supabase Edge Function rollout

The following functions have been deployed to the target project and verified through the Supabase function listing/source read-back:
- `username-login` v2 — `verify_jwt=false` preserved; exact Worker-origin CORS policy deployed.
- `username-login-preview` v4 — `verify_jwt=false` preserved; exact Worker-origin CORS policy deployed.
- `create-employee-account` v2 — `verify_jwt=true` preserved; now accepts the username/password payload sent by the current application and bundles the shared username helper.

The previous deployed employee-account function expected an email-invitation payload, while the current UI sends username/password. The new deployment closes that production interface mismatch. The helper source in the deployment was read back and verified byte-for-byte against the repository bundle. No production test employee account was created.

Unchanged Edge Functions:
- `manager-import` v2
- `manager-local-file-import` v7

These are code-only Edge Function deployments. No production database schema, migration ledger, business data, Auth settings, or Storage objects were changed.

## Forward-migration disposition (24 files)

The evidence supports the following provisional per-file classification:

| Forward migration | Live disposition |
|---|---|
| `20261123150000_manager_import_posting_prerequisites.sql` | Present and definition-equivalent: account-map/posting columns, constraints, indexes, and policies match |
| `20261124120002_atomic_item_maintenance.sql` | Partial: `add_item_variant` matches; `update_item` body differs |
| `20261124120003_manual_stock_movements.sql` | Pending business-logic update to manual movement RPC |
| `20261124120004_factory_load_bootstrap.sql` | Pending business-logic update to SECURITY INVOKER bootstrap RPC |
| `20261124120005_profiles_username_auth.sql` | Present and equivalent: profile columns/indexes/policies and username sync function match |
| `20261124120006_manager_file_staging_and_mapping.sql` | Present and equivalent: staging/source-file/mapping columns, constraints, indexes, and policies match |
| `20261124120007_manager_import_approval.sql` | Pending approval-RPC behavior update; final behavior is in migration 24 |
| `20261124120008_manager_import_archive_counters.sql` | Function body already present; empty-search_path hardening pending |
| `20261124120009_guard_manager_import_archive.sql` | Function body already present; empty-search_path hardening pending |
| `20261124120010_guard_manager_import_archive_reconciliation.sql` | Function body already present; empty-search_path hardening pending |
| `20261124120011_manager_import_post_transactions.sql` | Pending Manager transaction-posting function update |
| `20261124120012_fix_manager_import_stock_reconciliation_report.sql` | Pending stock-reconciliation function update |
| `20261124120013_manager_import_stock_layers.sql` | Function body already present; empty-search_path hardening pending |
| `20261124120014_manager_import_payment_allocations.sql` | Function body already present; empty-search_path hardening pending |
| `20261124120015_manager_import_stock_reconciliation.sql` | Pending stock-reconciliation function update |
| `20261124120016_manager_item_master_decode.sql` | Present and equivalent: item-master table columns, constraints, and indexes match |
| `20261124120017_manager_contact_master_decode.sql` | Missing table; schema-only migration, no customer data seed |
| `20261124120018_items_item_type_integrity.sql` | Missing legacy-type check, guard function, and trigger |
| `20261124120019_runtime_error_log.sql` | Missing runtime-error table and logging RPC |
| `20261124120020_optional_variant_manual_movements.sql` | Pending manual-movement RPC update |
| `20261124120021_manager_import_zero_value_history.sql` | Pending zero-value import-history update |
| `20261124120022_stock_on_hand_view_least_privilege.sql` | Pending removal of unnecessary view privileges |
| `20261124120023_stock_damage_source_warehouse_costing.sql` | Pending warehouse-scoped damage-costing update |
| `20261125100001_manager_import_approval_preserve_unclassified_items.sql` | Pending final approval-RPC behavior update |

“Present and equivalent” above is supported by exact column-definition hashes and matching constraint/index/policy definitions for the named tables, plus function-body comparison where applicable. “Function body already present” means the body matches byte-for-byte after trimming, while the live function's `search_path` setting is still `public`; the replay version pins it to empty. All remaining business-logic updates require review and a controlled production rollout.

## Production data preflight (read-only)

A read-only aggregate check was run before considering any data-affecting rollout:

| Table | Rows | Additional finding |
|---|---:|---|
| `stock_layers` | 169 | All 169 have a warehouse; all 169 have `variant_id IS NULL` |
| `stock_movements` | 444 | All 444 have a warehouse; all 444 have `variant_id IS NULL` |
| `stock_consumptions` | 0 | No existing consumption rows |
| `stock_damage_events` | 0 | No existing damage events |
| `manager_import_staging` | 3,780 | 2,712 pending; 1,068 non-pending |
| `manager_import_postings` | 3,070 | Existing posting history must remain untouched |
| `manager_import_item_master` | 68 | 67 mapped to local items; 1 remains unmapped |
| `manager_import_account_maps` | 28 | Existing account mappings must remain untouched |

This confirms that optional-variant logic must preserve the 613 existing null-variant stock rows, and warehouse scoping must preserve the current warehouse assignment on every existing stock layer/movement. There are no existing damage or consumption rows to backfill. The one unmapped item-master row and 2,712 pending staging rows are explicit preservation cases for Manager approval; do not auto-create or post them during migration. The 3,070 existing posting rows and 28 account mappings must not be rewritten by the rollout. The live `items` table has 71 rows and every row currently has `item_type='product'`, so the new allowed-type check has no existing-value violations.
