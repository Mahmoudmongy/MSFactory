#!/usr/bin/env bash
# تشغيل MSFactory محلياً
cd "$(dirname "$0")" || exit 1
PORT="${1:-8080}"
echo "MSFactory -> http://localhost:${PORT}/app/auth.html"
python3 -m http.server "$PORT" --bind 0.0.0.0
