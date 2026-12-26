"""Auth sessions: create, look up by cookie token, revoke."""

import hashlib
import secrets
import uuid
from datetime import datetime, timedelta, timezone

from sqlalchemy import delete, select
from sqlalchemy.ext.asyncio import AsyncSession

from db.models import User, UserSession


def hash_token(token: str) -> str:
    return hashlib.sha256(token.encode()).hexdigest()


async def create_session(
    session: AsyncSession,
    user: User,
    *,
    ttl: timedelta,
    user_agent: str | None = None,
    ip_address: str | None = None,
) -> tuple[str, UserSession]:
    """Returns (raw token for the cookie, stored row). The raw token is never stored."""
    now = datetime.now(timezone.utc)
    # Housekeeping: drop this user's expired sessions.
    await session.execute(
        delete(UserSession).where(UserSession.user_id == user.id, UserSession.expires_at <= now)
    )
    token = secrets.token_urlsafe(32)
    row = UserSession(
        user_id=user.id,
        token_hash=hash_token(token),
        expires_at=now + ttl,
        user_agent=(user_agent or "")[:255] or None,
        ip_address=ip_address,
    )
    session.add(row)
    await session.flush()
    return token, row


async def get_active_session(session: AsyncSession, token: str) -> UserSession | None:
    """The unexpired session for this token, with its user loaded."""
    result = await session.execute(
        select(UserSession).where(
            UserSession.token_hash == hash_token(token),
            UserSession.expires_at > datetime.now(timezone.utc),
        )
    )
    return result.scalar_one_or_none()


async def revoke_session(session: AsyncSession, token: str) -> None:
    await session.execute(delete(UserSession).where(UserSession.token_hash == hash_token(token)))


async def revoke_all_sessions(session: AsyncSession, user_id: uuid.UUID) -> None:
    await session.execute(delete(UserSession).where(UserSession.user_id == user_id))


async def revoke_other_sessions(session: AsyncSession, user_id: uuid.UUID, keep_token: str | None) -> None:
    """End every session of the user except the one whose raw token is `keep_token`."""
    query = delete(UserSession).where(UserSession.user_id == user_id)
    if keep_token:
        query = query.where(UserSession.token_hash != hash_token(keep_token))
    await session.execute(query)
