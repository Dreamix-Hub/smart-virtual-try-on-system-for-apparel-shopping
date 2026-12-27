import uuid

from pydantic import BaseModel, computed_field

from db.models import GarmentCategory


class CatalogGarmentRead(BaseModel):
    id: uuid.UUID
    slug: str
    name: str
    description: str
    category: GarmentCategory

    @computed_field
    @property
    def image_url(self) -> str:
        """Same-origin path the website can show (through its /api proxy)."""
        return f"/api/catalog/{self.slug}/image"

    model_config = {"from_attributes": True}
