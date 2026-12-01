"""Verify the Manager.io protection migrations installed the expected RPCs,
private helpers, and least-privilege grants.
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
    ("private", "is_manager_imported_record"): "integer,text,integer",
    ("public", "update_invoice_draft"): "integer,integer,jsonb",
    ("public", "delete_invoice_draft"): "integer,integer",
    ("public", "issue_invoice"): "integer,integer",
    ("public", "void_invoice"): "integer,integer,jsonb",
    ("public", "reverse_journal_entry"): "integer,integer,date,text",
    ("private", "assert_manager_work_order_mutable"): "integer,integer",
    ("private", "start_work_order_manager_atomic_internal"): "integer,integer",
    ("private", "complete_work_order_manager_atomic_internal"): "integer,integer,jsonb",
    ("private", "add_work_order_cost_manager_atomic_internal"): "integer,integer,jsonb",
    ("private", "cancel_work_order_manager_atomic_internal"): "integer,integer,text",
    ("public", "start_work_order"): "integer,integer",
    ("public", "complete_work_order"): "integer,integer,jsonb",
    ("public", "add_work_order_cost"): "integer,integer,jsonb",
    ("public", "cancel_work_order"): "integer,integer,text",
    ("public", "allocate_manager_import_payments"): "integer",
    ("public", "reconcile_manager_import_stock"): "integer",
    ("public", "factory_load_bootstrap"): "integer",
    ("private", "has_any_screen_access"): "integer,text[],text",
    ("public", "link_manager_import_source_objects_to_masters"): "integer,integer",
    ("public", "get_manager_import_source_objects"): "integer,integer,text,text,integer,integer",
    ("public", "get_manager_import_source_object_types"): "integer,integer",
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
  ('private','update_payment_batch_screen_internal'),
  ('private','is_manager_imported_record'),
  ('public','update_invoice_draft'),
  ('public','delete_invoice_draft'),
  ('public','issue_invoice'),
  ('public','void_invoice'),
  ('public','reverse_journal_entry'),
  ('private','assert_manager_work_order_mutable'),
  ('private','start_work_order_manager_atomic_internal'),
  ('private','complete_work_order_manager_atomic_internal'),
  ('private','add_work_order_cost_manager_atomic_internal'),
  ('private','cancel_work_order_manager_atomic_internal'),
  ('public','start_work_order'),
  ('public','complete_work_order'),
  ('public','add_work_order_cost'),
  ('public','cancel_work_order'),
  ('public','allocate_manager_import_payments'),
  ('public','reconcile_manager_import_stock'),
  ('public','factory_load_bootstrap'),
  ('private','has_any_screen_access'),
  ('public','link_manager_import_source_objects_to_masters'),
  ('public','get_manager_import_source_objects'),
  ('public','get_manager_import_source_object_types')
)
order by 1,2;
"""

GRANTS_SQL = """
select
  has_function_privilege('anon','public.update_payment_batch(integer,integer,jsonb)','EXECUTE') as anon_update_payment,
  has_function_privilege('authenticated','public.update_payment_batch(integer,integer,jsonb)','EXECUTE') as authenticated_update_payment,
  has_function_privilege('anon','public.update_invoice_draft(integer,integer,jsonb)','EXECUTE') as anon_update_invoice,
  has_function_privilege('authenticated','public.update_invoice_draft(integer,integer,jsonb)','EXECUTE') as authenticated_update_invoice,
  has_function_privilege('authenticated','private.is_manager_imported_record(integer,text,integer)','EXECUTE') as authenticated_private_provenance,
  has_function_privilege('authenticated','private.assert_manager_work_order_mutable(integer,integer)','EXECUTE') as authenticated_private_work_order_guard,
  has_function_privilege('authenticated','private.start_work_order_manager_atomic_internal(integer,integer)','EXECUTE') as authenticated_private_start_internal,
  has_function_privilege('authenticated','private.complete_work_order_manager_atomic_internal(integer,integer,jsonb)','EXECUTE') as authenticated_private_complete_internal,
  has_function_privilege('authenticated','private.add_work_order_cost_manager_atomic_internal(integer,integer,jsonb)','EXECUTE') as authenticated_private_cost_internal,
  has_function_privilege('authenticated','private.cancel_work_order_manager_atomic_internal(integer,integer,text)','EXECUTE') as authenticated_private_cancel_internal,
  has_function_privilege('anon','private.has_any_screen_access(integer,text[],text)','EXECUTE') as anon_screen_access,
  has_function_privilege('authenticated','private.has_any_screen_access(integer,text[],text)','EXECUTE') as authenticated_screen_access,
  has_function_privilege('anon','public.link_manager_import_source_objects_to_masters(integer,integer)','EXECUTE') as anon_source_link,
  has_function_privilege('authenticated','public.link_manager_import_source_objects_to_masters(integer,integer)','EXECUTE') as authenticated_source_link,
  has_function_privilege('service_role','public.link_manager_import_source_objects_to_masters(integer,integer)','EXECUTE') as service_source_link,
  has_function_privilege('anon','public.get_manager_import_source_objects(integer,integer,text,text,integer,integer)','EXECUTE') as anon_source_list,
  has_function_privilege('authenticated','public.get_manager_import_source_objects(integer,integer,text,text,integer,integer)','EXECUTE') as authenticated_source_list,
  has_function_privilege('anon','public.get_manager_import_source_object_types(integer,integer)','EXECUTE') as anon_source_types,
  has_function_privilege('authenticated','public.get_manager_import_source_object_types(integer,integer)','EXECUTE') as authenticated_source_types;
"""

