"""Redis-backed fixed-window rate limiting with a bounded local fallback.

Redis is optional. When it is unavailable, per-process counters continue to
protect login and API routes; Redis health is retried after a short cooldown so
a temporary outage does not disable the shared limiter until restart.
"""
from __future__ import annotations

import threading
import time

from fastapi import Request, status
from starlette.middleware.base import BaseHTTPMiddleware
from starlette.responses import JSONResponse

from .config import settings
from .redis_client import get_redis, redis_available

_redis_ok: bool | None = None
_redis_retry_at = 0.0
_REDIS_RETRY_INTERVAL_SECONDS = 5.0
_MEMORY_BUCKETS: dict[str, tuple[int, int]] = {}
_MEMORY_LOCK = threading.Lock()
_MEMORY_PRUNE_AT = 0.0
_MEMORY_MAX_BUCKETS = 20_000

_CLIENT_IP_HEADERS = ("cf-connecting-ip", "x-real-ip", "x-forwarded-for")


def _client_ip(request: Request) -> str:
    if settings.trust_proxy_headers:
        for header in _CLIENT_IP_HEADERS:
            value = request.headers.get(header)
            if not value:
                continue
            candidate = value.split(",")[0].strip()
            if candidate:
                return candidate
    return request.client.host if request.client else "unknown"


def _redis_is_ready() -> bool:
    global _redis_ok, _redis_retry_at
    now = time.monotonic()
    if _redis_ok is True:
        return True
    if _redis_ok is False and now < _redis_retry_at:
        return False

    try:
        _redis_ok = bool(redis_available())
    except Exception:
        _redis_ok = False
    _redis_retry_at = 0.0 if _redis_ok else now + _REDIS_RETRY_INTERVAL_SECONDS
    return _redis_ok


def _limit_for(path: str) -> tuple[str, int]:
    if path.endswith("/auth/login") or path.endswith("/auth/register"):
        return "auth", settings.login_rate_limit_per_minute
    return "api", settings.rate_limit_per_minute


def _memory_allow(key: str, limit: int, window: int) -> bool:
    """Enforce a local fixed-window limit when the shared Redis store is down."""
    global _MEMORY_PRUNE_AT
    now = int(time.time())
    with _MEMORY_LOCK:
        current = _MEMORY_BUCKETS.get(key)
        count = current[1] + 1 if current and current[0] == window else 1
        _MEMORY_BUCKETS[key] = (window, count)

        # Bound memory even if an attacker rotates source IPs. Prune expired
        # buckets periodically, and evict the oldest window if still oversized.
        if len(_MEMORY_BUCKETS) > _MEMORY_MAX_BUCKETS and now >= _MEMORY_PRUNE_AT:
            expired = [bucket for bucket, (bucket_window, _) in _MEMORY_BUCKETS.items()
                       if bucket_window < window]
            for bucket in expired:
                _MEMORY_BUCKETS.pop(bucket, None)
            if len(_MEMORY_BUCKETS) > _MEMORY_MAX_BUCKETS:
                oldest = sorted(_MEMORY_BUCKETS, key=lambda item: _MEMORY_BUCKETS[item][0])
                for bucket in oldest[: len(_MEMORY_BUCKETS) - _MEMORY_MAX_BUCKETS]:
                    _MEMORY_BUCKETS.pop(bucket, None)
            _MEMORY_PRUNE_AT = now + 60
    return count <= limit


def _rate_limited_response() -> JSONResponse:
    return JSONResponse(
        status_code=status.HTTP_429_TOO_MANY_REQUESTS,
        content={"detail": {"code": "rate_limited", "message": "Too many requests, slow down"}},
    )


class RateLimitMiddleware(BaseHTTPMiddleware):
    async def dispatch(self, request: Request, call_next):
        global _redis_ok, _redis_retry_at
        if request.url.path.startswith(("/static", "/health", "/docs", "/openapi.json")):
            return await call_next(request)

        client = _client_ip(request)
        window = int(time.time() // 60)
        bucket, limit = _limit_for(request.url.path)
        key = f"rl:{bucket}:{client}:{window}"

        if not _redis_is_ready():
            if not _memory_allow(key, limit, window):
                return _rate_limited_response()
            return await call_next(request)

        try:
            redis = get_redis()
            count = redis.incr(key)
            if count == 1:
                redis.expire(key, 65)
            if count > limit:
                return _rate_limited_response()
        except Exception:
            _redis_ok = False
            _redis_retry_at = time.monotonic() + _REDIS_RETRY_INTERVAL_SECONDS
            if not _memory_allow(key, limit, window):
                return _rate_limited_response()
        return await call_next(request)
