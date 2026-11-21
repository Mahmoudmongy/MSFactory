"""Regression tests for authentication, throttling and Manager URL safety."""
from __future__ import annotations

import threading
from http.server import BaseHTTPRequestHandler, HTTPServer

import pytest
from sqlalchemy import select

from app.core import middleware
from app.db.models import User
from app.services.manager_client import ManagerClient, ManagerCredentials, ManagerError


def test_failed_login_attempts_persist_and_lock_the_account(client, db, monkeypatch):
    monkeypatch.setattr(middleware, "redis_available", lambda: False)
    monkeypatch.setattr(middleware, "_redis_ok", None)
    monkeypatch.setattr(middleware, "_redis_retry_at", 0.0)
    monkeypatch.setattr(middleware, "_MEMORY_BUCKETS", {})
    monkeypatch.setattr(middleware.settings, "login_rate_limit_per_minute", 100)

    registered = client.post(
        "/api/v1/auth/register",
        json={
            "email": "lockout@msfactory.eg",
            "password": "Str0ng!Pass",
            "full_name": "Regression",
            "company_name": "Lockout Test",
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

    response = client.post(
        "/api/v1/auth/login",
        json={"email": "lockout@msfactory.eg", "password": "Str0ng!Pass"},
    )
    assert response.status_code == 401


def test_rate_limiter_uses_memory_fallback_when_redis_is_down(client, monkeypatch):
    monkeypatch.setattr(middleware, "redis_available", lambda: False)
    monkeypatch.setattr(middleware, "_redis_ok", None)
    monkeypatch.setattr(middleware, "_redis_retry_at", 0.0)
    monkeypatch.setattr(middleware, "_MEMORY_BUCKETS", {})
    monkeypatch.setattr(middleware.settings, "login_rate_limit_per_minute", 2)

    responses = [
        client.post(
            "/api/v1/auth/login",
            json={"email": "nobody@msfactory.eg", "password": "incorrect"},
        )
        for _ in range(3)
    ]
    assert [response.status_code for response in responses] == [401, 401, 429]


def test_redis_health_is_rechecked_after_temporary_failure(monkeypatch):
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
    clock["now"] = 102.0
    assert middleware._redis_is_ready() is False
    assert len(calls) == 1
    clock["now"] = 106.0
    clock["available"] = True
    assert middleware._redis_is_ready() is True
    assert len(calls) == 2


def test_manager_rejects_loopback_and_plain_http_outside_test_mode():
    credentials = ManagerCredentials(
        base_url="http://127.0.0.1:8080",
        api_key="test-key-12345678",
        business="test-business",
    )
    with pytest.raises(ManagerError):
        ManagerClient(credentials, allow_private_urls=False)


def test_manager_rejects_private_dns_answers(monkeypatch):
    import socket

    monkeypatch.setattr(middleware.settings, "manager_allowed_hosts", "manager.example.com")
    monkeypatch.setattr(
        socket,
        "getaddrinfo",
        lambda *args, **kwargs: [
            (socket.AF_INET, socket.SOCK_STREAM, 6, "", ("10.0.0.8", 443))
        ],
    )
    credentials = ManagerCredentials(
        base_url="https://manager.example.com",
        api_key="test-key-12345678",
        business="test-business",
    )
    with pytest.raises(ManagerError):
        ManagerClient(credentials, allow_private_urls=False)


def test_manager_does_not_follow_redirects():
    hits = []

    class RedirectHandler(BaseHTTPRequestHandler):
        def do_GET(self):
            hits.append(self.path)
            self.send_response(302)
            self.send_header("Location", "http://169.254.169.254/latest/meta-data/")
            self.end_headers()

        def log_message(self, *args):
            return

    server = HTTPServer(("127.0.0.1", 0), RedirectHandler)
    thread = threading.Thread(target=server.serve_forever, daemon=True)
    thread.start()
    try:
        client = ManagerClient(
            ManagerCredentials(
                base_url=f"http://127.0.0.1:{server.server_port}",
                api_key="test-key-12345678",
                business="test-business",
            ),
            allow_private_urls=True,
        )
        with pytest.raises(ManagerError):
            client.businesses()
        assert len(hits) == 1
    finally:
        server.shutdown()
        server.server_close()
        thread.join(timeout=5)


def test_manager_rejects_hosts_outside_the_explicit_allowlist(monkeypatch):
    monkeypatch.setattr(middleware.settings, "manager_allowed_hosts", "cloud.manager.io")
    credentials = ManagerCredentials(
        base_url="https://attacker-controlled.example",
        api_key="test-key-12345678",
        business="test-business",
    )
    with pytest.raises(ManagerError, match="قائمة الخوادم"):
        ManagerClient(credentials, allow_private_urls=False)


def test_manager_pins_the_same_address_that_was_validated(monkeypatch):
    import socket

    calls = []

    def resolve(*args, **kwargs):
        calls.append(args[0])
        return [(socket.AF_INET, socket.SOCK_STREAM, 6, "", ("93.184.216.34", 443))]

    monkeypatch.setattr(socket, "getaddrinfo", resolve)
    monkeypatch.setattr(middleware.settings, "manager_allowed_hosts", "manager.example.com")
    client = ManagerClient(
        ManagerCredentials(
            base_url="https://manager.example.com",
            api_key="test-key-12345678",
            business="test-business",
        ),
        allow_private_urls=False,
    )
    assert client._pinned_ip == "93.184.216.34"
    assert calls == ["manager.example.com"]


def test_health_check_returns_503_when_database_is_unavailable(client, monkeypatch):
    from app import main as app_main

    def unavailable():
        raise OSError("database connection details must not leak")

    monkeypatch.setattr(app_main.engine, "connect", unavailable)
    response = client.get("/health")
    assert response.status_code == 503
    assert response.json()["status"] == "degraded"
    assert response.json()["database"] is False



def test_read_session_retries_only_connection_acquisition(monkeypatch):
    from sqlalchemy.exc import OperationalError

    from app.db import session as db_session

    class FakeSession:
        def __init__(self, fails):
            self.fails = fails
            self.closed = False
            self.connection_calls = 0

        def connection(self):
            self.connection_calls += 1
            if self.fails:
                raise OperationalError("connect", {}, OSError("temporary outage"))

        def close(self):
            self.closed = True

    first = FakeSession(fails=True)
    second = FakeSession(fails=False)
    candidates = iter((first, second))
    disposed = []

    monkeypatch.setattr(db_session, "ReadSessionLocal", lambda: next(candidates))
    monkeypatch.setattr(db_session.read_engine, "dispose", lambda: disposed.append(True))

    with db_session.read_session() as active:
        assert active is second

    assert first.closed is True
    assert second.closed is True
    assert disposed == [True]
    assert first.connection_calls == 1
    assert second.connection_calls == 1


def test_read_session_does_not_retry_a_query_error(monkeypatch):
    from sqlalchemy.exc import OperationalError

    from app.db import session as db_session

    class FakeSession:
        def __init__(self):
            self.closed = False

        def connection(self):
            return None

        def close(self):
            self.closed = True

    fake = FakeSession()
    monkeypatch.setattr(db_session, "ReadSessionLocal", lambda: fake)

    with pytest.raises(OperationalError):
        with db_session.read_session():
            raise OperationalError("SELECT", {}, OSError("statement failed"))

    assert fake.closed is True
