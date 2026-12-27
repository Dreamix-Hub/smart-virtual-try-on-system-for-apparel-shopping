"""Admin back office (phase F). Every route needs a signed-in admin: 401 when signed out,
403 NOT_ADMIN for everyone else."""

import uuid
from typing import Literal

from fastapi import APIRouter, Depends, Query
from sqlalchemy.ext.asyncio import AsyncSession

from common import SuccessResponse
from config import settings
from core.auth import get_admin_user
from db.models import TryOn, TryOnStatus, User, UserRole
from db.session import get_db
from models.admin import (
    AdminActionRead,
    AdminCreditTransaction,
    AdminStats,
    AdminTryOn,
    AdminTryOnPage,
    AdminTryOnRow,
    AdminUser,
    AdminUserDetail,
    AdminUserPage,
    AdminUserRow,
    AdminUserUpdate,
    CreditAdjustment,
    CreditAdjustmentResult,
    TryOnDay,
)
from services import admin

router = APIRouter(dependencies=[Depends(get_admin_user)])


def _action(entry) -> AdminActionRead:
    action, admin_email, target_email = entry
    return AdminActionRead(
        id=action.id,
        action=action.action,
        details=action.details,
        admin_email=admin_email,
        target_user_id=action.target_user_id,
        target_email=target_email,
        created_at=action.created_at,
    )


def _tryon(t: TryOn) -> AdminTryOn:
    return AdminTryOn.model_validate(t).model_copy(update={"from_api": t.api_key_id is not None})


@router.get("/stats", response_model=SuccessResponse[AdminStats])
async def stats(db: AsyncSession = Depends(get_db)):
    """Accounts, try-ons, credits and API use at a glance, plus try-ons per day (14 days)
    and the latest admin actions."""
    numbers = await admin.stats(db)
    return SuccessResponse(
        data=AdminStats(
            **numbers,
            daily_tryons=[TryOnDay(**d) for d in await admin.daily_tryons(db)],
            recent_actions=[_action(a) for a in await admin.list_actions(db, limit=10)],
            timezone=settings.usage_timezone,
        )
    )


@router.get("/users", response_model=SuccessResponse[AdminUserPage])
async def list_users(
    q: str | None = Query(None, max_length=320),
    role: UserRole | None = None,
    status: Literal["active", "unverified", "disabled"] | None = None,
    limit: int = Query(25, ge=1, le=100),
    offset: int = Query(0, ge=0),
    db: AsyncSession = Depends(get_db),
):
    """Accounts, newest first. `q` searches email and name (or matches an exact id)."""
    rows, total = await admin.list_users(db, q=q, role=role, status=status, limit=limit, offset=offset)
    items = [AdminUserRow(**AdminUser.model_validate(u).model_dump(), tryon_count=n) for u, n in rows]
    return SuccessResponse(data=AdminUserPage(items=items, total=total))


@router.get("/users/{user_id}", response_model=SuccessResponse[AdminUserDetail])
async def get_user(user_id: uuid.UUID, db: AsyncSession = Depends(get_db)):
    """One account: its numbers, latest credit changes and try-ons, and what admins did to it."""
    d = await admin.user_detail(db, user_id)
    user = d["user"]
    return SuccessResponse(
        data=AdminUserDetail(
            user=AdminUser.model_validate(user),
            google_linked=user.google_linked,
            has_password=user.has_password,
            tryons_total=d["tryons_total"],
            tryons_done=d["tryons_done"],
            tryons_failed=d["tryons_failed"],
            tryons_api=d["tryons_api"],
            active_api_keys=d["active_api_keys"],
            transactions=[AdminCreditTransaction.model_validate(t) for t in d["transactions"]],
            tryons=[_tryon(t) for t in d["tryons"]],
            actions=[_action(a) for a in d["actions"]],
        )
    )


@router.patch("/users/{user_id}", response_model=SuccessResponse[AdminUser])
async def update_user(
    user_id: uuid.UUID,
    body: AdminUserUpdate,
    me: User = Depends(get_admin_user),
    db: AsyncSession = Depends(get_db),
):
    """Disable or enable an account (`is_active`), or make it an admin or a user (`role`).
    Disabling signs it out everywhere and stops its API keys. Not allowed on yourself."""
    user = await admin.update_user(db, me, user_id, is_active=body.is_active, role=body.role)
    await db.commit()
    return SuccessResponse(data=AdminUser.model_validate(user))


@router.post("/users/{user_id}/credits", response_model=SuccessResponse[CreditAdjustmentResult])
async def adjust_credits(
    user_id: uuid.UUID,
    body: CreditAdjustment,
    me: User = Depends(get_admin_user),
    db: AsyncSession = Depends(get_db),
):
    """Add (positive amount) or remove (negative) up to 1000 credits. `reason` appears in the
    account's credit history. 409 BALANCE_TOO_LOW if removing more than the balance."""
    transaction = await admin.adjust_credits(db, me, user_id, body.amount, body.reason, body.request_id)
    await db.commit()
    return SuccessResponse(
        data=CreditAdjustmentResult(
            transaction=AdminCreditTransaction.model_validate(transaction), balance=transaction.balance_after
        )
    )


@router.get("/tryons", response_model=SuccessResponse[AdminTryOnPage])
async def list_tryons(
    status: TryOnStatus | None = TryOnStatus.FAILED,
    limit: int = Query(25, ge=1, le=100),
    offset: int = Query(0, ge=0),
    db: AsyncSession = Depends(get_db),
):
    """Try-ons of every account, newest first: failed ones by default, with the technical
    cause and whether the credit came back."""
    rows, total = await admin.list_tryons(db, status=status, limit=limit, offset=offset)
    items = [
        AdminTryOnRow(
            **_tryon(r["tryon"]).model_dump(),
            user_id=r["tryon"].user_id,
            user_email=r["user_email"],
            api_key_name=r["api_key_name"],
            refunded=r["refunded"],
        )
        for r in rows
    ]
    return SuccessResponse(data=AdminTryOnPage(items=items, total=total))
