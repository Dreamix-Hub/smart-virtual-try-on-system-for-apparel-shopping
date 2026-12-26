"""Fixed-window rate limiting for auth endpoints (login, signup).

RedisRateLimiter is shared by all workers. MemoryRateLimiter keeps counts in this
process only: fine for local development and tests, not for production.
"""

import math
import time
from functools import lru_cache
from typing import Protocol

import redis.asyncio as aioredis

from config import settings


class RateLimiter(Protocol):
    async def hit(self, key: str, limit: int, window_seconds: int) -> int | None:
        """Count one request. Returns None if allowed, else seconds until the window resets."""


class RedisRateLimiter:
    def __init__(self, url: str):
        self._redis = aioredis.from_url(url, decode_responses=True)

    async def hit(self, key: str, limit: int, window_seconds: int) -> int | None:
        name = f"ratelimit:{key}"
        async with self._redis.pipeline(transaction=True) as pipe:
            pipe.incr(name)
            pipe.expire(name, window_seconds, nx=True)
            pipe.ttl(name)
            count, _, ttl = await pipe.execute()
        return None if count <= limit else max(int(ttl), 1)


class MemoryRateLimiter:
    def __init__(self) -> None:
        self._windows: dict[str, tuple[float, int]] = {}

    async def hit(self, key: str, limit: int, window_seconds: int) -> int | None:
        now = time.monotonic()
        reset_at, count = self._windows.get(key, (now + window_seconds, 0))
        if now >= reset_at:
            reset_at, count = now + window_seconds, 0
        count += 1
        self._windows[key] = (reset_at, count)
        return None if count <= limit else max(math.ceil(reset_at - now), 1)

    def reset(self) -> None:
        self._windows.clear()


@lru_cache
def get_rate_limiter() -> RateLimiter:
    """FastAPI dependency (overridable in tests)."""
    if settings.rate_limit_backend == "memory":
        return MemoryRateLimiter()
    return RedisRateLimiter(settings.REDIS_URL.get_secret_value())
