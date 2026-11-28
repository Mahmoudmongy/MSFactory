# MSFactory repository instructions

Before making any change, read the complete root AGENTS.md and docs/AI_AGENT_WORKFLOW_AR.md. AGENTS.md is the canonical and only authoritative project rulebook; do not create conflicting copies of its rules.

For every code-changing task, create a Draft PR early and use its description as the durable task ledger: preserve the user's request, numbered acceptance criteria (AC-01...), allowed file scope, progress checkpoints, verification evidence, and the exact next resume step. Re-read that ledger and the current GitHub diff after interruptions.

Do not mark a task complete or a PR ready until all acceptance criteria are verified on the current head SHA, CI/build pass, and an independent reviewer (not the PR author) approves that exact SHA. Never merge, deploy, run migrations, or modify Production without the explicit approval required by AGENTS.md.
