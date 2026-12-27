"""Admin back office (phase F): overview numbers, accounts, credit adjustments and failed
try-ons. Every change to an account is written to the admin_actions audit log in the same
transaction as the change itself. Callers commit."""

import uuid
from datetime import datetime, timedelta, timezone

from sqlalchemy import Select, String, case, cast, delete, func, or_, select
from sqlalchemy.ext.asyncio import AsyncSession

from common.admin_exceptions import BalanceTooLowException, CannotChangeSelfException, UserNotFoundException
from db.models import (
    AdminAction,
    ApiKey,
    ApiRequest,
    CreditKind,
    CreditTransaction,
    TryOn,
    TryOnStatus,
    User,
    UserRole,
    UserSession,
)
from services import api_usage, credits

MAX_ADJUSTMENT = 1000


# ---------------------------------------------------------------- overview


async def stats(db: AsyncSession) -> dict:
    now = datetime.now(timezone.utc)
    day, week = now - timedelta(days=1), now - timedelta(days=7)

    users = (
        await db.execute(
            select(
                func.count(),
                func.count().filter(User.email_verified_at.is_not(None)),
                func.count().filter(User.created_at >= week),
                func.count().filter(User.is_active.is_(False)),
                func.count().filter(User.role == UserRole.ADMIN),
            ).select_from(User)
        )
    ).one()
    tryons = (
        await db.execute(
            select(
                func.count().filter(TryOn.created_at >= day),
                func.count(),
                func.count().filter(TryOn.status == TryOnStatus.DONE),
                func.count().filter(TryOn.status == TryOnStatus.FAILED),
                func.count().filter(TryOn.api_key_id.is_not(None)),
            )
            .select_from(TryOn)
            .where(TryOn.created_at >= week)
        )
    ).one()
    credits_spent = await db.scalar(
        select(func.coalesce(-func.sum(CreditTransaction.amount), 0)).where(
            CreditTransaction.kind.in_([CreditKind.TRYON, CreditKind.REFUND]), CreditTransaction.created_at >= week
        )
    )
    active_keys = await db.scalar(select(func.count()).select_from(ApiKey).where(ApiKey.revoked_at.is_(None)))
    api_requests = await db.scalar(select(func.count()).select_from(ApiRequest).where(ApiRequest.created_at >= day))
    return {
        "users": {
            "total": users[0],
            "verified": users[1],
            "new_7d": users[2],
            "disabled": users[3],
            "admins": users[4],
        },
        "tryons": {
            "last_24h": tryons[0],
            "last_7d": tryons[1],
            "done_7d": tryons[2],
            "failed_7d": tryons[3],
            "api_7d": tryons[4],
        },
        "credits_spent_7d": credits_spent,
        "api": {"active_keys": active_keys, "requests_24h": api_requests},
    }


async def daily_tryons(db: AsyncSession, days: int = 14) -> list[dict]:
    """Try-ons started per day (usage time zone), with how many finished and failed."""
    p = api_usage.period(days)
    day = api_usage.local_day(TryOn.created_at)
    rows = await db.execute(
        select(
            day.label("day"),
            func.count(),
            func.count().filter(TryOn.status == TryOnStatus.DONE),
            func.count().filter(TryOn.status == TryOnStatus.FAILED),
        )
        .where(TryOn.created_at >= p.start)
        .group_by("day")
    )
    by_day = {r[0]: r[1:] for r in rows}
    return [
        dict(zip(("date", "tryons", "done", "failed"), (d, *by_day.get(d, (0, 0, 0))))) for d in p.days
    ]


# ---------------------------------------------------------------- accounts


def _tryon_count():
    return (
        select(func.count()).where(TryOn.user_id == User.id).correlate(User).scalar_subquery().label("tryon_count")
    )


def _filtered(query: Select, q: str | None, role: UserRole | None, status: str | None) -> Select:
    if q:
        term = f"%{q.strip().lower()}%"
        query = query.where(
            or_(
                User.email.like(term),
                func.lower(func.coalesce(User.full_name, "")).like(term),
                cast(User.id, String) == q.strip().lower(),
            )
        )
    if role:
        query = query.where(User.role == role)
    if status == "active":
        query = query.where(User.is_active.is_(True), User.email_verified_at.is_not(None))
    elif status == "unverified":
        query = query.where(User.email_verified_at.is_(None))
    elif status == "disabled":
        query = query.where(User.is_active.is_(False))
    return query


async def list_users(
    db: AsyncSession,
    *,
    q: str | None = None,
    role: UserRole | None = None,
    status: str | None = None,
    limit: int = 25,
    offset: int = 0,
) -> tuple[list[tuple[User, int]], int]:
    """Accounts matching an email/name/id search, newest first, with their try-on count."""
    total = await db.scalar(_filtered(select(func.count()).select_from(User), q, role, status))
    rows = await db.execute(
        _filtered(select(User, _tryon_count()), q, role, status)
        .order_by(User.created_at.desc(), User.id)
        .limit(limit)
        .offset(offset)
    )
    return [(u, n) for u, n in rows], total or 0


async def get_user(db: AsyncSession, user_id: uuid.UUID, *, lock: bool = False) -> User:
    query = select(User).where(User.id == user_id)
    if lock:
        query = query.with_for_update()
    user = (await db.execute(query.execution_options(populate_existing=True))).scalar_one_or_none()
    if user is None:
        raise UserNotFoundException()
    return user


