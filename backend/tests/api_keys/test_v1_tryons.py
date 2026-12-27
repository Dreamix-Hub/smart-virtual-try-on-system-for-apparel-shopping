"""Try-ons over the developer API (step 5.3)."""

from httpx import ASGITransport, AsyncClient
from sqlalchemy import select

from config import settings
from db.models import ApiKey, TryOn, User
from main import app
from tests.auth.conftest import register
from tests.tryons.conftest import MLServiceError, api, image_bytes, ml, storage  # noqa: F401


class Server:
    """A developer's server calling the API with a key: its own client, no session cookie."""

    def __init__(self, key: str):
        self.headers = {"Authorization": f"Bearer {key}"}

    async def _call(self, method, path, **kwargs):
        async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
            return await client.request(method, path, headers=self.headers, **kwargs)

    async def get(self, path, **kwargs):
        return await self._call("GET", path, **kwargs)

    async def start(self, **data):
        files = {"person_image": ("me.png", image_bytes(), "image/png")}
        if "garment_image" in data:
            files["garment_image"] = ("g.png", data.pop("garment_image"), "image/png")
        return await self._call("POST", "/api/v1/tryons", files=files, data=data)


async def server_for(client, outbox, email="ayesha@example.com", name="Shop"):
    await register(client, outbox, email=email)
    key = (await client.post("/api/keys", json={"name": name})).json()["data"]["key"]
    return Server(key)


async def balance(db_session, email="ayesha@example.com"):
    user = await db_session.scalar(select(User).where(User.email == email))
    await db_session.refresh(user)
    return user.credit_balance


async def test_a_try_on_with_your_own_garment_photo(api, outbox, db_session, ml):
    server = await server_for(api, outbox)
    response = await server.start(garment_image=image_bytes(), category="kurta")
    assert response.status_code == 202, response.text
    started = response.json()["data"]
    assert started["status"] == "pending" and started["category"] == "kurta" and started["garment_id"] is None
    assert set(started) == {"id", "status", "category", "garment_id", "result_url", "error", "created_at", "completed_at"}

    done = (await server.get(f"/api/v1/tryons/{started['id']}")).json()["data"]
    assert done["status"] == "done" and done["result_url"] == "https://img.test/result.jpg"
    assert await balance(db_session) == 2

    # The try-on remembers which key started it, and shows up on the website too.
    tryon = await db_session.get(TryOn, started["id"])
    key = await db_session.scalar(select(ApiKey))
    assert tryon.api_key_id == key.id
    assert (await api.get(f"/api/tryons/{started['id']}")).status_code == 200


async def test_a_try_on_with_a_catalogue_garment(api, outbox):
    server = await server_for(api, outbox)
    garments = (await server.get("/api/v1/catalog", params={"category": "waistcoat"})).json()["data"]
    assert [g["name"] for g in garments] == ["Navy waistcoat"]
    assert garments[0]["image_url"] == f"{settings.frontend_url.rstrip('/')}/api/catalog/waistcoat-navy/image"

    response = await server.start(garment_id=garments[0]["id"])
    assert response.status_code == 202
    assert response.json()["data"]["garment_id"] == garments[0]["id"]
    assert response.json()["data"]["category"] == "waistcoat"


async def test_a_failed_try_on_is_refunded(api, outbox, db_session, ml):
    server = await server_for(api, outbox)
    ml.error = MLServiceError("model crashed")
    tryon_id = (await server.start(garment_image=image_bytes(), category="kurta")).json()["data"]["id"]
    failed = (await server.get(f"/api/v1/tryons/{tryon_id}")).json()["data"]
    assert failed["status"] == "failed" and failed["error"] and failed["result_url"] is None
    assert await balance(db_session) == 3


async def test_out_of_credits_and_bad_requests_cost_nothing(api, outbox, db_session):
    server = await server_for(api, outbox)
    neither = await server.start()
    assert neither.status_code == 422 and neither.json()["error"]["code"] == "GARMENT_REQUIRED"
    assert (await server.start(garment_image=b"not a picture", category="kurta")).status_code == 400

    user = await db_session.scalar(select(User))
    user.credit_balance = 0
    await db_session.flush()
    broke = await server.start(garment_image=image_bytes(), category="kurta")
    assert broke.status_code == 402 and broke.json()["error"]["code"] == "INSUFFICIENT_CREDITS"
    assert (await db_session.scalars(select(TryOn))).first() is None


