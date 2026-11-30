"""Contract guards for the cross-agent MSFactory delivery workflow.

These tests protect wiring that the behavioural suite cannot see: the agent
entry points must stay pure pointers, the delivery-gate workflow must keep its
triggers/permissions/pins, and the rulebook must reference files that exist.
The gate rules themselves are exercised by scripts/test_agent_delivery_gate.mjs.
"""

import re
from pathlib import Path

import yaml

ROOT = Path(__file__).resolve().parents[1]
GATE_WORKFLOW = ROOT / ".github" / "workflows" / "agent-delivery-gate.yml"
GATE_LOGIC = ROOT / "scripts" / "agent_delivery_gate.cjs"
GATE_RUNNER = ROOT / "scripts" / "agent_delivery_gate_runner.cjs"
CODEOWNERS = ROOT / ".github" / "CODEOWNERS"
RULES = ROOT / "AGENTS.md"
WORKFLOW_DOC = ROOT / "docs" / "AI_AGENT_WORKFLOW_AR.md"

ENTRY_POINTS = [ROOT / "CLAUDE.md", ROOT / "GEMINI.md", ROOT / ".github" / "copilot-instructions.md"]

# Tokens that only appear when an entry point starts restating binding rules.
RULE_RESTATEMENT_TOKENS = [
    "Draft PR",
    "Approved",
    "approve",
    "APPROVED",
    "CHANGES_REQUESTED",
    "commit_id",
    "مراجعة مستقلة",
    "الدمج",
    "النشر",
    "Production",
    "Migration",
    "Branch protection",
]


def test_agent_entrypoints_are_pointers_to_the_single_rulebook():
    for path in ENTRY_POINTS:
        text = path.read_text(encoding="utf-8")
        assert "AGENTS.md" in text, f"{path.name} must delegate to AGENTS.md"
        assert len(text.splitlines()) <= 8, f"{path.name} is growing rules; keep it a pointer only"
        lowered = text.lower()
        for token in RULE_RESTATEMENT_TOKENS:
            assert token.lower() not in lowered, (
                f"{path.name} restates the binding rule '{token}'; move it to AGENTS.md"
            )


def test_gate_workflow_stays_pinned_and_least_privilege():
    workflow = yaml.safe_load(GATE_WORKFLOW.read_text(encoding="utf-8"))
    triggers = workflow[True]
    assert triggers["pull_request"]["branches"] == ["main"]
    assert set(triggers["pull_request"]["types"]) >= {
        "opened",
        "edited",
        "synchronize",
        "reopened",
        "ready_for_review",
    }
    assert set(triggers["pull_request_review"]["types"]) >= {"submitted", "dismissed"}
    assert "pull_request_target" not in triggers, "the gate must never run with a write token on fork code"
    assert workflow["permissions"] == {"contents": "read", "pull-requests": "read", "checks": "read"}
    assert workflow["concurrency"]["cancel-in-progress"] is True

    job = workflow["jobs"]["agent-delivery-gate"]
    assert job["name"] == "agent-delivery-gate", "the required status check keeps this exact name"
    assert "draft" in job["if"], "drafts must be skipped, never reported as success"
    assert 0 < job["timeout-minutes"] <= 30

    for step in job["steps"]:
        uses = step.get("uses", "")
        if uses:
            _, _, ref = uses.partition("@")
            assert re.fullmatch(r"[0-9a-f]{40}", ref), f"{uses} must be pinned to a commit SHA"
    assert "agent_delivery_gate_runner.cjs" in job["steps"][-1]["with"]["script"]


def test_gate_logic_is_shared_with_the_workflow_and_owned():
    assert GATE_LOGIC.is_file()
    assert GATE_RUNNER.is_file()
    assert "module.exports" in GATE_LOGIC.read_text(encoding="utf-8")
    owners = CODEOWNERS.read_text(encoding="utf-8")
    for protected in (
        ".github/workflows/agent-delivery-gate.yml",
        "scripts/agent_delivery_gate.cjs",
        "scripts/agent_delivery_gate_runner.cjs",
        ".github/pull_request_template.md",
        "AGENTS.md",
    ):
        assert protected in owners, f"{protected} must be owned in CODEOWNERS"


def test_rulebook_references_existing_enforcement_files():
    text = RULES.read_text(encoding="utf-8")
    for referenced in re.findall(r"`([\w./-]+\.(?:cjs|mjs|yml|py|md))`", text):
        candidate = ROOT / referenced
        assert candidate.exists(), f"AGENTS.md references a missing file: {referenced}"


def test_workflow_document_describes_the_shipped_behaviour():
    text = WORKFLOW_DOC.read_text(encoding="utf-8")
    for token in (
        "AC-01",
        "Draft PR",
        "نقطة الاستئناف",
        "مراجعة مستقلة",
        "READY_FOR_OWNER",
        "agent_delivery_gate.cjs",
        "CODEOWNERS",
        "لا يمكن تفعيلها من المستودع",
    ):
        assert token in text, f"Agent workflow documentation is missing: {token}"


def test_pr_template_keeps_the_ledger_marker_and_restored_guards():
    text = (ROOT / ".github" / "pull_request_template.md").read_text(encoding="utf-8")
    assert "<!-- msfactory-task-ledger: v1 -->" in text
    for guard in (
        "لم تتغير الواجهة المعتمدة",
        "ملفات MD المحدثة تعكس الحالة الفعلية",
        "لم تُحذف ملفات أو مكونات قبل التحقق",
        "سياسات RLS",
    ):
        assert guard in text, f"PR template lost the guard: {guard}"
