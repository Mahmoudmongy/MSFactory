# MSFactory live-schema reconciliation — 2026-11-25

## Snapshot and safety boundary

- Supabase project: `wgdldjvmjrvpzqivauii` (`MSFactory`, secondary/non-Primary account), status `ACTIVE_HEALTHY`, PostgreSQL `17.12`, region `eu-west-1`.
- This document records the reconciliation snapshot. Seven forward migrations were already present in the remote ledger at the start of this phase. During reconciliation, the direct account-map SELECT revocation was applied as a permission-only change; no business rows were changed.
- No business rows, Auth users, Storage objects, or Production Worker deployment were changed by this audit.
- User confirmed that the current database contents are test data, not official business records. No bulk deletion/reset has been performed.

## Migration history

- Remote Supabase migration ledger: **64 applied records** (36 recovered history + 28 applied forward migrations).
- Canonical repository chain: **65 SQL migrations = 36 recovered migrations + 29 forward/reconciliation migrations**.
- The remote ledger now contains 64 applied records, including 28 forward migrations. Selected reconciled versions include:
  - `20261124235333` — `20261124120017_manager_contact_master_decode`
  - `20261124235338` — `20261124120018_items_item_type_integrity`
  - `20261124235415` — `20261124120019_runtime_error_log`
  - `20261124235532` — `20261124120022_stock_on_hand_view_least_privilege`
  - `20261124235539` — `20261125100001_revoke_unused_service_role_table_privileges`
  - `20261125001156` — `20261125100001_manager_import_approval_preserve_unclassified_items`
  - `20261125001502` — `20261125100002_manager_import_account_maps_read_rpc`
- The clean replay initially failed because the historical mapping-editor migration referenced `manager_import_account_maps` before that table was created. The prerequisite is now placed at `20261123150000_manager_import_posting_prerequisites.sql`, before `20261123163516_manager_import_account_mapping_editor.sql`. CI run `987` passed both migration replay paths and the full coverage suite on the latest pre-column-grant-fix PR head. CI run `988` validates the column-level grant fix. The new nine-function reconciliation migration and its replay assertions require a fresh CI run before applying to live.
- The table-level SELECT revoke was recorded at `20261125002656`; the residual seven column-level SELECT grants were removed by `20261125004359`. Post-apply checks confirm no direct table or column SELECT for `anon` or `authenticated`, while `service_role` retains SELECT.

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
| Table privileges | 386 |

The structural counts now align with the current replay target. The table-level direct SELECT grant was revoked at remote migration version `20261125002656`, but a fresh privilege audit found seven legacy column-level SELECT grants for `authenticated` that survived that table-level REVOKE. A follow-up migration `20261125004359_revoke_manager_import_account_maps_column_select` explicitly revokes the column-level grants as well. Post-apply verification confirms `has_table_privilege(anon, ... SELECT)=false`, `has_table_privilege(authenticated, ... SELECT)=false`, and `has_table_privilege(service_role, ... SELECT)=true`; no direct anon/authenticated table or column SELECT grants remain. The live table-privilege count remains aligned with the replay target at 386.

Security snapshot:

- 54 public `SECURITY DEFINER` routines.
- 53 executable by `authenticated`; zero executable by `anon`.
- All 54 have a fixed `search_path` setting.
- The account-map read RPC exists, uses an empty `search_path`, and the current frontend calls it rather than selecting the mapping table directly.
- The live definitions of nine RPCs still differed from the clean replay: `update_item`, `factory_load_bootstrap`, `archive_manager_import_copy`, `allocate_manager_import_payments`, `import_manager_transactions`, `reconcile_manager_import_stock`, `value_manager_import_stock`, `record_manual_stock_movement`, and `record_inventory_damage`. A new function/ACL-only migration `20261125005000_reconcile_live_rpc_definitions.sql` now carries their canonical definitions and least-privilege execute grants; it is pending CI and live application at this snapshot.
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

The item-master migration previously included a hardcoded seed for `company_id=1`, `job_id=5` (67 imported catalog rows and two unit-of-measure rows). That seed has been removed from the active and legacy working-tree migration copies; the migration now creates only the staging schema. The live database still contains 68 test item-master rows from the earlier import. A safe clean-start plan is to preserve the single Auth user, its profile, the company row, and its active membership; clear test business/import/ledger/inventory rows and the two test Storage objects; then run the verified company bootstrap to recreate the default chart, warehouse, and settings. This reset is intentionally not executed until the owner confirms that the login and company identity should be retained.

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
- CI run `984` exposed the prerequisite ordering issue; CI run `985` exposed stale test references to renamed migrations; CI run `987` passed the full suite, both migration replay paths, and coverage. A new CI run is required for the column-level privilege correction.
- Desktop/mobile browser QA is not complete. The Desktop Commander device is connected, but the Browser connector still reports that its originating browser context is unavailable; no authenticated end-to-end browser tests are claimed.

## Release gates

1. Pass a fresh CI run on the latest PR head, including both migration replay paths and coverage.
2. Apply the verified nine-function reconciliation migration, then compare all nine live function hashes and grants against the replay.
3. Confirm the remote migration ledger and active repository chain remain byte-for-byte aligned.
4. Verify Auth leaked-password protection.
5. Complete desktop/mobile authenticated QA for login, company isolation, Manager import, sales, purchases, returns, payments, stock, production, and reports.
6. Complete GitHub Support historical-data purge and verify the rewritten branches/PR refs.
7. Only then mark PR #12 ready, merge it, and deploy Production.