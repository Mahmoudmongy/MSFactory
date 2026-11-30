"use strict";

/**
 * Pure rules engine for the MSFactory Agent Delivery Gate.
 *
 * Every input is injected (pull request, reviews, changed files, CI checks,
 * clock). There is no network or filesystem access here, so the exact rules
 * that decide whether a pull request may leave Draft are unit-testable and
 * mutation-testable. `agent_delivery_gate_runner.cjs` is the only adapter that
 * talks to the GitHub API.
 */

const MARKER = "<!-- msfactory-task-ledger: v1 -->";
const LEDGER_REQUIRED_SINCE = "2026-11-29T00:00:00Z";
const LEGACY_GRACE_UNTIL = "2026-12-05T00:00:00Z";
const GATE_CHECK_NAME = "agent-delivery-gate";

const REQUIRED_SECTIONS = [
  "## طلب المستخدم",
  "## شروط القبول (AC)",
  "## خط الأساس والنطاق",
  "## سجل التنفيذ والاستئناف",
  "## مصفوفة تتبع المتطلبات",
  "## ملخص التغيير ومراجعة النطاق",
  "## الاختبارات والتحقق",
  "## المراجعة المستقلة",
  "## المخاطر والقرارات",
  "## التقرير النهائي (قاعدة 14)",
  "## قائمة التسليم",
];

/** Each delivery-checklist line must start with this marker and be checked. */
const REQUIRED_CHECKLIST_ITEMS = [
  { id: "ac-mapped", keyword: "كل متطلبات المستخدم ممثلة بمعايير AC" },
  { id: "ac-evidence", keyword: "كل معيار AC مرتبط بتغيير ودليل تحقق حديث" },
  { id: "scope", keyword: "التغييرات داخل النطاق المعلن" },
  { id: "regression", keyword: "اختبارات regression" },
  { id: "ci", keyword: "CI وBuild نجحا على آخر SHA" },
  { id: "no-break", keyword: "لم تتعطل الوظائف السابقة ذات الصلة" },
  { id: "review-diff", keyword: "مراجعة diff والتكرار والأمان والبيانات" },
  { id: "independent", keyword: "المراجعة المستقلة Approved على آخر SHA" },
  { id: "no-blockers", keyword: "لا توجد ملاحظات مانعة" },
  { id: "no-deploy", keyword: "لم يحدث دمج أو نشر أو تعديل Production" },
  { id: "rule5-duplicates", keyword: "لا يوجد تنفيذ جديد بجانب تنفيذ قديم" },
  { id: "rule5-deletion", keyword: "لم تُحذف ملفات أو مكونات قبل التحقق من عدم استخدامها" },
  { id: "ui-guard", keyword: "لم تتغير الواجهة المعتمدة" },
  { id: "docs-guard", keyword: "ملفات MD المحدثة تعكس الحالة الفعلية" },
  { id: "data-guard", keyword: "تم فحص أثر التعديل على الجداول والعلاقات وسياسات RLS" },
];

/** Files that decide how the gate itself works. */
const PROTECTED_PATH_PATTERNS = [
  ".github/workflows/agent-delivery-gate.yml",
  "scripts/agent_delivery_gate.cjs",
  "scripts/agent_delivery_gate_runner.cjs",
  "scripts/test_agent_delivery_gate.mjs",
  "scripts/test_agent_delivery_gate_mutations.mjs",
  ".github/CODEOWNERS",
  ".github/pull_request_template.md",
  "AGENTS.md",
  "tests/test_agent_workflow_contract.py",
  "tests/test_project_rules_doc.py",
];

