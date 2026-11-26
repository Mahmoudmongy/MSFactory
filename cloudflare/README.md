# Cloudflare deployment for MSFactory

The active deployment target is **Cloudflare Workers Static Assets**. The application is built from the Supabase-backed PWA in legacy/ and copied to dist/app.

## Workers and account

- The MSFactory Cloudflare account ID has **not been verified**. The Cloudflare connection currently available in this session lists Garment Factory Workers only and does not show an MSFactory Worker. Do not use that account for MSFactory deployment.
- Configured Preview Worker name: msfactory-static-preview
- Configured Production Worker name: msfactory

These names are deployment targets from Wrangler configuration, not evidence that MSFactory has been deployed. The deployment workflows now require the GitHub repository variable `MSFACTORY_CLOUDFLARE_ACCOUNT_ID` and compare it with `wrangler whoami`; set it only after confirming the correct account in the Cloudflare dashboard.
- Preview config: wrangler.jsonc
- Production config: wrangler.production.jsonc

The old FastAPI/container runtime, including cloudflare/worker.js and Dockerfile-based assets, is not part of the current Static Assets deployment. Its source remains in the repository for tests and migration reference; do not treat Dockerfile, docker-compose, render.yaml or the old worker runtime as the active deployment path.

## Build and deploy

From the repository root:

1. npm run build
2. npm ci --prefix cloudflare
3. Deploy Preview with the GitHub Actions workflow or Wrangler using the Preview config.
4. Production is a separate manual workflow and requires the explicit YES confirmation.

## Release safety state — 26 November 2026

- Main is the only source-of-truth branch.
- preview/msfactory-mainline-2026-11-23 was 41 commits behind Main at the last comparison.
- legacy/api-config.js currently points to the Supabase testing project MSFactory-Testing (lwdoxnetioqtgmkloygp), not the production project MSFactory (wgdldjvmjrvpzqivauii).
- Do not deploy Production until the selected branch contains current Main and the built API config points to the verified production project.
- The audit branch audit/stability-performance-20261126 adds workflow guards for stale branches, the Preview/Production Supabase project split, and Cloudflare account verification. No Cloudflare account ID is hardcoded or currently confirmed for MSFactory. Set the GitHub repository variable MSFACTORY_CLOUDFLARE_ACCOUNT_ID only after verifying the account in the MSFactory Cloudflare dashboard; the workflow blocks deployment if the token resolves to a different account. These changes become active only after that PR is reviewed and merged.

No deployment was performed as part of the 26 November audit. See docs/PROJECT_GUIDE_AR.md and ../DEPLOY-AR.md for the current release checklist.
