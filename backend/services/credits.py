"""The credit wallet: the only code that changes users.credit_balance.

Every change is one atomic UPDATE (the balance can't go below zero, even with two try-ons
at the same moment) plus one ledger row recording the balance after it. Callers commit.
"""

import uuid
from datetime import datetime, timezone

from sqlalchemy import and_, or_, select, update
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

from config import settings
from db.models import CreditKind, CreditTransaction, User


class InsufficientCreditsError(Exception):
    """The balance is too low for this charge (or the user doesn't exist)."""


async def apply(
    db: AsyncSession,
    user_id: uuid.UUID,
    amount: int,
    kind: CreditKind,
    description: str,
    *,
    reference: str | None = None,
    idempotency_key: str | None = None,
) -> CreditTransaction:
    """Add (amount > 0) or charge (amount < 0) credits and record it.

    With an idempotency_key, repeating the call returns the first transaction instead of
    applying it again, including when two requests race.
    """
    if amount == 0:
        raise ValueError("amount must not be zero")
    if idempotency_key and (existing := await _by_key(db, idempotency_key)):
        return _same_user(existing, user_id)

    try:
        async with db.begin_nested():  # a savepoint: a lost race undoes the balance change too
            result = await db.execute(
                update(User)
                .where(User.id == user_id, User.credit_balance + amount >= 0)
                .values(credit_balance=User.credit_balance + amount)
                .returning(User.credit_balance)
                .execution_options(synchronize_session="fetch")
            )
            balance = result.scalar_one_or_none()
            if balance is None:
                raise InsufficientCreditsError()
            transaction = CreditTransaction(
                user_id=user_id,
                amount=amount,
                balance_after=balance,
                kind=kind,
                description=description,
                reference=reference,
                idempotency_key=idempotency_key,
            )
            db.add(transaction)
            await db.flush()
    except IntegrityError as exc:
        if idempotency_key and "uq_credit_transactions_idempotency_key" in str(exc.orig):
            existing = await _by_key(db, idempotency_key)
            if existing:
                return _same_user(existing, user_id)
        raise
    return transaction


async def _by_key(db: AsyncSession, key: str) -> CreditTransaction | None:
    result = await db.execute(select(CreditTransaction).where(CreditTransaction.idempotency_key == key))
    return result.scalar_one_or_none()


def _same_user(transaction: CreditTransaction, user_id: uuid.UUID) -> CreditTransaction:
    if transaction.user_id != user_id:
        raise ValueError("idempotency key already used for another user")
    return transaction


# --- the operations the rest of the app uses ---------------------------------


async def mark_email_verified(db: AsyncSession, user: User) -> None:
    """Record that the user proved they own their email, and give the one-time free
    credits. Safe to call more than once: the bonus is applied at most once per account."""
    if user.email_verified_at is None:
        user.email_verified_at = datetime.now(timezone.utc)
    await grant_signup_bonus(db, user)


async def grant_signup_bonus(db: AsyncSession, user: User) -> CreditTransaction | None:
    if settings.signup_bonus_credits <= 0:
        return None
    return await apply(
        db,
        user.id,
        settings.signup_bonus_credits,
        CreditKind.SIGNUP_BONUS,
        "Free try-ons for confirming your email",
        idempotency_key=f"signup-bonus:{user.id}",
    )


async def charge_tryon(db: AsyncSession, user_id: uuid.UUID, tryon_id: str) -> CreditTransaction:
    """One credit for one try-on. Raises InsufficientCreditsError."""
    return await apply(
        db, user_id, -1, CreditKind.TRYON, "Try-on", reference=tryon_id, idempotency_key=f"tryon:{tryon_id}"
    )


async def refund_tryon(db: AsyncSession, user_id: uuid.UUID, tryon_id: str) -> CreditTransaction:
    """Give the credit back for a try-on that failed."""
    return await apply(
        db,
        user_id,
        1,
        CreditKind.REFUND,
        "Refund for a try-on that didn't work",
        reference=tryon_id,
        idempotency_key=f"tryon-refund:{tryon_id}",
    )


async def list_transactions(
    db: AsyncSession, user_id: uuid.UUID, *, limit: int = 20, before: uuid.UUID | None = None
) -> tuple[list[CreditTransaction], uuid.UUID | None]:
    """Newest first. Returns (page, id to pass as `before` for the next page, or None)."""
    query = select(CreditTransaction).where(CreditTransaction.user_id == user_id)
    if before is not None:
        cursor = await db.get(CreditTransaction, before)
        if cursor is None or cursor.user_id != user_id:
            return [], None
        query = query.where(
            or_(
                CreditTransaction.created_at < cursor.created_at,
                and_(CreditTransaction.created_at == cursor.created_at, CreditTransaction.id < cursor.id),
            )
        )
    query = query.order_by(CreditTransaction.created_at.desc(), CreditTransaction.id.desc()).limit(limit + 1)
    rows = list((await db.execute(query)).scalars())
    more = len(rows) > limit
    page = rows[:limit]
    return page, (page[-1].id if more and page else None)
