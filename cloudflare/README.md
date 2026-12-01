# Cloudflare deployment — MSFactory

## Active deployment architecture

MSFactory is deployed as **Cloudflare Workers Static Assets**. The application source is the Supabase-backed PWA in `legacy/`, built to `dist/app/`.

- Production Worker: `msfactory`
- Production URL: https://msfactory.mahmoud-mongi86.workers.dev/app/
- Preview Worker: `msfactory-static-preview`
- Preview URL: https://msfactory-static-preview.mahmoud-mongi86.workers.dev/app/
- Verified Cloudflare account: `b104119c82a95a362525a2c1467cf7e0`
- Connected deployment account: `mahmoud.mongi86@outlook.com`

## Environment separation

| Environment | Supabase Project Ref | Wrangler config | Worker |
|---|---|---|---|
| Preview / Testing | `lwdoxnetioqtgmkloygp` | `wrangler.jsonc` | `msfactory-static-preview` |
| Production | `wgdldjvmjrvpzqivauii` | `wrangler.production.jsonc` | `msfactory` |

The build chooses the correct Supabase configuration through `MSFACTORY_ENV`. Never publish Preview configuration to Production.

## Verified Production deployment

Latest verified deployment at this documentation update:

- Deployment ID: `bab35b2d-7ebb-4237-84f0-6e5e8e082109`
- Worker version: **15**
- Traffic: **100%**
- Created: `2026-11-30T23:34:54Z`
- Main commit: `51fcec8e4131614400c6e197db9d5f0008463d88` (PR #38 Manager archive)

This verifies that the Manager archive feature in PR #38 was deployed. It does not imply that a later open PR has been deployed.

## Build and deploy

From the repository root:

1. `npm ci`
2. `npm run build`
3. For local Wrangler tooling: `npm ci --prefix cloudflare`
4. Preview deployment uses `.github/workflows/deploy-preview.yml`.
5. Production deployment uses `.github/workflows/deploy-production.yml` after successful Main CI and the workflow's account/project checks.

Production deployment must use the configured Cloudflare account and the Production Supabase project. Do not bypass the workflow's checks or manually upload Preview assets to Production.

## Retired runtime

The old FastAPI/Container deployment is not part of the current application runtime. Its deployment-only artifacts (`Dockerfile`, `.dockerignore`, `render.yaml`, `scripts/start.sh`, `app/seed.py`, `scripts/seed_demo.py`, and `cloudflare/worker.js`) have been removed from the active tree. The legacy Python source under `app/` and Alembic migrations remain only for Python tests and migration reference; they are not deployed by Workers.

## Cache and PWA release checklist

When changing frontend assets:

1. Update asset query versions in `legacy/index.html` where used.
2. Increment `factory-vNNN` in `legacy/sw.js` so installed clients activate the new cache.
3. Run the static build and frontend regression tests.
4. Verify the deployed Worker version and, when a browser session is available, confirm Service Worker activation and asset refresh on Desktop and Mobile.

The Service Worker caches static application assets only. It does not cache Supabase API responses or operational company data.
