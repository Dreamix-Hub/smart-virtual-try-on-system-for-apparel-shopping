"""Response shapes of the public developer API (/api/v1). Kept apart from the website's
models: changing these breaks people's integrations."""

import uuid
from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field

from db.models import GarmentCategory, TryOnStatus


class ApiTryOn(BaseModel):
    model_config = ConfigDict(from_attributes=True, populate_by_name=True)

    id: uuid.UUID
    status: TryOnStatus
    category: GarmentCategory
    garment_id: uuid.UUID | None = Field(validation_alias="catalog_garment_id")
    # The picture of the person wearing the garment, once status is "done".
    result_url: str | None
    # Why it failed, once status is "failed". The credit has then been refunded.
    error: str | None = Field(validation_alias="error_message")
    created_at: datetime
    completed_at: datetime | None


class ApiTryOnPage(BaseModel):
    items: list[ApiTryOn]
    next_before: uuid.UUID | None


class ApiGarment(BaseModel):
    id: uuid.UUID
    name: str
    description: str
    category: GarmentCategory
    image_url: str
