"""Legacy API registration contracts plus guards against retired demo seeding."""
from pathlib import Path

from tests.test_reports import auth

ROOT = Path(__file__).resolve().parent.parent


def test_signup_signs_the_new_owner_in_immediately(client):
    """Registering must return a usable session, not an empty success."""
    response = client.post(
        "/api/v1/auth/register",
        json={
            "email": "founder@startup.eg",
            "password": "Str0ng!Pass",
            "full_name": "مؤسس",
            "company_name": "شركة البداية",
        },
    )
    assert response.status_code == 201, response.text
    tokens = response.json()
    assert tokens["access_token"]

    me = client.get("/api/v1/auth/me", headers=auth(tokens["access_token"]))
    assert me.status_code == 200, me.text
    assert me.json()["memberships"], "a new owner must belong to the new company"


def test_a_new_company_can_work_at_once(client):
    """The chart of accounts is provisioned with the company, so the app is not
    an empty shell on first login."""
    tokens = client.post(
        "/api/v1/auth/register",
        json={
            "email": "ready@startup.eg",
            "password": "Str0ng!Pass",
            "full_name": "مالك",
            "company_name": "شركة جاهزة",
        },
    ).json()
    headers = auth(tokens["access_token"])
    accounts = client.get("/api/v1/accounts", headers=headers).json()
    assert len(accounts) > 10, "provisioning must create the standard chart"
    assert any(a["code"] == "1010" for a in accounts)


def test_retired_container_and_demo_seed_entrypoints_are_absent():
    """The current product is the Supabase-backed Workers PWA, not the old container."""
    retired_paths = (
        ROOT / "Dockerfile",
        ROOT / ".dockerignore",
        ROOT / "render.yaml",
        ROOT / "scripts" / "start.sh",
        ROOT / "scripts" / "seed_demo.py",
        ROOT / "app" / "seed.py",
        ROOT / "cloudflare" / "worker.js",
    )
    assert all(not path.exists() for path in retired_paths)
    readme = (ROOT / "README.md").read_text(encoding="utf-8")
    assert "admin@msfactory.eg" not in readme
    assert "Admin123!@#" not in readme
