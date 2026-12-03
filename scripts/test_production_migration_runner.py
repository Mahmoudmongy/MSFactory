"""Guard the manual Production migration runner against list/history drift."""
import ast
import pathlib

ROOT = pathlib.Path(__file__).resolve().parents[1]
APPLY_PATH = ROOT / "scripts/apply_migrations.py"
VERIFY_PATH = ROOT / "scripts/verify_migrations.py"
WORKFLOW_PATH = ROOT / ".github/workflows/apply-pending-migrations.yml"
PREVIEW_WORKFLOW_PATH = ROOT / ".github/workflows/deploy-preview.yml"
PRODUCTION_WORKFLOW_PATH = ROOT / ".github/workflows/deploy-production.yml"
CI_WORKFLOW_PATH = ROOT / ".github/workflows/ci.yml"

EXPECTED_VERSIONS = (
    "20261129220000",
    "20261129230000",
    "20261130180000",
    "20261130190000",
    "20261130200000",
    "20261130210000",
    "20261130220000",
    "20261201020000",
    "20261201030000",
    "20261201040000",
    "20261201050000",
    "20261201091254",
    "20261201110000",
    "20261201170000",
    "20261201190000",
    "20261201200000",
    "20261201210000",
    "20261201220000",
    "20261202171653",
    "20261202172047",
    "20261202180000",
    "20261202210000",
    "20261202230000",
    "20261203000000",
    "20261203010000",
    "20261203020000",
    "20261203030000",
    "20261203040000",
    "20261203050000",
    "20261203060000",
)

EXPECTED_FUNCTIONS = {
    ("public", "reverse_payment"),
    ("public", "update_payment_batch"),
    ("private", "reverse_payment_screen_internal"),
    ("private", "update_payment_batch_screen_internal"),
    ("private", "is_manager_imported_record"),
    ("private", "rebuild_manager_import_stock_layers"),
    ("private", "update_manager_import_sales_invoice_internal"),
    ("private", "void_invoice_screen_internal"),
    ("public", "update_invoice_draft"),
    ("public", "create_item_with_variants"),
    ("public", "update_item"),
    ("private", "journal_entry_is_cash_only"),
    ("private", "manager_import_sales_invoice_editable"),
    ("private", "create_payment_batch_screen_internal"),
    ("public", "create_payment_batch"),
    ("public", "delete_invoice_draft"),
    ("public", "issue_invoice"),
    ("public", "void_invoice"),
    ("public", "reverse_journal_entry"),
    ("private", "post_journal_entry_screen_internal"),
    ("private", "reverse_journal_entry_screen_internal"),
    ("public", "update_journal_entry"),
    ("public", "update_work_order"),
    ("private", "assert_manager_work_order_mutable"),
    ("private", "start_work_order_manager_atomic_internal"),
    ("private", "complete_work_order_manager_atomic_internal"),
    ("private", "add_work_order_cost_manager_atomic_internal"),
    ("private", "cancel_work_order_manager_atomic_internal"),
    ("private", "prevent_closed_manual_journal_entry_edit"),
    ("public", "start_work_order"),
    ("public", "complete_work_order"),
    ("public", "add_work_order_cost"),
    ("public", "cancel_work_order"),
    ("public", "allocate_manager_import_payments"),
    ("public", "reconcile_manager_import_stock"),
    ("public", "factory_load_bootstrap"),
    ("private", "factory_load_bootstrap_base"),
    ("private", "has_any_screen_access"),
    ("public", "link_manager_import_source_objects_to_masters"),
    ("public", "get_manager_import_source_objects"),
    ("public", "get_manager_import_source_object_types"),
    ("public", "upsert_manager_import_source_image"),
    ("public", "get_manager_import_source_images"),
    ("public", "get_manager_import_source_image"),
    ("public", "update_manager_import_source_image"),
}


def assigned_literal(source, name):
    tree = ast.parse(source)
    for node in tree.body:
        if isinstance(node, ast.Assign) and any(
            isinstance(target, ast.Name) and target.id == name for target in node.targets
        ):
            return ast.literal_eval(node.value)
    raise AssertionError(f"Missing literal assignment: {name}")


apply_source = APPLY_PATH.read_text(encoding="utf-8")
verify_source = VERIFY_PATH.read_text(encoding="utf-8")
workflow_source = WORKFLOW_PATH.read_text(encoding="utf-8")
preview_workflow_source = PREVIEW_WORKFLOW_PATH.read_text(encoding="utf-8")
production_workflow_source = PRODUCTION_WORKFLOW_PATH.read_text(encoding="utf-8")
ci_workflow_source = CI_WORKFLOW_PATH.read_text(encoding="utf-8")

compile(apply_source, str(APPLY_PATH), "exec")
compile(verify_source, str(VERIFY_PATH), "exec")

migration_paths = assigned_literal(apply_source, "MIGRATIONS")
apply_versions = tuple(pathlib.Path(path).name.split("_")[0] for path in migration_paths)
verify_versions = assigned_literal(verify_source, "MIGRATION_VERSIONS")
expected_versions = EXPECTED_VERSIONS

