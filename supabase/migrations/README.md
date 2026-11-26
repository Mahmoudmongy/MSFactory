# Active Supabase migration directory

This directory contains **73 SQL migration files** in the repository snapshot reviewed on 26 November 2026.

## Important distinction: local files versus remote migration ledgers

The presence of a SQL file in this directory does not mean that it has been applied to a Supabase project.

At the time of review:

| Environment | Project Ref | Applied migration count |
|---|---|---:|
| MSFactory production | wgdldjvmjrvpzqivauii | 66 |
| MSFactory-Testing | lwdoxnetioqtgmkloygp | 70 |
| Repository | supabase/migrations | 73 files |

The histories differ, and some effects exist in the live schema even when their migration ledger entry is absent. Other missing migrations represent real functional or security gaps. See [the live Supabase reconciliation report](../../docs/SUPABASE-LIVE-RECONCILIATION-2026-11-26.md) before changing either project.

Confirmed high-impact gaps:
- `20261125233000_backend_screen_permissions.sql` is absent from both ledgers; its function and screen RLS policies are also absent from both live schemas.
- `20261125080000_fix_balance_sheet_current_earnings.sql` is absent from Production; the live Production balance-sheet function still has the incorrect expense-sign calculation. Testing has the corrected function.
- `202611240004_stock_value_by_warehouse.sql` is not reflected in either live `stock_on_hand` view; both still use item-wide value allocation.
- `20261125150000_runtime_error_least_privilege.sql` is absent from Production; authenticated still has direct INSERT and UPDATE privileges on `runtime_errors` there.
- `20261125003000_secure_manager_import_search_path.sql` is absent from both ledgers, but its empty-search-path effect is already present in all six targeted live functions.
- Testing has a remote-only `invoice_reference` migration from the still-open PR #16. It adds an `invoices.reference` column and changes invoice/return RPCs; the column exists in Testing but not Production or Main. No prior user request for this field was found, so it remains an unapproved test-only divergence and is not included in this audit branch.

## Recovery and archive folders

- supabase/migration-recovery/: forensic copies of remote migration statements.
- supabase/migration-legacy-2026-11-24/: preserved earlier local migration set.
- supabase/migration-reconciliation-candidate/: candidate material for reconciliation.

These are historical/recovery materials, not additional active migration directories. Do not copy them into supabase/migrations or apply them directly.

## Safety requirements

- Do not run supabase db push against production based only on local file order.
- Compare the remote migration ledger and live schema with the local chain.
- Review dependencies, policies, functions, grants and data impact.
- Replay the full chain on disposable PostgreSQL and run tenant/RLS tests.
- Apply migrations only after explicit approval for the target project.

The CI PostgreSQL replay validates the repository migration chain in a disposable database; it does not update either remote Supabase project.
