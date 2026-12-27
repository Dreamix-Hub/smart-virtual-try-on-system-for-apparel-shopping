"""Try-on API (step 3.2): login required, one credit each, refunded on any failure."""

import uuid
from datetime import timedelta
from io import BytesIO

from PIL import Image
from sqlalchemy import func, select, update

from config import settings
from db.models import CreditKind, CreditTransaction, GarmentCategory, TryOn, TryOnStatus, User
from services import tryons
from services.image_processor import prepare_image
from services.ml_client import MLServiceError
from tests.auth.conftest import register, signup
from tests.tryons.conftest import image_bytes

EMAIL = "ayesha@example.com"


def files(person=None, garment=None):
    return {
        "person_image": ("me.png", person if person is not None else image_bytes(), "image/png"),
        "garment_image": ("kurta.png", garment if garment is not None else image_bytes(), "image/png"),
    }


async def start(api, category="kurta", **kw):
    return await api.post("/api/tryons", files=files(**kw), data={"category": category})


async def the_user(db_session, email=EMAIL) -> User:
    user = (await db_session.execute(select(User).where(User.email == email))).scalar_one()
    await db_session.refresh(user)
    return user


async def ledger_kinds(db_session, user_id) -> list[CreditKind]:
    rows = await db_session.scalars(
        select(CreditTransaction.kind).where(CreditTransaction.user_id == user_id).order_by(CreditTransaction.created_at)
    )
    return list(rows)


# --- who may start one ----------------------------------------------------------


async def test_signed_out_users_cannot_start_a_tryon(api, storage):
    response = await start(api)
    assert response.status_code == 401
    assert storage.uploads == []


async def test_unverified_users_cannot_start_a_tryon(api, storage):
    await signup(api)  # signed up but never opened the link: not signed in
    assert (await start(api)).status_code == 401


# --- the happy path ----------------------------------------------------------------


async def test_a_tryon_charges_one_credit_and_finishes(api, outbox, db_session, storage, ml):
    await register(api, outbox)
    response = await start(api, category="shalwar_kameez")
    assert response.status_code == 202, response.text
    created = response.json()["data"]
    assert created["status"] == "pending" and created["category"] == "shalwar_kameez"

    # The background job ran: both images uploaded as 768x1024 JPEGs, then the ML call.
    assert [folder for folder, _ in storage.uploads] == ["tryon/person", "tryon/garment"]
    for _, data in storage.uploads:
        with Image.open(BytesIO(data)) as img:
            assert (img.format, img.size, img.mode) == ("JPEG", (768, 1024), "RGB")
    assert ml.calls == [
        ("https://img.test/tryon/person/1.jpg", "https://img.test/tryon/garment/2.jpg", "shalwar_kameez")
    ]

    done = (await api.get(f"/api/tryons/{created['id']}")).json()["data"]
    assert done["status"] == "done"
    assert done["result_url"] == "https://img.test/result.jpg"
    assert done["person_image_url"] and done["garment_image_url"] and done["completed_at"]
    assert done["error_message"] is None

    user = await the_user(db_session)
    assert user.credit_balance == settings.signup_bonus_credits - 1
    assert await ledger_kinds(db_session, user.id) == [CreditKind.SIGNUP_BONUS, CreditKind.TRYON]


# --- failures refund the credit ----------------------------------------------------


async def test_ml_failure_refunds_the_credit(api, outbox, db_session, ml):
    await register(api, outbox)
    ml.error = MLServiceError("HTTP 500: CUDA out of memory")
    tryon_id = (await start(api)).json()["data"]["id"]

    failed = (await api.get(f"/api/tryons/{tryon_id}")).json()["data"]
    assert failed["status"] == "failed" and failed["result_url"] is None
    assert "refunded" in failed["error_message"]
    assert "CUDA" not in failed["error_message"]  # technical detail stays server-side

    user = await the_user(db_session)
    assert user.credit_balance == 3
    assert await ledger_kinds(db_session, user.id) == [CreditKind.SIGNUP_BONUS, CreditKind.TRYON, CreditKind.REFUND]
    row = await db_session.get(TryOn, uuid.UUID(tryon_id))
    assert "CUDA" in row.failure_detail


async def test_upload_failure_refunds_the_credit(api, outbox, db_session, storage, ml):
    await register(api, outbox)
    storage.fail = True
    tryon_id = (await start(api)).json()["data"]["id"]

    failed = (await api.get(f"/api/tryons/{tryon_id}")).json()["data"]
    assert failed["status"] == "failed" and "upload" in failed["error_message"]
    assert ml.calls == []
    assert (await the_user(db_session)).credit_balance == 3