MIGRATION_VERSIONS = (
    "20261129220000", "20261129230000", "20261130180000",
    "20261130190000", "20261130200000", "20261130210000",
    "20261130220000", "20261201020000", "20261201030000", "20261201040000", "20261201050000", "20261201090000",
)
HISTORY_SQL = (
    "select version from supabase_migrations.schema_migrations "
    "where version in (" + ",".join(f"'{version}'" for version in MIGRATION_VERSIONS) + ");"
)


def run(sql):
    req = urllib.request.Request(API, data=json.dumps({"query": sql}).encode(), method="POST")
    req.add_header("Authorization", f"Bearer {TOKEN}")
    req.add_header("Content-Type", "application/json")
    try:
        with urllib.request.urlopen(req, timeout=60) as r:
            return r.status, json.loads(r.read().decode())
    except urllib.error.HTTPError as e:
        print("verify failed:", e.read().decode()[:1000])
        sys.exit(1)


def types_of(args):
    """'p_company_id integer, p_payload jsonb' -> 'integer,jsonb'"""
    return ",".join(re.sub(r"^\s*\S+\s+", "", part.strip()) for part in args.split(","))


status, rows = run(SQL)
if status not in (200, 201):
    print(f"Function verification failed (HTTP {status})")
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

status, grant_rows = run(GRANTS_SQL)
if status not in (200, 201) or not grant_rows:
    problems.append("could not verify RPC grants")
else:
    grants = grant_rows[0]
    for key in ("anon_update_payment", "anon_update_invoice",
                "authenticated_private_provenance", "authenticated_private_work_order_guard",
                "authenticated_private_start_internal", "authenticated_private_complete_internal",
                "authenticated_private_cost_internal", "authenticated_private_cancel_internal",
                "anon_screen_access", "anon_source_link", "authenticated_source_link", "anon_source_list", "anon_source_types"):
        if grants.get(key) is not False:
            problems.append(f"least-privilege grant check failed: {key}={grants.get(key)}")
    for key in ("authenticated_update_payment", "authenticated_update_invoice", "authenticated_screen_access", "service_source_link", "authenticated_source_list", "authenticated_source_types"):
        if grants.get(key) is not True:
            problems.append(f"authenticated RPC grant missing: {key}={grants.get(key)}")

if problems:
    for problem in problems:
        print("PROBLEM:", problem)
    sys.exit(1)

status, history_rows = run(HISTORY_SQL)
if status not in (200, 201):
    problems.append("could not verify migration history")
else:
    recorded = {row["version"] for row in history_rows}
    missing_versions = sorted(set(MIGRATION_VERSIONS) - recorded)
    if missing_versions:
        problems.append("missing migration history versions: " + ", ".join(missing_versions))

if problems:
    for problem in problems:
        print("PROBLEM:", problem)
    sys.exit(1)

print(f"all {len(EXPECTED)} functions, critical grants, and {len(MIGRATION_VERSIONS)} migration versions verified")
