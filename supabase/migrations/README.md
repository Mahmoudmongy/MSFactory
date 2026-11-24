# Active Supabase migration chain

This directory contains the canonical 60-file migration chain for MSFactory:

- 36 exact SQL files recovered from the connected Supabase migration history.
- 24 forward migrations with unique 14-digit versions, including the documented
  prerequisite that reconstructs objects present in production but absent from
  the remote migration ledger.

The old 48-file local set is preserved under
`supabase/migration-legacy-2026-11-24/`. Forensic source snapshots remain under
`supabase/migration-recovery/` and `supabase/migration-reconciliation-candidate/`.

Do not run a production `db push` until the separate production migration plan
has been reviewed against the live migration ledger and schema. The disposable
PostgreSQL replay is covered by CI.
