#!/usr/bin/env bash
# Start a throwaway local PostgreSQL for the test suite.
#
# The suite truncates tables between cases, so it needs a real PostgreSQL and
# refuses to run on anything but a ``*_test`` database. Pointing it at the
# remote Supabase pooler works but costs a network round trip per statement:
# ~40 minutes for the full suite versus under a minute on a local cluster.
#
# Usage:
#   scripts/local_pg.sh start     # init (first run) and start on port 55432
#   scripts/local_pg.sh stop
#   scripts/local_pg.sh status
#   scripts/local_pg.sh url       # print the URL to export
#
# Then:
#   export MSFACTORY_TEST_DATABASE_URL="$(scripts/local_pg.sh url)"
#   python -m pytest
set -euo pipefail

PORT="${MSFACTORY_LOCAL_PG_PORT:-55432}"
ROOT="${MSFACTORY_LOCAL_PG_DIR:-${TMPDIR:-/tmp}/msfactory-pg}"
DATA="$ROOT/data"
BIN="$ROOT/bin"
LOG="$ROOT/server.log"

url() {
  echo "postgresql+psycopg://msfactory@127.0.0.1:${PORT}/msfactory_test"
}

install_binaries() {
  if [ -x "$BIN/postgres" ]; then
    return
  fi
  echo "==> installing PostgreSQL binaries into $BIN"
  mkdir -p "$ROOT"
  # Prefer a system install; fall back to the pgserver wheel, which bundles a
  # complete PostgreSQL distribution regardless of the host's package manager.
  if command -v initdb >/dev/null 2>&1; then
    mkdir -p "$BIN"
    for tool in postgres initdb pg_ctl createdb psql pg_isready; do
      ln -sf "$(command -v "$tool")" "$BIN/$tool"
    done
    return
  fi
  local wheel="$ROOT/pgserver.whl"
  python3 - "$wheel" <<'PY'
import json, sys, urllib.request
dest = sys.argv[1]
meta = json.load(urllib.request.urlopen("https://pypi.org/pypi/pgserver/json"))
version = meta["info"]["version"]
for f in meta["releases"][version]:
    name = f["filename"]
    if "manylinux" in name and "x86_64" in name:
        urllib.request.urlretrieve(f["url"], dest)
        print(f"downloaded {name}")
        break
else:
    sys.exit("no manylinux x86_64 wheel published for pgserver")
PY
  rm -rf "$ROOT/extract"
  python3 -c "import zipfile,sys; zipfile.ZipFile(sys.argv[1]).extractall(sys.argv[2])" "$wheel" "$ROOT/extract"
  local found
  found="$(find "$ROOT/extract" -type d -name bin -path "*pginstall*" | head -1)"
  [ -n "$found" ] || { echo "error: no bin directory inside the wheel" >&2; exit 1; }
  ln -sfn "$found" "$BIN"
  chmod -R +x "$(dirname "$found")"/bin "$(dirname "$found")"/lib 2>/dev/null || true
}

case "${1:-start}" in
  url)
    url
    ;;
  start)
    install_binaries
    if [ ! -d "$DATA" ]; then
      echo "==> initdb $DATA"
      "$BIN/initdb" -D "$DATA" -U msfactory --auth=trust -E UTF8 --locale=C >/dev/null
    fi
    if "$BIN/pg_isready" -h 127.0.0.1 -p "$PORT" >/dev/null 2>&1; then
      echo "already running on port $PORT"
    else
      # Durability settings are off on purpose: this cluster is disposable and
      # only ever holds test fixtures, and fsync dominates the runtime.
      "$BIN/pg_ctl" -D "$DATA" -l "$LOG" -o "-p $PORT -k /tmp \
        -c fsync=off -c synchronous_commit=off -c full_page_writes=off \
        -c shared_buffers=256MB -c max_connections=100" start >/dev/null
      for _ in $(seq 1 30); do
        "$BIN/pg_isready" -h 127.0.0.1 -p "$PORT" >/dev/null 2>&1 && break
        sleep 1
      done
    fi
    "$BIN/psql" -h 127.0.0.1 -p "$PORT" -U msfactory -d postgres -tAc \
      "select 1 from pg_database where datname='msfactory_test'" | grep -q 1 \
      || "$BIN/createdb" -h 127.0.0.1 -p "$PORT" -U msfactory msfactory_test
    echo "ready: $(url)"
    ;;
  stop)
    "$BIN/pg_ctl" -D "$DATA" stop >/dev/null 2>&1 || true
    echo "stopped"
    ;;
  status)
    "$BIN/pg_isready" -h 127.0.0.1 -p "$PORT" || true
    ;;
  *)
    echo "usage: $0 {start|stop|status|url}" >&2
    exit 2
    ;;
esac
