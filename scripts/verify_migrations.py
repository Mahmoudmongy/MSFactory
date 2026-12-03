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
    ("private", "rebuild_manager_import_stock_layers"): "integer,integer,bigint",
    ("private", "update_manager_import_sales_invoice_internal"): "integer,integer,jsonb",
    ("private", "void_invoice_screen_internal"): "integer,integer,jsonb",
    ("public", "update_invoice_draft"): "integer,integer,jsonb",
    ("public", "create_item_with_variants"): "integer,jsonb",
    ("public", "update_item"): "integer,integer,jsonb",
    ("private", "journal_entry_is_cash_only"): "integer,integer",
    ("private", "manager_import_sales_invoice_editable"): "integer,integer",
    ("private", "create_payment_batch_screen_internal"): "integer,jsonb",
    ("public", "create_payment_batch"): "integer,jsonb",
    ("public", "delete_invoice_draft"): "integer,integer",
    ("public", "issue_invoice"): "integer,integer",
    ("public", "void_invoice"): "integer,integer,jsonb",
    ("public", "reverse_journal_entry"): "integer,integer,date,text",
    ("public", "update_journal_entry"): "integer,integer,jsonb",
    ("private", "post_journal_entry_screen_internal"): "integer,date,text,jsonb,text,text",
    ("private", "reverse_journal_entry_screen_internal"): "integer,integer,date,text",
    ("public", "update_work_order"): "integer,integer,jsonb",
    ("private", "assert_manager_work_order_mutable"): "integer,integer",
    ("private", "start_work_order_manager_atomic_internal"): "integer,integer",
    ("private", "complete_work_order_manager_atomic_internal"): "integer,integer,jsonb",
    ("private", "add_work_order_cost_manager_atomic_internal"): "integer,integer,jsonb",
    ("private", "cancel_work_order_manager_atomic_internal"): "integer,integer,text",
    ("private", "prevent_closed_manual_journal_entry_edit"): "",
    ("public", "start_work_order"): "integer,integer",
    ("public", "complete_work_order"): "integer,integer,jsonb",
    ("public", "add_work_order_cost"): "integer,integer,jsonb",
    ("public", "cancel_work_order"): "integer,integer,text",
    ("public", "allocate_manager_import_payments"): "integer",
    ("public", "reconcile_manager_import_stock"): "integer",
    ("public", "factory_load_bootstrap"): "integer",
    ("private", "factory_load_bootstrap_base"): "integer",
    ("private", "has_any_screen_access"): "integer,text[],text",
    ("public", "link_manager_import_source_objects_to_masters"): "integer,integer",
    ("public", "get_manager_import_source_objects"): "integer,integer,text,text,integer,integer",
    ("public", "get_manager_import_source_object_types"): "integer,integer",
    ("public", "upsert_manager_import_source_image"): "integer,integer,bigint,uuid,text,bigint,text,text,text",
    ("public", "get_manager_import_source_images"): "integer,integer,integer,integer",
    ("public", "get_manager_import_source_image"): "integer,integer,uuid",
    ("public", "update_manager_import_source_image"): "integer,integer,uuid,integer,text,text,text",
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
  ('private','rebuild_manager_import_stock_layers'),
  ('private','update_manager_import_sales_invoice_internal'),
  ('private','void_invoice_screen_internal'),
  ('public','update_invoice_draft'),
  ('public','create_item_with_variants'),
  ('public','update_item'),
  ('private','journal_entry_is_cash_only'),
  ('private','manager_import_sales_invoice_editable'),
  ('private','create_payment_batch_screen_internal'),
  ('public','create_payment_batch'),
  ('public','delete_invoice_draft'),
  ('public','issue_invoice'),
  ('public','void_invoice'),
  ('public','reverse_journal_entry'),
  ('public','update_journal_entry'),
  ('private','post_journal_entry_screen_internal'),
  ('private','reverse_journal_entry_screen_internal'),
  ('public','update_work_order'),
  ('private','assert_manager_work_order_mutable'),
  ('private','start_work_order_manager_atomic_internal'),
  ('private','complete_work_order_manager_atomic_internal'),
  ('private','add_work_order_cost_manager_atomic_internal'),
  ('private','cancel_work_order_manager_atomic_internal'),
  ('private','prevent_closed_manual_journal_entry_edit'),
  ('public','start_work_order'),
  ('public','complete_work_order'),
  ('public','add_work_order_cost'),
  ('public','cancel_work_order'),
  ('public','allocate_manager_import_payments'),
  ('public','reconcile_manager_import_stock'),
  ('public','factory_load_bootstrap'),
  ('private','factory_load_bootstrap_base'),
  ('private','has_any_screen_access'),
  ('public','link_manager_import_source_objects_to_masters'),
  ('public','get_manager_import_source_objects'),
  ('public','get_manager_import_source_object_types'),
  ('public','upsert_manager_import_source_image'),
  ('public','get_manager_import_source_images'),
  ('public','get_manager_import_source_image'),
  ('public','update_manager_import_source_image')
)
order by 1,2;
"""

GRANTS_SQL = """
select
  has_function_privilege('anon','public.update_payment_batch(integer,integer,jsonb)','EXECUTE') as anon_update_payment,
  has_function_privilege('anon','public.reverse_journal_entry(integer,integer,date,text)','EXECUTE') as anon_reverse_journal,
  has_function_privilege('authenticated','public.reverse_journal_entry(integer,integer,date,text)','EXECUTE') as authenticated_reverse_journal,
  has_function_privilege('authenticated','public.update_payment_batch(integer,integer,jsonb)','EXECUTE') as authenticated_update_payment,
  has_function_privilege('anon','public.update_invoice_draft(integer,integer,jsonb)','EXECUTE') as anon_update_invoice,
  has_function_privilege('anon','public.create_item_with_variants(integer,jsonb)','EXECUTE') as anon_create_item,
  has_function_privilege('authenticated','public.create_item_with_variants(integer,jsonb)','EXECUTE') as authenticated_create_item,
  has_function_privilege('anon','public.update_item(integer,integer,jsonb)','EXECUTE') as anon_update_item,
  has_function_privilege('authenticated','public.update_item(integer,integer,jsonb)','EXECUTE') as authenticated_update_item,
  has_function_privilege('anon','public.factory_load_bootstrap(integer)','EXECUTE') as anon_bootstrap,
  has_function_privilege('authenticated','public.factory_load_bootstrap(integer)','EXECUTE') as authenticated_bootstrap,
  has_function_privilege('anon','private.factory_load_bootstrap_base(integer)','EXECUTE') as anon_bootstrap_base,
  has_function_privilege('authenticated','private.factory_load_bootstrap_base(integer)','EXECUTE') as authenticated_bootstrap_base,
  has_function_privilege('anon','private.journal_entry_is_cash_only(integer,integer)','EXECUTE') as anon_cash_only_helper,
  has_function_privilege('authenticated','private.journal_entry_is_cash_only(integer,integer)','EXECUTE') as authenticated_cash_only_helper,
  has_function_privilege('anon','private.manager_import_sales_invoice_editable(integer,integer)','EXECUTE') as anon_manager_sales_editable,
  has_function_privilege('authenticated','private.manager_import_sales_invoice_editable(integer,integer)','EXECUTE') as authenticated_manager_sales_editable,
  has_function_privilege('anon','private.create_payment_batch_screen_internal(integer,jsonb)','EXECUTE') as anon_payment_batch_internal,
  has_function_privilege('authenticated','private.create_payment_batch_screen_internal(integer,jsonb)','EXECUTE') as authenticated_payment_batch_internal,
  has_function_privilege('anon','public.create_payment_batch(integer,jsonb)','EXECUTE') as anon_create_payment_batch,
  has_function_privilege('authenticated','public.create_payment_batch(integer,jsonb)','EXECUTE') as authenticated_create_payment_batch,
  has_function_privilege('authenticated','public.update_invoice_draft(integer,integer,jsonb)','EXECUTE') as authenticated_update_invoice,
  has_function_privilege('anon','public.update_journal_entry(integer,integer,jsonb)','EXECUTE') as anon_update_journal,
  has_function_privilege('authenticated','public.update_journal_entry(integer,integer,jsonb)','EXECUTE') as authenticated_update_journal,
  has_function_privilege('authenticated','private.post_journal_entry_screen_internal(integer,date,text,jsonb,text,text)','EXECUTE') as authenticated_private_post_journal,
  has_function_privilege('authenticated','private.reverse_journal_entry_screen_internal(integer,integer,date,text)','EXECUTE') as authenticated_private_reverse_journal,
  has_function_privilege('anon','public.update_work_order(integer,integer,jsonb)','EXECUTE') as anon_update_work_order,
  has_function_privilege('authenticated','public.update_work_order(integer,integer,jsonb)','EXECUTE') as authenticated_update_work_order,
  has_function_privilege('authenticated','private.is_manager_imported_record(integer,text,integer)','EXECUTE') as authenticated_private_provenance,
  has_function_privilege('authenticated','private.rebuild_manager_import_stock_layers(integer,integer,bigint)','EXECUTE') as authenticated_private_stock_rebuild,
  has_function_privilege('authenticated','private.update_manager_import_sales_invoice_internal(integer,integer,jsonb)','EXECUTE') as authenticated_private_invoice_edit,
  has_function_privilege('authenticated','private.assert_manager_work_order_mutable(integer,integer)','EXECUTE') as authenticated_private_work_order_guard,
  has_function_privilege('authenticated','private.start_work_order_manager_atomic_internal(integer,integer)','EXECUTE') as authenticated_private_start_internal,
  has_function_privilege('authenticated','private.complete_work_order_manager_atomic_internal(integer,integer,jsonb)','EXECUTE') as authenticated_private_complete_internal,
  has_function_privilege('authenticated','private.add_work_order_cost_manager_atomic_internal(integer,integer,jsonb)','EXECUTE') as authenticated_private_cost_internal,
  has_function_privilege('authenticated','private.cancel_work_order_manager_atomic_internal(integer,integer,text)','EXECUTE') as authenticated_private_cancel_internal,
  has_function_privilege('anon','public.cancel_work_order(integer,integer,text)','EXECUTE') as anon_cancel_work_order,
  has_function_privilege('authenticated','public.cancel_work_order(integer,integer,text)','EXECUTE') as authenticated_cancel_work_order,
  has_function_privilege('anon','private.has_any_screen_access(integer,text[],text)','EXECUTE') as anon_screen_access,
  has_function_privilege('authenticated','private.has_any_screen_access(integer,text[],text)','EXECUTE') as authenticated_screen_access,
  has_function_privilege('anon','public.link_manager_import_source_objects_to_masters(integer,integer)','EXECUTE') as anon_source_link,
  has_function_privilege('authenticated','public.link_manager_import_source_objects_to_masters(integer,integer)','EXECUTE') as authenticated_source_link,
  has_function_privilege('service_role','public.link_manager_import_source_objects_to_masters(integer,integer)','EXECUTE') as service_source_link,
  has_function_privilege('anon','public.get_manager_import_source_objects(integer,integer,text,text,integer,integer)','EXECUTE') as anon_source_list,
  has_function_privilege('authenticated','public.get_manager_import_source_objects(integer,integer,text,text,integer,integer)','EXECUTE') as authenticated_source_list,
  has_function_privilege('anon','public.get_manager_import_source_object_types(integer,integer)','EXECUTE') as anon_source_types,
  has_function_privilege('authenticated','public.get_manager_import_source_object_types(integer,integer)','EXECUTE') as authenticated_source_types,
  has_function_privilege('anon','public.upsert_manager_import_source_image(integer,integer,bigint,uuid,text,bigint,text,text,text)','EXECUTE') as anon_source_image_upsert,
  has_function_privilege('authenticated','public.upsert_manager_import_source_image(integer,integer,bigint,uuid,text,bigint,text,text,text)','EXECUTE') as authenticated_source_image_upsert,
  has_function_privilege('service_role','public.upsert_manager_import_source_image(integer,integer,bigint,uuid,text,bigint,text,text,text)','EXECUTE') as service_source_image_upsert,
  has_function_privilege('anon','public.get_manager_import_source_images(integer,integer,integer,integer)','EXECUTE') as anon_source_image_list,
  has_function_privilege('authenticated','public.get_manager_import_source_images(integer,integer,integer,integer)','EXECUTE') as authenticated_source_image_list,
  has_function_privilege('anon','public.get_manager_import_source_image(integer,integer,uuid)','EXECUTE') as anon_source_image_read,
  has_function_privilege('authenticated','public.get_manager_import_source_image(integer,integer,uuid)','EXECUTE') as authenticated_source_image_read,
  has_function_privilege('anon','public.update_manager_import_source_image(integer,integer,uuid,integer,text,text,text)','EXECUTE') as anon_source_image_update,
  has_function_privilege('authenticated','public.update_manager_import_source_image(integer,integer,uuid,integer,text,text,text)','EXECUTE') as authenticated_source_image_update;
