"""Try-on lifecycle: create (and charge), run in the background, finish or fail (and refund).

A try-on moves pending -> processing -> done | failed, and only forward: finishing uses
UPDATE ... WHERE status IN (pending, processing), so a late result can't overwrite a
try-on that already timed out, and a credit is refunded at most once.
"""

import logging
import uuid
from contextlib import AbstractAsyncContextManager
from datetime import datetime, timedelta, timezone
from typing import Callable

from sqlalchemy import and_, func, or_, select, update
from sqlalchemy.ext.asyncio import AsyncSession

from config import settings
from db.models import CatalogGarment, GarmentCategory, TryOn, TryOnStatus, User
from services import catalog, credits
from services.image_storage import ImageStorage
from services.ml_client import MLClient, MLServiceError

logger = logging.getLogger(__name__)

SessionScope = Callable[[], AbstractAsyncContextManager[AsyncSession]]

UPLOAD_FAILED = "We couldn't upload your photos. Your credit has been refunded."
GENERATION_FAILED = "We couldn't create this try-on. Your credit has been refunded."
TIMED_OUT = "This try-on took too long. Your credit has been refunded."


async def count_active(db: AsyncSession, user_id: uuid.UUID) -> int:
    return await db.scalar(
        select(func.count()).where(TryOn.user_id == user_id, TryOn.status.in_(TryOnStatus.active()))
    ) or 0


async def create(
    db: AsyncSession,
    user: User,
    category: GarmentCategory,
    catalog_garment_id: uuid.UUID | None = None,
    api_key_id: uuid.UUID | None = None,
) -> TryOn:
    """Insert the try-on and charge its credit in one transaction (the caller commits).
    Raises credits.InsufficientCreditsError."""
    tryon = TryOn(
        user_id=user.id,
        category=category,
        status=TryOnStatus.PENDING,
        catalog_garment_id=catalog_garment_id,
        api_key_id=api_key_id,
    )
    db.add(tryon)
    await db.flush()
    await credits.charge_tryon(db, user.id, str(tryon.id))
    return tryon


async def mark_processing(db: AsyncSession, tryon_id: uuid.UUID, person_url: str, garment_url: str) -> bool:
    result = await db.execute(
        update(TryOn)
        .where(TryOn.id == tryon_id, TryOn.status == TryOnStatus.PENDING)
        .values(status=TryOnStatus.PROCESSING, person_image_url=person_url, garment_image_url=garment_url)
        .returning(TryOn.id)
    )
    return result.scalar_one_or_none() is not None


async def mark_done(db: AsyncSession, tryon_id: uuid.UUID, result_url: str) -> bool:
    result = await db.execute(
        update(TryOn)
        .where(TryOn.id == tryon_id, TryOn.status.in_(TryOnStatus.active()))
        .values(status=TryOnStatus.DONE, result_url=result_url, completed_at=func.now())
        .returning(TryOn.id)
    )
    return result.scalar_one_or_none() is not None


async def mark_failed(db: AsyncSession, tryon_id: uuid.UUID, message: str, detail: str | None = None) -> bool:
    """Fail an unfinished try-on and refund its credit. False if it had already finished."""
    result = await db.execute(
        update(TryOn)
        .where(TryOn.id == tryon_id, TryOn.status.in_(TryOnStatus.active()))
        .values(status=TryOnStatus.FAILED, error_message=message, failure_detail=detail, completed_at=func.now())
        .returning(TryOn.user_id)
    )
    user_id = result.scalar_one_or_none()
    if user_id is None:
        return False
    await credits.refund_tryon(db, user_id, str(tryon_id))
    return True


async def expire_stale(db: AsyncSession, user_id: uuid.UUID) -> int:
    """Fail and refund this user's try-ons that have been unfinished for too long (e.g. the
    server restarted mid-way). Called whenever the user looks at their try-ons."""
    cutoff = datetime.now(timezone.utc) - timedelta(minutes=settings.tryon_timeout_minutes)
    stale = await db.scalars(
        select(TryOn.id).where(
            TryOn.user_id == user_id, TryOn.status.in_(TryOnStatus.active()), TryOn.created_at < cutoff
        )
    )
    count = 0
    for tryon_id in list(stale):
        if await mark_failed(db, tryon_id, TIMED_OUT, "timed out"):
            count += 1
    if count:
        await db.commit()
    return count


