import enum
import uuid
from datetime import datetime

from sqlalchemy import CheckConstraint, DateTime, Enum, ForeignKey, Integer, String, Uuid, func
from sqlalchemy.orm import Mapped, mapped_column

from db.base import Base


class CreditKind(str, enum.Enum):
    SIGNUP_BONUS = "signup_bonus"  # the free try-ons every verified account gets once
    PURCHASE = "purchase"  # a credit pack (phase D)
    TRYON = "tryon"  # one try-on, website or API (negative)
    REFUND = "refund"  # a failed try-on given back
    ADJUSTMENT = "adjustment"  # an admin correction (phase F)


class CreditTransaction(Base):
    """Append-only ledger of credit changes. Never updated or deleted.

    users.credit_balance is the running total; balance_after records it after each row,
    so the history explains every balance. idempotency_key makes a grant or charge safe to
    retry: the same key is applied once (e.g. "signup-bonus:<user id>").
    """

    __tablename__ = "credit_transactions"
    __table_args__ = (
        CheckConstraint("amount <> 0", name="amount_nonzero"),
        CheckConstraint("balance_after >= 0", name="balance_after_nonnegative"),
    )

    id: Mapped[uuid.UUID] = mapped_column(Uuid, primary_key=True, default=uuid.uuid4)
    # RESTRICT: a ledger must not vanish with a user; deactivate accounts instead.
    user_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("users.id", ondelete="RESTRICT"), nullable=False, index=True
    )
    amount: Mapped[int] = mapped_column(Integer, nullable=False)
    balance_after: Mapped[int] = mapped_column(Integer, nullable=False)
    kind: Mapped[CreditKind] = mapped_column(
        Enum(CreditKind, name="credit_kind", values_callable=lambda e: [m.value for m in e]), nullable=False
    )
    description: Mapped[str] = mapped_column(String(200), nullable=False)
    reference: Mapped[str | None] = mapped_column(String(120))  # e.g. a try-on or payment id
    idempotency_key: Mapped[str | None] = mapped_column(String(120), unique=True)
    # clock_timestamp(), not now(): rows written in one transaction keep their real order.
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.clock_timestamp(), nullable=False, index=True
    )