assert apply_versions == expected_versions, (apply_versions, expected_versions)
assert tuple(verify_versions) == expected_versions, (verify_versions, expected_versions)
apply_aliases = assigned_literal(apply_source, "VERSION_ALIASES")
verify_aliases = assigned_literal(verify_source, "MIGRATION_VERSION_ALIASES")
assert apply_aliases == verify_aliases == {"20261201170000": ("20261201171729",)}
assert "\\n" not in verify_source, "SQL strings must contain real newlines, not literal backslash-n sequences"

expected_functions = assigned_literal(verify_source, "EXPECTED")
assert set(expected_functions) == EXPECTED_FUNCTIONS, (
    set(expected_functions) ^ EXPECTED_FUNCTIONS
)

assert "workflow_dispatch:" in workflow_source
assert "if: inputs.confirm == 'APPLY'" in workflow_source
assert "python3 scripts/apply_migrations.py" in workflow_source
assert "python3 scripts/verify_migrations.py" in workflow_source
assert "on:\n  push:" not in workflow_source

assert "on conflict do nothing" in apply_source.lower()
assert "already_versions" in apply_source
assert "history_versions = list(dict.fromkeys(" in apply_source
assert "alias for aliases in VERSION_ALIASES.values()" in apply_source
assert "has_function_privilege" in verify_source
normalized_verify = "".join(verify_source.lower().split())
assert "anon_reverse_journal" in verify_source
assert "authenticated_reverse_journal" in verify_source

grant_checks = {}
for node in ast.walk(ast.parse(verify_source)):
    if not (
        isinstance(node, ast.For)
        and isinstance(node.target, ast.Name)
        and node.target.id == "key"
        and node.body
        and isinstance(node.body[0], ast.If)
    ):
        continue
    condition = ast.unparse(node.body[0].test)
    if condition == "grants.get(key) is not False":
        grant_checks["false"] = ast.literal_eval(node.iter)
    elif condition == "grants.get(key) is not True":
        grant_checks["true"] = ast.literal_eval(node.iter)
assert "false" in grant_checks and "true" in grant_checks
least_privilege_keys = grant_checks["false"]
authenticated_grant_keys = grant_checks["true"]
for private_helper in (
    "authenticated_private_post_journal",
    "authenticated_private_reverse_journal",
):
    assert private_helper in least_privilege_keys
    assert private_helper not in authenticated_grant_keys
assert "v_original.source_typeisdistinctfrom'manual'" in normalized_verify
for deployment in (preview_workflow_source, production_workflow_source):
    assert "group: msfactory-production-schema-and-deploy" in deployment
    assert "SUPABASE_ACCESS_TOKEN" in deployment
    assert "REF: wgdldjvmjrvpzqivauii" in deployment
    assert "python3 scripts/apply_migrations.py" in deployment
    assert "python3 scripts/verify_migrations.py" in deployment
    assert deployment.index("wrangler whoami") < deployment.index("python3 scripts/apply_migrations.py")
    assert deployment.index("python3 scripts/apply_migrations.py") < deployment.index("wrangler deploy")
assert "group: msfactory-production-schema-and-deploy" in workflow_source
assert "branches: ['**']" in ci_workflow_source
assert "github.ref != 'refs/heads/main'" in ci_workflow_source
assert "github.ref != 'refs/heads/preview'" in ci_workflow_source
assert "workflow_run:" in preview_workflow_source
assert 'workflows: ["CI"]' in preview_workflow_source
assert "branches: [preview]" in preview_workflow_source
assert "github.event.workflow_run.conclusion == 'success'" in preview_workflow_source
assert "github.event.workflow_run.event == 'push'" in preview_workflow_source
assert "github.event.workflow_run.head_branch == 'preview'" in preview_workflow_source
assert "ref: ${{ github.event.workflow_run.head_sha }}" in preview_workflow_source
assert "git rev-parse origin/preview" in preview_workflow_source
assert "git fetch origin --no-tags +refs/heads/main:refs/remotes/origin/main +refs/heads/preview:refs/remotes/origin/preview" in preview_workflow_source
assert "git fetch origin --no-tags +refs/heads/main:refs/remotes/origin/main" in production_workflow_source
assert "Reconfirm Preview head immediately before applying Production migrations" in preview_workflow_source
assert "Reconfirm Preview head immediately before Worker deployment" in preview_workflow_source
assert "Reconfirm Main head immediately before applying Production migrations" in production_workflow_source
assert "Reconfirm Main head immediately before Worker deployment" in production_workflow_source
assert preview_workflow_source.index("python3 scripts/verify_migrations.py") < preview_workflow_source.index("Reconfirm Preview head immediately before Worker deployment") < preview_workflow_source.index("wrangler deploy")
assert production_workflow_source.index("python3 scripts/verify_migrations.py") < production_workflow_source.index("Reconfirm Main head immediately before Worker deployment") < production_workflow_source.index("wrangler deploy")
for deployment in (preview_workflow_source, production_workflow_source):
    assert deployment.index("npm run build") < deployment.index("python3 scripts/apply_migrations.py")
    assert deployment.index("python3 scripts/apply_migrations.py") < deployment.index("wrangler deploy")
assert "POLICIES_SQL" in verify_source
assert "document:delete" in verify_source
assert "guard_manual_journal_entry_closed_period" in verify_source
assert "20261202171653" in verify_source
assert "select_count" in verify_source and "restrictive_delete_count" in verify_source

print(
    f"Production migration runner verified: {len(expected_versions)} ordered migrations, "
    f"{len(expected_functions)} function signatures, manual-only workflow."
)
