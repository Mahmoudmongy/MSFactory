"""The main administrator bootstrap script and the production database guard."""
from __future__ import annotations

import importlib.util
import pathlib
import subprocess
import sys

import pytest
from sqlalchemy import select

from app.core.config import Settings
from app.db.models import Company, Membership, User
from app.db.session import SessionLocal

SCRIPT = pathlib.Path(__file__).resolve().parent.parent / "scripts" / "create_admin.py"


def _load_script():
    spec = importlib.util.spec_from_file_location("create_admin", SCRIPT)
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


def _run(*args: str) -> subprocess.CompletedProcess:
    return subprocess.run(
        [sys.executable, str(SCRIPT), *args],
        capture_output=True,
        text=True,
        timeout=180,
    )


class TestCreateAdmin:
    def test_creates_owner_with_chart_of_accounts(self):
        result = _run(
            "--email", "root@example.com",
            "--company", "شركة الجذر",
            "--password", "Root!Pass2026",
            "--full-name", "الجذر",
        )
        assert result.returncode == 0, result.stderr
        assert "Root!Pass2026" in result.stdout

        with SessionLocal() as db:
            user = db.scalar(select(User).where(User.email == "root@example.com"))
            assert user is not None
            membership = db.scalar(select(Membership).where(Membership.user_id == user.id))
            assert membership is not None and membership.role == "owner"
            company = db.get(Company, membership.company_id)
            assert company is not None and company.name == "شركة الجذر"

    def test_rerun_resets_password_and_keeps_single_membership(self):
        first = _run("--email", "twice@example.com", "--company", "شركة مكررة", "--password", "First!Pass1")
        assert first.returncode == 0, first.stderr
        second = _run("--email", "twice@example.com", "--company", "شركة مكررة", "--password", "Second!Pass2")
        assert second.returncode == 0, second.stderr
        assert "password reset" in second.stdout

        with SessionLocal() as db:
            user = db.scalar(select(User).where(User.email == "twice@example.com"))
            memberships = db.scalars(select(Membership).where(Membership.user_id == user.id)).all()
            assert len(memberships) == 1

    def test_generates_password_when_omitted(self):
        result = _run("--email", "generated@example.com", "--company", "شركة مولدة")
        assert result.returncode == 0, result.stderr
        assert "password :" in result.stdout

    def test_rejects_short_password(self):
        result = _run("--email", "short@example.com", "--company", "شركة", "--password", "short")
        assert result.returncode == 2
        assert "at least 8 characters" in result.stderr

    def test_generated_password_meets_api_rules(self):
        module = _load_script()
        for _ in range(25):
            password = module.generate_password()
            assert len(password) >= 8
            assert any(c.islower() for c in password)
            assert any(c.isupper() for c in password)
            assert any(c.isdigit() for c in password)
            assert any(c in "!@#%^&*-_=+" for c in password)


class TestProductionDatabaseGuard:
    def test_localhost_database_rejected_in_production(self):
        with pytest.raises(ValueError, match="localhost"):
            Settings(
                _env_file=None,
                environment="production",
                manager_allow_private_urls=False,
                secret_key="x" * 40,
                database_url="postgresql+psycopg://u:p@127.0.0.1:5432/msfactory",
            )

    def test_remote_database_accepted_in_production(self):
        settings = Settings(
            _env_file=None,
            environment="production",
                manager_allow_private_urls=False,
            secret_key="x" * 40,
            database_url="postgresql+psycopg://u:p@db.example.com:5432/postgres",
        )
        assert settings.is_production

    def test_localhost_allowed_in_development(self):
        settings = Settings(
            _env_file=None,
            environment="development",
            database_url="postgresql+psycopg://u:p@127.0.0.1:5432/msfactory",
        )
        assert not settings.is_production
