import enum
import uuid
from datetime import datetime

from sqlalchemy import DateTime, Enum, ForeignKey, Index, String, Text, Uuid, func, text
from sqlalchemy.orm import Mapped, mapped_column

from db.base import Base, TimestampMixin


class TryOnStatus(str, enum.Enum):
    PENDING = "pending"  # created and paid for; images being prepared
    PROCESSING = "processing"  # sent to the ML service
    DONE = "done"
    FAILED = "failed"  # the credit was refunded

    @classmethod
    def active(cls) -> tuple["TryOnStatus", ...]:
        return (cls.PENDING, cls.PROCESSING)


class GarmentCategory(str, enum.Enum):
    KURTA = "kurta"
    SHALWAR_KAMEEZ = "shalwar_kameez"
    WAISTCOAT = "waistcoat"


def _enum(e: type[enum.Enum], name: str, **kw) -> Enum:
    return Enum(e, name=name, values_callable=lambda members: [m.value for m in members], **kw)


class TryOn(TimestampMixin, Base):
    """One try-on: who asked, the two input images, and the result. Costs one credit,
    charged when it is created and refunded if it fails."""

    __tablename__ = "tryons"
    __table_args__ = (Index("ix_tryons_user_id_created_at", "user_id", "created_at"),)

    id: Mapped[uuid.UUID] = mapped_column(Uuid, primary_key=True, default=uuid.uuid4)
    user_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("users.id", ondelete="RESTRICT"), nullable=False)
    status: Mapped[TryOnStatus] = mapped_column(
        _enum(TryOnStatus, "tryon_status"), nullable=False, server_default=text("'pending'")
    )
    category: Mapped[GarmentCategory] = mapped_column(_enum(GarmentCategory, "garment_category"), nullable=False)
    # Set when the try-on was started through the developer API, with this key.
    api_key_id: Mapped[uuid.UUID | None] = mapped_column(
        ForeignKey("api_keys.id", ondelete="SET NULL"), index=True
    )
    # Set when the garment came from the catalogue (its image is shared, never deleted here).
    catalog_garment_id: Mapped[uuid.UUID | None] = mapped_column(
        ForeignKey("catalog_garments.id", ondelete="RESTRICT"), index=True
    )
    person_image_url: Mapped[str | None] = mapped_column(String(1000))
    garment_image_url: Mapped[str | None] = mapped_column(String(1000))
    result_url: Mapped[str | None] = mapped_column(String(1000))
    # Shown to the user. The technical cause goes to the log and to `failure_detail`.
    error_message: Mapped[str | None] = mapped_column(String(300))
    failure_detail: Mapped[str | None] = mapped_column(Text)
    completed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    # clock_timestamp(), not now(): try-ons made in one transaction still get distinct,
    # ordered times (history is sorted by created_at).
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.clock_timestamp(), nullable=False
    )
