from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
AUDIT = (ROOT / "legacy" / "js" / "audit-trail.js").read_text(encoding="utf-8")


def test_audit_log_reads_only_the_active_company_and_is_role_gated():
    assert "supabase.from('audit_logs')" in AUDIT
    assert ".eq('company_id', companyId)" in AUDIT
    assert "getCurrentContext({ fresh: true })" in AUDIT
    assert "['owner','admin'].includes" in AUDIT


def test_audit_log_does_not_offer_unsupported_generic_undo():
    assert "undo_factory_record_change" not in AUDIT
    assert "Reversal is type-specific" in AUDIT
    assert "safe compensating operation" in AUDIT
    assert "deletion is limited to unposted drafts" in AUDIT
