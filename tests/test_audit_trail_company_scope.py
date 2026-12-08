from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
AUDIT = (ROOT / "legacy" / "js" / "audit-trail.js").read_text(encoding="utf-8")
SUPABASE = (ROOT / "legacy" / "js" / "supabase.js").read_text(encoding="utf-8")


def test_audit_log_reads_only_the_active_company_and_uses_effective_audit_permission():
    assert "supabase.from('audit_logs')" in AUDIT
    assert ".eq('company_id', companyId)" in AUDIT
    assert "getCurrentContext({ fresh: true })" in AUDIT
    assert "context.legacyProfile?.permissions?.audit_view !== true" in AUDIT
    assert "permissions.audit_view = ['owner','admin'].includes(role) && hasDirectPermission('audit:view')" in SUPABASE
    assert "if (role === 'accountant') return ['account:manage','journal:manage','document:delete'].includes(key)" in SUPABASE


def test_audit_log_does_not_offer_unsupported_generic_undo():
    assert "undo_factory_record_change" not in AUDIT
    assert "Reversal is type-specific" in AUDIT
    assert "safe compensating operation" in AUDIT
    assert "deletion is limited to unposted drafts" in AUDIT


def test_audit_default_period_is_synced_after_database_hydration():
    assert "function syncAuditPeriodAfterHydration()" in AUDIT
    assert "window.__factoryDatabaseFirstReady === true" in AUDIT
    assert "window.addEventListener('factory-database-ready', syncAuditPeriodAfterHydration, { once: true })" in AUDIT
    assert "if (panel && panel.style.display !== 'block') resetAuditPeriod()" in AUDIT
