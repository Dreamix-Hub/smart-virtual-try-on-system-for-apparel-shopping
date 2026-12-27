"""The public developer API, authenticated with an API key (never the session cookie).

Every request counts against the key's per-minute limit. Try-ons spend the credits of the
key's account, exactly like the website, and are refunded if they fail."""

import uuid

from fastapi import APIRouter, BackgroundTasks, Depends, File, Form, Query, UploadFile, status
from sqlalchemy.ext.asyncio import AsyncSession

from common import SuccessResponse
from common.tryon_exceptions import TryOnNotFoundException
from config import settings
from core.api_key_auth import get_api_key
from db.models import ApiKey, GarmentCategory, TryOn
from db.session import get_db
from models.api_keys import ApiAccount
from models.v1 import ApiGarment, ApiTryOn, ApiTryOnPage
from routers.tryons import TryOnLimits, get_session_scope, start_tryon
from services import catalog, tryons
from services.image_storage import ImageStorage, get_image_storage
from services.ml_client import MLClient, get_ml_client
from services.rate_limit import RateLimiter, get_rate_limiter

router = APIRouter()


@router.get("/account", response_model=SuccessResponse[ApiAccount])
async def account(key: ApiKey = Depends(get_api_key)):
    """Check that a key works, and see the credits it can spend (the same wallet as the website)."""
    return SuccessResponse(data=ApiAccount(credit_balance=key.user.credit_balance, key_name=key.name))


@router.get("/catalog", response_model=SuccessResponse[list[ApiGarment]])
async def list_catalog(
    category: GarmentCategory | None = None,
    key: ApiKey = Depends(get_api_key),
    db: AsyncSession = Depends(get_db),
):
    """Garments you can try on without a photo: pass one's `id` as `garment_id`."""
    garments = await catalog.list_active(db, category)
    base = settings.frontend_url.rstrip("/")
    return SuccessResponse(
        data=[
            ApiGarment(
                id=g.id,
                name=g.name,
                description=g.description,
                category=g.category,
                image_url=f"{base}/api/catalog/{g.slug}/image",
            )
            for g in garments
        ]
    )


@router.post("/tryons", response_model=SuccessResponse[ApiTryOn], status_code=status.HTTP_202_ACCEPTED)
async def create_tryon(
    background: BackgroundTasks,
    person_image: UploadFile,
    garment_image: UploadFile | None = File(None),
    category: GarmentCategory | None = Form(None),
    garment_id: uuid.UUID | None = Form(None),
    key: ApiKey = Depends(get_api_key),
    db: AsyncSession = Depends(get_db),
    limiter: RateLimiter = Depends(get_rate_limiter),
    storage: ImageStorage = Depends(get_image_storage),
    ml: MLClient = Depends(get_ml_client),
    session_scope: tryons.SessionScope = Depends(get_session_scope),
):
    """Start a try-on (1 credit). Multipart: `person_image`, plus either `garment_id` (from
    GET /api/v1/catalog) or `garment_image` with its `category`. Answers 202 at once with
    status "pending": poll GET /api/v1/tryons/{id} every few seconds until it is "done"
    (then `result_url` is set) or "failed" (the credit comes back)."""
    tryon = await start_tryon(
        user=key.user,
        person_image=person_image,
        garment_image=garment_image,
        category=category,
        garment_id=garment_id,
        limits=TryOnLimits(f"tryon:apikey:{key.id}", settings.api_tryons_per_hour, settings.api_max_active_tryons),
        db=db,
        limiter=limiter,
        background=background,
        storage=storage,
        ml=ml,
        session_scope=session_scope,
        api_key_id=key.id,
    )
    return SuccessResponse(data=ApiTryOn.model_validate(tryon))


@router.get("/tryons", response_model=SuccessResponse[ApiTryOnPage])
async def list_tryons(
    limit: int = Query(20, ge=1, le=100),
    before: uuid.UUID | None = None,
    key: ApiKey = Depends(get_api_key),
    db: AsyncSession = Depends(get_db),
):
    """Your account's try-ons (from the website and the API), newest first. Pass
    `before=<next_before>` for the next page."""
    await tryons.expire_stale(db, key.user_id)
    items, next_before = await tryons.list_for_user(db, key.user_id, limit=limit, before=before)
    return SuccessResponse(
        data=ApiTryOnPage(items=[ApiTryOn.model_validate(t) for t in items], next_before=next_before)
    )


@router.get("/tryons/{tryon_id}", response_model=SuccessResponse[ApiTryOn])
async def get_tryon(tryon_id: uuid.UUID, key: ApiKey = Depends(get_api_key), db: AsyncSession = Depends(get_db)):
    """One try-on of your account. Another account's try-on looks missing (404)."""
    await tryons.expire_stale(db, key.user_id)
    tryon = await db.get(TryOn, tryon_id, populate_existing=True)
    if tryon is None or tryon.user_id != key.user_id:
        raise TryOnNotFoundException()
    return SuccessResponse(data=ApiTryOn.model_validate(tryon))
