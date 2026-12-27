"""The garment catalogue (step 3.6). Public: the marketing site can show it too."""

from fastapi import APIRouter, Depends
from fastapi.responses import FileResponse
from sqlalchemy.ext.asyncio import AsyncSession

from common import SuccessResponse
from common.tryon_exceptions import CatalogGarmentNotFoundException
from db.models import GarmentCategory
from db.session import get_db
from models.catalog import CatalogGarmentRead
from services import catalog

router = APIRouter()


@router.get("", response_model=SuccessResponse[list[CatalogGarmentRead]])
async def list_catalog(category: GarmentCategory | None = None, db: AsyncSession = Depends(get_db)):
    """Garments you can try on with one tap, in display order. Filter with ?category=."""
    garments = await catalog.list_active(db, category)
    return SuccessResponse(data=[CatalogGarmentRead.model_validate(g) for g in garments])


@router.get("/{slug}/image", response_class=FileResponse)
async def catalog_image(slug: str, db: AsyncSession = Depends(get_db)):
    """The garment's picture (cached by browsers for a day)."""
    garment = await catalog.get_by_slug(db, slug)
    if garment is None or not garment.is_active:
        raise CatalogGarmentNotFoundException()
    path = catalog.image_path(garment)
    if not path.is_file():
        raise CatalogGarmentNotFoundException()
    return FileResponse(path, headers={"Cache-Control": "public, max-age=86400"})
