"""Regression coverage for authentication lockout and Redis recovery."""
from __future__ import annotations

from sqlalchemy import select

from app.core import middleware
from app.db.models import User


def test_failed_login_attempts_are_persisted_and_lock_the_account(client, db):
    registered = client.post(
        "/api/v1/auth/register",
        json={
            "email": "lockout@msfactory.eg",
            "password": "Str0ng!Pass",
            "full_name": "اختبار",
            "company_name": "شركة الاختبار",
        },
    )
    assert registered.status_code == 201, registered.text

    for _ in range(5):
        response = client.post(
            "/api/v1/auth/login",
            json={"email": "lockout@msfactory.eg", "password": "incorrect"},
        )
        assert response.status_code == 401

    db.expire_all()
    user = db.scalar(select(User).where(User.email == "lockout@msfactory.eg"))
    assert user is not None
    assert user.locked_until is not None
    assert user.failed_login_count == 0

    # Even the correct password is refused while the lockout window is active.
    response = client.post(
        "/api/v1/auth/login",
        json={"email": "lockout@msfactory.eg", "password": "Str0ng!Pass"},
    )
    assert response.status_code == 401


def test_rate_limiter_rechecks_redis_after_a_temporary_outage(monkeypatch):
    calls = []
    clock = {"now": 100.0, "available": False}

    def fake_available():
        calls.append(clock["now"])
        return clock["available"]

    monkeypatch.setattr(middleware, "redis_available", fake_available)
    monkeypatch.setattr(middleware.time, "monotonic", lambda: clock["now"])
    monkeypatch.setattr(middleware, "_redis_ok", None)
    monkeypatch.setattr(middleware, "_redis_retry_at", 0.0)

    assert middleware._redis_is_ready() is False
    assert len(calls) == 1

    # During the cooldown no repeated Redis health checks are made.
    clock["now"] = 102.0
    assert middleware._redis_is_ready() is False
    assert len(calls) == 1

    # Once the cooldown expires, Redis is checked again and recovers.
    clock["now"] = 106.0
    clock["available"] = True
    assert middleware._redis_is_ready() is True
    assert len(calls) == 2
