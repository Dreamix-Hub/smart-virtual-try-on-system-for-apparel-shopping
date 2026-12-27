"""Authentication for the public developer API (/api/v1): an API key, never a cookie."""

from fastapi import Depends, Request
from sqlalchemy.ext.asyncio import AsyncSession

from common.api_key_exceptions import InvalidApiKeyException
from db.models import ApiKey
from db.session import get_db
from services import api_keys


def read_api_key(request: Request) -> str | None:
    """`Authorization: Bearer <key>` (preferred) or `X-API-Key: <key>`."""
    auth = request.headers.get("authorization", "")
    scheme, _, value = auth.partition(" ")
    if scheme.lower() == "bearer" and value.strip():
        return value.strip()
    return request.headers.get("x-api-key", "").strip() or None


async def get_api_key(request: Request, db: AsyncSession = Depends(get_db)) -> ApiKey:
    """The request's valid API key (its owner is `key.user`), or 401."""
    raw = read_api_key(request)
    key = await api_keys.authenticate(db, raw) if raw else None
    if key is None:
        raise InvalidApiKeyException()
    await db.commit()  # keep last_used_at even if the endpoint fails later
    return key
