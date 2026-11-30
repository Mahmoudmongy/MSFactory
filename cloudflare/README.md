# Cloudflare deployment for MSFactory

The active deployment target is **Cloudflare Workers Static Assets**. The application is built from the Supabase-backed PWA in legacy/ and copied to dist/app.

## Workers and account

- Verified account: b104119c82a95a362525a2c1467cf7e0 (the connected mahmoud.mongi86@outlook.com Cloudflare account). The account currently contains Production Worker msfactory and Preview Worker msfactory-static-preview.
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
- PR #21 was merged into Main on 26 November 2026. It adds workflow guards for stale branches, the Preview/Production Supabase project split, and Cloudflare account verification. The account ID is verified as b104119c82a95a362525a2c1467cf7e0; keep the GitHub repository variable MSFACTORY_CLOUDFLARE_ACCOUNT_ID aligned with it. The workflow blocks deployment if the token resolves to a different account. These protections are active in Main, but they do not deploy anything by themselves.

An isolated Preview Worker was previously deployed from `audit/stability-performance-20261126` at commit `4fcf3682068d2abf99672ffe876eb3c727b15040`. That preview predates the later PR #24, #25, #26, and #27 merges and is not proof that the final Main build has been visually accepted or deployed. No Production deployment was performed, and no deployment was run after these merges. The account ID was verified on 30 November 2026; the latest Production deployment still requires post-merge workflow confirmation. See docs/PROJECT_GUIDE_AR.md and ../DEPLOY-AR.md for the current release checklist.


## Post-merge release status — 30 November 2026

- PR #35 was merged to Main at merge commit 76456bb6f032f18841d42a0d95b0c6d19677495a.
- Supabase migrations and the 21 RPC/helper signature and privilege checks were completed before the merge.
- The verified account is b104119c82a95a362525a2c1467cf7e0. The Production Worker msfactory exists, but the latest deployment currently recorded by Cloudflare is 2026-11-30 21:46:04 UTC (version 13), before the PR #35 merge at 22:05 UTC. Do not claim PR #35 is deployed until a newer Production deployment is confirmed.
- Verify Main CI and the protected Production deployment workflow after the merge. Do not bypass account matching or CI checks.
