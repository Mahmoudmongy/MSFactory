# Cloudflare deployment target

MSFactory is built for **Cloudflare Workers Static Assets** (not Cloudflare Pages Functions and not Containers).

- Wrangler configuration: `cloudflare/wrangler.jsonc`
- Build command: `npm run build`
- Static output directory: `dist`
- The Wrangler assets directory is resolved relative to the config file.
- No Pages Functions, Worker API, Container, Durable Object, Hyperdrive, KV, or paid binding is required for serving the static frontend.
- Do not use the former Container deployment configuration. The FastAPI/Container runtime is not part of the target static hosting path.

## Account selection

The intended Cloudflare account is the currently connected account:

`d6d9e923e57e3b039156162fc231617e`

Its Workers subdomain was reported as `msfactory`. The account currently contains other Worker scripts, so Preview and Production must use explicitly chosen script names and must not overwrite an existing service by assumption. The old account ID in earlier reports is obsolete and must not be used.

The GitHub deployment workflow must obtain its Cloudflare API token from GitHub Actions secrets. Never commit the token or any other credential.

## Supabase connection

The frontend talks directly to Supabase through the public publishable key. Authorization is enforced by Supabase RLS and PostgreSQL functions, never by a Cloudflare secret or a browser-supplied company ID.

A successful local/disposable PostgreSQL CI migration test does not mean migrations have been applied to the remote Supabase project. Preview acceptance must use the actual target Supabase project and separate test users/companies with different permissions.

## GitHub Preview deployment credential

The Preview workflow uses the repository Actions secret `CLOUDFLARE_API_TOKEN` and explicitly targets account `d6d9e923e57e3b039156162fc231617e`. A recent Wrangler preflight showed that the current GitHub secret authenticates to the old account `b104119c82a95a362525a2c1467cf7e0`; the deploy was rejected with Cloudflare error 10000. This secret must be replaced with a token created/scoped in the intended account before Preview deployment can proceed. Never paste the token into a commit or chat.
