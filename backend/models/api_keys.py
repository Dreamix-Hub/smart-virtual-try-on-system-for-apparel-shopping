import uuid
from datetime import date, datetime

from pydantic import BaseModel, Field, field_validator


class ApiKeyName(BaseModel):
    name: str = Field(min_length=1, max_length=60)

    @field_validator("name")
    @classmethod
    def strip(cls, value: str) -> str:
        value = " ".join(value.split())
        if not value:
            raise ValueError("Give the key a name.")
        return value


class ApiKeyRead(BaseModel):
    """A key as listed: never the key itself, only its first characters."""

    id: uuid.UUID
    name: str
    start: str
    created_at: datetime
    last_used_at: datetime | None

    model_config = {"from_attributes": True}


class ApiKeyCreated(ApiKeyRead):
    """Returned once, on creation: the only time the full key is shown."""

    key: str


class ApiAccount(BaseModel):
    """GET /api/v1/account: what a key can see about its owner."""

    credit_balance: int
    key_name: str


class UsageDay(BaseModel):
    date: date
    requests: int
    errors: int  # 4xx and 5xx answers, including rate limits
    tryons: int  # started over the API
    credits: int  # spent on those try-ons (failed ones are refunded)


class UsageTotals(BaseModel):
    requests: int
    errors: int
    tryons: int
    credits: int


class UsageByKey(BaseModel):
    id: uuid.UUID
    name: str
    start: str
    revoked: bool
    requests: int
    tryons: int


class ApiUsage(BaseModel):
    """GET /api/keys/usage: the account's (or one key's) API use, day by day."""

    days: list[UsageDay]
    totals: UsageTotals
    keys: list[UsageByKey]
    timezone: str


class ApiRequestRead(BaseModel):
    id: int
    key_name: str
    method: str
    path: str
    status_code: int
    duration_ms: int
    created_at: datetime