"""

POLICIES_SQL = """
select tablename,
       count(*) filter (where cmd='SELECT' and permissive='PERMISSIVE') as select_count,
       count(*) filter (where cmd='ALL' and permissive='PERMISSIVE') as all_count,
       count(*) filter (where cmd='INSERT' and permissive='PERMISSIVE') as insert_count,
       count(*) filter (where cmd='UPDATE' and permissive='PERMISSIVE') as update_count,
       count(*) filter (where cmd='DELETE' and permissive='PERMISSIVE') as delete_count,
       count(*) filter (where cmd='DELETE' and permissive='RESTRICTIVE') as restrictive_delete_count
from pg_policies
where schemaname='public'
  and 'authenticated'=any(roles)
  and tablename in (
    'company_settings','employee_profiles','fiscal_periods','import_jobs',
    'item_groups','item_variants','items','profiles','tax_codes',
    'units_of_measure','warehouses'
  )
group by tablename
order by tablename;
"""

MIGRATION_VERSIONS = (
    "20261129220000", "20261129230000", "20261130180000",
    "20261130190000", "20261130200000", "20261130210000",
    "20261130220000", "20261201020000", "20261201030000", "20261201040000", "20261201050000", "20261201091254", "20261201110000", "20261201170000", "20261201190000",
    "20261201200000", "20261201210000", "20261201220000", "20261202171653",
    "20261202172047", "20261202180000", "20261202210000", "20261202230000", "20261203000000", "20261203010000", "20261203020000", "20261203030000", "20261203040000", "20261203050000", "20261203060000", "20261204000000",
)
MIGRATION_VERSION_ALIASES = {
    "20261201170000": ("20261201171729",),
}
HISTORY_VERSIONS = tuple(MIGRATION_VERSIONS) + tuple(
    alias
    for aliases in MIGRATION_VERSION_ALIASES.values()
    for alias in aliases
)
HISTORY_SQL = (
    "select version from supabase_migrations.schema_migrations "
    "where version in (" + ",".join(f"'{version}'" for version in HISTORY_VERSIONS) + ");"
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
    for key in ("anon_reverse_journal", "anon_update_payment", "anon_update_invoice", "anon_create_item", "anon_update_item", "anon_cash_only_helper", "anon_manager_sales_editable", "anon_payment_batch_internal", "authenticated_payment_batch_internal", "anon_create_payment_batch", "anon_update_journal", "anon_update_work_order", "anon_bootstrap", "anon_bootstrap_base",
                "authenticated_private_provenance", "authenticated_private_stock_rebuild", "authenticated_private_invoice_edit", "authenticated_private_work_order_guard",
                "authenticated_private_post_journal", "authenticated_private_reverse_journal",
                "authenticated_private_start_internal", "authenticated_private_complete_internal",
                "authenticated_private_cost_internal", "authenticated_private_cancel_internal",
                "anon_cancel_work_order", "anon_screen_access", "anon_source_link", "authenticated_source_link", "anon_source_list", "anon_source_types", "anon_source_image_upsert", "authenticated_source_image_upsert", "anon_source_image_list", "anon_source_image_read", "anon_source_image_update"):
        if grants.get(key) is not False:
            problems.append(f"least-privilege grant check failed: {key}={grants.get(key)}")
    for key in ("authenticated_reverse_journal", "authenticated_update_payment", "authenticated_update_invoice", "authenticated_create_item", "authenticated_update_item", "authenticated_cash_only_helper", "authenticated_manager_sales_editable", "authenticated_create_payment_batch",
                "authenticated_update_journal",
                "authenticated_update_work_order", "authenticated_cancel_work_order", "authenticated_bootstrap", "authenticated_bootstrap_base", "authenticated_screen_access", "service_source_link", "authenticated_source_list", "authenticated_source_types", "authenticated_source_image_list", "authenticated_source_image_read", "authenticated_source_image_update", "service_source_image_upsert"):
        if grants.get(key) is not True:
            problems.append(f"authenticated RPC grant missing: {key}={grants.get(key)}")

if problems:
    for problem in problems:
        print("PROBLEM:", problem)
    sys.exit(1)

GUARDS_SQL = """
select
  pg_get_functiondef('public.cancel_work_order(integer,integer,text)'::regprocedure) as cancel_definition,
  pg_get_functiondef('public.reverse_journal_entry(integer,integer,date,text)'::regprocedure) as reverse_definition,
  exists (
    select 1 from pg_trigger
    where tgrelid='public.journal_entries'::regclass
      and tgname='guard_manual_journal_entry_closed_period'
      and not tgisinternal
  ) as closed_period_trigger_exists,
  has_function_privilege('authenticated','private.prevent_closed_manual_journal_entry_edit()'::regprocedure,'EXECUTE') as authenticated_trigger_function_execute,
  has_function_privilege('anon','private.prevent_closed_manual_journal_entry_edit()'::regprocedure,'EXECUTE') as anon_trigger_function_execute;
