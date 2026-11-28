"""Regression guards for the cross-agent MSFactory delivery workflow."""

from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]


def test_all_agent_entrypoints_delegate_to_canonical_rulebook():
    assert "@AGENTS.md" in (ROOT / "CLAUDE.md").read_text(encoding="utf-8")
    assert "AGENTS.md" in (ROOT / "GEMINI.md").read_text(encoding="utf-8")
    assert "AGENTS.md" in (ROOT / ".github" / "copilot-instructions.md").read_text(encoding="utf-8")


def test_workflow_document_preserves_resume_and_acceptance_contract():
    text = (ROOT / "docs" / "AI_AGENT_WORKFLOW_AR.md").read_text(encoding="utf-8")
    for token in ("AC-01", "Draft PR", "نقطة الاستئناف", "مراجعة مستقلة", "SHA الحالي", "READY_FOR_OWNER"):
        assert token in text, f"Agent workflow contract is missing: {token}"


def test_pr_template_has_persistent_task_ledger_and_evidence_sections():
    text = (ROOT / ".github" / "pull_request_template.md").read_text(encoding="utf-8")
    for heading in (
        "## طلب المستخدم",
        "## شروط القبول (AC)",
        "## سجل التنفيذ والاستئناف",
        "## مصفوفة تتبع المتطلبات",
        "## الاختبارات والتحقق",
        "## المراجعة المستقلة",
        "## قائمة التسليم",
    ):
        assert heading in text, f"PR template is missing: {heading}"


def test_delivery_gate_requires_current_head_independent_approval():
    text = (ROOT / ".github" / "workflows" / "agent-delivery-gate.yml").read_text(encoding="utf-8")
    assert "review.user.login !== pr.user.login" in text
    assert "review.commit_id === pr.head.sha" in text
    assert 'body.includes("- [ ]")' in text
    assert "pr.draft" in text
