# MSFactory live-schema reconciliation — 2026-11-25

## Snapshot and safety boundary

- Supabase project: `wgdldjvmjrvpzqivauii` (`MSFactory`, secondary/non-Primary account), status `ACTIVE_HEALTHY`, PostgreSQL `17.12`, region `eu-west-1`.
- This document records a read-only audit snapshot. The seven migrations listed below were already present in the remote migration ledger when inspected; this audit did not execute them.
- No business rows, Auth users, Storage objects, or Production Worker deployment were changed by this audit.
- User confirmed that the current database contents are test data, not official business records. No bulk deletion/reset has been performed.

## Migration history

- Remote Supabase migration ledger: **43 applied records**.
- Canonical repository chain: **63 SQL migrations = 36 recovered migrations + 27 forward/reconciliation migrations**.
- The seven forward migrations already recorded remotely are:
  - `20261124235333` — `20261124120017_manager_contact_master_decode`
  - `20261124235338` — `20261124120018_items_item_type_integrity`
  - `20261124235415` — `20261124120019_runtime_error_log`
  - `20261124235532` — `20261124120022_stock_on_hand_view_least_privilege`
  - `20261124235539` — `20261125100001_revoke_unused_service_role_table_privileges`
  - `20261125001156` — `20261125100001_manager_import_approval_preserve_unclassified_items`
  - `20261125001502` — `20261125100002_manager_import_account_maps_read_rpc`
- The clean replay previously failed because the historical mapping-editor migration references `manager_import_account_maps` before that table was created. The prerequisite migration has now been placed at `20261123150000_manager_import_posting_prerequisites.sql`, before `20261123163516_manager_import_account_mapping_editor.sql`. This ordering fix is awaiting a fresh CI replay.
- `20261125002020_revoke_manager_import_account_maps_direct_select.sql` is in the repository but is not yet recorded in the live ledger. The frontend has already switched to `get_manager_import_account_maps()`; the remaining direct `authenticated SELECT` grant is therefore ready to be revoked after CI confirms the migration chain.

## Live schema parity

Current live catalog counts:

| Object | Live count |
|---|---:|
| Columns | 481 |
| Constraints | 185 |
| Indexes | 150 |
| Views | 1 |
| Functions/procedures | 75 |
| RLS policies (including Storage objects) | 60 |
| Triggers | 39 |
| Sequences | 41 |
| Routine privileges | 147 |
| Table privileges | 387 |

The structural counts now align with the current replay target. The remaining table-grant difference is one extra `SELECT` grant for `authenticated` on `public.manager_import_account_maps`; `service_role SELECT` is retained intentionally. Applying the pending direct-select-revocation migration should remove this single extra grant.

Security snapshot:

- 54 public `SECURITY DEFINER` routines.
- 53 executable by `authenticated`; zero executable by `anon`.
- All 54 have a fixed `search_path` setting.
- The account-map read RPC exists, uses an empty `search_path`, and the current frontend calls it rather than selecting the mapping table directly.
- The nine remaining function bodies requiring forward reconciliation are `update_item`, `factory_load_bootstrap`, `archive_manager_import_copy`, `allocate_manager_import_payments`, `import_manager_transactions`, `reconcile_manager_import_stock`, `value_manager_import_stock`, `record_manual_stock_movement`, and `record_inventory_damage`. Their tested forward definitions are present in the migration chain but have not all been applied to the live database.
- Supabase leaked-password protection was previously found disabled and still requires verification/enabling in Auth settings.

## Test-data inventory

Exact counts from the live database:

| Data | Rows |
|---|---:|
| Auth users | 1 |
| Companies | 1 |
| Profiles | 1 |
| Memberships | 1 |
| Contacts | 37 |
| Items | 71 |
| Invoices | 256 |
| Payments | 561 |
| Journal entries | 964 |
| Journal lines | 2,663 |
| Manager import staging | 3,780 |
| Manager import postings | 3,070 |
| Manager import account maps | 28 |
| Manager import item master | 68 |
| Stock movements | 444 |
| Stock layers | 169 |
| Stock consumptions | 0 |
| Stock damage events | 0 |
| Storage objects | 2 |

A safe clean-start plan is to preserve the single Auth user, its profile, the company row, and its active membership; clear the test business/import/ledger/inventory rows and the two test Storage objects; then run the verified company bootstrap to recreate the default chart, warehouse, and settings. This reset is intentionally not executed until the owner confirms that the login and company identity should be retained.

## Git history privacy cleanup

The current working tree and active migration copies are sanitized, and CI blocks Egyptian mobile-number patterns in public SQL migrations. Historical Git objects still contain contact-data commits.

- Confirmed sensitive-history commit: `527612389e3d5279ca87fdc175be585a008b61e9` (`feat(import): enrich Manager customers and suppliers with contact details`).
- Related historical edit: `fcca6f1bc04a909d85ac5602e1c6468b52dc17e9`.
- Additional historical objects found by the scan but not reachable from current remote branch/PR refs: `ac73c48b9a2593c57736c6137e94613106b62a1a` and `953a10a5ebd2ab00d43fc72950f1ffb5c330977c`.
- The first two commits remain reachable from five remote branches: `audit/erp-full-review-2026-11-24`, `fix/full-audit-2026-11-24`, `fix/msfactory-final-ux-accounting-security-20261124`, `openhands/full-review-fixes-2026-11-23`, and `preview/msfactory-mainline-2026-11-23`.
- They are also reachable through PR refs #10 (merged), #11 (open), and #12 (open).

Required cleanup: create a full mirror backup; identify and remove/replace the data-bearing historical blobs with `git filter-repo`; force-push all affected branches with coordinated PR updates; then open a GitHub Support request to purge cached pull-request refs and sensitive commit views. Rewriting history is not performed in this audit because it changes commit IDs for several branches and PRs. The unreachable historical objects should also be included in the Support request for cache/object cleanup.

## Deployment and QA

- Isolated Preview Worker: version `511`.
- Production Worker: version `5`; unchanged.
- No Production deployment has been performed.
- CI run `984` failed at the clean migration replay because the prerequisite table migration sorted after the historical mapping-editor migration. Commit `9c219607fa7c1c1f85792674be58d0f92d896e9c` moves the prerequisite earlier. CI run `985` then passed both migration replay paths and reached 87.72% coverage, with 513 tests passing; six tests failed only because they still referenced the old migration filenames. This commit updates those test paths; a fresh full CI run is required.
- Desktop/mobile browser QA is not complete. The Desktop Commander device is connected, but the Browser connector still reports that its originating browser context is unavailable; no authenticated end-to-end browser tests are claimed.

## Release gates

1. Pass a fresh CI run on the latest PR head, including both migration replay paths and coverage.
2. Apply the pending direct table-grant revocation and the remaining verified function migrations in dependency order; reconcile the remote migration ledger to the 63-file chain.
3. Verify Auth leaked-password protection.
4. Complete desktop/mobile authenticated QA for login, company isolation, Manager import, sales, purchases, returns, payments, stock, production, and reports.
5. Complete GitHub Support historical-data purge and verify the rewritten branches/PR refs.
6. Only then mark PR #12 ready, merge it, and deploy Production.