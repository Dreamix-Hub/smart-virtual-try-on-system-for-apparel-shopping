"""The garment catalogue (step 3.6) and try-ons that use it."""

import uuid
from io import BytesIO

from PIL import Image
from sqlalchemy import select, update

from db.models import CatalogGarment, TryOn
from services.image_processor import prepare_image
from tests.auth.conftest import register
from tests.tryons.conftest import image_bytes
from tests.tryons.test_tryons import the_user


async def catalogue(api, **params):
    response = await api.get("/api/catalog", params=params)
    assert response.status_code == 200, response.text
    return response.json()["data"]


async def start_with(api, garment_id, **extra):
    return await api.post(
        "/api/tryons",
        files={"person_image": ("me.png", image_bytes(), "image/png")},
        data={"garment_id": str(garment_id), **extra},
    )


# --- browsing ----------------------------------------------------------------------


async def test_the_catalogue_is_public_and_in_display_order(api):
    items = await catalogue(api)
    assert [g["slug"] for g in items] == ["kurta-plum", "shalwar-kameez-beige", "waistcoat-navy"]
    assert items[0]["category"] == "kurta"
    assert items[0]["image_url"] == "/api/catalog/kurta-plum/image"
    assert "uploaded_image_url" not in items[0] and "image_file" not in items[0]


async def test_filter_by_category(api):
    assert [g["slug"] for g in await catalogue(api, category="waistcoat")] == ["waistcoat-navy"]


async def test_hidden_garments_are_not_listed_or_served(api, db_session):
    await db_session.execute(update(CatalogGarment).where(CatalogGarment.slug == "kurta-plum").values(is_active=False))
    assert "kurta-plum" not in [g["slug"] for g in await catalogue(api)]
    assert (await api.get("/api/catalog/kurta-plum/image")).status_code == 404


async def test_garment_pictures_are_served(api):
    response = await api.get("/api/catalog/shalwar-kameez-beige/image")
    assert response.status_code == 200
    assert response.headers["content-type"] == "image/webp"
    assert "max-age" in response.headers["cache-control"]
    assert (await api.get("/api/catalog/no-such-garment/image")).status_code == 404


# --- trying one on -----------------------------------------------------------------


async def test_trying_on_a_catalogue_garment(api, outbox, db_session, storage, ml):
    await register(api, outbox)
    waistcoat = (await catalogue(api, category="waistcoat"))[0]

    response = await start_with(api, waistcoat["id"])
    assert response.status_code == 202, response.text
    data = response.json()["data"]
    assert data["category"] == "waistcoat" and data["catalog_garment_id"] == waistcoat["id"]

    # Your photo and the catalogue picture (prepared once) were uploaded.
    assert [folder for folder, _ in storage.uploads] == ["tryon/person", "catalog"]
    with Image.open(BytesIO(storage.uploads[1][1])) as img:
        assert (img.format, img.size) == ("JPEG", (768, 1024))
    assert ml.calls[0][1:] == ("https://img.test/catalog/2.jpg", "waistcoat")
    assert (await api.get(f"/api/tryons/{data['id']}")).json()["data"]["status"] == "done"
    assert (await the_user(db_session)).credit_balance == 2


async def test_the_catalogue_picture_is_uploaded_only_once(api, outbox, storage, ml):
    await register(api, outbox)
    kurta = (await catalogue(api, category="kurta"))[0]
    await start_with(api, kurta["id"])
    await start_with(api, kurta["id"])

    assert [folder for folder, _ in storage.uploads] == ["tryon/person", "catalog", "tryon/person"]
    assert ml.calls[0][1] == ml.calls[1][1] == "https://img.test/catalog/2.jpg"


async def test_deleting_a_catalogue_tryon_keeps_the_shared_picture(api, outbox, storage):
    await register(api, outbox)
    kurta = (await catalogue(api, category="kurta"))[0]
    tryon_id = (await start_with(api, kurta["id"])).json()["data"]["id"]

    assert (await api.delete(f"/api/tryons/{tryon_id}")).status_code == 204
    assert "https://img.test/catalog/2.jpg" not in storage.deleted
    assert sorted(storage.deleted) == ["https://img.test/result.jpg", "https://img.test/tryon/person/1.jpg"]


async def test_an_unknown_or_hidden_garment_costs_nothing(api, outbox, db_session, storage):
    await register(api, outbox)
    response = await start_with(api, uuid.uuid4())
    assert response.status_code == 404
    assert response.json()["error"]["code"] == "CATALOG_GARMENT_NOT_FOUND"

    await db_session.execute(update(CatalogGarment).values(is_active=False))
    hidden = (await db_session.scalars(select(CatalogGarment.id))).first()
    assert (await start_with(api, hidden)).status_code == 404
    assert storage.uploads == []
    assert (await the_user(db_session)).credit_balance == 3


async def test_garment_and_photo_together_or_neither_is_refused(api, outbox, db_session):
    await register(api, outbox)
    kurta = (await catalogue(api, category="kurta"))[0]
    both = await api.post(
        "/api/tryons",
        files={
            "person_image": ("me.png", image_bytes(), "image/png"),
            "garment_image": ("g.png", image_bytes(), "image/png"),
        },
        data={"garment_id": kurta["id"], "category": "kurta"},
    )
    assert both.status_code == 422 and both.json()["error"]["code"] == "GARMENT_REQUIRED"

    neither = await api.post("/api/tryons", files={"person_image": ("me.png", image_bytes(), "image/png")})
    assert neither.status_code == 422 and neither.json()["error"]["code"] == "GARMENT_REQUIRED"

    no_category = await api.post(
        "/api/tryons",
        files={
            "person_image": ("me.png", image_bytes(), "image/png"),
            "garment_image": ("g.png", image_bytes(), "image/png"),
        },
    )
    assert no_category.status_code == 422 and no_category.json()["error"]["code"] == "GARMENT_REQUIRED"
    assert (await the_user(db_session)).credit_balance == 3
    assert (await db_session.scalars(select(TryOn))).first() is None


def test_transparent_areas_become_white():
    out = BytesIO()
    Image.new("RGBA", (600, 800), (0, 0, 0, 0)).save(out, format="PNG")
    with Image.open(BytesIO(prepare_image(out.getvalue()))) as img:
        assert img.getpixel((5, 5))[0] > 245  # white, not black
