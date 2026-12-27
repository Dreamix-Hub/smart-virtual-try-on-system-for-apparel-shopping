"""Try-ons for signed-in, verified users (step 3.2). One credit each, refunded on failure."""

import uuid
from dataclasses import dataclass

from fastapi import APIRouter, BackgroundTasks, Depends, File, Form, Query, Response, UploadFile, status
from sqlalchemy.ext.asyncio import AsyncSession
from starlette.concurrency import run_in_threadpool

from common import SuccessResponse
from common.auth_exceptions import TooManyRequestsException
from common.tryon_exceptions import (
    CatalogGarmentNotFoundException,
    GarmentChoiceException,
    InsufficientCreditsException,
    TooManyActiveTryOnsException,
    TryOnInProgressException,
    TryOnNotFoundException,
)
from config import settings
from core.auth import get_current_user
from db.models import GarmentCategory, TryOn, User
from db.session import get_db, session_factory
from models.tryons import TryOnPage, TryOnRead
from services import catalog, tryons
from services.credits import InsufficientCreditsError
from services.image_processor import prepare_image, read_upload
from services.image_storage import ImageStorage, get_image_storage
from services.ml_client import MLClient, get_ml_client
from services.rate_limit import RateLimiter, get_rate_limiter

router = APIRouter()

TRYONS_PER_USER = (30, 60 * 60)  # (limit, window seconds), on top of the credit cost


def get_session_scope() -> tryons.SessionScope:
    """How the background job opens database sessions (overridden in tests)."""
    return session_factory


@dataclass(frozen=True)
class TryOnLimits:
    """How fast one caller may start try-ons, on top of the credit cost."""

    rate_key: str  # rate-limiter bucket
    per_hour: int
    max_active: int


def website_limits(user: User) -> TryOnLimits:
    return TryOnLimits(f"tryon:user:{user.id}", TRYONS_PER_USER[0], settings.tryon_max_active_per_user)


async def start_tryon(
    *,
    user: User,
    person_image: UploadFile,
    garment_image: UploadFile | None,
    category: GarmentCategory | None,
    garment_id: uuid.UUID | None,
    limits: TryOnLimits,
    db: AsyncSession,
    limiter: RateLimiter,
    background: BackgroundTasks,
    storage: ImageStorage,
    ml: MLClient,
    session_scope: tryons.SessionScope,
    api_key_id: uuid.UUID | None = None,
) -> TryOn:
    """Check the request, charge one credit and start the job: shared by the website and
    the developer API. Raises the API's exceptions (422, 402, 404, 429)."""
    # Cheap checks first, so a bad request never costs a credit.
    if garment_id is not None and garment_image is not None:
        raise GarmentChoiceException("Choose a garment from the catalogue or upload a photo of one, not both.")
    if garment_id is None and garment_image is None:
        raise GarmentChoiceException("Choose a garment from the catalogue or upload a photo of one.")
    catalog_garment = None
    if garment_id is not None:
        catalog_garment = await catalog.get_active(db, garment_id)
        if catalog_garment is None:
            raise CatalogGarmentNotFoundException()
        category = catalog_garment.category
    elif category is None:
        raise GarmentChoiceException("Say what kind of garment it is: kurta, shalwar kameez or waistcoat.")
    if user.credit_balance < 1:
        raise InsufficientCreditsException()
    person = await run_in_threadpool(prepare_image, await read_upload(person_image))
    garment = (
        await run_in_threadpool(prepare_image, await read_upload(garment_image)) if garment_image is not None else None
    )

    retry_after = await limiter.hit(limits.rate_key, limits.per_hour, 60 * 60)
    if retry_after is not None:
        raise TooManyRequestsException(retry_after)
    await tryons.expire_stale(db, user.id)
    if await tryons.count_active(db, user.id) >= limits.max_active:
        raise TooManyActiveTryOnsException(limits.max_active)

    try:
        tryon = await tryons.create(
            db, user, category, catalog_garment.id if catalog_garment else None, api_key_id=api_key_id
        )
    except InsufficientCreditsError:
        await db.rollback()
        raise InsufficientCreditsException()
    await db.commit()

    background.add_task(
        tryons.run, tryon.id, person, garment, session_scope=session_scope, storage=storage, ml=ml
    )
    return tryon


@router.post("", response_model=SuccessResponse[TryOnRead], status_code=status.HTTP_202_ACCEPTED)
async def create_tryon(
    background: BackgroundTasks,
    person_image: UploadFile,
    garment_image: UploadFile | None = File(None),
    category: GarmentCategory | None = Form(None),
    garment_id: uuid.UUID | None = Form(None),
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
    limiter: RateLimiter = Depends(get_rate_limiter),
    storage: ImageStorage = Depends(get_image_storage),
    ml: MLClient = Depends(get_ml_client),
    session_scope: tryons.SessionScope = Depends(get_session_scope),
):
    """Start a try-on: a photo of the person, and either a garment from the catalogue
    (`garment_id`) or a photo of the garment with its `category`. Answers 202 straight away;
    poll GET /api/tryons/{id} until status is done or failed."""
    tryon = await start_tryon(
        user=user,
        person_image=person_image,
        garment_image=garment_image,
        category=category,
        garment_id=garment_id,
        limits=website_limits(user),
        db=db,
        limiter=limiter,
        background=background,
        storage=storage,
        ml=ml,
        session_scope=session_scope,
    )
    return SuccessResponse(data=TryOnRead.model_validate(tryon))


@router.get("", response_model=SuccessResponse[TryOnPage])
async def list_tryons(
    limit: int = Query(20, ge=1, le=100),
    before: uuid.UUID | None = None,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """The signed-in user's try-ons, newest first. Follow next_before for older ones."""
    await tryons.expire_stale(db, user.id)
    items, next_before = await tryons.list_for_user(db, user.id, limit=limit, before=before)
    return SuccessResponse(data=TryOnPage(items=[TryOnRead.model_validate(t) for t in items], next_before=next_before))


@router.get("/{tryon_id}", response_model=SuccessResponse[TryOnRead])
async def get_tryon(tryon_id: uuid.UUID, user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)):
    """One try-on. Someone else's try-on looks the same as a missing one (404)."""
    await tryons.expire_stale(db, user.id)
    tryon = await db.get(TryOn, tryon_id, populate_existing=True)
    if tryon is None or tryon.user_id != user.id:
        raise TryOnNotFoundException()
    return SuccessResponse(data=TryOnRead.model_validate(tryon))


@router.delete("/{tryon_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_tryon(
    tryon_id: uuid.UUID,
    background: BackgroundTasks,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
    storage: ImageStorage = Depends(get_image_storage),
):
    """Delete a finished try-on and its photos for good. Credits are not affected: the
    ledger keeps its entries. 409 while it is still being created; 404 if not yours."""
    await tryons.expire_stale(db, user.id)
    try:
        urls = await tryons.delete(db, user.id, tryon_id)
    except tryons.TryOnStillRunningError:
        raise TryOnInProgressException()
    if urls is None:
        raise TryOnNotFoundException()
    await db.commit()
    background.add_task(tryons.delete_images, urls, storage)
    return Response(status_code=status.HTTP_204_NO_CONTENT)
