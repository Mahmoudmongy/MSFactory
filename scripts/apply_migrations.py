"""Apply the ordered forward MSFactory migrations to the selected Supabase project.

Each migration is sent as one statement batch. Its exact repository version is
recorded only after the SQL succeeds; already-recorded versions are skipped.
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
    "supabase/migrations/20261130180000_protect_manager_imported_documents.sql",
    "supabase/migrations/20261130190000_repair_manager_payment_batch_guards.sql",
    "supabase/migrations/20261130200000_correct_manager_stock_reconciliation_item_mapping.sql",
    "supabase/migrations/20261130210000_sync_manager_invoice_payment_status.sql",
    "supabase/migrations/20261130220000_guard_payment_batch_idempotency_source_screen.sql",
    "supabase/migrations/20261201020000_compact_factory_bootstrap_payload.sql",
    "supabase/migrations/20261201030000_optimize_rls_screen_access_checks.sql",
    "supabase/migrations/20261201040000_fix_manager_source_account_link_normalization.sql",
    "supabase/migrations/20261201050000_fix_manager_source_object_list_rpc.sql",
    "supabase/migrations/20261201091254_consolidate_select_rls_policies.sql",
    "supabase/migrations/20261201110000_edit_manager_imported_sales_invoices.sql",
    "supabase/migrations/20261201170000_manager_source_images_in_postgres.sql",
    "supabase/migrations/20261201190000_update_draft_work_orders.sql",
    "supabase/migrations/20261201200000_update_manual_journal_entries.sql",
    "supabase/migrations/20261201210000_edit_issued_purchase_invoices.sql",
    "supabase/migrations/20261201220000_bootstrap_invoice_journal_links.sql",
    "supabase/migrations/20261202171653_enforce_work_order_cancel_and_closed_journal_period_guards.sql",
    "supabase/migrations/20261202172047_revoke_anon_manager_import_source_read.sql",
    "supabase/migrations/20261202180000_allow_bank_only_cash_transfer_journal_wrappers.sql",
    "supabase/migrations/20261202210000_create_item_opening_balance_and_wholesale_price.sql",
    "supabase/migrations/20261202230000_revoke_private_cash_only_helper_execute.sql",
    "supabase/migrations/20261203000000_bootstrap_manager_sales_editability.sql",
    "supabase/migrations/20261203010000_support_explicit_payment_batch_allocations.sql",
    "supabase/migrations/20261203020000_route_payment_batch_through_allocation_helper.sql",
    "supabase/migrations/20261203030000_restore_manager_journal_reversal_guard.sql",
    "supabase/migrations/20261203040000_classify_cash_transfer_reversal.sql",
    "supabase/migrations/20261203050000_restore_item_master_fields_in_bootstrap.sql",
    "supabase/migrations/20261203060000_restrict_generic_journal_reversal_to_manual_entries.sql",
    "supabase/migrations/20261204000000_manager_import_sales_invoice_editability_guards.sql",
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


# Supabase previously recorded this same idempotent source-image migration
# under an auto-generated timestamp before the repository version was normalized.
VERSION_ALIASES = {
    "20261201170000": ("20261201171729",),
}

versions = [pathlib.Path(path).name.split("_")[0] for path in MIGRATIONS]
if len(set(versions)) != len(versions):
    raise SystemExit("Duplicate migration version in MIGRATIONS")

history_versions = list(dict.fromkeys(
    versions + [alias for aliases in VERSION_ALIASES.values() for alias in aliases]
))
version_list = ",".join(f"'{version}'" for version in history_versions)
status, already_body = run(
    "select version from supabase_migrations.schema_migrations "
    f"where version in ({version_list});"
)
if status not in (200, 201):
    print(f"Could not read migration history (HTTP {status}): {already_body[:1500]}")
    sys.exit(1)

already_versions = {version for version in versions if version in already_body}
for version, aliases in VERSION_ALIASES.items():
    if version in versions and any(alias in already_body for alias in aliases):
        already_versions.add(version)
print("already applied:", ", ".join(sorted(already_versions)) or "none")

for path in MIGRATIONS:
    version = pathlib.Path(path).name.split("_")[0]
    if version in already_versions:
        print(f"{version}: already applied, skipping")
        continue

    sql = pathlib.Path(path).read_text(encoding="utf-8")
    print(f"{version}: applying {path} ({len(sql)} chars)")
    status, body = run(sql)
    print(f"{version}: SQL HTTP {status}")
    if status not in (200, 201):
        print(body[:2000])
        sys.exit(1)

    status, body = run(
        "insert into supabase_migrations.schema_migrations (version) "
        f"values ('{version}') on conflict do nothing;"
    )
    print(f"{version}: record HTTP {status}")
    if status not in (200, 201):
        print(body[:2000])
        sys.exit(1)
    already_versions.add(version)

print("All requested migrations are applied and recorded.")
