"""Read-only reconciliation of the production RPC surface against the repo."""
import json
import os
import re
import urllib.error
import urllib.request
from pathlib import Path

BASE = "https://wgdldjvmjrvpzqivauii.supabase.co"
KEY = os.environ.get("SR", "")


def get(path):
    req = urllib.request.Request(BASE + path)
    req.add_header("apikey", KEY)
    req.add_header("Authorization", "Bearer " + KEY)
    try:
        with urllib.request.urlopen(req, timeout=30) as r:
            return r.status, r.read().decode("utf-8", "ignore")
    except urllib.error.HTTPError as e:
        return e.code, e.read().decode("utf-8", "ignore")


status, spec = get("/rest/v1/")
live = {p[len("/rpc/"):] for p in json.loads(spec).get("paths", {}) if p.startswith("/rpc/")}
print("live rpc count:", len(live))

repo = set()
for f in Path("supabase/migrations").glob("*.sql"):
    text = f.read_text(encoding="utf-8", errors="ignore")
    repo.update(re.findall(r"create\s+(?:or\s+replace\s+)?function\s+(?:public\.)?([a-z_0-9]+)", text, re.I))

print("repo rpc count:", len(repo))
print("MISSING IN PRODUCTION:", sorted(repo - live))
print("ONLY IN PRODUCTION:", sorted(live - repo))
