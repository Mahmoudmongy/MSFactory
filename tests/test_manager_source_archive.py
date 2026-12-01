from decimal import Decimal
from pathlib import Path

try:
    import simplejson
except ImportError:  # The dedicated workflow installs the pinned runtime dependency.
    simplejson = None

ROOT = Path(__file__).resolve().parents[1]
MIGRATION = (ROOT / "supabase/migrations/20261130230356_manager_source_objects.sql").read_text(encoding="utf-8")
LINK_MIGRATION = (ROOT / "supabase/migrations/20261201040000_fix_manager_source_account_link_normalization.sql").read_text(encoding="utf-8")
LIST_RPC_MIGRATION = (ROOT / "supabase/migrations/20261201050000_fix_manager_source_object_list_rpc.sql").read_text(encoding="utf-8")
IMAGE_MIGRATION = (ROOT / "supabase/migrations/20261201170000_manager_source_images_in_postgres.sql").read_text(encoding="utf-8")
IMPORTER = (ROOT / "scripts/import_manager_source_objects.py").read_text(encoding="utf-8")
DECODER = (ROOT / "tools/manager-source-decoder/Program.cs").read_text(encoding="utf-8")
UI = (ROOT / "legacy/js/manager-history.js").read_text(encoding="utf-8")
WORKFLOW = (ROOT / ".github/workflows/import-manager-source-objects.yml").read_text(encoding="utf-8")


def require(condition: bool, message: str) -> None:
    if not condition:
        raise AssertionError(message)


def main() -> None:
    for table in (
        "manager_import_source_objects",
        "manager_import_source_object_versions",
        "manager_import_source_changes",
    ):
        require(f"CREATE TABLE IF NOT EXISTS public.{table}" in MIGRATION, f"Missing {table} table")
        require(f"ALTER TABLE public.{table} ENABLE ROW LEVEL SECURITY" in MIGRATION, f"RLS missing for {table}")
        require(f"REVOKE ALL ON public.{table} FROM PUBLIC,anon,authenticated" in MIGRATION,
                f"Direct authenticated table access must remain closed for {table}")

    require("FOR UPDATE" in MIGRATION, "Source-object edits must lock the current row")
    require("v_object.version <> p_expected_version" in MIGRATION, "Optimistic version check is missing")
    require("manager_import_source_object_versions" in MIGRATION, "Append-only edit history is missing")
    require("public.link_manager_import_source_objects_to_masters" in MIGRATION, "Master-record linking RPC is missing")
    require("public.apply_manager_import_source_object" in MIGRATION, "Explicit master-record apply RPC is missing")
    require("public.update_item(" in MIGRATION and "public.update_contact(" in MIGRATION and "public.update_account(" in MIGRATION,
            "Apply must use the existing audited master-data update RPCs")
    require("applied_version=version" in MIGRATION, "Applied source version tracking is missing")
    require("private.has_permission(p_company_id,'settings:manage')" in MIGRATION,
            "Source archive read/write RPCs must require settings:manage")
    require("pg_column_size(p_payload) > 1048576" in MIGRATION, "JSON edit payload size limit is missing")

    for forbidden in (
        "INSERT INTO public.invoices",
        "UPDATE public.invoices",
        "INSERT INTO public.payments",
        "UPDATE public.payments",
        "INSERT INTO public.journal_entries",
        "UPDATE public.journal_entries",
        "INSERT INTO public.stock_movements",
        "UPDATE public.stock_movements",
        "INSERT INTO public.work_orders",
        "UPDATE public.work_orders",
        "UPDATE public.items",
        "UPDATE public.contacts",
        "UPDATE public.accounts",
    ):
        require(forbidden.lower() not in MIGRATION.lower(), f"Archive migration must not mutate operational data: {forbidden}")

    require("ManagerObject.GetTypeByGuid" in DECODER, "Decoder must resolve Manager's native object type")
    require("Serializer.NonGeneric.Deserialize" in DECODER, "Decoder must use Manager's protobuf model")
    require('"raw_payload_base64"' in DECODER, "Decoder must preserve the exact original object payload")

    for table in ("manager_import_source_objects", "manager_import_source_changes"):
        require(f'"{table}"' in IMPORTER, f"Importer must write {table}")
    require("resolution=ignore-duplicates" in IMPORTER, "Importer must be safe to retry")
    require("import simplejson as json" in IMPORTER and "use_decimal=True" in IMPORTER,
            "Importer must preserve exact decimal precision in Manager JSON payloads")
    if simplejson is not None:
        decimal_payload = simplejson.loads(
            '{"price":12345678901234567890.123456789}', use_decimal=True
        )
        require(decimal_payload["price"] == Decimal("12345678901234567890.123456789"),
                "Manager monetary decimals must not be rounded through binary floats")
        require(simplejson.dumps(decimal_payload, use_decimal=True, separators=(",", ":")) == '{"price":12345678901234567890.123456789}',
                "Manager monetary decimals must round-trip as exact JSON numbers")
    else:
        require("simplejson==3.20.1" in WORKFLOW,
                "Dedicated archive workflow must install the pinned Decimal-safe JSON library")
    require("source_file_sha256" in IMPORTER, "Importer must verify source file identity")
    require("link_manager_import_source_objects_to_masters" in IMPORTER,
            "Importer must link decoded items, contacts and accounts to their existing master records")
    require("manager_import_source_files" in IMPORTER and "import_jobs" in IMPORTER,
            "Importer must record source-file and job metadata")
    for forbidden in ("public.invoices", "public.payments", "public.journal_entries", "public.stock_movements"):
        require(forbidden not in IMPORTER, f"Importer must not write operational tables: {forbidden}")

    for rpc in (
        "get_manager_import_source_object_types",
        "get_manager_import_source_objects",
        "update_manager_import_source_object",
        "get_manager_import_source_object_versions",
        "apply_manager_import_source_object",
    ):
        require(rpc in UI, f"Manager source archive UI is missing {rpc}")
    require("data-source-apply" in UI and "applySourceObject" in UI,
            "UI must expose explicit reviewed apply for supported master records")
    require("لا يغيّر القيود أو الأرصدة التشغيلية" in UI,
            "UI must clearly distinguish source-archive edits from operational ledger changes")

    require("workflow_run:" in WORKFLOW and "Deploy MSFactory Production" in WORKFLOW,
            "Source archive import must follow a successful production deployment")
    require("workflow_dispatch:" in WORKFLOW, "Manual re-import workflow must be available")
    require("--check-only" in WORKFLOW and "already_complete" in WORKFLOW,
            "Successful source imports must be skipped on subsequent deployments")
    require("SUPABASE_SERVICE_ROLE_KEY" in WORKFLOW, "Private source import requires the service-role secret")
    require("secrets.SUPABASE_DB_URL" in WORKFLOW, "Importer must use the existing production Supabase URL secret")
    require("managerhq/Manager" in WORKFLOW and "9d7dee5a3843bca190356ddfe519cec826f6f7fc" in WORKFLOW,
            "Manager decoder source must remain pinned to the audited commit")

    print("Manager source archive static tests passed.")


