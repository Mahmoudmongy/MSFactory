"""Guards the project rulebook so it cannot be weakened silently.

The rules in AGENTS.md are binding for every task on this repository. This test
fails when the file disappears, its version marker is lost, or any of its
numbered sections (1-18) is removed or renumbered.

The PR template is also guarded: the restored rule checkboxes (rules 5, 6, 8, 13
and 14) and the task-ledger marker must stay, so a template rewrite cannot
silently drop an existing guard.
"""

import re
from pathlib import Path

REPO_ROOT = Path(__file__).resolve().parents[1]
RULES = REPO_ROOT / "AGENTS.md"
PR_TEMPLATE = REPO_ROOT / ".github" / "pull_request_template.md"

EXPECTED_VERSION = "2.5"
EXPECTED_SECTIONS = set(range(1, 19))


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


def test_large_task_execution_order_is_documented():
    text = RULES.read_text(encoding="utf-8")
    assert "## 18. ترتيب تنفيذ القوائم الكبيرة والاختبارات المجمعة" in text
    assert "لا تشغّل Regression الكامل" in text
    assert "مرحلة التحقق النهائي المجمّع" in text
    assert "host/hostaddr محلي loopback" in text
    assert "اسم قاعدة الاختبار ينتهي بـ`_test`" in text
    assert "query string" in text or "query" in text
    assert "service/servicefile" in text


def test_rules_pin_canonical_repository_and_branch():
    text = RULES.read_text(encoding="utf-8")
    assert "Mahmoudmongy/MSFactory" in text
    assert "`main`" in text
    assert "ممنوع استخدام Force Push" in text


def test_priority_order_is_documented():
    text = RULES.read_text(encoding="utf-8")
    assert "## 15. ترتيب الأولويات وحل التعارضات" in text
    assert "الطلب الصريح الأحدث من المستخدم" in text


LEDGER_MARKER = "<!-- msfactory-task-ledger: v1 -->"

CHECKLIST_GUARDS = [
    "كل متطلبات المستخدم ممثلة بمعايير AC",
    "كل معيار AC مرتبط بتغيير ودليل تحقق حديث",
    "التغييرات داخل النطاق المعلن",
    "اختبارات regression",
    "CI وBuild نجحا على آخر SHA",
    "لم تتعطل الوظائف السابقة ذات الصلة",
    "مراجعة diff والتكرار والأمان والبيانات",
    "فحص فني ذاتي للكود والاختبارات والأمان",
    "لا توجد ملاحظات مانعة",
    "حالة الدمج والنشر وMigrations موثقة",
    "لا يوجد تنفيذ جديد بجانب تنفيذ قديم",
    "لم تُحذف ملفات أو مكونات قبل التحقق من عدم استخدامها",
    "لم تتغير الواجهة المعتمدة",
    "ملفات MD المحدثة تعكس الحالة الفعلية",
    "تم فحص أثر التعديل على الجداول والعلاقات وسياسات RLS",
]


def test_pr_template_enforces_the_rules():
    assert PR_TEMPLATE.is_file(), "pull request template must exist"
    text = PR_TEMPLATE.read_text(encoding="utf-8")
    assert LEDGER_MARKER in text, "PR template must carry the task-ledger marker the gate looks for"
    for required in ("قاعدة 5", "قاعدة 6", "قاعدة 8", "قاعدة 13", "قاعدة 14", "RLS", "Build"):
        assert required in text, f"PR template lost its '{required}' check"
    unchecked = [line for line in text.splitlines() if line.startswith("- [ ]")]
    assert len(unchecked) == len(CHECKLIST_GUARDS), (
        f"PR template must ship exactly {len(CHECKLIST_GUARDS)} enforceable checklist items, found {len(unchecked)}"
    )
    for guard in CHECKLIST_GUARDS:
        assert f"- [ ] {guard}" in text, f"PR template lost the checklist guard: {guard}"