const PLACEHOLDER_PATTERNS = [
  /\bUNVERIFIED\b/,
  /\bTBD\b/,
  /\[اكتب/,
  /\[يُكتب/,
  /\[حدّد/,
  /غير متحقق(?![\u0621-\u064A])/,
  /قيد الانتظار/,
];

const DEFAULTS = {
  marker: MARKER,
  ledgerRequiredSince: LEDGER_REQUIRED_SINCE,
  legacyGraceUntil: LEGACY_GRACE_UNTIL,
  gateCheckName: GATE_CHECK_NAME,
  requiredChecks: ["test"],
  requiredSections: REQUIRED_SECTIONS,
  requiredChecklistItems: REQUIRED_CHECKLIST_ITEMS,
  protectedPaths: PROTECTED_PATH_PATTERNS,
  codeowners: [],
  // 60 attempts x 15s keeps the gate waiting up to 15 minutes for CI to report.
  maxPolls: 60,
  pollIntervalMs: 15000,
};

function config(overrides) {
  return Object.assign({}, DEFAULTS, overrides || {});
}

function lower(value) {
  return String(value == null ? "" : value).trim().toLowerCase();
}

/** Remove fenced code blocks so documentation examples cannot trip prose checks. */
function stripFencedBlocks(text) {
  const blocks = [];
  const kept = [];
  let fence = null;
  let buffer = [];
  for (const line of String(text == null ? "" : text).split("\n")) {
    const open = /^\s*(`{3,}|~{3,})(.*)$/.exec(line);
    if (!fence && open) {
      fence = open[1][0].repeat(open[1].length);
      buffer = [];
      continue;
    }
    if (fence && open && open[1].startsWith(fence)) {
      blocks.push(buffer.join("\n"));
      fence = null;
      buffer = [];
      continue;
    }
    if (fence) {
      buffer.push(line);
    } else {
      kept.push(line);
    }
  }
  if (fence && buffer.length) blocks.push(buffer.join("\n"));
  return { text: kept.join("\n"), blocks };
}

/** Fenced code blocks that live inside one section. */
function fencedBlocksInSection(sectionText) {
  return stripFencedBlocks(sectionText).blocks;
}

function stripHtmlComments(text) {
  return String(text == null ? "" : text).replace(/<!--[\s\S]*?-->/g, "");
}

function parseSections(body) {
  const entries = [];
  let current = null;
  for (const line of String(body == null ? "" : body).split("\n")) {
    const heading = /^##(?!#)\s+(.*?)\s*$/.exec(line);
    if (heading) {
      current = { heading: `## ${heading[1]}`, lines: [] };
      entries.push(current);
      continue;
    }
    if (current) current.lines.push(line);
  }
  return entries;
}

function sectionText(entries, heading) {
  const found = entries.filter((entry) => entry.heading === heading);
  if (!found.length) return { count: 0, text: "" };
  return { count: found.length, text: found[0].lines.join("\n") };
}

function isBlankContent(text) {
  const stripped = stripHtmlComments(stripFencedBlocks(text).text);
  const lines = stripped
    .split("\n")
    .map((line) => line.trim())
    .filter((line) => line !== "" && !/^\|?[\s:|-]+\|?$/.test(line));
  if (!lines.length) return true;
  // A section that only repeats its own labels ("- SHA:", "**الخطوة التالية:**")
  // carries no evidence, so it counts as empty.
  return lines.every((line) => /^[-*]?\s*\*{0,2}[^\n:]{1,80}\*{0,2}\s*[:：]\s*\*{0,2}\s*$/.test(line));
}

function checkSections(body, cfg) {
  const reasons = [];
  const entries = parseSections(body);
  for (const heading of cfg.requiredSections) {
    const found = sectionText(entries, heading);
    if (found.count === 0) {
      reasons.push(`PR description is missing the required section "${heading}".`);
    } else if (found.count > 1) {
      reasons.push(`PR description repeats the section "${heading}" ${found.count} times; keep exactly one.`);
    } else if (isBlankContent(found.text)) {
      reasons.push(`PR description left the section "${heading}" empty.`);
    }
  }
  return { reasons, entries };
}

function checkAcceptance(entries) {
  const reasons = [];
  const ac = sectionText(entries, "## شروط القبول (AC)");
  const rows = stripHtmlComments(stripFencedBlocks(ac.text).text)
    .split("\n")
    .map((line) => /^\|\s*(AC-\d+)\s*\|(.*)\|\s*([^|]*?)\s*\|\s*$/.exec(line))
    .filter(Boolean)
    .map((match) => ({ id: match[1].toUpperCase(), status: match[3].trim() }));

  const unique = new Set();
  for (const row of rows) {
    if (unique.has(row.id)) reasons.push(`Acceptance criterion ${row.id} is listed more than once.`);
    unique.add(row.id);
  }
  if (!rows.length) {
    reasons.push("The acceptance-criteria table has no AC-xx rows with a status column.");
  }
  for (const row of rows) {
    if (!["PASS", "متحقق"].includes(row.status)) {
      reasons.push(`${row.id} status is "${row.status}" but only PASS/متحقق is accepted.`);
    }
  }

  const matrix = sectionText(entries, "## مصفوفة تتبع المتطلبات").text;
  for (const id of unique) {
    if (!new RegExp(`\\b${id}\\b`).test(matrix)) {
      reasons.push(`The traceability matrix does not reference ${id}.`);
    }
  }
  return reasons;
}

function checkChecklist(entries, cfg) {
  const reasons = [];
  const checklist = sectionText(entries, "## قائمة التسليم").text;
  const lines = stripFencedBlocks(stripHtmlComments(checklist)).text.split("\n");
  const items = lines
    .map((line) => /^\s*[-*+]\s+\[([ xX])\]\s*(.*)$/.exec(line))
    .filter(Boolean)
    .map((match) => ({ checked: match[1].toLowerCase() === "x", text: match[2] }));

  for (const required of cfg.requiredChecklistItems) {
    const matches = items.filter((item) => item.text.includes(required.keyword));
    if (!matches.length) {
      reasons.push(`Delivery checklist item "${required.keyword}" was removed; every required item must stay.`);
    } else if (matches.some((item) => !item.checked)) {
      reasons.push(`Delivery checklist item "${required.keyword}" is not checked.`);
    }
  }
  const unchecked = items.filter((item) => !item.checked);
  if (unchecked.length) {
    reasons.push(`${unchecked.length} delivery checklist item(s) are still unchecked.`);
  }
  if (items.length < cfg.requiredChecklistItems.length) {
    reasons.push(
      `Delivery checklist has ${items.length} item(s) but ${cfg.requiredChecklistItems.length} are required; do not prune the list.`,
    );
  }
  return reasons;
}

function checkPlaceholders(body) {
  const reasons = [];
  const prose = stripFencedBlocks(stripHtmlComments(body)).text;
  for (const pattern of PLACEHOLDER_PATTERNS) {
    const match = pattern.exec(prose);
    if (match) {
      reasons.push(`The PR description still contains the unresolved placeholder "${match[0]}".`);
    }
  }
  return reasons;
}

function checkEvidence(entries, headSha) {
  const reasons = [];
  const section = sectionText(entries, "## الاختبارات والتحقق").text;
  const blocks = fencedBlocksInSection(section).filter(
    (block) => block.split("\n").filter((line) => line.trim() !== "").length >= 2,
  );
  if (!blocks.length) {
    reasons.push("The verification section has no substantive fenced code block with the real commands and output.");
    return reasons;
  }
  const head = lower(headSha);
  const shaBound = blocks.some((block) => {
    const pattern = /(?:sha|commit|head)[\s:_-]*([0-9a-f]{7,40})/gi;
    let match;
    while ((match = pattern.exec(block)) !== null) {
      if (head.startsWith(lower(match[1]))) return true;
    }
    return false;
  });
  if (!shaBound) {
    reasons.push(`The verification evidence is not bound to the current head SHA (${headSha}).`);
  }
  const exitOk = blocks.some((block) => /(?:^|\s)exit(?:\s*code)?\s*[:=]?\s*0(?:\s|$)/im.test(block));
  if (!exitOk) {
    reasons.push('The verification evidence does not record a successful exit code ("exit 0").');
  }
  return reasons;
}

function compareReviews(a, b) {
  const left = String(a.submitted_at || "");
  const right = String(b.submitted_at || "");
  if (left !== right) return left < right ? -1 : 1;
  return (Number(a.id) || 0) - (Number(b.id) || 0);
}

function latestReviewsByUser(reviews) {
  const latest = new Map();
  for (const review of [...reviews].sort(compareReviews)) {
    const login = lower(review && review.user && review.user.login);
    if (login) latest.set(login, review);
  }
  return latest;
}

function isCodeowner(login, cfg) {
  return cfg.codeowners.map(lower).includes(lower(login));
}

function checkReviews(reviews, pr) {
  const reasons = [];
  const head = pr.head && pr.head.sha;
  const author = lower(pr.user && pr.user.login);
  const latest = latestReviewsByUser(reviews);
  const values = [...latest.values()];

  const blocking = values.filter((review) => review.state === "CHANGES_REQUESTED");
  for (const review of blocking) {
    reasons.push(`Reviewer ${review.user.login} requests changes on this pull request; that note must be resolved.`);
  }

  const approval = values.find(
    (review) =>
      review.state === "APPROVED" &&
      lower(review.user.login) !== author &&
      review.commit_id === head,
  );
  if (!approval) {
    const stale = values.filter(
      (review) => review.state === "APPROVED" && review.commit_id !== head,
    );
    if (stale.length) {
      reasons.push(
        `Approvals from ${stale.map((review) => review.user.login).join(", ")} target an older commit; a reviewer other than the author must approve the current head SHA ${head}.`,
      );
    } else {
      reasons.push("A reviewer other than the PR author must approve the current head SHA.");
    }
  }
  return { reasons, approval, latest };
}

function checkCi(checks, pr, cfg) {
  const reasons = [];
  const head = pr.head && pr.head.sha;
  for (const name of cfg.requiredChecks) {
    const runs = (checks || [])
      .filter((run) => run && run.name === name && run.head_sha === head && run.name !== cfg.gateCheckName)
      .sort((a, b) => (Number(b.id) || 0) - (Number(a.id) || 0));
    if (!runs.length) {
      reasons.push(`Required CI check "${name}" has not reported on ${head} yet.`);
      continue;
    }
    const run = runs[0];
    if (run.status !== "completed" || run.conclusion !== "success") {
      reasons.push(`Required CI check "${name}" on ${head} is ${run.status} / ${run.conclusion}, not success.`);
    }
  }
  return reasons;
}

function globToRegExp(pattern) {
  const escaped = pattern.replace(/[.+^${}()|[\]\\]/g, "\\$&").replace(/\*\*/g, "\u0000").replace(/\*/g, "[^/]*").replace(/\u0000/g, ".*");
  return new RegExp(`^${escaped}$`);
}

function protectsFile(filename, cfg) {
  return cfg.protectedPaths.some((pattern) => globToRegExp(pattern).test(filename));
}

function checkProtectedFiles(changedFiles, latest, pr, cfg) {
  const reasons = [];
  const touched = (changedFiles || []).map((file) => file.filename).filter((name) => protectsFile(name, cfg));
  if (!touched.length) return reasons;
  if (isCodeowner(pr.user && pr.user.login, cfg)) return reasons;
  const ownerApproval = [...latest.values()].some(
    (review) =>
      review.state === "APPROVED" &&
      review.commit_id === (pr.head && pr.head.sha) &&
      isCodeowner(review.user.login, cfg) &&
      lower(review.user.login) !== lower(pr.user && pr.user.login),
  );
  if (!ownerApproval) {
    reasons.push(
      `This PR changes gate or rulebook files (${touched.join(", ")}); only a listed code owner may change them, or a code owner must approve the current head SHA.`,
    );
  }
  return reasons;
}

function exemptReason(pr, body, cfg, now) {
  if (pr.draft) {
    return "Draft pull request: the delivery gate applies once it is marked ready for review.";
  }
  const created = String(pr.created_at || "");
  if (!body.includes(cfg.marker) && created && created < cfg.ledgerRequiredSince && now < cfg.legacyGraceUntil) {
    return `Legacy pull request created ${created} before the task-ledger system (${cfg.ledgerRequiredSince}); enforcement is waived until ${cfg.legacyGraceUntil}. Add the ledger marker to opt in early.`;
  }
  return null;
}

function evaluate(input) {
  const pr = (input && input.pr) || {};
  const reviews = (input && input.reviews) || [];
  const changedFiles = (input && input.changedFiles) || [];
  const checks = (input && input.checks) || [];
  const now = (input && input.now) || new Date().toISOString();
  const cfg = config(input && input.config);

  const body = pr.body || "";
  const exempt = exemptReason(pr, body, cfg, now);
  if (exempt) return { outcome: "EXEMPT", reasons: [], notes: [exempt] };

  const sections = checkSections(body, cfg);
  const reasons = [
    ...sections.reasons,
    ...checkAcceptance(sections.entries),
    ...checkChecklist(sections.entries, cfg),
    ...checkPlaceholders(body),
    ...checkEvidence(sections.entries, pr.head && pr.head.sha),
  ];

  const reviewResult = checkReviews(reviews, pr);
  reasons.push(...reviewResult.reasons);
  reasons.push(...checkCi(checks, pr, cfg));
  reasons.push(...checkProtectedFiles(changedFiles, reviewResult.latest, pr, cfg));

  if (reasons.length) return { outcome: "BLOCKED", reasons, notes: [] };
  return {
    outcome: "PASSED",
    reasons: [],
    notes: [
      "Delivery gate passed: acceptance criteria, evidence bound to the head SHA, CI, checklist, and an independent approval all match the current head.",
    ],
  };
}

module.exports = {
  DEFAULTS,
  MARKER,
  LEDGER_REQUIRED_SINCE,
  LEGACY_GRACE_UNTIL,
  GATE_CHECK_NAME,
  REQUIRED_SECTIONS,
  REQUIRED_CHECKLIST_ITEMS,
  PROTECTED_PATH_PATTERNS,
  config,
  evaluate,
  stripFencedBlocks,
  parseSections,
  latestReviewsByUser,
  protectsFile,
};
