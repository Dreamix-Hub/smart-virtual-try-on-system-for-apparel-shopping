"""Authentication for the public developer API (/api/v1): an API key, never a cookie."""

from fastapi import Depends, Request
from sqlalchemy.ext.asyncio import AsyncSession

from common.api_key_exceptions import ApiRateLimitedException, InvalidApiKeyException
from config import settings
from db.models import ApiKey
from db.session import get_db
from services import api_keys
from services.rate_limit import RateLimiter, get_rate_limiter


def read_api_key(request: Request) -> str | None:
    """`Authorization: Bearer <key>` (preferred) or `X-API-Key: <key>`."""
    auth = request.headers.get("authorization", "")
    scheme, _, value = auth.partition(" ")
    if scheme.lower() == "bearer" and value.strip():
        return value.strip()
    return request.headers.get("x-api-key", "").strip() or None


async def get_api_key(
    request: Request,
    db: AsyncSession = Depends(get_db),
    limiter: RateLimiter = Depends(get_rate_limiter),
) -> ApiKey:
    """The request's valid API key (its owner is `key.user`), or 401. Every call counts
    against the key's per-minute limit (429 with Retry-After when over it)."""
    raw = read_api_key(request)
    key = await api_keys.authenticate(db, raw) if raw else None
    if key is None:
        raise InvalidApiKeyException()
    await db.commit()  # keep last_used_at even if the endpoint fails later
    request.state.api_key = key  # for the usage log (middleware)
    retry_after = await limiter.hit(f"api:key:{key.id}", settings.api_requests_per_minute, 60)
    if retry_after is not None:
        raise ApiRateLimitedException(settings.api_requests_per_minute, retry_after)
    return key