async def run(
    tryon_id: uuid.UUID,
    person_image: bytes,
    garment_image: bytes | None,
    *,
    session_scope: SessionScope,
    storage: ImageStorage,
    ml: MLClient,
) -> None:
    """Background job: upload both images, ask the ML service, record the outcome.
    Never raises: every failure ends as a failed, refunded try-on."""
    try:
        async with session_scope() as db:
            tryon = await db.get(TryOn, tryon_id)
            if tryon is None or tryon.status != TryOnStatus.PENDING:
                return
            category = tryon.category
            catalog_garment_id = tryon.catalog_garment_id

        try:
            person_url = await storage.upload(person_image, "tryon/person")
            if catalog_garment_id is not None:
                # A catalogue garment: its picture is uploaded once and shared.
                async with session_scope() as db:
                    garment = await db.get(CatalogGarment, catalog_garment_id)
                    if garment is None:
                        raise LookupError(f"catalogue garment {catalog_garment_id} is gone")
                    garment_url = await catalog.ensure_uploaded(db, garment, storage)
                    await db.commit()
            else:
                assert garment_image is not None
                garment_url = await storage.upload(garment_image, "tryon/garment")
        except Exception as exc:
            logger.exception("Try-on %s: image upload failed", tryon_id)
            await _fail(session_scope, tryon_id, UPLOAD_FAILED, f"upload: {type(exc).__name__}: {exc}")
            return

        async with session_scope() as db:
            if not await mark_processing(db, tryon_id, person_url, garment_url):
                return  # timed out meanwhile
            await db.commit()

        try:
            result_url = await ml.generate(person_url, garment_url, category)
        except MLServiceError as exc:
            logger.warning("Try-on %s: ML service failed: %s", tryon_id, exc)
            await _fail(session_scope, tryon_id, GENERATION_FAILED, f"ml: {exc}")
            return

        async with session_scope() as db:
            await mark_done(db, tryon_id, result_url)
            await db.commit()
    except Exception as exc:  # a bug or the database going away: don't keep the credit
        logger.exception("Try-on %s: unexpected error", tryon_id)
        try:
            await _fail(session_scope, tryon_id, GENERATION_FAILED, f"unexpected: {type(exc).__name__}: {exc}")
        except Exception:
            logger.exception("Try-on %s: could not record the failure; expire_stale will refund it", tryon_id)


async def _fail(session_scope: SessionScope, tryon_id: uuid.UUID, message: str, detail: str) -> None:
    async with session_scope() as db:
        await mark_failed(db, tryon_id, message, detail)
        await db.commit()


async def list_for_user(
    db: AsyncSession, user_id: uuid.UUID, *, limit: int = 20, before: uuid.UUID | None = None
) -> tuple[list[TryOn], uuid.UUID | None]:
    """Newest first, keyset-paginated like the credit history."""
    query = select(TryOn).where(TryOn.user_id == user_id)
    if before is not None:
        cursor = await db.get(TryOn, before)
        if cursor is None or cursor.user_id != user_id:
            return [], None
        query = query.where(
            or_(TryOn.created_at < cursor.created_at, and_(TryOn.created_at == cursor.created_at, TryOn.id < cursor.id))
        )
    rows = list(await db.scalars(query.order_by(TryOn.created_at.desc(), TryOn.id.desc()).limit(limit + 1)))
    page = rows[:limit]
    return page, (page[-1].id if len(rows) > limit and page else None)


class TryOnStillRunningError(Exception):
    pass


async def delete(db: AsyncSession, user_id: uuid.UUID, tryon_id: uuid.UUID) -> list[str] | None:
    """Delete a finished try-on of this user (the caller commits). Returns its image URLs so
    they can be removed from storage, or None if there is no such try-on for this user.
    Raises TryOnStillRunningError while it is pending or processing (the job still needs
    the row, and the credit outcome isn't settled yet)."""
    tryon = await db.get(TryOn, tryon_id)
    if tryon is None or tryon.user_id != user_id:
        return None
    if tryon.status in TryOnStatus.active():
        raise TryOnStillRunningError()
    # A catalogue garment's picture is shared by every try-on of it: keep it.
    garment_url = None if tryon.catalog_garment_id else tryon.garment_image_url
    urls = [u for u in (tryon.person_image_url, garment_url, tryon.result_url) if u]
    await db.delete(tryon)
    await db.flush()
    return urls


async def delete_images(urls: list[str], storage: ImageStorage) -> None:
    """Background job: remove a deleted try-on's images. Failures are logged, not raised."""
    for url in urls:
        try:
            await storage.delete(url)
        except Exception:
            logger.exception("Could not delete try-on image %s", url)
