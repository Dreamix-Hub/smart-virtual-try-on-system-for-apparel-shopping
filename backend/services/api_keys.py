"""Developer API keys (step 5.1): create, list, revoke, and check a key on a request.

A key looks like `snx_live_<43 random characters>`. Only its SHA-256 is stored, so a
database leak exposes no usable keys; the owner sees the full key once, when created."""

import hashlib
import secrets
import uuid
from datetime import datetime, timedelta, timezone

from sqlalchemy import func, select, update
from sqlalchemy.ext.asyncio import AsyncSession

from db.models import ApiKey, User

KEY_PREFIX = "snx_live_"
START_LENGTH = len(KEY_PREFIX) + 6  # "snx_live_Ab12Cd": enough to tell keys apart
MAX_ACTIVE_KEYS = 10
LAST_USED_RESOLUTION = timedelta(minutes=1)  # don't write on every request


class TooManyKeysError(Exception):
    pass


def hash_key(key: str) -> str:
    return hashlib.sha256(key.encode()).hexdigest()


def looks_like_key(value: str) -> bool:
    return value.startswith(KEY_PREFIX) and 30 <= len(value) <= 100


async def list_active(db: AsyncSession, user_id: uuid.UUID) -> list[ApiKey]:
    query = (
        select(ApiKey)
        .where(ApiKey.user_id == user_id, ApiKey.revoked_at.is_(None))
        .order_by(ApiKey.created_at.desc())
    )
    return list(await db.scalars(query))


async def create(db: AsyncSession, user: User, name: str) -> tuple[str, ApiKey]:
    """Returns (the full key, to show once; the stored row). The caller commits."""
    # Lock the user's row so two simultaneous requests can't both pass the limit.
    await db.execute(select(User.id).where(User.id == user.id).with_for_update())
    active = await db.scalar(
        select(func.count()).select_from(ApiKey).where(ApiKey.user_id == user.id, ApiKey.revoked_at.is_(None))
    )
    if active >= MAX_ACTIVE_KEYS:
        raise TooManyKeysError()
    key = KEY_PREFIX + secrets.token_urlsafe(32)
    row = ApiKey(user_id=user.id, name=name, start=key[:START_LENGTH], key_hash=hash_key(key))
    db.add(row)
    await db.flush()
    await db.refresh(row)
    return key, row


async def revoke(db: AsyncSession, user_id: uuid.UUID, key_id: uuid.UUID) -> bool:
    """Revoke one of the user's active keys. False if there's no such key. The caller commits."""
    result = await db.execute(
        update(ApiKey)
        .where(ApiKey.id == key_id, ApiKey.user_id == user_id, ApiKey.revoked_at.is_(None))
        .values(revoked_at=func.now())
    )
    return result.rowcount == 1


async def rename(db: AsyncSession, user_id: uuid.UUID, key_id: uuid.UUID, name: str) -> ApiKey | None:
    key = await db.scalar(
        select(ApiKey).where(ApiKey.id == key_id, ApiKey.user_id == user_id, ApiKey.revoked_at.is_(None))
    )
    if key is not None:
        key.name = name
        await db.flush()
    return key


async def authenticate(db: AsyncSession, key: str) -> ApiKey | None:
    """The active key matching `key` whose owner may use the system (active, verified), or
    None. Updates last_used_at at most once a minute. The caller commits."""
    if not looks_like_key(key):
        return None
    row = await db.scalar(select(ApiKey).where(ApiKey.key_hash == hash_key(key), ApiKey.revoked_at.is_(None)))
    if row is None or not row.user.is_active or not row.user.is_email_verified:
        return None
    now = datetime.now(timezone.utc)
    if row.last_used_at is None or now - row.last_used_at >= LAST_USED_RESOLUTION:
        row.last_used_at = now
        await db.flush()
    return row
