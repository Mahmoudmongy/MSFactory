# MSFactory live-schema reconciliation — 2026-11-25

> **لقطة تاريخية مؤرخة.** هذه الوثيقة تحفظ نتيجة الفحص في تاريخها ولا تمثل حالة الفروع أو إعدادات النشر أو سجلات Supabase الحالية. راجع [دليل المشروع الحالي](PROJECT_GUIDE_AR.md) و[تقرير الأداء](UI-PERFORMANCE-AUDIT-2026-11-26.md) قبل اتخاذ أي قرار تنفيذي.


## Snapshot and safety boundary

- Supabase project: `wgdldjvmjrvpzqivauii` (`MSFactory`, secondary/non-Primary account), status `ACTIVE_HEALTHY`, PostgreSQL `17.12`, region `eu-west-1`.
- Cloudflare deployment target: account `b104119c82a95a362525a2c1467cf7e0`, accessed through the connected Cloudflare account integration.
- The owner confirmed that current database contents are test data, not official business records.
- No business rows, Auth users, Storage objects, or Production Worker deployment have been deleted or changed by the cleanup audit. The test-data reset remains a separately gated operation.

## Migration history and schema parity

- Live Supabase migration ledger: **66 applied versions**.
- Canonical repository chain: **66 SQL migrations = 36 recovered history + 30 forward/reconciliation migrations**.
- The latest remote migration, `20261125010725_optional_variant_inventory_damage.sql`, is present in both the active and reconciliation-candidate chains. The live ledger and active chain now have matching counts and version coverage.
- The historical mapping-editor prerequisite is ordered before the mapping-editor migration, so both clean replay paths succeed.
- The direct account-map SELECT grant was revoked at `20261125002656`; the residual seven column-level SELECT grants were removed at `20261125004359`. Current checks show no direct table or column SELECT for `anon` or `authenticated`; `service_role` retains SELECT.
- The inventory-damage migration made `stock_damage_events.variant_id` nullable. The live column now reports `is_nullable=YES`, allowing write-offs for items without colour/size variants.
- The nine critical RPC definitions were compared by MD5 of `pg_get_functiondef` against the replayed-schema manifest. **All 9/9 match**: `update_item`, `factory_load_bootstrap`, `archive_manager_import_copy`, `allocate_manager_import_payments`, `import_manager_transactions`, `reconcile_manager_import_stock`, `value_manager_import_stock`, `record_manual_stock_movement`, and `record_inventory_damage`.

Current live catalog counts match the replayed-schema manifest:

| Object | Count |
| --- | ---: |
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
| Column privileges | 2,856 |

## Security snapshot

- 54 public `SECURITY DEFINER` routines; 53 are executable by `authenticated`, zero by `anon`.
- All 54 have a fixed `search_path`. A static guard scan found identity/tenant/permission guard markers in all 53 authenticated-executable routines; the only routine without such markers is `handle_new_auth_user`, a trigger function not API-executable.
- The nine critical RPCs have the expected security mode and execute grants; all nine definition hashes match the replay manifest.
- `manager_import_account_maps` is read through the guarded RPC; direct reads by `anon` and `authenticated` are denied.
- Five RLS-enabled tables have no policies, but they also have no API-role table grants; no direct `anon`/`authenticated` path was found for those tables.
- Supabase organization plan is **Free**. Leaked-password protection is a Pro-tier Auth feature, so it cannot be enabled on the current plan; this is a plan limitation, not an unaddressed database grant.
- The project is on the Free plan, so do not rely on automatic daily backups or PITR before a reset. A manual logical export and a separate Storage backup are required.

## Test-data inventory and cleanup plan

The owner confirmed all current business records are test data. Current identity counts are one Auth user, one profile, one company, and one active owner membership. The private `manager-import-source` bucket contains two objects; `employee-documents` is empty.

The full table-by-table row inventory, Storage handling, and reset procedure are documented in `docs/test-data-cleanup-plan-2026-11-25.md`.

Recommended clean start:
1. Create and verify an off-platform `supabase db dump` before deleting anything; export the two Storage objects separately if they may be needed.
2. Preserve the existing `auth.users` row and its `public.profiles` row.
3. Clear the test company, membership, and business data in one guarded transaction; do not touch Auth users, the profile, schema, or migration ledger.
4. Remove the two private Storage objects through the Storage API/Dashboard, not direct SQL against `storage.objects`.
5. Sign in with the same Auth user and create a fresh company through the application's onboarding flow. The supported `create_company` RPC seeds the standard chart of accounts, company settings, warehouses, units, tax codes, and document sequences.
6. Verify the new owner membership, defaults, empty transaction/import tables, and absence of orphan rows.

**No destructive database reset has been run.** The owner has confirmed the data is test-only, but explicit approval to delete the test company and recreate it is still required.

## Git history privacy cleanup

The current working tree and active migration copies are sanitized, and CI blocks Egyptian mobile-number patterns in public SQL migrations. Historical Git objects still contain contact data.

- Confirmed sensitive-history commit: `527612389e3d5279ca87fdc175be585a008b61e9`.
- Related historical edit: `fcca6f1bc04a909d85ac5602e1c6468b52dc17e9`.
- Additional unreachable objects: `ac73c48b9a2593c57736c6137e94613106b62a1a` and `953a10a5ebd2ab00d43fc72950f1ffb5c330977c`.
- The first two remain reachable from five branches and PR refs #10 (merged), #11, and #12.
- A full local Git bundle backup has been created.

A complete purge requires rewriting the affected branches/refs, force-pushing coordinated PR updates, and asking GitHub Support to purge cached PR views and historical objects. This has **not** been done because it changes commit IDs across multiple branches and PRs; explicit owner approval is required.

## Deployment and QA

- Isolated Preview Worker: **version 593** (latest verified active deployment at this review).
- Production Worker: **version 5**, unchanged.
- Headless preview smoke test on `/app/auth`: HTTP 200, Arabic RTL, no horizontal overflow at desktop `1365×900` or mobile `390×844`, no console errors or failed network requests. The missing auth-page favicon was fixed using the existing app icon.
- Authenticated business-flow QA (company isolation, Manager import, sales, purchases, returns, payments, inventory, production, and reports) is still outstanding because no temporary test login/session is available. The Browser connector cannot attach to the originating browser context; no authenticated E2E completion is claimed.
- No Production Worker deployment has been performed.

The Production workflow supports `workflow_dispatch` and checks the correct Cloudflare account. The current `main` branch is 2 commits ahead and 449 commits behind the preview branch; do not merge the entire preview branch into `main`. After PR #12 is accepted and all release gates pass, dispatch the Production workflow with `preview/msfactory-mainline-2026-11-23` selected as the run ref.

## Release gates

1. The latest PR CI must finish green, including coverage and both migration replay paths.
2. Complete authenticated desktop/mobile QA with an approved test login/session.
3. Obtain explicit approval for the test-data reset, then create a manual database dump and separate Storage backup before executing it.
4. Obtain explicit approval for Git history rewrite/force-push and complete the GitHub Support purge.
5. If leaked-password protection is required, upgrade the Supabase organization to Pro and enable it in Auth settings.
6. Only after these gates pass, mark PR #12 ready and merge it into the preview branch; then dispatch the Production workflow from the preview branch. Do not merge the full preview history into `main`.

The PR remains Draft; Production has not been changed.
