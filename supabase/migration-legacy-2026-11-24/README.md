# Archived local migration set — 2026-11-24

These 48 SQL files were the pre-reconciliation active local migration directory.
They are preserved byte-for-byte for audit and rollback reference only. They are
not part of the active Supabase migration path.

The canonical active chain is now in `supabase/migrations/`: 36 exact recovered
remote migrations followed by 22 reconciled forward migrations. The original
remote SQL snapshot is also preserved in `supabase/migration-recovery/`, and
the staged forward set remains in `supabase/migration-reconciliation-candidate/`.
