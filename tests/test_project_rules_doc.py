"""Guards the project rulebook so it cannot be weakened silently.

The rules in AGENTS.md are binding for every task on this repository. This test
fails when the file disappears, its version marker is lost, or any of its
numbered sections (1-17) is removed or renumbered.
"""

import re
from pathlib import Path

REPO_ROOT = Path(__file__).resolve().parents[1]
RULES = REPO_ROOT / "AGENTS.md"
PR_TEMPLATE = REPO_ROOT / ".github" / "pull_request_template.md"

EXPECTED_VERSION = "2.1"
EXPECTED_SECTIONS = set(range(1, 18))


def test_rules_file_exists():
    assert RULES.is_file(), "AGENTS.md is the canonical rulebook and must exist at the repo root"


def test_rules_version_marker_present():
    head = RULES.read_text(encoding="utf-8")[:400]
    assert f"msfactory-rules: version={EXPECTED_VERSION}" in head, (
        "AGENTS.md must start with the machine-readable version marker"
    )


def test_all_rule_sections_present():
    text = RULES.read_text(encoding="utf-8")
    numbers = {int(n) for n in re.findall(r"^## (\d+)\.", text, flags=re.MULTILINE)}
    missing = sorted(EXPECTED_SECTIONS - numbers)
    assert not missing, f"AGENTS.md is missing rule sections: {missing}"


def test_rules_pin_canonical_repository_and_branch():
    text = RULES.read_text(encoding="utf-8")
    assert "Mahmoudmongy/MSFactory" in text
    assert "`main`" in text
    assert "ممنوع استخدام Force Push" in text


def test_priority_order_is_documented():
    text = RULES.read_text(encoding="utf-8")
    assert "## 15. ترتيب الأولويات وحل التعارضات" in text
    assert "الطلب الصريح الأحدث من المستخدم" in text


def test_pr_template_enforces_the_rules():
    assert PR_TEMPLATE.is_file(), "pull request template must exist"
    text = PR_TEMPLATE.read_text(encoding="utf-8")
    for required in ("قاعدة 5", "RLS", "Build", "قاعدة 14"):
        assert required in text, f"PR template lost its '{required}' check"
