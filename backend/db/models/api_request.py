import uuid
from datetime import datetime

from sqlalchemy import BigInteger, DateTime, ForeignKey, Identity, Index, Integer, SmallInteger, String, Uuid, func
from sqlalchemy.orm import Mapped, mapped_column

from db.base import Base


class ApiRequest(Base):
    """One call to the developer API (/api/v1) made with a valid key, for usage charts.
    Calls without a valid key aren't logged: there's no account to show them to."""

    __tablename__ = "api_requests"
    __table_args__ = (
        Index("ix_api_requests_user_id_created_at", "user_id", "created_at"),
        Index("ix_api_requests_api_key_id_created_at", "api_key_id", "created_at"),
    )

    id: Mapped[int] = mapped_column(BigInteger, Identity(), primary_key=True)
    user_id: Mapped[uuid.UUID] = mapped_column(Uuid, ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    api_key_id: Mapped[uuid.UUID] = mapped_column(
        Uuid, ForeignKey("api_keys.id", ondelete="CASCADE"), nullable=False
    )
    method: Mapped[str] = mapped_column(String(8), nullable=False)
    # The route, not the raw URL: "/api/v1/tryons/{tryon_id}", so ids don't fill the log.
    path: Mapped[str] = mapped_column(String(200), nullable=False)
    status_code: Mapped[int] = mapped_column(SmallInteger, nullable=False)
    duration_ms: Mapped[int] = mapped_column(Integer, nullable=False)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.clock_timestamp(), nullable=False
    )