async def test_an_unexpected_error_still_refunds(api, outbox, db_session, ml):
    await register(api, outbox)
    ml.error = RuntimeError("a bug")
    tryon_id = (await start(api)).json()["data"]["id"]
    assert (await api.get(f"/api/tryons/{tryon_id}")).json()["data"]["status"] == "failed"
    assert (await the_user(db_session)).credit_balance == 3


# --- bad requests cost nothing ------------------------------------------------------


async def test_no_credits_means_402_and_nothing_is_created(api, outbox, db_session, storage):
    await register(api, outbox)
    user = await the_user(db_session)
    await db_session.execute(update(User).where(User.id == user.id).values(credit_balance=0))

    response = await start(api)
    assert response.status_code == 402
    assert response.json()["error"]["code"] == "INSUFFICIENT_CREDITS"
    assert storage.uploads == []
    assert await db_session.scalar(select(func.count()).select_from(TryOn)) == 0


async def test_a_file_that_is_not_an_image_costs_nothing(api, outbox, db_session):
    await register(api, outbox)
    response = await start(api, person=b"definitely not a picture")
    assert response.status_code == 400
    assert response.json()["error"]["code"] == "INVALID_FILE_FORMAT"
    assert (await the_user(db_session)).credit_balance == 3


async def test_a_too_large_image_costs_nothing(api, outbox, db_session, monkeypatch):
    await register(api, outbox)
    monkeypatch.setattr(settings, "max_image_upload_size_bytes", 1000)
    response = await start(api, garment=image_bytes(size=(800, 800)) + b"\0" * 2000)
    assert response.status_code == 400
    assert response.json()["error"]["code"] == "FILE_SIZE_IS_TOO_LARGE"
    assert (await the_user(db_session)).credit_balance == 3


async def test_an_unknown_category_is_rejected(api, outbox, db_session):
    await register(api, outbox)
    assert (await start(api, category="sherwani")).status_code == 422
    assert (await the_user(db_session)).credit_balance == 3


async def test_too_many_tryons_in_progress(api, outbox, db_session, storage):
    await register(api, outbox)
    user = await the_user(db_session)
    for _ in range(settings.tryon_max_active_per_user):
        await tryons.create(db_session, user, GarmentCategory.KURTA)

    response = await start(api)
    assert response.status_code == 429
    assert response.json()["error"]["code"] == "TRYONS_IN_PROGRESS"
    assert storage.uploads == []


# --- privacy -----------------------------------------------------------------------


async def test_users_only_see_their_own_tryons(api, outbox, db_session, make_client):
    await register(api, outbox)
    mine = (await start(api)).json()["data"]["id"]

    other = make_client()
    await register(other, outbox, email="bilal@example.com")
    assert (await other.get(f"/api/tryons/{mine}")).status_code == 404
    assert (await other.get("/api/tryons")).json()["data"]["items"] == []
    assert (await api.get(f"/api/tryons/{uuid.uuid4()}")).status_code == 404


async def test_list_is_newest_first_and_paged(api, outbox, db_session):
    await register(api, outbox)
    ids = [(await start(api)).json()["data"]["id"] for _ in range(3)]

    first = (await api.get("/api/tryons?limit=2")).json()["data"]
    assert [t["id"] for t in first["items"]] == ids[:0:-1]
    second = (await api.get(f"/api/tryons?limit=2&before={first['next_before']}")).json()["data"]
    assert [t["id"] for t in second["items"]] == [ids[0]] and second["next_before"] is None


# --- stuck try-ons -----------------------------------------------------------------


async def test_a_stuck_tryon_is_failed_and_refunded(api, outbox, db_session):
    await register(api, outbox)
    user = await the_user(db_session)
    tryon = await tryons.create(db_session, user, GarmentCategory.KURTA)  # charged, job never ran
    old = func.now() - timedelta(minutes=settings.tryon_timeout_minutes + 1)
    await db_session.execute(update(TryOn).where(TryOn.id == tryon.id).values(created_at=old))
    assert (await the_user(db_session)).credit_balance == 2

    data = (await api.get(f"/api/tryons/{tryon.id}")).json()["data"]
    assert data["status"] == "failed" and "too long" in data["error_message"]
    assert (await the_user(db_session)).credit_balance == 3


