# MSFactory release gate — 2026-11-25

## Current verified state

- Pull request: #12, head `fix/msfactory-final-ux-accounting-security-20261124`, commit `92cb65810019da4a5a52b9bc913a8ca164216577`.
- PR remains draft and GitHub reports `mergeable=false`.
- The last verified green CI run available during this review is run `45492254697` on commit `9364c94b84a9bd4ac68ed17a3a8de19f0597c229`. It passed its `test` job, but that commit is 36 commits behind the current PR head. No workflow run was returned for the current head SHA, so the current branch is not yet CI-verified.
- The PR branch is 83 commits ahead and 1 commit behind its selected base branch. Do not merge until the base divergence is resolved and GitHub reports the PR mergeable.
- The connected MSFactory Supabase project still records 36 applied migrations. The canonical branch chain is 59 files (36 recovered history + 23 forward deltas). Do not run blind `db push` or migration repair.
- The live catalog audit found 452 columns, 175 constraints, 145 indexes, 72 routines, 57 RLS policies and 38 triggers; the disposable replay manifest reports 481 columns, 185 constraints, 150 indexes, 73 routines, 60 policies and 38 triggers. The differences must be reconciled object-by-object.
- Live-only data compatibility remains material: 71 imported items retain legacy `item_type='product'`. The migration guard is designed to preserve those rows while preventing new assignments; no bulk reclassification is authorized.
- Confirmed pending forward behavior includes Manager contact-master decoding, runtime error logging, optional-variant manual stock movement, zero-value source-history preservation and least-privilege grants on `stock_on_hand`.
- Supabase Security Advisor still reports 51 authenticated-callable SECURITY DEFINER routines and leaked-password protection disabled. Do not mass-revoke RPC execution; review each routine's tenant/role checks and callers.
- Cloudflare account `b104119c82a95a362525a2c1467cf7e0` contains Workers `msfactory` and `msfactory-static-preview`. Preview has a deployed version; production was not changed during this review.

## Release gates still open

1. Run the complete CI pipeline against the exact current PR head.
2. Resolve the one-commit base divergence and mergeability without rewriting or discarding the migration recovery history.
3. Complete a full live-vs-replay schema and routine-definition reconciliation.
4. Prepare and apply only reviewed forward migrations in dependency order, with a verified backup/restore point and post-migration accounting/data checks.
5. Review the SECURITY DEFINER surface and enable leaked-password protection after confirming the Auth configuration path.
6. Complete real browser QA on desktop and mobile against the deployed preview, including authentication, company isolation, sales, purchases, returns, payments, inventory, production, reports and Manager import.
7. Promote the reviewed PR and deploy the production Worker only after every gate above passes.

## Safety boundary

This release-gate update is documentation only. It does not modify production Supabase schema/data/migration history, Auth, Storage, or either Cloudflare Worker. The PR must remain unmerged and production must remain unchanged until all gates pass.
