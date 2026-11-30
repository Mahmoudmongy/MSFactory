"""Apply the migrations production is missing, in order, via the Supabase API.

Each file is sent as one statement batch so a failure rolls back that file.
The version is recorded only after the SQL succeeds.
"""
import json
import os
import pathlib
import sys
import urllib.error
import urllib.request

REF = os.environ["REF"]
TOKEN = os.environ["SUPABASE_ACCESS_TOKEN"]
API = f"https://api.supabase.com/v1/projects/{REF}/database/query"

MIGRATIONS = [
    "supabase/migrations/20261129220000_protect_manager_payment_reversal.sql",
    "supabase/migrations/20261129230000_atomic_payment_batch_edit.sql",
]


def run(sql):
    req = urllib.request.Request(
        API,
        data=json.dumps({"query": sql}).encode(),
        method="POST",
    )
    req.add_header("Authorization", f"Bearer {TOKEN}")
    req.add_header("Content-Type", "application/json")
    try:
        with urllib.request.urlopen(req, timeout=120) as r:
            return r.status, r.read().decode("utf-8", "ignore")
    except urllib.error.HTTPError as e:
        return e.code, e.read().decode("utf-8", "ignore")


already = run(
    "select version from supabase_migrations.schema_migrations "
    "where version in ('20261129220000','20261129230000');"
)
print("already applied:", already[1][:200])

for path in MIGRATIONS:
    version = pathlib.Path(path).name.split("_")[0]
    if version in already[1]:
        print(f"{version}: already applied, skipping")
        continue
    sql = pathlib.Path(path).read_text(encoding="utf-8")
    print(f"{version}: applying ({len(sql)} chars)")
    status, body = run(sql)
    print(f"{version}: HTTP {status}")
    if status not in (200, 201):
        print(body[:1500])
        sys.exit(1)
    status, body = run(
        "insert into supabase_migrations.schema_migrations (version) "
        f"values ('{version}') on conflict do nothing;"
    )
    print(f"{version}: recorded HTTP {status}")

print("done")
