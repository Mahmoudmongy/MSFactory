"""Confirm the migrations landed: the public RPCs and their private helpers
exist with the expected signatures.

pg_get_function_identity_arguments returns parameter names with the types, so
signatures are compared by type only.
"""
import json
import os
import re
import sys
import urllib.error
import urllib.request

REF = os.environ["REF"]
TOKEN = os.environ["SUPABASE_ACCESS_TOKEN"]
API = f"https://api.supabase.com/v1/projects/{REF}/database/query"

EXPECTED = {
    ("public", "reverse_payment"): "integer,integer,jsonb",
    ("public", "update_payment_batch"): "integer,integer,jsonb",
    ("private", "reverse_payment_screen_internal"): "integer,integer,jsonb",
    ("private", "update_payment_batch_screen_internal"): "integer,integer,jsonb",
}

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


def types_of(args):
    """'p_company_id integer, p_payload jsonb' -> 'integer,jsonb'"""
    return ",".join(re.sub(r"^\s*\S+\s+", "", part.strip()) for part in args.split(","))


req = urllib.request.Request(API, data=json.dumps({"query": SQL}).encode(), method="POST")
req.add_header("Authorization", f"Bearer {TOKEN}")
req.add_header("Content-Type", "application/json")
try:
    with urllib.request.urlopen(req, timeout=60) as r:
        rows = json.loads(r.read().decode())
except urllib.error.HTTPError as e:
    print("verify failed:", e.read().decode()[:600])
    sys.exit(1)

found = {(row["schema"], row["name"]): types_of(row["args"]) for row in rows}
for row in rows:
    print(f'{row["schema"]}.{row["name"]}({row["args"]})')

problems = []
for key, expected_types in EXPECTED.items():
    if key not in found:
        problems.append(f"missing: {key[0]}.{key[1]}")
    elif found[key] != expected_types:
        problems.append(f"wrong signature: {key[0]}.{key[1]} -> {found[key]}, expected {expected_types}")

if problems:
    for p in problems:
        print("PROBLEM:", p)
    sys.exit(1)
print("all four functions present with the expected signatures")
