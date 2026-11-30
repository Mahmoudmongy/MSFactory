"use strict";

/**
 * GitHub adapter for the Agent Delivery Gate.
 *
 * This file only collects data and prints the verdict; every rule lives in
 * `agent_delivery_gate.cjs` so it can be tested without a live repository.
 */

const fs = require("node:fs");
const path = require("node:path");
const gate = require("./agent_delivery_gate.cjs");

const CODEOWNERS_CANDIDATES = [".github/CODEOWNERS", "CODEOWNERS", "docs/CODEOWNERS"];

function readCodeowners(rootDir) {
  for (const candidate of CODEOWNERS_CANDIDATES) {
    const file = path.join(rootDir, candidate);
    if (!fs.existsSync(file)) continue;
    const logins = new Set();
    for (const line of fs.readFileSync(file, "utf8").split("\n")) {
      if (/^\s*#/.test(line)) continue;
      for (const token of line.trim().split(/\s+/)) {
        const match = /^@([A-Za-z0-9-]+)$/.exec(token);
        if (match) logins.add(match[1]);
      }
    }
    return [...logins];
  }
  return [];
}

function resolvePullRequest({ context, core }) {
  const pr = context.payload && context.payload.pull_request;
  if (!pr) {
    core.setFailed("No pull_request payload: the delivery gate only evaluates pull request and review events.");
    return null;
  }
  return pr;
}

async function collectChecks({ github, context, head, cfg, sleep }) {
  const { owner, repo } = context.repo;
  let checks = [];
  const attempts = Math.max(1, Number(cfg.maxPolls) || 0);
  for (let attempt = 0; attempt < attempts; attempt += 1) {
    const response = await github.rest.checks.listForRef({
      owner,
      repo,
      ref: head,
      per_page: 100,
      filter: "latest",
    });
    checks = (response && response.data && response.data.check_runs) || [];
    const waiting = cfg.requiredChecks.some((name) => {
      const runs = checks.filter((run) => run.name === name && run.head_sha === head);
      return !runs.length || runs.some((run) => run.status !== "completed");
    });
    if (!waiting) break;
    if (attempt < attempts - 1 && cfg.pollIntervalMs > 0) await sleep(cfg.pollIntervalMs);
  }
  return checks;
}

async function run(options) {
  const github = options.github;
  const context = options.context;
  const core = options.core;
  const rootDir = options.rootDir || process.cwd();
  const sleep = options.sleep || ((ms) => new Promise((resolve) => setTimeout(resolve, ms)));
  const now = options.now || new Date().toISOString();
  const overrides = options.config || {};

  const pr = resolvePullRequest({ context, core });
  if (!pr) return { outcome: "ERROR", reasons: ["no pull_request payload"] };

  const cfg = gate.config(
    Object.assign({}, overrides, {
      codeowners: overrides.codeowners || readCodeowners(rootDir),
    }),
  );

  if (pr.draft) {
    const draft = gate.evaluate({ pr, config: cfg, now });
    for (const note of draft.notes) core.notice(note);
    core.setOutput("gate-outcome", draft.outcome);
    return draft;
  }

  const { owner, repo } = context.repo;
  const pull_number = pr.number;

  const reviews = await github.paginate(github.rest.pulls.listReviews, {
    owner,
    repo,
    pull_number,
    per_page: 100,
  });
  const changedFiles = await github.paginate(github.rest.pulls.listFiles, {
    owner,
    repo,
    pull_number,
    per_page: 100,
  });
  const checks = await collectChecks({ github, context, head: pr.head && pr.head.sha, cfg, sleep });

  const verdict = gate.evaluate({
    pr,
    reviews,
    changedFiles,
    checks,
    now,
    config: cfg,
  });

  core.setOutput("gate-outcome", verdict.outcome);
  if (verdict.outcome === "BLOCKED") {
    core.setFailed(["Agent delivery gate blocked this pull request:", ...verdict.reasons.map((line) => `- ${line}`)].join("\n"));
  } else {
    for (const note of verdict.notes) core.notice(note);
  }
  return verdict;
}

module.exports = { run, readCodeowners, collectChecks, resolvePullRequest };
