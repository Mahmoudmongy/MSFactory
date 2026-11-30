from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
MIGRATION = (ROOT / "supabase/migrations/20261201020000_compact_factory_bootstrap_payload.sql").read_text(encoding="utf-8")
READER = (ROOT / "legacy/js/read-bridge.js").read_text(encoding="utf-8")


def test_bootstrap_payload_contains_all_fields_consumed_by_read_bridge():
    required = {
        "accounts": ("id", "code", "name", "name_ar", "type", "currency", "parent_id", "is_group", "is_active"),
        "contacts": ("id", "name", "kind", "phone", "address", "is_active", "governorate", "city", "trade_type"),
        "invoices": ("id", "kind", "number", "contact_id", "issue_date", "due_date", "status", "notes", "currency", "subtotal", "discount_total", "tax_total", "total", "amount_paid", "return_of_id"),
        "payments": ("id", "kind", "number", "contact_id", "date", "amount", "bank_account_id", "reference", "journal_entry_id", "batch_key", "reversed_at"),
        "journal": ("id", "entry_date", "reference", "memo", "source_type", "source_id"),
        "items": ("id", "code", "name", "name_ar", "item_group_id", "base_unit_id", "purchase_price", "sale_price"),
        "units": ("id", "code", "name", "name_ar", "is_active"),
        "item_groups": ("id", "name", "parent_id"),
        "stock": ("item_id", "item_code", "item_name", "item_name_ar", "variant_id", "variant_code", "colour", "size", "unit", "warehouse_id", "quantity", "value", "unit_cost"),
        "movements": ("movement_date", "item_id", "warehouse_id", "quantity", "total_cost", "reference", "kind", "source_type"),
        "warehouses": ("id", "code", "name", "name_ar", "parent_id", "is_group", "kind", "is_active"),
        "work_orders": ("id", "number", "status", "item_id", "warehouse_id", "start_date", "due_date", "notes", "material_cost"),
        "damage_events": ("id", "movement_date", "total_cost", "reason", "reversed_at"),
        "team": ("id", "full_name", "email", "phone1", "phone2", "governorate", "city", "address", "id_image_path", "permissions", "auth_user_id", "username", "role"),
    }
    for collection, fields in required.items():
        assert f"'{collection}'" in MIGRATION, f"missing bootstrap collection: {collection}"
        for field in fields:
            assert f"'{field}'" in MIGRATION, f"missing {collection}.{field}"
    for field in ("quantity", "unit_price", "discount_rate", "tax_rate", "item_id", "variant_id", "warehouse_id", "source_line_id"):
        assert f"'{field}'" in MIGRATION, f"missing invoice line field: {field}"
    for field in ("invoice_id", "amount", "reversed_at"):
        assert f"'{field}'" in MIGRATION, f"missing payment allocation field: {field}"
    for field in ("description", "account_id", "debit", "credit", "contact_id"):
        assert f"'{field}'" in MIGRATION, f"missing journal line field: {field}"
    for field in ("colour", "size", "barcode", "is_active"):
        assert f"'{field}'" in MIGRATION, f"missing item variant field: {field}"
    for field in ("account_id", "amount", "notes", "cost_amount", "planned_quantity", "produced_quantity"):
        assert f"'{field}'" in MIGRATION, f"missing work order child field: {field}"
    for setting in ("company_name", "logo", "currency", "profit_margin_wholesale", "profit_margin_retail", "sidebar_hidden_screens", "tax_number", "phone", "address", "report_period_from", "report_period_to"):
        assert f"'{setting}'" in MIGRATION, f"missing setting: {setting}"
    assert "SECURITY INVOKER" in MIGRATION
    assert "SET search_path = ''" in MIGRATION
    assert "auth.uid()" in MIGRATION
    assert "p.is_active IS TRUE" in MIGRATION
    assert "m.is_active IS TRUE" in MIGRATION
    assert "c.is_active IS TRUE" in MIGRATION
    assert "to_jsonb(" not in MIGRATION, "bootstrap must not return unused full table rows"


def test_compact_payload_contract_stays_aligned_with_the_reader():
    assert "groups: data.item_groups || []" in READER
    assert "damageEvents: data.damage_events || []" in READER
    assert "workOrders: data.work_orders || []" in READER
    assert "settings: data.settings ? { settings: data.settings }" in READER
    assert "data.journal || []" in READER
    assert "data.invoices || []" in READER
    assert "data.payments || []" in READER
    assert "data.movements || []" in READER
    assert "data.workOrders || []" in READER


def test_rls_hot_paths_evaluate_auth_uid_once_per_statement():
    assert "DROP POLICY IF EXISTS profiles_update_self" in MIGRATION
    assert "USING (auth_user_id = (SELECT auth.uid()))" in MIGRATION
    assert "WITH CHECK (auth_user_id = (SELECT auth.uid()))" in MIGRATION
    assert "DROP POLICY IF EXISTS manager_import_account_maps_select_owner_admin" in MIGRATION
    assert "p.auth_user_id=(SELECT auth.uid())" in MIGRATION
    assert "p.is_active IS TRUE" in MIGRATION
    assert "m.is_active IS TRUE" in MIGRATION
    assert "m.role IN ('owner','admin')" in MIGRATION
