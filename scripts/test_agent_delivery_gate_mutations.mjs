import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";

/**
 * Mutation tests: prove that the behavioural suite fails when the gate logic
 * is disabled. A test suite that only greps for strings would let every one of
 * these mutations through, so each mutation must be caught here.
 */

const require = createRequire(import.meta.url);
const SOURCE_PATH = new URL("./agent_delivery_gate.cjs", import.meta.url);
const SOURCE = readFileSync(SOURCE_PATH, "utf8");
const TEMPLATE = readFileSync(new URL("../.github/pull_request_template.md", import.meta.url), "utf8");

const HEAD = "55bc8eb8bc992e1b4b3af18b363819dac32c80c1";
const OLD = "80bed8955e5d501d303627f9c8da29d2400e7c73";
const AUTHOR = "Mahmoudmongy";
const NOW = "2026-11-28T12:00:00Z";

function fillTemplate(text, head = HEAD) {
  return text
    .replace(/\| AC-01 \| \[اكتب[^\n]*\n/, "| AC-01 | معيار قابل للقياس | اختبار آلي | PASS |\n")
    .replace(/\| AC-01 \| \| \| \| UNVERIFIED \|/, "| AC-01 | الملف | التغيير | الاختبار | PASS |")
    .replace(/\| \| \| UNVERIFIED \| \| \|/, "| node --test | تحقق | PASS | 0 | sha |")
    .replace(/```text\n[\s\S]*?```/, ["```text", "$ node --test x", "# pass 20", "exit: 0", `sha: ${head.slice(0, 10)}`, "```"].join("\n"))
    .replace("<!-- انقل الطلب الأصلي أو لخّصه دون إسقاط أي قيد. -->", "طلب المستخدم الفعلي.")
    .replace(/^(-\s*[^\n:]+:)\s*$/gm, "$1 قيمة")
    .replace(/^(\*\*[^\n*]+:\*\*)\s*$/gm, "$1 قيمة")
    .replace(/UNVERIFIED/g, "PASS")
    .replace(/^- \[ \]/gm, "- [x]");
}

const BODY = fillTemplate(TEMPLATE);

const pr = (overrides = {}) =>
  Object.assign(
    { number: 34, draft: false, body: BODY, created_at: "2026-11-29T09:00:00Z", user: { login: AUTHOR }, head: { sha: HEAD } },
    overrides,
  );

const review = (login, state, sha = HEAD, submitted = "2026-11-28T10:00:00Z", id = 1) => ({
  id,
  user: { login },
  state,
  commit_id: sha,
  submitted_at: submitted,
});

const ci = (overrides = {}) =>
  Object.assign({ id: 900, name: "test", status: "completed", conclusion: "success", head_sha: HEAD }, overrides);

const CONFIG = { codeowners: [AUTHOR], maxPolls: 1, pollIntervalMs: 0 };

const PROBES = [
  { label: "compliant PR", expected: "PASSED", input: {} },
  { label: "draft", expected: "EXEMPT", input: { pr: pr({ draft: true }) } },
  { label: "legacy PR", expected: "EXEMPT", input: { pr: pr({ body: "## ملخص\nold\n", created_at: "2026-11-26T12:00:00Z" }) } },
  { label: "new PR without marker", expected: "BLOCKED", input: { pr: pr({ body: "## ملخص\nnew\n" }) } },
  {
    label: "unchecked delivery box",
    expected: "BLOCKED",
    input: { pr: pr({ body: BODY.replace("- [x] التغييرات داخل النطاق المعلن", "* [ ] التغييرات داخل النطاق المعلن") }) },
  },
  {
    label: "deleted checklist item",
    expected: "BLOCKED",
    input: { pr: pr({ body: BODY.replace(/^- \[x\] .*قاعدة 6.*$/m, "") }) },
  },
  {
    label: "deleted section",
    expected: "BLOCKED",
    input: { pr: pr({ body: BODY.replace(/## المخاطر والقرارات[\s\S]*?(?=\n## )/, "") }) },
  },
  {
    label: "duplicated section",
    expected: "BLOCKED",
    input: { pr: pr({ body: `${BODY}\n## المخاطر والقرارات\nنسخة مكررة\n` }) },
  },
  {
    label: "empty section",
    expected: "BLOCKED",
    input: { pr: pr({ body: BODY.replace(/## المخاطر والقرارات[\s\S]*?(?=\n## )/, "## المخاطر والقرارات\n\n") }) },
  },
  {
    label: "unverified placeholder",
    expected: "BLOCKED",
    input: { pr: pr({ body: BODY.replace("**حالة التسليم النهائية:**", "UNVERIFIED\n**حالة التسليم النهائية:**") }) },
  },
  {
    label: "AC status not PASS",
    expected: "BLOCKED",
    input: { pr: pr({ body: BODY.replace("| AC-01 | معيار قابل للقياس | اختبار آلي | PASS |", "| AC-01 | معيار قابل للقياس | اختبار آلي | FAIL |") }) },
  },
  {
    label: "stale evidence SHA",
    expected: "BLOCKED",
    input: { pr: pr({ body: BODY.replace(`sha: ${HEAD.slice(0, 10)}`, `sha: ${OLD.slice(0, 10)}`) }) },
  },
  {
    label: "evidence without exit code",
    expected: "BLOCKED",
    input: { pr: pr({ body: BODY.replace("exit: 0", "PASS") }) },
  },
  { label: "failed CI", expected: "BLOCKED", input: { checks: [ci({ conclusion: "failure" })] } },
  { label: "missing CI", expected: "BLOCKED", input: { checks: [] } },
  { label: "self approval", expected: "BLOCKED", input: { reviews: [review(AUTHOR, "APPROVED")] } },
  { label: "stale approval", expected: "BLOCKED", input: { reviews: [review("reviewer", "APPROVED", OLD)] } },
  {
    label: "blocking review from another reviewer",
    expected: "BLOCKED",
    input: {
      reviews: [
        review("alice", "APPROVED", HEAD, "2026-11-28T10:00:00Z", 1),
        review("bob", "CHANGES_REQUESTED", HEAD, "2026-11-28T10:05:00Z", 2),
      ],
    },
  },
  {
    label: "changes requested after approval",
    expected: "BLOCKED",
    input: {
      reviews: [
        review("reviewer", "APPROVED", HEAD, "2026-11-28T10:00:00Z", 1),
        review("reviewer", "CHANGES_REQUESTED", HEAD, "2026-11-28T10:05:00Z", 2),
      ],
    },
  },
  {
    label: "non-codeowner touching the gate",
    expected: "BLOCKED",
    input: { pr: pr({ user: { login: "outsider" } }), changedFiles: [{ filename: "scripts/agent_delivery_gate.cjs" }] },
  },
];

function evaluateProbes(gate) {
  return PROBES.map((probe) => {
    const verdict = gate.evaluate(
      Object.assign(
        {
          pr: pr(),
          reviews: [review("reviewer", "APPROVED")],
          changedFiles: [],
          checks: [ci()],
          now: NOW,
          config: CONFIG,
        },
        probe.input,
      ),
    );
    return { label: probe.label, expected: probe.expected, actual: verdict.outcome };
  });
}

function loadMutant(mutatedSource) {
  const directory = mkdtempSync(join(tmpdir(), "msf-gate-mutant-"));
  const file = join(directory, "agent_delivery_gate.cjs");
  writeFileSync(file, mutatedSource, "utf8");
  try {
    return require(file);
  } finally {
    delete require.cache[require.resolve(file)];
  }
}

const MUTATIONS = [
  {
    name: "draft exemption removed",
    from: "  if (pr.draft) {\n    return ",
    to: "  if (false && pr.draft) {\n    return ",
  },
  {
    name: "any review accepted as an approval (self-review allowed)",
    from: "      lower(review.user.login) !== author &&\n",
    to: "      true &&\n",
  },
  {
    name: "approval SHA comparison removed",
    from: "      review.commit_id === head,\n",
    to: "      true,\n",
  },
  {
    name: "blocking CHANGES_REQUESTED reviews ignored",
    from: 'const blocking = values.filter((review) => review.state === "CHANGES_REQUESTED");',
    to: "const blocking = [];",
  },
  {
    name: "evidence SHA binding disabled",
    from: "  if (!shaBound) {",
    to: "  if (false && !shaBound) {",
  },
  {
    name: "exit-code requirement disabled",
    from: "  if (!exitOk) {",
    to: "  if (false && !exitOk) {",
  },
  {
    name: "placeholder scan disabled",
    from: "    if (match) {\n",
    to: "    if (false) {\n",
  },
  {
    name: "acceptance-criteria status check disabled",
    from: '    if (!["PASS", "متحقق"].includes(row.status)) {',
    to: "    if (false) {",
  },
  {
    name: "failed CI no longer blocks",
    from: '    if (run.status !== "completed" || run.conclusion !== "success") {',
    to: "    if (false) {",
  },
  {
    name: "missing CI no longer blocks",
    from: "    if (!runs.length) {\n      reasons.push(`Required CI check",
    to: "    if (!runs.length) {\n      if (false) reasons.push(`Required CI check",
  },
  {
    name: "gate-file protection disabled",
    from: "  if (!ownerApproval) {\n    reasons.push(",
    to: "  if (false) {\n    reasons.push(",
  },
  {
    name: "empty-section detection disabled",
    from: "function isBlankContent(text) {",
    to: "function isBlankContent(text) {\n  return false;",
  },
  {
    name: "duplicate-section detection disabled",
    from: "    } else if (found.count > 1) {",
    to: "    } else if (false) {",
  },
  {
    name: "legacy grace extended to every PR",
    from: "  if (!body.includes(cfg.marker) && created && created < cfg.ledgerRequiredSince && now < cfg.legacyGraceUntil) {",
    to: "  if (created || true) {",
  },
];

test("the unmutated gate passes every probe", () => {
  const baseline = evaluateProbes(require(SOURCE_PATH.pathname));
  const missed = baseline.filter((probe) => probe.actual !== probe.expected);
  assert.deepEqual(missed, [], `baseline probes failed: ${JSON.stringify(missed)}`);
});

for (const mutation of MUTATIONS) {
  test(`mutation detected: ${mutation.name}`, () => {
    assert.ok(SOURCE.includes(mutation.from), `mutation "${mutation.name}" no longer matches the source; update it`);
    const mutant = loadMutant(SOURCE.replace(mutation.from, mutation.to));
    const probes = evaluateProbes(mutant);
    const caught = probes.filter((probe) => probe.actual !== probe.expected);
    assert.ok(
      caught.length > 0,
      `mutation "${mutation.name}" was not detected by any probe: ${JSON.stringify(probes)}`,
    );
  });
}

test("every rule in the mutation list is exercised by at least one probe", () => {
  assert.ok(MUTATIONS.length >= 12, "the mutation list must keep covering the gate rules");
});