if __name__ == "__main__":
    main()



def test_github_output_values_use_real_line_terminators():
    assert r'output.write(f"{name}={value}\n")' in IMPORTER
    assert r'output.write(f"{name}={value}\\n")' not in IMPORTER


def test_manager_archive_pagination_uses_query_offsets_without_conflicting_range_headers():
    start = IMPORTER.index("def get_all(")
    end = IMPORTER.index("\n\ndef read_jsonl", start)
    get_all_source = IMPORTER[start:end]
    assert 'limit={page_size}&offset={start}' in get_all_source
    assert '"Range":' not in get_all_source
    assert IMPORTER.count("&order=id.asc") == 6, "all archive pagination reads must use a stable primary-key order"


def test_manager_archive_completion_reconciles_legacy_report_flags():
    assert 'source_report["manager_semantic_decode"] = "complete"' in IMPORTER
    assert 'financial_report["manager_database_semantic_decode"] = "complete"' in IMPORTER
    assert 'report["manager_database_semantic_decode"] = "complete"' in IMPORTER

def test_manager_source_account_linker_uses_matching_group_expression_and_privileges():
    assert "SELECT lower(btrim(a.source_name)) AS source_key" in LINK_MIGRATION
    assert "GROUP BY lower(btrim(a.source_name))" in LINK_MIGRATION
    assert "count(DISTINCT lower(btrim(a2.source_name)))" in LINK_MIGRATION
    assert "SELECT lower(a.source_name) AS source_key" not in LINK_MIGRATION
    assert "REVOKE ALL ON FUNCTION public.link_manager_import_source_objects_to_masters(integer,integer)" in LINK_MIGRATION
    assert "GRANT EXECUTE ON FUNCTION public.link_manager_import_source_objects_to_masters(integer,integer)" in LINK_MIGRATION


