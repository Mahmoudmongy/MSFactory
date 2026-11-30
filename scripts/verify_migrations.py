"""Confirm the migrations actually landed: the public RPCs exist and the
preserved private helpers are in place."""
import json
import os
import sys
import urllib.error
import urllib.request

REF = os.environ["REF"]
TOKEN = os.environ["SUPABASE_ACCESS_TOKEN"]
API = f"https://api.supabase.com/v1/projects/{REF}/database/query"

EXPECTED = [
    ("public", "reverse_payment", "integer,integer,jsonb"),
    ("public", "update_payment_batch", "integer,integer,jsonb"),
    ("private", "reverse_payment_screen_internal", "integer,integer,jsonb"),
    ("private", "update_payment_batch_screen_internal", "integer,integer,jsonb"),
]

SQL = """
select n.nspname as schema,
       p.proname as name,
       pg_get_function_identity_arguments(p.oid) as args
from pg_proc p join pg_namespace n on n.oid = p.pronamespace
where (n.nspname, p.proname) in (
  ('public','reverse_payment'),
  ('public','update_payment_batch'),
  ('private','reverse_payment_screen_internal'),
  ('private','update_payment_batch_screen_internal')
)
order by 1,2;
"""

req = urllib.request.Request(API, data=json.dumps({"query": SQL}).encode(), method="POST")
req.add_header("Authorization", f"Bearer {TOKEN}")
req.add_header("Content-Type", "application/json")
try:
    with urllib.request.urlopen(req, timeout=60) as r:
        rows = json.loads(r.read().decode())
except urllib.error.HTTPError as e:
    print("verify failed:", e.read().decode()[:600])
    sys.exit(1)

found = {(r["schema"], r["name"], r["args"]) for r in rows}
for row in rows:
    print(f'{row["schema"]}.{row["name"]}({row["args"]})')

missing = [e for e in EXPECTED if e not in found]
if missing:
    for schema, name, args in missing:
        print(f"MISSING: {schema}.{name}({args})")
    sys.exit(1)
print("all four functions present")
