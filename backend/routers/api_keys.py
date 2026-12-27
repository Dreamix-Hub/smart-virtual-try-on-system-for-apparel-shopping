"""Managing your developer API keys from the website (signed in with a session cookie)."""

import uuid

from fastapi import APIRouter, Depends, Response, status
from sqlalchemy.ext.asyncio import AsyncSession

from common import SuccessResponse
from common.api_key_exceptions import ApiKeyNotFoundException, TooManyApiKeysException
from common.auth_exceptions import TooManyRequestsException
from core.auth import get_current_user
from db.models import User
from db.session import get_db
from models.api_keys import ApiKeyCreated, ApiKeyName, ApiKeyRead
from services import api_keys
from services.rate_limit import RateLimiter, get_rate_limiter

router = APIRouter()

CREATES_PER_USER = (20, 60 * 60)  # (limit, window seconds)


@router.get("", response_model=SuccessResponse[list[ApiKeyRead]])
async def list_keys(user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)):
    """Your active keys, newest first. The keys themselves are never shown again."""
    keys = await api_keys.list_active(db, user.id)
    return SuccessResponse(data=[ApiKeyRead.model_validate(k) for k in keys])


@router.post("", response_model=SuccessResponse[ApiKeyCreated], status_code=status.HTTP_201_CREATED)
async def create_key(
    body: ApiKeyName,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
    limiter: RateLimiter = Depends(get_rate_limiter),
):
    """Create a key. The response holds the full key: the only time it is shown."""
    retry_after = await limiter.hit(f"api-key-create:user:{user.id}", *CREATES_PER_USER)
    if retry_after is not None:
        raise TooManyRequestsException(retry_after)
    try:
        key, row = await api_keys.create(db, user, body.name)
    except api_keys.TooManyKeysError:
        await db.rollback()
        raise TooManyApiKeysException(api_keys.MAX_ACTIVE_KEYS)
    await db.commit()
    return SuccessResponse(data=ApiKeyCreated(**ApiKeyRead.model_validate(row).model_dump(), key=key))


@router.patch("/{key_id}", response_model=SuccessResponse[ApiKeyRead])
async def rename_key(
    key_id: uuid.UUID,
    body: ApiKeyName,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    key = await api_keys.rename(db, user.id, key_id, body.name)
    if key is None:
        raise ApiKeyNotFoundException()
    await db.commit()
    return SuccessResponse(data=ApiKeyRead.model_validate(key))


@router.delete("/{key_id}", status_code=status.HTTP_204_NO_CONTENT, response_class=Response)
async def revoke_key(key_id: uuid.UUID, user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)):
    """Revoke a key. It stops working straight away and can't be brought back."""
    if not await api_keys.revoke(db, user.id, key_id):
        raise ApiKeyNotFoundException()
    await db.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)
