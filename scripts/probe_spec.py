import json

d = json.load(open("/tmp/spec.json"))
paths = d.get("paths", {})
for name in ("update_payment_batch", "protect_manager_payment_reversal"):
    print(f'{name}: {"PRESENT" if "/rpc/" + name in paths else "ABSENT"}')
print("total rpc endpoints:", sum(1 for p in paths if p.startswith("/rpc/")))
