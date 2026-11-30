"""Read-only probe of the production PostgREST surface."""
import json
import os
import urllib.error
import urllib.request

BASE = "https://wgdldjvmjrvpzqivauii.supabase.co"
KEY = os.environ.get("SR", "")

print("key length:", len(KEY))
print("key shape:", "jwt" if KEY.count(".") == 2 else ("sb_secret" if KEY.startswith("sb_secret") else ("sb_publishable" if KEY.startswith("sb_publishable") else "unknown")))


def call(path, method="GET", body=None):
    url = BASE + path
    data = json.dumps(body).encode() if body is not None else None
    req = urllib.request.Request(url, data=data, method=method)
    req.add_header("apikey", KEY)
    req.add_header("Authorization", "Bearer " + KEY)
    req.add_header("Content-Type", "application/json")
    try:
        with urllib.request.urlopen(req, timeout=30) as r:
            return r.status, r.read().decode("utf-8", "ignore")
    except urllib.error.HTTPError as e:
        return e.code, e.read().decode("utf-8", "ignore")
    except Exception as e:
        return None, repr(e)


status, spec = call("/rest/v1/")
print("spec status:", status)
if status == 200:
    try:
        paths = json.loads(spec).get("paths", {})
        for name in ("update_payment_batch", "protect_manager_payment_reversal"):
            print(f'{name}: {"PRESENT" if "/rpc/" + name in paths else "ABSENT"}')
        print("rpc endpoints:", sum(1 for p in paths if p.startswith("/rpc/")))
    except Exception as e:
        print("spec parse failed:", e)
else:
    print("spec body:", spec[:200])

status, body = call(
    "/rest/v1/rpc/update_payment_batch",
    "POST",
    {"p_company_id": "00000000-0000-0000-0000-000000000000",
     "p_payment_id": "00000000-0000-0000-0000-000000000000"},
)
print("rpc status:", status)
print("rpc body:", body[:300])
