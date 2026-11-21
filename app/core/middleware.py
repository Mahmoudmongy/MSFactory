"""Redis-backed fixed-window rate limiting middleware.

Fails open if Redis is unavailable: an outage of the cache should not take the
whole application down. A failed health check is retried periodically so a
temporary Redis outage does not disable rate limiting until the next restart.
"""
from __future__ import annotations

import time

from fastapi import Request, status
from starlette.middleware.base import BaseHTTPMiddleware
from starlette.responses import JSONResponse

from .config import settings
from .redis_client import get_redis, redis_available

_redis_ok: bool | None = None
_redis_retry_at = 0.0
_REDIS_RETRY_INTERVAL_SECONDS = 5.0

# Behind a proxy (Cloudflare, Fly, any load balancer) every request arrives from
# the proxy's address, so limiting on the socket peer would put all users in one
# bucket. The forwarded headers are only read when the deployment says a trusted
# proxy is in front: otherwise any client could set them and pick its own key.
_CLIENT_IP_HEADERS = ("cf-connecting-ip", "x-real-ip", "x-forwarded-for")


def _client_ip(request: Request) -> str:
    if settings.trust_proxy_headers:
        for header in _CLIENT_IP_HEADERS:
            value = request.headers.get(header)
            if not value:
                continue
            # X-Forwarded-For is a chain; the first entry is the original client.
            candidate = value.split(",")[0].strip()
            if candidate:
                return candidate
    return request.client.host if request.client else "unknown"


def _redis_is_ready() -> bool:
    """Return cached Redis health, rechecking after a short outage cooldown."""
    global _redis_ok, _redis_retry_at
    now = time.monotonic()
    if _redis_ok is True:
        return True
    if _redis_ok is False and now < _redis_retry_at:
        return False

    _redis_ok = redis_available()
    _redis_retry_at = 0.0 if _redis_ok else now + _REDIS_RETRY_INTERVAL_SECONDS
    return _redis_ok


def _limit_for(path: str) -> int:
    if path.endswith("/auth/login") or path.endswith("/auth/register"):
        return settings.login_rate_limit_per_minute
    return settings.rate_limit_per_minute


class RateLimitMiddleware(BaseHTTPMiddleware):
    async def dispatch(self, request: Request, call_next):
        global _redis_ok, _redis_retry_at
        if request.url.path.startswith(("/static", "/health", "/docs", "/openapi.json")):
            return await call_next(request)

        if not _redis_is_ready():
            return await call_next(request)

        client = _client_ip(request)
        window = int(time.time() // 60)
        key = f"rl:{client}:{window}"
        try:
            redis = get_redis()
            count = redis.incr(key)
            if count == 1:
                redis.expire(key, 65)
            if count > _limit_for(request.url.path):
                return JSONResponse(
                    status_code=status.HTTP_429_TOO_MANY_REQUESTS,
                    content={"detail": {"code": "rate_limited", "message": "Too many requests, slow down"}},
                )
        except Exception:
            _redis_ok = False
            _redis_retry_at = time.monotonic() + _REDIS_RETRY_INTERVAL_SECONDS
        return await call_next(request)