async def test_a_late_result_cannot_revive_a_failed_tryon(db_session, api, outbox):
    await register(api, outbox)
    user = await the_user(db_session)
    tryon = await tryons.create(db_session, user, GarmentCategory.KURTA)

    assert await tryons.mark_failed(db_session, tryon.id, tryons.TIMED_OUT) is True
    assert await tryons.mark_failed(db_session, tryon.id, tryons.TIMED_OUT) is False  # refunded once
    assert await tryons.mark_done(db_session, tryon.id, "https://img.test/late.jpg") is False
    await db_session.refresh(tryon)
    assert tryon.status == TryOnStatus.FAILED and tryon.result_url is None
    assert (await the_user(db_session)).credit_balance == 3


# --- image preparation -------------------------------------------------------------


def test_prepare_image_makes_a_768x1024_rgb_jpeg():
    for mode, fmt in [("RGBA", "PNG"), ("L", "PNG"), ("RGB", "WEBP")]:
        with Image.open(BytesIO(prepare_image(image_bytes(mode=mode, fmt=fmt)))) as img:
            assert (img.format, img.size, img.mode) == ("JPEG", (768, 1024), "RGB")


def test_prepare_image_follows_the_phone_rotation():
    out = BytesIO()
    exif = Image.Exif()
    exif[0x0112] = 6  # "rotate 90° clockwise to display"
    Image.new("RGB", (1024, 768), "white").save(out, format="JPEG", exif=exif)
    # Stored landscape, displayed portrait: after rotation it fills 768x1024 without stretching.
    with Image.open(BytesIO(prepare_image(out.getvalue()))) as img:
        assert img.size == (768, 1024)


# --- deleting ----------------------------------------------------------------------


async def test_deleting_a_tryon_removes_it_and_its_photos(api, outbox, db_session, storage):
    await register(api, outbox)
    tryon_id = (await start(api)).json()["data"]["id"]

    response = await api.delete(f"/api/tryons/{tryon_id}")
    assert response.status_code == 204
    assert (await api.get(f"/api/tryons/{tryon_id}")).status_code == 404
    assert (await api.get("/api/tryons")).json()["data"]["items"] == []
    assert sorted(storage.deleted) == sorted(
        ["https://img.test/tryon/person/1.jpg", "https://img.test/tryon/garment/2.jpg", "https://img.test/result.jpg"]
    )
    # Credits are history: the charge stays in the ledger and the balance is unchanged.
    user = await the_user(db_session)
    assert user.credit_balance == 2
    assert CreditKind.TRYON in await ledger_kinds(db_session, user.id)


async def test_a_running_tryon_cannot_be_deleted(api, outbox, db_session, storage):
    await register(api, outbox)
    user = await the_user(db_session)
    tryon = await tryons.create(db_session, user, GarmentCategory.KURTA)

    response = await api.delete(f"/api/tryons/{tryon.id}")
    assert response.status_code == 409
    assert response.json()["error"]["code"] == "TRYON_IN_PROGRESS"
    assert await db_session.get(TryOn, tryon.id) is not None
    assert storage.deleted == []


async def test_you_cannot_delete_someone_elses_tryon(api, outbox, make_client, storage):
    await register(api, outbox)
    mine = (await start(api)).json()["data"]["id"]

    other = make_client()
    await register(other, outbox, email="bilal@example.com")
    assert (await other.delete(f"/api/tryons/{mine}")).status_code == 404
    assert (await api.get(f"/api/tryons/{mine}")).status_code == 200
    assert storage.deleted == []


async def test_signed_out_users_cannot_delete(api):
    assert (await api.delete(f"/api/tryons/{uuid.uuid4()}")).status_code == 401


def test_cloudinary_public_id_is_read_only_from_our_own_urls(monkeypatch):
    from services import cloudinary_service

    monkeypatch.setattr(settings, "CLOUD_NAME", "senexa")
    parse = cloudinary_service.public_id_from_url
    assert parse("https://res.cloudinary.com/senexa/image/upload/v1712345678/tryon/person/abc123.jpg") == (
        "tryon/person/abc123"
    )
    assert parse("https://res.cloudinary.com/senexa/image/upload/tryon/results/x.png") == "tryon/results/x"
    assert parse("https://res.cloudinary.com/someone-else/image/upload/v1/tryon/person/abc.jpg") is None
    assert parse("https://img.test/tryon/person/1.jpg") is None
