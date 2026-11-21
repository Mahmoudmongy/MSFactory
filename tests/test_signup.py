"""First run must be possible from the browser alone.

A fresh deployment has no users. A login-only screen is then a locked door:
the credentials in the README belong to demo data that the container never
seeds. These tests pin the way out.
"""
from pathlib import Path

from tests.test_reports import auth

ROOT = Path(__file__).resolve().parent.parent
APP_JS = ROOT / "static" / "app.js"


def _js() -> str:
    return APP_JS.read_text(encoding="utf-8")


def test_the_login_screen_offers_a_way_to_create_a_company():
    js = _js()
    assert "data-go-signup" in js
    assert "function renderSignup" in js


def test_signup_posts_the_company_the_backend_requires():
    """``company_name`` is mandatory on the endpoint, so the form must send it."""
    start = _js().index("function renderSignup")
    body = _js()[start:start + 4000]
    assert 'api("/auth/register"' in body
    assert "company_name" in body
    assert "password" in body


def test_signup_rejects_a_short_password_before_the_request():
    """The API minimum is 8; failing locally saves a round trip and a red toast."""
    start = _js().index("function renderSignup")
    body = _js()[start:start + 4000]
    assert 'minlength="8"' in body
    assert "length < 8" in body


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
