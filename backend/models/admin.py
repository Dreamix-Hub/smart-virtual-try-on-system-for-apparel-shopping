"""Shapes of the admin API (/api/admin). Admin-only: these may include internal details
(failure causes, emails) that the account holder's own views leave out."""

import uuid
from datetime import date, datetime

from pydantic import BaseModel, ConfigDict, Field, field_validator

from db.models import CreditKind, GarmentCategory, TryOnStatus, UserRole


class UserCounts(BaseModel):
    total: int
    verified: int
    new_7d: int
    disabled: int
    admins: int


class TryOnCounts(BaseModel):
    last_24h: int
    last_7d: int
    done_7d: int
    failed_7d: int
    api_7d: int


class ApiCounts(BaseModel):
    active_keys: int
    requests_24h: int


class TryOnDay(BaseModel):
    date: date
    tryons: int
    done: int
    failed: int


class AdminActionRead(BaseModel):
    id: uuid.UUID
    action: str
    details: dict
    admin_email: str
    target_user_id: uuid.UUID
    target_email: str
    created_at: datetime


class AdminStats(BaseModel):
    users: UserCounts
    tryons: TryOnCounts
    credits_spent_7d: int
    api: ApiCounts
    daily_tryons: list[TryOnDay]
    recent_actions: list[AdminActionRead]
    timezone: str


class AdminUser(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    email: str
    full_name: str | None
    role: UserRole
    is_active: bool
    is_email_verified: bool
    credit_balance: int
    created_at: datetime
    last_login_at: datetime | None


class AdminUserRow(AdminUser):
    tryon_count: int


class AdminUserPage(BaseModel):
    items: list[AdminUserRow]
    total: int


class AdminCreditTransaction(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    amount: int
    balance_after: int
    kind: CreditKind
    description: str
    created_at: datetime


class AdminTryOn(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    status: TryOnStatus
    category: GarmentCategory
    result_url: str | None
    error_message: str | None
    # The technical cause, for admins only (never shown to the account holder).
    failure_detail: str | None
    created_at: datetime
    completed_at: datetime | None
    from_api: bool = False


class AdminUserDetail(BaseModel):
    user: AdminUser
    google_linked: bool
    has_password: bool
    tryons_total: int
    tryons_done: int
    tryons_failed: int
    tryons_api: int
    active_api_keys: int
    transactions: list[AdminCreditTransaction]
    tryons: list[AdminTryOn]
    actions: list[AdminActionRead]


class CreditAdjustment(BaseModel):
    amount: int = Field(ge=-1000, le=1000)
    # Shown to the account holder in their credit history.
    reason: str = Field(min_length=3, max_length=200)
    # A fresh id per form: sending the same one twice applies the change once.
    request_id: uuid.UUID

    @field_validator("amount")
    @classmethod
    def not_zero(cls, v: int) -> int:
        if v == 0:
            raise ValueError("must not be zero")
        return v

    @field_validator("reason")
    @classmethod
    def strip(cls, v: str) -> str:
        v = " ".join(v.split())
        if len(v) < 3:
            raise ValueError("must be at least 3 characters")
        return v


class CreditAdjustmentResult(BaseModel):
    transaction: AdminCreditTransaction
    balance: int


class AdminUserUpdate(BaseModel):
    is_active: bool | None = None
    role: UserRole | None = None


class AdminTryOnRow(AdminTryOn):
    user_id: uuid.UUID
    user_email: str
    api_key_name: str | None
    refunded: bool


class AdminTryOnPage(BaseModel):
    items: list[AdminTryOnRow]
    total: int
