"""First run must be possible from the browser alone.

A fresh deployment has no users. A login-only screen is then a locked door:
the credentials in the README belong to demo data that the container never
seeds. These tests pin the way out.
"""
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


def test_the_container_seeds_demo_data_only_when_asked():
    """Seeding by default would put a published password on every deployment."""
    script = (ROOT / "scripts" / "start.sh").read_text(encoding="utf-8")
    assert "MSFACTORY_SEED_DEMO" in script
    assert 'if [ "${MSFACTORY_SEED_DEMO}" = "true" ]; then' in script
    # The seed must never be unconditional.
    assert "\npython -m app.seed\n" not in script
