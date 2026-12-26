"""Single-use email link tokens (verify email, reset password)."""

import secrets
import uuid
from datetime import datetime, timedelta, timezone

from sqlalchemy import update
from sqlalchemy.ext.asyncio import AsyncSession

from db.models import EmailToken, EmailTokenPurpose
from repositories.sessions import hash_token


async def issue_token(
    session: AsyncSession, user_id: uuid.UUID, purpose: EmailTokenPurpose, ttl: timedelta
) -> str:
    """Create a token and return the raw value for the link. Earlier unused tokens of the
    same purpose stop working, so only the newest email's link is valid."""
    await invalidate_tokens(session, user_id, purpose)
    token = secrets.token_urlsafe(32)
    session.add(
        EmailToken(
            user_id=user_id,
            purpose=purpose,
            token_hash=hash_token(token),
            expires_at=datetime.now(timezone.utc) + ttl,
        )
    )
    await session.flush()
    return token


async def redeem_token(session: AsyncSession, token: str, purpose: EmailTokenPurpose) -> uuid.UUID | None:
    """Mark the token used and return its user id, or None if unknown, used, expired
    or for another purpose. Atomic: a token can only be redeemed once."""
    now = datetime.now(timezone.utc)
    result = await session.execute(
        update(EmailToken)
        .where(
            EmailToken.token_hash == hash_token(token),
            EmailToken.purpose == purpose,
            EmailToken.used_at.is_(None),
            EmailToken.expires_at > now,
        )
        .values(used_at=now)
        .returning(EmailToken.user_id)
    )
    return result.scalar_one_or_none()


async def invalidate_tokens(session: AsyncSession, user_id: uuid.UUID, purpose: EmailTokenPurpose) -> None:
    await session.execute(
        update(EmailToken)
        .where(
            EmailToken.user_id == user_id,
            EmailToken.purpose == purpose,
            EmailToken.used_at.is_(None),
        )
        .values(used_at=datetime.now(timezone.utc))
    )

