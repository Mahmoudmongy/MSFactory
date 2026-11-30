"use strict";

/**
 * GitHub adapter for the Agent Delivery Gate.
 *
 * This file only collects data and prints the verdict; every rule lives in
 * `agent_delivery_gate.cjs` so it can be tested without a live repository.
 */

const gate = require("./agent_delivery_gate.cjs");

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
  const sleep = options.sleep || ((ms) => new Promise((resolve) => setTimeout(resolve, ms)));
  const now = options.now || new Date().toISOString();
  const overrides = options.config || {};

  const pr = resolvePullRequest({ context, core });
  if (!pr) return { outcome: "ERROR", reasons: ["no pull_request payload"] };

  const cfg = gate.config(overrides);

  if (pr.draft) {
    const draft = gate.evaluate({ pr, config: cfg, now });
    for (const note of draft.notes) core.notice(note);
    core.setOutput("gate-outcome", draft.outcome);
    return draft;
  }

  const { owner, repo } = context.repo;
  const pull_number = pr.number;

  const checks = await collectChecks({ github, context, head: pr.head && pr.head.sha, cfg, sleep });

  const verdict = gate.evaluate({
    pr,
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

module.exports = { run, collectChecks, resolvePullRequest };
