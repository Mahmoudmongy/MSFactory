# Active Supabase migration directory

This directory contains **73 SQL migration files** in the repository snapshot reviewed on 26 November 2026.

## Important distinction: local files versus remote migration ledgers

The presence of a SQL file in this directory does not mean that it has been applied to a Supabase project.

At the time of review:

| Environment | Project Ref | Applied migration count |
|---|---|---:|
| MSFactory production | wgdldjvmjrvpzqivauii | 66 |
| MSFactory-Testing | lwdoxnetioqtgmkloygp | 69 |
| Repository | supabase/migrations | 73 files |

The histories differ. In particular, migration 20261125233000_backend_screen_permissions.sql is present in Main but is not present in either remote migration ledger at the time of review.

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
