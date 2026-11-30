import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { createRequire } from "node:module";
import test from "node:test";

const require = createRequire(import.meta.url);
const gate = require("./agent_delivery_gate.cjs");
const runner = require("./agent_delivery_gate_runner.cjs");

const HEAD = "55bc8eb8bc992e1b4b3af18b363819dac32c80c1";
const OLD = "80bed8955e5d501d303627f9c8da29d2400e7c73";
const AUTHOR = "Mahmoudmongy";
const REVIEWER = "independent-reviewer";
const NOW = "2026-11-28T12:00:00Z";
const CONFIG = { codeowners: [AUTHOR], maxPolls: 1, pollIntervalMs: 0 };

const ROOT = new URL("..", import.meta.url).pathname;
const template = await readFile(new URL("../.github/pull_request_template.md", import.meta.url), "utf8");

/** Fill the committed template with valid values, so template and gate cannot drift apart. */
function fillTemplate(templateText, head = HEAD) {
  return templateText
    .replace(/\| AC-01 \| \[اكتب[^\n]*\n/, "| AC-01 | معيار قابل للقياس | اختبار آلي | PASS |\n")
    .replace(/\| AC-01 \| \| \| \| UNVERIFIED \|/, "| AC-01 | الملف | التغيير | الاختبار | PASS |")
    .replace(/\| \| \| UNVERIFIED \| \| \|/, "| node --test | تحقق | PASS | 0 | sha |")
    .replace(/```text\n[\s\S]*?```/, ["```text", "$ node --test scripts/test_agent_delivery_gate.mjs", "# pass 20", "exit: 0", `sha: ${head.slice(0, 10)}`, "```"].join("\n"))
    .replace(/^(-\s*[^\n:]+:)\s*$/gm, "$1 قيمة")
    .replace(/^(\*\*[^\n*]+:\*\*)\s*$/gm, "$1 قيمة")
    .replace("<!-- انقل الطلب الأصلي أو لخّصه دون إسقاط أي قيد. -->", "طلب المستخدم الفعلي.")
    .replace(/UNVERIFIED/g, "PASS")
    .replace(/^- \[ \]/gm, "- [x]");
}

const BASE_BODY = fillTemplate(template);

function pullRequest(overrides = {}) {
  return Object.assign(
    {
      number: 34,
      draft: false,
      body: BASE_BODY,
      created_at: "2026-11-29T09:00:00Z",
      user: { login: AUTHOR },
      head: { sha: HEAD },
      base: { ref: "main", sha: OLD },
    },
    overrides,
  );
}

function review(login, state, sha = HEAD, submitted = "2026-11-28T10:00:00Z", id = 1) {
  return { id, user: { login }, state, commit_id: sha, submitted_at: submitted };
}

function ciRun(overrides = {}) {
  return Object.assign(
    { id: 900, name: "test", status: "completed", conclusion: "success", head_sha: HEAD },
    overrides,
  );
}

function evaluate(overrides = {}) {
  return gate.evaluate(
    Object.assign(
      {
        pr: pullRequest(),
        reviews: [review(REVIEWER, "APPROVED")],
        changedFiles: [],
        checks: [ciRun()],
        now: NOW,
        config: CONFIG,
      },
      overrides,
    ),
  );
}

function codes(verdict) {
  return verdict.reasons.join("\n");
}

// ---------------------------------------------------------------- happy paths

test("complete PR with fresh CI and an independent approval passes", () => {
  const verdict = evaluate();
  assert.equal(verdict.outcome, "PASSED", codes(verdict));
});

test("the committed PR template, once filled in, satisfies the gate", async () => {
  const templateText = await readFile(new URL("../.github/pull_request_template.md", import.meta.url), "utf8");
  for (const heading of gate.REQUIRED_SECTIONS) {
    assert.ok(templateText.includes(heading), `template lost required section ${heading}`);
  }
  for (const item of gate.REQUIRED_CHECKLIST_ITEMS) {
    assert.ok(templateText.includes(item.keyword), `template lost required checklist item ${item.keyword}`);
  }
  assert.equal(gate.evaluate({ pr: pullRequest(), reviews: [review(REVIEWER, "APPROVED")], checks: [ciRun()], now: NOW, config: CONFIG }).outcome, "PASSED");
});

test("an unfilled template is rejected", () => {
  const verdict = evaluate({ pr: pullRequest({ body: template }) });
  assert.equal(verdict.outcome, "BLOCKED");
  assert.match(codes(verdict), /UNVERIFIED|placeholder/);
});

// ------------------------------------------------------- delivery checklist

test("deleting a required checklist item blocks delivery", () => {
  const body = BASE_BODY.replace(/^- \[x\] .*قاعدة 5.*$/m, "");
  const verdict = evaluate({ pr: pullRequest({ body }) });
  assert.equal(verdict.outcome, "BLOCKED");
  assert.match(codes(verdict), /was removed/);
});

test("rewriting an unchecked item with * [ ] markdown is detected", () => {
  const body = BASE_BODY.replace("- [x] التغييرات داخل النطاق المعلن", "* [ ] التغييرات داخل النطاق المعلن");
  const verdict = evaluate({ pr: pullRequest({ body }) });
  assert.equal(verdict.outcome, "BLOCKED");
  assert.match(codes(verdict), /not checked/);
});

test("uppercase [X] and * markers are accepted", () => {
  const body = BASE_BODY.replace("- [x] التغييرات داخل النطاق المعلن", "* [X] التغييرات داخل النطاق المعلن");
  assert.equal(evaluate({ pr: pullRequest({ body }) }).outcome, "PASSED");
});

test("deleting the whole checklist section content blocks delivery", () => {
  const body = BASE_BODY.replace(/## قائمة التسليم[\s\S]*$/, "## قائمة التسليم\nتم.\n");
  const verdict = evaluate({ pr: pullRequest({ body }) });
  assert.equal(verdict.outcome, "BLOCKED");
  assert.match(codes(verdict), /removed/);
});

// ----------------------------------------------------------- required sections

test("deleting a required section blocks delivery", () => {
  const body = BASE_BODY.replace(/## المخاطر والقرارات[\s\S]*?(?=\n## )/, "");
  const verdict = evaluate({ pr: pullRequest({ body }) });
  assert.equal(verdict.outcome, "BLOCKED");
  assert.match(codes(verdict), /missing the required section/);
});

test("an empty required section blocks delivery", () => {
  const body = BASE_BODY.replace(/## المخاطر والقرارات[\s\S]*?(?=\n## )/, "## المخاطر والقرارات\n\n");
  const verdict = evaluate({ pr: pullRequest({ body }) });
  assert.equal(verdict.outcome, "BLOCKED");
  assert.match(codes(verdict), /left the section .* empty/);
});

test("a section that only repeats its own labels counts as empty", () => {
  const body = BASE_BODY.replace(/## المخاطر والقرارات[\s\S]*?(?=\n## )/, "## المخاطر والقرارات\n- مخاطر متبقية:\n- قرارات مطلوبة من المستخدم (إن وجدت):\n");
  const verdict = evaluate({ pr: pullRequest({ body }) });
  assert.equal(verdict.outcome, "BLOCKED");
});

test("duplicating a required section blocks delivery", () => {
  const body = `${BASE_BODY}\n## المخاطر والقرارات\nنسخة مكررة\n`;
  const verdict = evaluate({ pr: pullRequest({ body }) });
  assert.equal(verdict.outcome, "BLOCKED");
  assert.match(codes(verdict), /repeats the section/);
});

// ------------------------------------------------------------ acceptance table

test("an UNVERIFIED acceptance criterion blocks delivery", () => {
  const body = BASE_BODY.replace("| AC-01 | معيار قابل للقياس | اختبار آلي | PASS |", "| AC-01 | معيار قابل للقياس | اختبار آلي | UNVERIFIED |");
  const verdict = evaluate({ pr: pullRequest({ body }) });
  assert.equal(verdict.outcome, "BLOCKED");
});

test("an Arabic 'غير متحقق' status is not accepted as PASS", () => {
  const body = BASE_BODY.replace("| AC-01 | معيار قابل للقياس | اختبار آلي | PASS |", "| AC-01 | معيار قابل للقياس | اختبار آلي | غير متحقق |");
  const verdict = evaluate({ pr: pullRequest({ body }) });
  assert.equal(verdict.outcome, "BLOCKED");
  assert.match(codes(verdict), /غير متحقق/);
});

test("an acceptance criterion missing from the traceability matrix blocks delivery", () => {
  const body = BASE_BODY.replace("| AC-01 | الملف | التغيير | الاختبار | PASS |", "| AC-07 | الملف | التغيير | الاختبار | PASS |");
  const verdict = evaluate({ pr: pullRequest({ body }) });
  assert.equal(verdict.outcome, "BLOCKED");
  assert.match(codes(verdict), /matrix does not reference AC-01/);
});

test("an acceptance table without rows blocks delivery", () => {
  const body = BASE_BODY.replace("| AC-01 | معيار قابل للقياس | اختبار آلي | PASS |\n", "");
  const verdict = evaluate({ pr: pullRequest({ body }) });
  assert.equal(verdict.outcome, "BLOCKED");
  assert.match(codes(verdict), /no AC-xx rows/);
});

// ------------------------------------------------------------ test evidence

test("evidence carrying an old SHA blocks delivery", () => {
  const body = BASE_BODY.replace(`sha: ${HEAD.slice(0, 10)}`, `sha: ${OLD.slice(0, 10)}`);
  const verdict = evaluate({ pr: pullRequest({ body }) });
  assert.equal(verdict.outcome, "BLOCKED");
  assert.match(codes(verdict), /not bound to the current head SHA/);
});

test("an empty evidence block blocks delivery", () => {
  const body = BASE_BODY.replace(/```text\n[\s\S]*?```/, "```text\n\n```");
  const verdict = evaluate({ pr: pullRequest({ body }) });
  assert.equal(verdict.outcome, "BLOCKED");
  assert.match(codes(verdict), /no substantive fenced code block/);
});

test("the bare word PASS without an exit code is not evidence", () => {
  const body = BASE_BODY.replace("exit: 0", "PASS");
  const verdict = evaluate({ pr: pullRequest({ body }) });
  assert.equal(verdict.outcome, "BLOCKED");
  assert.match(codes(verdict), /exit code/);
});

test("TODO text and unchecked boxes inside code fences do not cause false rejections", () => {
  const body = BASE_BODY.replace("exit: 0", "TODO later: - [ ] example box\nexit: 0");
  const verdict = evaluate({ pr: pullRequest({ body }) });
  assert.equal(verdict.outcome, "PASSED", codes(verdict));
});

// ------------------------------------------------------------------------ CI

test("a failed CI check blocks delivery", () => {
  const verdict = evaluate({ checks: [ciRun({ conclusion: "failure" })] });
  assert.equal(verdict.outcome, "BLOCKED");
  assert.match(codes(verdict), /not success/);
});

test("CI reported on an older SHA blocks delivery", () => {
  const verdict = evaluate({ checks: [ciRun({ head_sha: OLD })] });
  assert.equal(verdict.outcome, "BLOCKED");
  assert.match(codes(verdict), /has not reported/);
});

test("missing CI blocks delivery instead of passing silently", () => {
  const verdict = evaluate({ checks: [] });
  assert.equal(verdict.outcome, "BLOCKED");
  assert.match(codes(verdict), /has not reported/);
});

test("the gate does not accept its own check as the required CI check", () => {
  const verdict = evaluate({ checks: [ciRun({ name: "agent-delivery-gate" })] });
  assert.equal(verdict.outcome, "BLOCKED");
});

// ------------------------------------------------------------------ reviews

test("self approval is rejected", () => {
  const verdict = evaluate({ reviews: [review(AUTHOR, "APPROVED")] });
  assert.equal(verdict.outcome, "BLOCKED");
  assert.match(codes(verdict), /reviewer other than the PR author/);
});

test("self approval is rejected regardless of login casing", () => {
  const verdict = evaluate({ reviews: [review("MAHMOUDMONGY", "APPROVED")] });
  assert.equal(verdict.outcome, "BLOCKED");
});

test("an approval on an older SHA is stale and rejected", () => {
  const verdict = evaluate({ reviews: [review(REVIEWER, "APPROVED", OLD)] });
  assert.equal(verdict.outcome, "BLOCKED");
  assert.match(codes(verdict), /older commit/);
});

test("CHANGES_REQUESTED after APPROVED blocks delivery", () => {
  const verdict = evaluate({
    reviews: [
      review(REVIEWER, "APPROVED", HEAD, "2026-11-28T10:00:00Z", 1),
      review(REVIEWER, "CHANGES_REQUESTED", HEAD, "2026-11-28T10:05:00Z", 2),
    ],
  });
  assert.equal(verdict.outcome, "BLOCKED");
  assert.match(codes(verdict), /requests changes/);
});

test("DISMISSED after APPROVED blocks delivery", () => {
  const verdict = evaluate({
    reviews: [
      review(REVIEWER, "APPROVED", HEAD, "2026-11-28T10:00:00Z", 1),
      review(REVIEWER, "DISMISSED", HEAD, "2026-11-28T10:05:00Z", 2),
    ],
  });
  assert.equal(verdict.outcome, "BLOCKED");
});

test("a blocking review from one reviewer is not overridden by another approval", () => {
  const verdict = evaluate({
    reviews: [
      review("alice", "APPROVED", HEAD, "2026-11-28T10:00:00Z", 1),
      review("bob", "CHANGES_REQUESTED", HEAD, "2026-11-28T10:05:00Z", 2),
    ],
  });
  assert.equal(verdict.outcome, "BLOCKED");
  assert.match(codes(verdict), /bob requests changes/);
});

test("reviews submitted in the same second resolve deterministically", () => {
  const first = { id: 1, user: { login: REVIEWER }, state: "APPROVED", commit_id: HEAD, submitted_at: "2026-11-28T10:00:00Z" };
  const second = { id: 2, user: { login: REVIEWER }, state: "COMMENTED", commit_id: HEAD, submitted_at: "2026-11-28T10:00:00Z" };
  const forward = evaluate({ reviews: [first, second] });
  const backward = evaluate({ reviews: [second, first] });
  assert.equal(forward.outcome, backward.outcome, "review ordering must not change the verdict");
  assert.equal(forward.outcome, "BLOCKED");
});

test("an approval given on a draft is still bound to its SHA", () => {
  assert.equal(evaluate({ reviews: [review(REVIEWER, "APPROVED", HEAD)] }).outcome, "PASSED");
  assert.equal(evaluate({ reviews: [review(REVIEWER, "APPROVED", OLD)] }).outcome, "BLOCKED");
});

// ------------------------------------------------------------ draft / legacy

test("a draft PR is exempt, never 'passed'", () => {
  const verdict = evaluate({ pr: pullRequest({ draft: true }) });
  assert.equal(verdict.outcome, "EXEMPT");
  assert.match(verdict.notes.join(" "), /Draft/);
});

test("a legacy PR created before the ledger system is exempt inside the grace window", () => {
  const pr = pullRequest({ body: "## ملخص التغيير\nold body\n", created_at: "2026-11-26T12:35:11Z" });
  const verdict = evaluate({ pr });
  assert.equal(verdict.outcome, "EXEMPT");
  assert.match(verdict.notes.join(" "), /Legacy/);
});

test("legacy exemption ends after the grace window", () => {
  const pr = pullRequest({ body: "## ملخص التغيير\nold body\n", created_at: "2026-11-26T12:35:11Z" });
  const verdict = evaluate({ pr, now: "2026-12-06T00:00:00Z" });
  assert.equal(verdict.outcome, "BLOCKED");
});

test("a new PR without the ledger marker is still enforced", () => {
  const pr = pullRequest({ body: "## ملخص التغيير\nbody without marker\n", created_at: "2026-11-29T09:00:00Z" });
  assert.equal(evaluate({ pr }).outcome, "BLOCKED");
});

test("a legacy PR that adds the marker opts in to full enforcement", () => {
  const pr = pullRequest({ created_at: "2026-11-26T12:35:11Z" });
  assert.equal(evaluate({ pr: pullRequest({ ...pr, body: BASE_BODY }) }).outcome, "PASSED");
});

// -------------------------------------------------------- protected gate files

test("a non-codeowner cannot change the gate files", () => {
  const verdict = evaluate({
    pr: pullRequest({ user: { login: "outsider" } }),
    reviews: [review("alice", "APPROVED", HEAD)],
    changedFiles: [{ filename: ".github/workflows/agent-delivery-gate.yml" }],
  });
  assert.equal(verdict.outcome, "BLOCKED");
  assert.match(codes(verdict), /code owner/);
});

test("a code owner approval unblocks a gate-file change", () => {
  const verdict = evaluate({
    pr: pullRequest({ user: { login: "outsider" } }),
    reviews: [review(AUTHOR, "APPROVED", HEAD)],
    changedFiles: [{ filename: "scripts/agent_delivery_gate.cjs" }],
  });
  assert.equal(verdict.outcome, "PASSED", codes(verdict));
});

test("unrelated files are not treated as protected", () => {
  const verdict = evaluate({ changedFiles: [{ filename: "legacy/js/app.js" }, { filename: "docs/NOTES.md" }] });
  assert.equal(verdict.outcome, "PASSED", codes(verdict));
});

// ------------------------------------------------------------------- runner

function fakeCore() {
  const log = [];
  return {
    log,
    notices: () => log.filter((entry) => entry[0] === "notice").map((entry) => entry[1]),
    failures: () => log.filter((entry) => entry[0] === "fail").map((entry) => entry[1]),
    setFailed: (message) => log.push(["fail", message]),
    notice: (message) => log.push(["notice", message]),
    setOutput: (key, value) => log.push(["output", `${key}=${value}`]),
  };
}

function fakeGithub({ reviews = [review(REVIEWER, "APPROVED")], files = [], checkPages = [[ciRun()]] } = {}) {
  let poll = 0;
  return {
    paginate: async (method) => (method === "reviews" ? reviews : files),
    rest: {
      pulls: { listReviews: "reviews", listFiles: "files" },
      checks: {
        listForRef: async () => {
          const page = checkPages[Math.min(poll, checkPages.length - 1)];
          poll += 1;
          return { data: { check_runs: page } };
        },
      },
    },
  };
}

function fakeContext(pr) {
  return { repo: { owner: "Mahmoudmongy", repo: "MSFactory" }, payload: { pull_request: pr } };
}

test("runner fails closed when the payload has no pull request", async () => {
  const core = fakeCore();
  const result = await runner.run({ github: fakeGithub(), context: { repo: {}, payload: {} }, core, rootDir: "/tmp/msf" });
  assert.equal(result.outcome, "ERROR");
  assert.equal(core.failures().length, 1);
});

test("runner marks a draft as exempt without reporting success", async () => {
  const core = fakeCore();
  const result = await runner.run({
    github: fakeGithub(),
    context: fakeContext(pullRequest({ draft: true })),
    core,
    rootDir: ROOT,
    now: NOW,
    config: CONFIG,
  });
  assert.equal(result.outcome, "EXEMPT");
  assert.equal(core.failures().length, 0);
  assert.match(core.notices().join(" "), /Draft/);
});

test("runner reports a blocked PR with every reason", async () => {
  const core = fakeCore();
  const result = await runner.run({
    github: fakeGithub(),
    context: fakeContext(pullRequest({ body: template })),
    core,
    rootDir: ROOT,
    now: NOW,
    config: CONFIG,
  });
  assert.equal(result.outcome, "BLOCKED");
  assert.equal(core.failures().length, 1);
  assert.match(core.failures()[0], /Agent delivery gate blocked/);
});

test("runner waits for CI that reports after the first poll", async () => {
  const core = fakeCore();
  const sleeps = [];
  const result = await runner.run({
    github: fakeGithub({ checkPages: [[], [ciRun()]] }),
    context: fakeContext(pullRequest()),
    core,
    rootDir: ROOT,
    now: NOW,
    sleep: async (ms) => sleeps.push(ms),
    config: { codeowners: [AUTHOR], maxPolls: 2, pollIntervalMs: 1000 },
  });
  assert.equal(result.outcome, "PASSED", core.failures().join("\n"));
  assert.equal(sleeps.length, 1);
});

test("runner reads the real CODEOWNERS file", () => {
  assert.ok(runner.readCodeowners(ROOT).includes("Mahmoudmongy"));
});
