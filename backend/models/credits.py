import uuid
from datetime import datetime

from pydantic import BaseModel, ConfigDict

from db.models import CreditKind


class CreditTransactionRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    amount: int
    balance_after: int
    kind: CreditKind
    description: str
    created_at: datetime


class CreditsSummary(BaseModel):
    balance: int


class CreditTransactionPage(BaseModel):
    items: list[CreditTransactionRead]
    # Pass as ?before= to get the next (older) page; null on the last page.
    next_before: uuid.UUID | None
