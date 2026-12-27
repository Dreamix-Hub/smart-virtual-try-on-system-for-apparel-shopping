import uuid
from datetime import datetime

from pydantic import BaseModel, ConfigDict

from db.models import GarmentCategory, TryOnStatus


class TryOnRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    status: TryOnStatus
    category: GarmentCategory
    # Set when the garment was chosen from the catalogue.
    catalog_garment_id: uuid.UUID | None
    person_image_url: str | None
    garment_image_url: str | None
    result_url: str | None
    # Set when status is "failed"; the credit has then been refunded.
    error_message: str | None
    created_at: datetime
    completed_at: datetime | None


class TryOnPage(BaseModel):
    items: list[TryOnRead]
    next_before: uuid.UUID | None
