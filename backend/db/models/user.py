import uuid
from datetime import datetime

from sqlalchemy import Boolean, CheckConstraint, DateTime, Integer, String, Uuid, text
from sqlalchemy.orm import Mapped, mapped_column

from db.base import Base, TimestampMixin


class User(TimestampMixin, Base):
    """A SENEXA account (website and developer API share it).

    - email is stored normalised to lower case; uniqueness is therefore case-insensitive.
    - password_hash is NULL for accounts that only sign in with Google (step 2.5); they can
      add one with "forgot password".
    - email_verified_at is NULL until the address is verified (step 2.4).
    - credit_balance is the cached sum of the credit ledger (step 3.1).
    """

    __tablename__ = "users"
    __table_args__ = (
        CheckConstraint("email = lower(email)", name="email_lowercase"),
        CheckConstraint("credit_balance >= 0", name="credit_balance_nonnegative"),
    )

    id: Mapped[uuid.UUID] = mapped_column(Uuid, primary_key=True, default=uuid.uuid4)
    email: Mapped[str] = mapped_column(String(320), unique=True, nullable=False)
    password_hash: Mapped[str | None] = mapped_column(String(255))
    full_name: Mapped[str | None] = mapped_column(String(120))
    # Google's stable account id ("sub"), set once the account signs in with Google.
    google_sub: Mapped[str | None] = mapped_column(String(255), unique=True)
    email_verified_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    is_active: Mapped[bool] = mapped_column(Boolean, nullable=False, server_default=text("true"))
    last_login_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    # Running total of credit_transactions; only services/credits.py changes it.
    credit_balance: Mapped[int] = mapped_column(Integer, nullable=False, server_default=text("0"))

    @property
    def is_email_verified(self) -> bool:
        return self.email_verified_at is not None

    @property
    def has_password(self) -> bool:
        return self.password_hash is not None

    @property
    def google_linked(self) -> bool:
        return self.google_sub is not None

    def __repr__(self) -> str:
        return f"<User {self.id} {self.email}>"
