#!/usr/bin/env bash
# Build output for Cloudflare Workers Static Assets.
# Assemble the static screens into ``dist/`` for Cloudflare Workers Static Assets (or a compatible file host such as
# Netlify, GitHub Pages). The app is normally served by FastAPI, where absolute
# ``/static/...`` paths resolve; a bare file host has no such prefix, so the
# entry page is rewritten to relative paths and the API origin is read from
# ``api-config.js`` at runtime.
set -euo pipefail

root="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
dist="${DIST:-$root/dist}"

rm -rf "$dist"
mkdir -p "$dist"

# Publish one application only: the Supabase-backed factory UI under /app.
# The former FastAPI SPA in /static is retired and is intentionally kept out
# of the Cloudflare Static Assets bundle so users cannot enter a second app.
cp -r "$root/legacy" "$dist/app"
# The vendor bundle is generated, so never let a stale copy ship: it is
# rebuilt from cloudflare/node_modules by scripts/vendor_supabase.sh.
[ -f "$root/legacy/vendor/supabase-js.mjs" ] || { echo "missing legacy/vendor/supabase-js.mjs — run scripts/vendor_supabase.sh" >&2; exit 1; }
cp "$root/legacy/api-config.js" "$dist/api-config.js"

# The legacy screens live under /app/ but must read the one config file at the
# host root, so their relative reference climbs one level.
for page in "$dist"/app/index.html "$dist"/app/auth.html "$dist"/app/change-password.html; do
    sed -i 's#"\?\./api-config\.js"#"../api-config.js"#g' "$page"
done
rm -f "$dist/app/api-config.js"

# The Supabase Auth + RLS application lives under /app. The previous root
# shell loaded the retired FastAPI SPA from /static/app.js, which cannot work on
# Workers Static Assets. Route the public entry point to the Supabase app.
cat > "$dist/index.html" <<'HTML'
<!doctype html>
<html lang="ar" dir="rtl">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="theme-color" content="#0f766e">
  <meta http-equiv="refresh" content="0;url=./app/index.html">
  <title>MS Factory</title>
</head>
<body>
  <p>جارٍ فتح MS Factory...</p>
  <a href="./app/index.html">فتح البرنامج</a>
  <script>location.replace(new URL("./app/index.html", location.href).href);</script>
</body>
</html>
HTML

echo "dist/ ready — deploy with: npx wrangler deploy --config cloudflare/wrangler.jsonc"
