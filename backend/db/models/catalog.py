import uuid

from sqlalchemy import Boolean, Integer, String, Uuid, text
from sqlalchemy.orm import Mapped, mapped_column

from db.base import Base, TimestampMixin
from db.models.tryon import GarmentCategory, _enum


class CatalogGarment(TimestampMixin, Base):
    """A garment anyone can try on without uploading a photo of it. The picture ships with
    the backend (catalog_images/<image_file>) and is uploaded to storage on first use;
    `uploaded_image_url` caches that copy for every later try-on."""

    __tablename__ = "catalog_garments"

    id: Mapped[uuid.UUID] = mapped_column(Uuid, primary_key=True, default=uuid.uuid4)
    slug: Mapped[str] = mapped_column(String(80), unique=True, nullable=False)
    name: Mapped[str] = mapped_column(String(120), nullable=False)
    description: Mapped[str] = mapped_column(String(300), nullable=False, server_default="")
    category: Mapped[GarmentCategory] = mapped_column(
        _enum(GarmentCategory, "garment_category", create_type=False), nullable=False
    )
    image_file: Mapped[str] = mapped_column(String(200), nullable=False)
    uploaded_image_url: Mapped[str | None] = mapped_column(String(1000))
    is_active: Mapped[bool] = mapped_column(Boolean, nullable=False, server_default=text("true"))
    sort_order: Mapped[int] = mapped_column(Integer, nullable=False, server_default=text("0"))
