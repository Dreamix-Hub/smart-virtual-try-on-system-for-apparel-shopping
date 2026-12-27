import uuid
from datetime import datetime

from pydantic import BaseModel, ConfigDict, EmailStr

from db.models import UserRole


class UserRead(BaseModel):
    """Public view of a user. Never includes password_hash."""

    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    email: EmailStr
    full_name: str | None
    is_email_verified: bool
    is_active: bool
    has_password: bool
    google_linked: bool
    credit_balance: int
    role: UserRole
    created_at: datetime
