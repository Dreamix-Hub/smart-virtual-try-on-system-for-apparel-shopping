"""The garment catalogue: garments anyone can try on without a photo of their own."""

import uuid
from pathlib import Path

from sqlalchemy import select, update
from sqlalchemy.ext.asyncio import AsyncSession
from starlette.concurrency import run_in_threadpool

from db.models import CatalogGarment, GarmentCategory
from services.image_processor import prepare_image
from services.image_storage import ImageStorage

CATALOG_DIR = Path(__file__).resolve().parent.parent / "catalog_images"


async def list_active(db: AsyncSession, category: GarmentCategory | None = None) -> list[CatalogGarment]:
    query = select(CatalogGarment).where(CatalogGarment.is_active.is_(True))
    if category is not None:
        query = query.where(CatalogGarment.category == category)
    return list(await db.scalars(query.order_by(CatalogGarment.sort_order, CatalogGarment.name)))


async def get_active(db: AsyncSession, garment_id: uuid.UUID) -> CatalogGarment | None:
    garment = await db.get(CatalogGarment, garment_id)
    return garment if garment is not None and garment.is_active else None


async def get_by_slug(db: AsyncSession, slug: str) -> CatalogGarment | None:
    return await db.scalar(select(CatalogGarment).where(CatalogGarment.slug == slug))


def image_path(garment: CatalogGarment) -> Path:
    """The garment's picture on disk. Only plain file names are allowed (no paths)."""
    name = Path(garment.image_file).name
    return CATALOG_DIR / name


async def ensure_uploaded(db: AsyncSession, garment: CatalogGarment, storage: ImageStorage) -> str:
    """The garment picture's URL in storage, uploading it the first time (as a 768x1024
    JPEG on white, like any garment photo). Later try-ons reuse the cached URL."""
    if garment.uploaded_image_url:
        return garment.uploaded_image_url
    data = await run_in_threadpool(image_path(garment).read_bytes)
    prepared = await run_in_threadpool(prepare_image, data)
    url = await storage.upload(prepared, "catalog")
    # If two first uses race, both uploads work; the first one saved wins.
    await db.execute(
        update(CatalogGarment)
        .where(CatalogGarment.id == garment.id, CatalogGarment.uploaded_image_url.is_(None))
        .values(uploaded_image_url=url)
    )
    return url
