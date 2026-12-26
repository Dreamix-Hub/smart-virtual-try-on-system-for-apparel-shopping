"""Data access for users. Auth logic (hashing, tokens) lives in later steps, not here."""

import uuid
from datetime import datetime

from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

from db.models import User


class EmailAlreadyRegisteredError(Exception):
    def __init__(self, email: str):
        super().__init__(f"Email already registered: {email}")
        self.email = email


def normalize_email(email: str) -> str:
    return email.strip().lower()


async def get_user_by_id(session: AsyncSession, user_id: uuid.UUID) -> User | None:
    return await session.get(User, user_id)


async def get_user_by_email(session: AsyncSession, email: str) -> User | None:
    result = await session.execute(select(User).where(User.email == normalize_email(email)))
    return result.scalar_one_or_none()


async def get_user_by_google_sub(session: AsyncSession, sub: str) -> User | None:
    result = await session.execute(select(User).where(User.google_sub == sub))
    return result.scalar_one_or_none()


async def create_user(
    session: AsyncSession,
    *,
    email: str,
    password_hash: str | None = None,
    full_name: str | None = None,
    google_sub: str | None = None,
    email_verified_at: datetime | None = None,
) -> User:
    """Insert a user and flush (the caller commits). Raises EmailAlreadyRegisteredError."""
    user = User(
        email=normalize_email(email),
        password_hash=password_hash,
        full_name=full_name,
        google_sub=google_sub,
        email_verified_at=email_verified_at,
    )
    session.add(user)
    try:
        await session.flush()
    except IntegrityError as exc:
        await session.rollback()
        if "uq_users_email" in str(exc.orig):
            raise EmailAlreadyRegisteredError(user.email) from exc
        raise
    await session.refresh(user)
    return user