"""

FUNCTION_DEFS_SQL = """
select p.proname, pg_get_functiondef(p.oid) as definition
from pg_proc p join pg_namespace n on n.oid=p.pronamespace
where n.nspname='private'
  and p.proname in ('post_journal_entry_screen_internal','reverse_journal_entry_screen_internal')
order by p.proname;
"""

status, function_rows = run(FUNCTION_DEFS_SQL)
if status not in (200, 201):
    problems.append("could not verify private journal helper definitions")
else:
    definitions = {row["proname"]: row["definition"] for row in function_rows}
    post_definition = "".join(definitions.get("post_journal_entry_screen_internal", "").split())
    reverse_definition = "".join(definitions.get("reverse_journal_entry_screen_internal", "").split())
    if "cash-transfer:%" not in post_definition or "private.has_screen_access(p_company_id,'bank','write')" not in post_definition:
        problems.append("cash-transfer posting does not honor bank-screen write access")
    if "private.journal_entry_is_cash_only(p_company_id,p_entry_id)" not in reverse_definition or "private.has_screen_access(p_company_id,'bank','write')" not in reverse_definition:
        problems.append("cash-transfer reversal does not honor bank-screen write access")

status, history_rows = run(HISTORY_SQL)
if status not in (200, 201):
    problems.append("could not verify migration history")
else:
    recorded = {row["version"] for row in history_rows}
    missing_versions = sorted(
        version
        for version in MIGRATION_VERSIONS
        if version not in recorded
        and not any(alias in recorded for alias in MIGRATION_VERSION_ALIASES.get(version, ()))
    )
    if missing_versions:
        problems.append("missing migration history versions: " + ", ".join(missing_versions))

status, guard_rows = run(GUARDS_SQL)
if status not in (200, 201) or not guard_rows:
    problems.append("could not verify delete and closed-period guards")
else:
    guard = guard_rows[0]
    reverse_definition = "".join(guard.get("reverse_definition", "").lower().split())
    if (
        "v_original.source_typeisdistinctfrom'manual'" not in reverse_definition
        or "v_original.source_idisnotnull" not in reverse_definition
        or "v_original.reverses_entry_idisnotnull" not in reverse_definition
    ):
        problems.append("generic journal reversal does not restrict source-generated entries")
    if "document:delete" not in guard.get("cancel_definition", ""):
        problems.append("work-order cancellation does not enforce document:delete")
    if guard.get("closed_period_trigger_exists") is not True:
        problems.append("manual journal closed-period edit trigger is missing")
    if guard.get("authenticated_trigger_function_execute") is not False:
        problems.append("authenticated can execute the private closed-period trigger function")
    if guard.get("anon_trigger_function_execute") is not False:
        problems.append("anon can execute the private closed-period trigger function")

if problems:
    for problem in problems:
        print("PROBLEM:", problem)
    sys.exit(1)

status, policy_rows = run(POLICIES_SQL)
if status not in (200, 201):
    problems.append("could not verify consolidated RLS policies")
else:
    policies = {row["tablename"]: row for row in policy_rows}
    expected_policy_tables = {
        "company_settings", "employee_profiles", "fiscal_periods", "import_jobs",
        "item_groups", "item_variants", "items", "profiles", "tax_codes",
        "units_of_measure", "warehouses",
    }
    missing_policy_tables = sorted(expected_policy_tables - set(policies))
    if missing_policy_tables:
        problems.append("missing RLS policy tables: " + ", ".join(missing_policy_tables))
    for table_name, row in policies.items():
        if row["select_count"] != 1 or row["all_count"] != 0:
            problems.append(
                f"{table_name} must have one SELECT and no ALL permissive policy: "
                f"SELECT={row['select_count']} ALL={row['all_count']}"
            )
    for table_name in (
        "company_settings", "employee_profiles", "fiscal_periods", "item_groups",
        "item_variants", "items", "tax_codes", "units_of_measure", "warehouses",
    ):
        row = policies.get(table_name)
        if row and (row["insert_count"], row["update_count"], row["delete_count"]) != (1, 1, 1):
            problems.append(
                f"{table_name} write policies changed unexpectedly: "
                f"INSERT={row['insert_count']} UPDATE={row['update_count']} DELETE={row['delete_count']}"
            )
    for table_name in (
        "company_settings", "employee_profiles", "fiscal_periods", "item_groups",
        "item_variants", "items", "units_of_measure", "warehouses",
    ):
        row = policies.get(table_name)
        if row and row["restrictive_delete_count"] != 1:
            problems.append(f"{table_name} lost its restrictive document-delete policy")

if problems:
    for problem in problems:
        print("PROBLEM:", problem)
    sys.exit(1)

print(f"all {len(EXPECTED)} functions, critical grants, {len(MIGRATION_VERSIONS)} migration versions, and consolidated RLS policies verified")
