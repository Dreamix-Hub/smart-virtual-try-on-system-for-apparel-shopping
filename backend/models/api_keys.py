import uuid
from datetime import datetime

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
