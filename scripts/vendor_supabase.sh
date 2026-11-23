#!/usr/bin/env bash
# Regenerate legacy/vendor/supabase-js.mjs from cloudflare/node_modules.
# The app used to import @supabase/supabase-js straight from jsDelivr, which
# cost a phone nine extra round trips to a third-party origin on every cold
# start (index.html and auth.html each pulled the full dependency graph).
# Bundling it once and serving it from the app origin removes that entirely.
set -euo pipefail

root="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cf="$root/cloudflare"
out="$root/legacy/vendor/supabase-js.mjs"

[ -d "$cf/node_modules/@supabase/supabase-js" ] || {
    echo "install the package first: (cd cloudflare && npm install @supabase/supabase-js@2.119.2)" >&2
    exit 1
}

mkdir -p "$(dirname "$out")"
"$cf/node_modules/.bin/esbuild" "$cf/node_modules/@supabase/supabase-js/dist/index.mjs" \
    --bundle --format=esm --minify --target=es2020 --outfile="$out"
echo "wrote $out"