async def user_detail(db: AsyncSession, user_id: uuid.UUID) -> dict:
    user = await get_user(db, user_id)
    counts = (
        await db.execute(
            select(
                func.count(),
                func.count().filter(TryOn.status == TryOnStatus.DONE),
                func.count().filter(TryOn.status == TryOnStatus.FAILED),
                func.count().filter(TryOn.api_key_id.is_not(None)),
            ).where(TryOn.user_id == user_id)
        )
    ).one()
    active_keys = await db.scalar(
        select(func.count()).select_from(ApiKey).where(ApiKey.user_id == user_id, ApiKey.revoked_at.is_(None))
    )
    transactions = list(
        await db.scalars(
            select(CreditTransaction)
            .where(CreditTransaction.user_id == user_id)
            .order_by(CreditTransaction.created_at.desc())
            .limit(20)
        )
    )
    tryons = list(
        await db.scalars(select(TryOn).where(TryOn.user_id == user_id).order_by(TryOn.created_at.desc()).limit(10))
    )
    return {
        "user": user,
        "tryons_total": counts[0],
        "tryons_done": counts[1],
        "tryons_failed": counts[2],
        "tryons_api": counts[3],
        "active_api_keys": active_keys,
        "transactions": transactions,
        "tryons": tryons,
        "actions": await list_actions(db, target_user_id=user_id, limit=20),
    }


def _record(db: AsyncSession, admin: User, target: User, action: str, details: dict) -> AdminAction:
    entry = AdminAction(admin_id=admin.id, target_user_id=target.id, action=action, details=details)
    db.add(entry)
    return entry


async def adjust_credits(
    db: AsyncSession, admin: User, user_id: uuid.UUID, amount: int, reason: str, request_id: uuid.UUID
) -> CreditTransaction:
    """Add (amount > 0) or remove (amount < 0) credits. The reason is shown to the account
    holder in their credit history. request_id makes a double-click apply once."""
    target = await get_user(db, user_id, lock=True)
    key = f"admin-adjust:{request_id}"
    try:
        transaction = await credits.apply(
            db,
            target.id,
            amount,
            CreditKind.ADJUSTMENT,
            reason,
            reference=f"admin:{admin.id}",
            idempotency_key=key,
        )
    except credits.InsufficientCreditsError:
        raise BalanceTooLowException(target.credit_balance)
    # A repeated request returns the first transaction: log the action only once.
    already_logged = await db.scalar(
        select(func.count())
        .select_from(AdminAction)
        .where(AdminAction.action == "credits.adjust", AdminAction.details["request_id"].astext == str(request_id))
    )
    if not already_logged:
        _record(
            db,
            admin,
            target,
            "credits.adjust",
            {
                "amount": amount,
                "reason": reason,
                "balance_after": transaction.balance_after,
                "request_id": str(request_id),
            },
        )
    return transaction


async def update_user(
    db: AsyncSession, admin: User, user_id: uuid.UUID, *, is_active: bool | None, role: UserRole | None
) -> User:
    """Disable or enable an account, or change its role. Admins can't change themselves,
    so there is always someone left who can undo a mistake."""
    if user_id == admin.id:
        raise CannotChangeSelfException()
    target = await get_user(db, user_id, lock=True)
    if is_active is not None and is_active != target.is_active:
        target.is_active = is_active
        _record(db, admin, target, "account.enable" if is_active else "account.disable", {})
        if not is_active:
            # Signed-in browsers stop working at once (API keys are refused too: see
            # services/api_keys.authenticate).
            await db.execute(delete(UserSession).where(UserSession.user_id == target.id))
    if role is not None and role != target.role:
        _record(db, admin, target, "role.change", {"from": target.role.value, "to": role.value})
        target.role = role
    await db.flush()
    return target


async def list_actions(
    db: AsyncSession, *, target_user_id: uuid.UUID | None = None, limit: int = 20
) -> list[tuple[AdminAction, str, str]]:
    """Audit log entries, newest first, with the admin's and the account's email."""
    admin_user = User.__table__.alias("admin_user")
    target_user = User.__table__.alias("target_user")
    query = (
        select(AdminAction, admin_user.c.email, target_user.c.email)
        .join(admin_user, admin_user.c.id == AdminAction.admin_id)
        .join(target_user, target_user.c.id == AdminAction.target_user_id)
        .order_by(AdminAction.created_at.desc())
        .limit(limit)
    )
    if target_user_id is not None:
        query = query.where(AdminAction.target_user_id == target_user_id)
    return [(a, admin_email, target_email) for a, admin_email, target_email in await db.execute(query)]


# ---------------------------------------------------------------- try-ons


async def list_tryons(
    db: AsyncSession, *, status: TryOnStatus | None = TryOnStatus.FAILED, limit: int = 25, offset: int = 0
) -> tuple[list[dict], int]:
    """Try-ons across all accounts, newest first (failed ones by default), with the owner's
    email, the API key used and whether the credit was refunded."""
    where = [TryOn.status == status] if status else []
    total = await db.scalar(select(func.count()).select_from(TryOn).where(*where))
    refunded = (
        select(func.count())
        .where(
            CreditTransaction.kind == CreditKind.REFUND,
            CreditTransaction.reference == cast(TryOn.id, String),
        )
        .correlate(TryOn)
        .scalar_subquery()
    )
    rows = await db.execute(
        select(TryOn, User.email, ApiKey.name, case((refunded > 0, True), else_=False))
        .join(User, User.id == TryOn.user_id)
        .outerjoin(ApiKey, ApiKey.id == TryOn.api_key_id)
        .where(*where)
        .order_by(TryOn.created_at.desc(), TryOn.id)
        .limit(limit)
        .offset(offset)
    )
    return [
        {"tryon": t, "user_email": email, "api_key_name": key_name, "refunded": bool(was_refunded)}
        for t, email, key_name, was_refunded in rows
    ], total or 0
