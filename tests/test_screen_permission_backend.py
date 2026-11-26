"""Regression checks for backend per-screen authorization and delete separation."""
from __future__ import annotations

import re
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
MIGRATION = (
    ROOT
    / "supabase"
    / "migrations"
    / "20261125233000_backend_screen_permissions.sql"
).read_text(encoding="utf-8")


def test_screen_access_helper_uses_saved_read_and_write_modes() -> None:
    assert "private.has_screen_access" in MIGRATION
    assert "private.has_any_screen_access" in MIGRATION
    assert "jsonb_typeof(ep.permissions->'screen_access')='object'" in MIGRATION
    assert "IN ('read','write')" in MIGRATION
    assert "COALESCE(ep.permissions->'screen_access'->>p_screen,'none')='write'" in MIGRATION


def test_legacy_employee_permissions_are_upgraded_without_broadening_access() -> None:
    assert "Upgrade already-linked employees while preserving their previous effective grants." in MIGRATION
    assert "UPDATE public.employee_profiles" in MIGRATION
    assert "DELETE FROM public.membership_permissions" in MIGRATION
    trigger_start = MIGRATION.index("CREATE OR REPLACE FUNCTION private.sync_employee_screen_permissions")
    trigger_end = MIGRATION.index("REVOKE ALL ON FUNCTION private.sync_employee_screen_permissions", trigger_start)
    assert "'audit:view'" not in MIGRATION[trigger_start:trigger_end]
    assert "jsonb_array_elements_text(NEW.permissions->'selected')" in MIGRATION
    assert "v_user_write" in MIGRATION
    assert "v_grants:=array_append(v_grants,'user:manage')" in MIGRATION


def test_invoice_payment_and_allocation_reads_are_screen_scoped() -> None:
    assert "CREATE POLICY invoices_screen_scope_read" in MIGRATION
    assert "AS RESTRICTIVE FOR SELECT TO authenticated" in MIGRATION
    assert "kind='sales_return' AND private.has_screen_access(company_id,'sret','read')" in MIGRATION
    assert "kind='purchase_return' AND private.has_screen_access(company_id,'pret','read')" in MIGRATION
    assert "CREATE POLICY payments_screen_scope_read" in MIGRATION
    assert "WHEN 'spend' THEN 'py'" in MIGRATION
    assert "CREATE POLICY payment_allocations_screen_scope_read" in MIGRATION
    fiscal_start = MIGRATION.index("CREATE POLICY fiscal_periods_read")
    fiscal_end = MIGRATION.index(";", fiscal_start)
    assert "ARRAY['je','rep','statements','tl','ai','set']" in MIGRATION[fiscal_start:fiscal_end]


def test_contact_account_and_stock_writes_are_screen_scoped() -> None:
    assert "DROP POLICY IF EXISTS contacts_manage ON public.contacts" in MIGRATION
    assert "private.can_manage_contact(company_id,kind)" in MIGRATION
    assert "IF v_profile_id IS NULL OR NOT private.has_permission(p_company_id,'contact:manage')" not in MIGRATION
    assert "private.has_screen_access(p_company_id,'coa','write')" in MIGRATION
    assert "private.has_screen_access(p_company_id,'bank','write')" in MIGRATION
    assert "private.delete_item_group_screen_internal" in MIGRATION
    assert "private.reverse_inventory_damage_screen_internal" in MIGRATION
    assert "CREATE POLICY contacts_insert" in MIGRATION
    assert "CREATE POLICY contacts_update" in MIGRATION
    assert "CREATE POLICY contacts_delete" in MIGRATION
    assert "CREATE OR REPLACE FUNCTION public.update_contact" in MIGRATION
    assert "CREATE OR REPLACE FUNCTION public.delete_contact" in MIGRATION
    assert "private.create_account_screen_internal" in MIGRATION
    assert "private.update_account_screen_internal" in MIGRATION
    assert "private.delete_account_screen_internal" in MIGRATION
    batch_start = MIGRATION.index("CREATE OR REPLACE FUNCTION private.create_payment_batch_screen_internal")
    batch_end = MIGRATION.index("CREATE OR REPLACE FUNCTION public.create_account", batch_start)
    assert "document:delete" not in MIGRATION[batch_start:batch_end]


def test_cash_screen_cannot_post_or_reverse_general_journals() -> None:
    assert "private.journal_entry_has_cash_account" in MIGRATION
    assert "private.journal_entry_is_cash_only" in MIGRATION
    assert "cash-transfer:%" in MIGRATION
    assert "A cash transfer requires bank write access and cash accounts only" in MIGRATION
    assert "Journal or cash-transfer screen write permission is required" in MIGRATION


def test_delete_permission_is_required_for_destructive_operations() -> None:
    assert "private.has_permission(p_company_id,'document:delete')" in MIGRATION
    assert "contacts_delete" in MIGRATION
    assert "accounts_delete" in MIGRATION
    assert "items_delete_requires_document_delete" in MIGRATION
    assert "item_groups_delete_requires_document_delete" in MIGRATION
    assert "employee_profiles_delete_requires_document_delete" in MIGRATION
    assert "profiles_read_employee_screen" in MIGRATION


def test_audit_log_is_owner_admin_only_at_the_database_layer() -> None:
    assert "audit_logs_owner_admin_only" in MIGRATION
    assert "m.role IN ('owner','admin')" in MIGRATION
    assert "audit:view" in MIGRATION


def test_frontend_employee_permission_keys_match_backend_allowlist() -> None:
    app = (ROOT / "legacy" / "js" / "app.js").read_text(encoding="utf-8")
    frontend_match = re.search(r"const EMPLOYEE_PERMISSION_SCREEN_IDS=\[(.*?)\];", app, re.S)
    backend_match = re.search(
        r"WHERE a.screen NOT IN \((.*?)\) OR a.mode NOT IN",
        MIGRATION,
        re.S,
    )
    assert frontend_match and backend_match
    frontend_keys = re.findall(r'"([a-z]+)"', frontend_match.group(1))
    backend_keys = re.findall(r"'([a-z]+)'", backend_match.group(1))
    assert frontend_keys == backend_keys
    assert '"dash"' not in frontend_match.group(1)
    assert "return T.filter(([screen])=>allowed.has(screen));" in app
    assert "filter(([screen])=>allowed.has(screen))" in app
    assert "U(employeePermissionScreens(),t=>" in app
    assert "const screens=employeePermissionScreens().map(([screen])=>screen);" in app
    assert "screen_access:normalizedScreenAccess" in app
