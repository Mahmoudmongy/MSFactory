from __future__ import annotations

import json
import re
from pathlib import Path


ROOT = Path(__file__).resolve().parents[1]


def test_cloudflare_worker_previews_are_enabled_and_use_the_preview_worker():
    config_text = (ROOT / "cloudflare" / "wrangler.jsonc").read_text(encoding="utf-8")
    config = json.loads(re.sub(r"^\s*//.*$", "", config_text, flags=re.M))
    package = json.loads((ROOT / "cloudflare" / "package.json").read_text(encoding="utf-8"))

    assert config["name"] == "msfactory-static-preview"
    assert config["previews"] == {}
    assert tuple(map(int, package["devDependencies"]["wrangler"].lstrip("^").split("."))) >= (4, 135, 0)


def test_ci_runs_isolated_previews_for_all_internal_branches_and_pull_requests():
    workflow = (ROOT / ".github" / "workflows" / "ci.yml").read_text(encoding="utf-8")

    assert "branches: ['**']" in workflow
    assert "pull_request:" in workflow
    assert "deploy-branch-preview:" in workflow
    assert "needs: test" in workflow
    assert "github.event.pull_request.head.repo.full_name == github.repository" in workflow
    assert "github.ref != 'refs/heads/main'" in workflow
    assert "github.ref != 'refs/heads/preview'" in workflow
    assert "wrangler preview --config cloudflare/wrangler.jsonc" in workflow
    assert "actions/github-script@v7" in workflow


def test_branch_preview_job_never_applies_production_database_migrations():
    workflow = (ROOT / ".github" / "workflows" / "ci.yml").read_text(encoding="utf-8")
    job = workflow.split("  deploy-branch-preview:", 1)[1]

    assert "wrangler preview" in job
    assert "apply_migrations.py" not in job
    assert "verify_migrations.py" not in job
    assert "wrangler deploy" not in job
    assert "Production Supabase" in job


def test_production_deploy_remains_restricted_to_main():
    workflow = (ROOT / ".github" / "workflows" / "deploy-production.yml").read_text(encoding="utf-8")

    assert "branches: [main]" in workflow
    assert "github.event.workflow_run.head_branch == 'main'" in workflow
