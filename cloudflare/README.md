# Cloudflare deployment target

The production target for the zero-cost architecture is **Cloudflare Pages**, connected to the GitHub repository.

- Build command: `npm run build`
- Build output directory: `dist`
- Root directory: `/`
- Production branch: `main`
- Preview deployments: enabled for pull requests / non-production branches
- No Pages Functions, Worker API, Container, Durable Object, Hyperdrive, KV, or paid binding is required.
- Do not run the former Container deployment configuration. The old FastAPI/Container setup has been removed from the active deployment path.

The frontend talks directly to the new Supabase project through its public publishable key. Authorization is enforced by Supabase RLS and PostgreSQL functions, never by a Cloudflare secret or browser-supplied company ID.
