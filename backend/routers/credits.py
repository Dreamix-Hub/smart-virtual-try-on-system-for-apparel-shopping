"""The signed-in user's credit wallet (read-only; credits change through try-ons, packs
and the free grant)."""

import uuid

from fastapi import APIRouter, Depends, Query
from sqlalchemy.ext.asyncio import AsyncSession

from common import SuccessResponse
from core.auth import get_current_user
from db.models import User
from db.session import get_db
from models.credits import CreditsSummary, CreditTransactionPage, CreditTransactionRead
from services.credits import list_transactions

router = APIRouter()


@router.get("", response_model=SuccessResponse[CreditsSummary])
async def credits_summary(user: User = Depends(get_current_user)):
    return SuccessResponse(data=CreditsSummary(balance=user.credit_balance))


@router.get("/transactions", response_model=SuccessResponse[CreditTransactionPage])
async def credit_transactions(
    limit: int = Query(20, ge=1, le=100),
    before: uuid.UUID | None = None,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Newest first, `limit` at a time. Follow next_before for older ones."""
    items, next_before = await list_transactions(db, user.id, limit=limit, before=before)
    return SuccessResponse(
        data=CreditTransactionPage(
            items=[CreditTransactionRead.model_validate(t) for t in items], next_before=next_before
        )
    )
