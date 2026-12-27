import uuid
from datetime import datetime

from sqlalchemy import DateTime, ForeignKey, Index, String, Uuid, func
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import Mapped, mapped_column

from db.base import Base


class AdminAction(Base):
    """Audit log of what admins did to accounts: credit adjustments, disabling or enabling
    an account, role changes. Append-only, never updated or deleted."""

    __tablename__ = "admin_actions"
    __table_args__ = (
        Index("ix_admin_actions_target_user_id_created_at", "target_user_id", "created_at"),
        Index("ix_admin_actions_created_at", "created_at"),
    )

    id: Mapped[uuid.UUID] = mapped_column(Uuid, primary_key=True, default=uuid.uuid4)
    # RESTRICT, like the credit ledger: accounts are deactivated, never deleted.
    admin_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("users.id", ondelete="RESTRICT"), nullable=False)
    target_user_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("users.id", ondelete="RESTRICT"), nullable=False)
    # "credits.adjust", "account.disable", "account.enable", "role.change"
    action: Mapped[str] = mapped_column(String(40), nullable=False)
    # What changed, e.g. {"amount": 5, "reason": "..."} or {"from": "user", "to": "admin"}.
    details: Mapped[dict] = mapped_column(JSONB, nullable=False, default=dict)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.clock_timestamp(), nullable=False
    )
