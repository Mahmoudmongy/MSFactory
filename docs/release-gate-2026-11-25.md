# MSFactory release gate — 2026-11-25

> **لقطة تاريخية مؤرخة.** هذه الوثيقة تحفظ نتيجة الفحص في تاريخها ولا تمثل حالة الفروع أو إعدادات النشر أو سجلات Supabase الحالية. راجع [دليل المشروع الحالي](PROJECT_GUIDE_AR.md) و[تقرير الأداء](UI-PERFORMANCE-AUDIT-2026-11-26.md) قبل اتخاذ أي قرار تنفيذي.


## Verified state at this revision

- Repository: `Mahmoudmongy/MSFactory`.
- Pull request: [#12](https://github.com/Mahmoudmongy/MSFactory/pull/12), base `preview/msfactory-mainline-2026-11-23`.
- PR head before this documentation/guard update: `f9219e038222db2df928f5fc9a341cf4ea89c415`; the PR was Draft, open, mergeable, and GitHub reported a clean merge state. Comparison against its base: 89 commits ahead, 0 behind.
- CI run **1012** on that head completed successfully. The `test` job passed, including frontend checks, Worker configuration validation, Manager import regression tests, Deno type-check, lint, both disposable PostgreSQL migration replays, schema-manifest export, and coverage.
- A follow-up safety change now restricts manual production dispatch to the reviewed preview branch. That change must itself pass CI before it is considered validated.
- Live Supabase project: `wgdldjvmjrvpzqivauii`, organization plan **Free**, PostgreSQL 17.12, status `ACTIVE_HEALTHY`.
- Live migration ledger: **66 applied versions**. Active repository migration chain: **66 SQL files**, with every remote version represented exactly once and no missing or extra version. The chain is also replayed on disposable PostgreSQL in CI.
- Latest active live migration: `20261125010725_optional_variant_inventory_damage`. The live `stock_damage_events.variant_id` column is nullable.
- Current live catalog counts match the latest replayed-schema manifest: 481 columns, 185 constraints, 150 indexes, 1 view, 75 functions/procedures, 60 RLS policies, 39 triggers, 41 sequences, 386 table grants, 2,856 column grants, and 147 routine grants.
- Nine critical RPC definitions were independently re-hashed against the latest replay manifest: **9/9 exact matches**. All nine have the expected security mode, fixed search path, and execute grants.
- Public SECURITY DEFINER surface: 54 routines total; 53 callable by `authenticated`, none callable by `anon`; all 54 have fixed search paths. A static scan found common identity/tenant/permission guard markers in all 53 authenticated-callable routines. The one non-API trigger routine is `handle_new_auth_user`.
- Five RLS-enabled internal tables have no policies, but also have no direct `anon` or `authenticated` table grants. The Manager account-map table has no direct table/column SELECT for API roles; reads use the owner/admin-guarded `get_manager_import_account_maps()` RPC.
- Supabase Security Advisor still reports the expected warning for authenticated-callable SECURITY DEFINER RPCs. Do not mass-revoke their execution: they are the application's guarded write/API surface. Advisor also reports non-blocking policy-performance and index recommendations; review those individually rather than deleting unused indexes before real workload data exists.
- Supabase leaked-password protection is unavailable on the current Free plan; enabling it requires a Pro-tier upgrade.
- Cloudflare account `b104119c82a95a362525a2c1467cf7e0`: isolated Preview Worker `msfactory-static-preview` is on version **593**; Production Worker `msfactory` remains on version **5**. No production deployment was performed during this work.
- Preview auth-page smoke test on version 593 previously passed: HTTP 200, Arabic RTL, no horizontal overflow at desktop 1365×900 or mobile 390×844, and no console errors or failed requests.
- Full authenticated business-flow QA is **not complete**. A valid approved test login/session is not currently available for end-to-end verification of company isolation, Manager import, sales, purchases, returns, payments, inventory, production, and reports.

## Remaining release gates

1. Validate the latest production-dispatch branch guard and all changes with a fresh green CI run on the exact latest PR head.
2. Complete authenticated desktop/mobile business-flow QA using an approved temporary test login/session. Do not invent credentials or alter the owner's login.
3. If a clean test workspace is desired, first create and verify an off-platform logical database dump and a separate backup of the two objects in private bucket `manager-import-source`. Then obtain explicit approval before deleting the test company/workspace. Preserve the existing Auth user and profile; recreate the company through the application's normal onboarding RPC. The detailed row inventory and safe procedure are in `docs/test-data-cleanup-plan-2026-11-25.md`.
4. Obtain explicit approval for coordinated Git history rewriting/force-pushing and GitHub Support cache/ref purging. A full Git bundle backup exists; historical sensitive data remains in older Git objects/PR refs. This is separate from database cleanup.
5. Decide whether the Pro-tier leaked-password protection requirement justifies upgrading the Supabase organization.
6. Only after the gates above are satisfied, mark PR #12 ready and merge it into the preview branch. Then manually dispatch the Production workflow with `preview/msfactory-mainline-2026-11-23` selected. The workflow now rejects manual dispatch from any other branch and checks the exact Cloudflare account before deployment.

## Production safety boundary

- No database rows, Auth users, Storage objects, or production schema/migration history were deleted or reset.
- No production Worker code was deployed by this review.
- Do not merge the 449-commit preview history into `main` as a shortcut. The supported promotion route is the reviewed PR into the preview branch followed by the guarded manual Production workflow.
- Do not treat a green CI run or anonymous preview smoke test as a substitute for authenticated business-flow acceptance.

