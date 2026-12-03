# Cloudflare deployment — MSFactory

## Active deployment architecture

MSFactory is deployed as **Cloudflare Workers Static Assets**. The application source is the Supabase-backed PWA in `legacy/`, built to `dist/app/`.

- Production Worker: `msfactory`
- Production URL: https://msfactory.mahmoud-mongi86.workers.dev/app/
- Preview Worker: `msfactory-static-preview`
- Preview URL: https://msfactory-static-preview.mahmoud-mongi86.workers.dev/app/

These are the only two persistent deployment Workers. Feature branches and Pull Requests receive isolated Cloudflare Workers Preview environments under `msfactory-static-preview`; they do not create additional persistent Workers. The obsolete `msfactory-pr16-preview` Worker is not part of the deployment architecture.
- Verified Cloudflare account: `b104119c82a95a362525a2c1467cf7e0`
- Connected deployment account: `mahmoud.mongi86@outlook.com`

## Worker deployment targets and shared database

| Environment | Supabase Project Ref | Wrangler config | Worker |
|---|---|---|---|
| Preview | `wgdldjvmjrvpzqivauii` | `wrangler.jsonc` | `msfactory-static-preview` |
| Production | `wgdldjvmjrvpzqivauii` | `wrangler.production.jsonc` | `msfactory` |

The build chooses the correct Supabase configuration through `MSFACTORY_ENV`; both browser configurations point to the same Production Supabase project and publishable key. Preview and Production remain separate Workers, not separate data environments. Preview can create, update, and delete Production records according to the authenticated user's RLS policies. Never put a service-role or secret key in either browser bundle.

## Deployment paths

| Path | Git ref / trigger | Workflow | Target |
|---|---|---|---|
| Preview | Successful CI on the current `preview` SHA after a push | `.github/workflows/ci.yml` then `.github/workflows/deploy-preview.yml` (`workflow_run`) | Production migrations then `msfactory-static-preview` + Production Supabase |
| Production | Successful CI workflow run caused by a push to `main` only | `.github/workflows/deploy-production.yml` | `msfactory` + Production Supabase |\n| Branch / PR Preview | Successful CI for internal feature branches and Pull Requests | CI job `deploy-branch-preview` using `wrangler preview` | Isolated Preview under `msfactory-static-preview`; no migrations |

There is no manual production deployment. Promote a tested change by merging it to `main`; successful Main CI then triggers Production. Feature branches and Pull Requests use isolated Workers Preview environments only after CI passes; they never deploy to the Production Worker and never apply database migrations. The dedicated `preview` branch remains the shared main Preview deployment and its existing workflow verifies the Production project URL and publishable key before deployment.

## Verified Production deployment

Latest verified application-code deployment before the documentation-only PR #48:

- Deployment ID: `6dc21f85-12bd-4c9b-a2d9-7be9566567f0`
- Worker version: **22**
- Traffic: **100%**
- Created: `2026-12-01T09:36:15Z`
- Main commit: `c3d9226910287d6fcdd795c4e52e5bf7d9e2492d`
- GitHub Actions: [Deploy MSFactory Production run 46618068762](https://github.com/Mahmoudmongy/MSFactory/actions/runs/46618068762) — success.

The deployment follows successful Main CI and validates that the build targets the Production Supabase project and the approved Cloudflare account. The most recent Manager archive workflow also completed successfully on this Main SHA and skipped re-import because the verified archive was already complete. A documentation-only merge may create a newer Worker version with the same application bundle; this section records the verified application-code baseline, not a claim that documentation changes alter runtime code.

## Build and deploy

From the repository root:

1. `npm ci`
2. `npm run build`
3. For local Wrangler tooling: `npm ci --prefix cloudflare`
4. Merge tested changes into the dedicated `preview` branch to deploy Preview.
5. Merge the verified change into `main`; successful Main CI automatically deploys Production.

Both deployments must use the configured Cloudflare account and the same verified Production Supabase project. Do not bypass workflow checks or manually upload assets. Do not create additional Workers for feature branches or PR previews.

## Retired runtime

The old FastAPI/Container deployment is not part of the current application runtime. Its deployment-only artifacts (`Dockerfile`, `.dockerignore`, `render.yaml`, `scripts/start.sh`, `app/seed.py`, `scripts/seed_demo.py`, and `cloudflare/worker.js`) have been removed from the active tree. The legacy Python source under `app/` and Alembic migrations remain only for Python tests and migration reference; they are not deployed by Workers.

## Cache and PWA release checklist

When changing frontend assets:

1. Update asset query versions in `legacy/index.html` where used.
2. Increment `factory-vNNN` in `legacy/sw.js` so installed clients activate the new cache.
3. Run the static build and frontend regression tests.
4. Verify the deployed Worker version and, when a browser session is available, confirm Service Worker activation and asset refresh on Desktop and Mobile.

The Service Worker caches static application assets only. It does not cache Supabase API responses or operational company data.