async def test_try_ons_are_private_to_the_account(api, outbox, make_client):
    mine = await server_for(api, outbox)
    tryon_id = (await mine.start(garment_image=image_bytes(), category="kurta")).json()["data"]["id"]

    other_browser = make_client()
    theirs = await server_for(other_browser, outbox, email="bilal@example.com")
    assert (await theirs.get(f"/api/v1/tryons/{tryon_id}")).status_code == 404
    assert (await theirs.get("/api/v1/tryons")).json()["data"]["items"] == []


async def test_listing_try_ons_pages_newest_first(api, outbox):
    server = await server_for(api, outbox)
    ids = [(await server.start(garment_image=image_bytes(), category="kurta")).json()["data"]["id"] for _ in range(3)]

    first = (await server.get("/api/v1/tryons", params={"limit": 2})).json()["data"]
    assert [t["id"] for t in first["items"]] == ids[::-1][:2]
    rest = (await server.get("/api/v1/tryons", params={"limit": 2, "before": first["next_before"]})).json()["data"]
    assert [t["id"] for t in rest["items"]] == [ids[0]] and rest["next_before"] is None


async def test_no_key_or_a_revoked_key_is_refused(api, outbox):
    server = await server_for(api, outbox)
    key_id = (await api.get("/api/keys")).json()["data"][0]["id"]
    await api.delete(f"/api/keys/{key_id}")
    assert (await server.start(garment_image=image_bytes(), category="kurta")).status_code == 401
    assert (await Server("").get("/api/v1/tryons")).status_code == 401
    # Being signed in on the website doesn't open the API.
    assert (await api.get("/api/v1/tryons")).status_code == 401


async def test_requests_per_minute_are_limited_per_key(api, outbox, monkeypatch):
    monkeypatch.setattr(settings, "api_requests_per_minute", 3)
    server = await server_for(api, outbox)
    for _ in range(3):
        assert (await server.get("/api/v1/account")).status_code == 200
    limited = await server.get("/api/v1/account")
    assert limited.status_code == 429
    assert limited.json()["error"]["code"] == "RATE_LIMITED"
    assert int(limited.headers["retry-after"]) > 0

    # Another key of the same account has its own allowance.
    other_key = (await api.post("/api/keys", json={"name": "Second"})).json()["data"]["key"]
    assert (await Server(other_key).get("/api/v1/account")).status_code == 200


async def test_try_ons_per_hour_are_limited_per_key(api, outbox, db_session, monkeypatch):
    monkeypatch.setattr(settings, "api_tryons_per_hour", 2)
    server = await server_for(api, outbox)
    for _ in range(2):
        assert (await server.start(garment_image=image_bytes(), category="kurta")).status_code == 202
    limited = await server.start(garment_image=image_bytes(), category="kurta")
    assert limited.status_code == 429 and "retry-after" in limited.headers
    assert await balance(db_session) == 1  # the refused one cost nothing


async def test_the_api_may_run_more_try_ons_at_once_than_the_website(api, outbox, db_session, monkeypatch):
    server = await server_for(api, outbox)
    user = await db_session.scalar(select(User))
    user.credit_balance = 20
    for _ in range(3):  # leave them unfinished
        db_session.add(TryOn(user_id=user.id, category="kurta", status="processing"))
    await db_session.flush()

    # The website allows 2 at once; the API allows 5.
    web = await api.post(
        "/api/tryons",
        files={
            "person_image": ("me.png", image_bytes(), "image/png"),
            "garment_image": ("g.png", image_bytes(), "image/png"),
        },
        data={"category": "kurta"},
    )
    assert web.status_code == 429
    assert (await server.start(garment_image=image_bytes(), category="kurta")).status_code == 202

    monkeypatch.setattr(settings, "api_max_active_tryons", 3)
    busy = await server.start(garment_image=image_bytes(), category="kurta")
    assert busy.status_code == 429 and busy.json()["error"]["code"] == "TRYONS_IN_PROGRESS"