def test_manager_source_object_list_rpc_qualifies_job_id_away_from_out_parameter():
    start = LIST_RPC_MIGRATION.index("CREATE OR REPLACE FUNCTION public.get_manager_import_source_objects")
    definition = LIST_RPC_MIGRATION[start:]
    assert "FROM public.import_jobs AS j" in definition
    assert "CREATE OR REPLACE FUNCTION public.get_manager_import_source_object_types" in LIST_RPC_MIGRATION
    assert "o.source_type::text" in LIST_RPC_MIGRATION
    assert "o.decode_status::text" in LIST_RPC_MIGRATION
    assert "o.mapping_status::text" in LIST_RPC_MIGRATION
    assert "o.mapped_entity::text" in LIST_RPC_MIGRATION
    assert "WHERE j.id=p_job_id" in definition
    assert "j.company_id=p_company_id" in definition
    assert "j.source='manager_local_file'" in definition
    assert "WHERE id=p_job_id" not in definition
    returns_clause = definition.split("RETURNS TABLE(", 1)[1].split(")", 1)[0]
    assert returns_clause.lstrip().startswith("id bigint,")


def test_manager_source_images_are_stored_in_postgres_with_versioned_editing():
    for table in ("manager_import_source_images", "manager_import_source_image_versions"):
        assert f"CREATE TABLE IF NOT EXISTS public.{table}" in IMAGE_MIGRATION
        assert f"ALTER TABLE public.{table} ENABLE ROW LEVEL SECURITY" in IMAGE_MIGRATION
        assert f"REVOKE ALL ON public.{table} FROM PUBLIC,anon,authenticated" in IMAGE_MIGRATION
    assert "content bytea NOT NULL" in IMAGE_MIGRATION
    assert "extensions.digest(v_content,'sha256')" in IMAGE_MIGRATION
    assert "public.upsert_manager_import_source_image" in IMAGE_MIGRATION
    assert "public.get_manager_import_source_images" in IMAGE_MIGRATION
    assert "public.get_manager_import_source_image" in IMAGE_MIGRATION
    assert "public.update_manager_import_source_image" in IMAGE_MIGRATION
    assert "private.has_permission(p_company_id,'settings:manage')" in IMAGE_MIGRATION
    assert "p_expected_version IS NULL OR v_image.version<>p_expected_version" in IMAGE_MIGRATION
    assert "p_source_image_key IS NULL" in IMAGE_MIGRATION
    assert "p_source_file_sha256" in IMAGE_MIGRATION
    assert "manager_import_source_image_versions" in IMAGE_MIGRATION
    assert "request.jwt.claims" in IMAGE_MIGRATION and "service_role" in IMAGE_MIGRATION
    for forbidden in ("INSERT INTO public.invoices", "INSERT INTO public.payments",
                      "INSERT INTO public.journal_entries", "INSERT INTO public.stock_movements"):
        assert forbidden.lower() not in IMAGE_MIGRATION.lower()


def test_manager_source_archive_rechecks_image_count_and_hashes_before_skipping_import():
    start = IMPORTER.index("def archive_state(")
    end = IMPORTER.index("\n\ndef set_github_output", start)
    source = IMPORTER[start:end]
    assert "manager_import_source_images" in source
    assert 'metadata.get("images_total")' in source
    assert "images_complete" in source
    assert "source_file_sha256" in source
    assert "images_total" in IMPORTER


def test_decoder_exports_manager_images_with_exact_bytes_and_hash():
    assert '"images.jsonl"' in DECODER
    assert "DecodeImageRow(ApplicationData.Image row)" in DECODER
    assert '"content_base64"' in DECODER
    assert '"content_sha256"' in DECODER
    assert "images_bytes_total" in DECODER
    assert "ApplicationData.Image" in DECODER


def test_importer_stores_and_reconciles_manager_images_in_postgres():
    assert "manager_import_source_images" in IMPORTER
    assert "upsert_manager_import_source_image" in IMPORTER
    assert 'metadata.get("images_total")' in IMPORTER
    assert "Image archive hash mismatch" in IMPORTER
    assert '"images_storage": "postgres_bytea"' in IMPORTER
    assert '"/rest/v1/manager_import_source_images?' in IMPORTER


def test_manager_history_loads_image_metadata_and_fetches_image_bytes_on_demand():
    assert '"get_manager_import_source_images"' in UI
    assert '"get_manager_import_source_image"' in UI
    assert "async function loadSourceImages()" in UI
    assert "async function viewSourceImage(key)" in UI
    assert "await loadSourceImages()" in UI
    assert "content_base64" in UI
