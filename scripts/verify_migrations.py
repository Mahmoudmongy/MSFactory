"""Confirm the two functions exist in production and are callable."""
import json
import os
import sys
import urllib.error
import urllib.request

REF = os.environ["REF"]
TOKEN = os.environ["SUPABASE_ACCESS_TOKEN"]
API = f"https://api.supabase.com/v1/projects/{REF}/database/query"

SQL = """
select proname, pg_get_function_identity_arguments(p.oid) as args
from pg_proc p join pg_namespace n on n.oid = p.pronamespace
where n.nspname = 'public'
  and proname in ('update_payment_batch','protect_manager_payment_reversal')
order by proname;
"""

req = urllib.request.Request(API, data=json.dumps({"query": SQL}).encode(), method="POST")
req.add_header("Authorization", f"Bearer {TOKEN}")
req.add_header("Content-Type", "application/json")
try:
    with urllib.request.urlopen(req, timeout=60) as r:
        rows = json.loads(r.read().decode())
except urllib.error.HTTPError as e:
    print("verify failed:", e.read().decode()[:500])
    sys.exit(1)

for row in rows:
    print(f"{row['proname']}({row['args']})")
names = {r["proname"] for r in rows}
missing = {"update_payment_batch", "protect_manager_payment_reversal"} - names
if missing:
    print("STILL MISSING:", sorted(missing))
    sys.exit(1)
print("both functions present")
