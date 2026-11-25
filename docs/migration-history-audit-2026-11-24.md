# MSFactory migration-history audit — 2026-11-24

> **لقطة تاريخية مؤرخة.** هذه الوثيقة تحفظ نتيجة الفحص في تاريخها ولا تمثل حالة الفروع أو إعدادات النشر أو سجلات Supabase الحالية. راجع [دليل المشروع الحالي](PROJECT_GUIDE_AR.md) و[تقرير الأداء](UI-PERFORMANCE-AUDIT-2026-11-26.md) قبل اتخاذ أي قرار تنفيذي.


## Scope and safety

Read-only inspection of the Supabase project named **MSFactory** in the secondary Supabase connection (the connection labeled `outlook`), project ref `wgdldjvmjrvpzqivauii`.

No SQL was written to the database. No migration was applied, reverted, repaired, renamed, or deleted. No production data was changed.

## Counts and filename integrity

- Remote `supabase_migrations.schema_migrations`: **36** applied records.
- Repository `supabase/migrations`: **48** SQL files.
- Every local file has a distinct SHA-256 digest: **no byte-identical duplicate SQL files** were found.
- Local migration filenames use **12-digit** version prefixes, while remote history uses **14-digit** versions. Supabase CLI compares migration timestamps (not names), so this is a real history mismatch, not just a cosmetic naming difference.

### Colliding local version prefixes

| Prefix | Files sharing it |
|---|---:|
| `202611230006` | 2 |
| `202611230007` | 3 |
| `202611230008` | 2 |

The files in each group contain different SQL and have different SHA-256 digests. Deleting one based only on the repeated prefix would discard a distinct schema change.

## Remote history versus local SQL

The remote history table stores the SQL statements for each applied migration. Comparing those statements with the local files shows that the repository is not a clean mirror of the applied history:

- Some applied remote migrations have exact local counterparts.
- At least **three** applied remote migrations do not have an exact local file:
  - `username_login_service_role_read` (remote version `20261122165950`)
  - `manager_import_approval_safe_master_data` (remote version `20261123110249`)
  - `manager_import_approval_role_guard` (remote version `20261123110320`)
- Four other applied entries have a same-purpose local candidate whose SQL differs from the statement stored in the remote history:
  - `factory_load_bootstrap`
  - `profiles_username_auth`
  - `manager_file_staging_and_mapping`
  - `guard_manager_import_archive`
- Additional differences were found in local versions of stock-damage, item-maintenance, and manual-stock-movement migrations.

This means that simply deleting the 12-file difference, or merely renaming the colliding files, would not repair the history.

## Live database object checks

The live schema already contains objects from several local migrations that do not appear as separate entries in the 36-row remote migration ledger, including:

- `manager_import_account_maps`, `manager_import_postings`
- `manager_import_item_master`
- `import_manager_transactions`, `manager_import_amount`
- `reconcile_manager_import_stock`, `value_manager_import_stock`
- `allocate_manager_import_payments`, `save_manager_import_account_maps`

The live schema does **not** currently contain:

- `manager_import_contact_master`
- `runtime_errors` / `log_runtime_error`

The `stock_on_hand` view exists, but its current grants still include unnecessary `REFERENCES`, `TRIGGER`, and `TRUNCATE` privileges for `anon` and `authenticated`. The least-privilege migration `202611240004_stock_on_hand_view_least_privilege.sql` therefore must not be deleted.

The live function definitions also contain newer logic than the corresponding SQL recorded in migration history: both inventory-damage and manual-stock-movement functions include source-warehouse filtering, and the archive function includes financial/valuation reconciliation gates. This is direct evidence of schema/history drift.

## Decision: no migration files deleted

**No file was safe to delete.** The repeated prefixes are collisions between distinct migrations, not duplicate SQL. Some files are already reflected in the live schema but missing from migration history; others describe schema objects that are not yet present. Historical migrations are also needed to reproduce the database from an empty environment.

## Safe reconciliation plan

1. Restore the exact SQL for all 36 remote applied records from `supabase_migrations.schema_migrations.statements`, using their exact 14-digit remote versions.
2. Preserve each local schema change that is not in those 36 records; compare it against the live schema and split any newer changes into separate, uniquely versioned migrations.
3. Identify which local migrations are already reflected in the live schema and which are genuinely pending. Do not re-run already-applied non-idempotent DDL.
4. Validate the reconstructed chain against a disposable PostgreSQL database and confirm the local/remote migration list is aligned.
5. Only after that review, perform any required migration-history repair. Do not run `supabase db push` against the live project until the comparison is clean.

## Evidence boundary

This audit is read-only. It does not claim that the full migration chain has been reconstructed or that production is ready for `db push`.