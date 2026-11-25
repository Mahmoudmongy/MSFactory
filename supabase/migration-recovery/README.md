# Supabase migration recovery snapshot

This directory contains an exact recovery copy of the 36 SQL statements recorded in the connected MSFactory Supabase project's `supabase_migrations.schema_migrations` table on 2026-11-24.

## Important safety boundary

- These files are a **forensic recovery snapshot**, not the active Supabase CLI migration directory.
- Do not move them into `supabase/migrations/`, run them, or use `supabase db push` based only on this snapshot.
- The active local migration set has not been renamed or deleted.
- The remote history and the current live schema have drifted. A later reconciliation step must compare object definitions and dependencies, split newer local changes into safe forward migrations, and validate the complete chain on a disposable PostgreSQL database.
- No SQL was written to the live database as part of this recovery.

File naming is `<exact-remote-version>_<exact-remote-name>.sql`. The SQL body is copied from the `statements` column for that exact remote version.
