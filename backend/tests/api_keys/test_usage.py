"""Developer API usage (step 5.4): every keyed call is logged; daily summaries for charts."""

from contextlib import asynccontextmanager
from datetime import datetime, timedelta, timezone
from zoneinfo import ZoneInfo

import pytest
from sqlalchemy import select, update

from config import settings
from db.models import ApiRequest, TryOn
from main import app
from services import api_usage
from tests.api_keys.test_v1_tryons import Server, server_for
from tests.tryons.conftest import MLServiceError, api, image_bytes, ml, storage  # noqa: F401


@pytest.fixture
def usage_log(db_session):
    """The usage middleware writes through the test transaction."""

    @asynccontextmanager
    async def scope():
        yield db_session

    app.dependency_overrides[api_usage.get_usage_session_scope] = lambda: scope
    yield
    app.dependency_overrides.pop(api_usage.get_usage_session_scope, None)


async def usage(client, **params):
    response = await client.get("/api/keys/usage", params=params)
    assert response.status_code == 200, response.text
    return response.json()["data"]


async def test_keyed_calls_are_logged_with_their_route_and_result(api, outbox, db_session, usage_log):
    server = await server_for(api, outbox)
    tryon_id = (await server.start(garment_image=image_bytes(), category="kurta")).json()["data"]["id"]
    await server.get(f"/api/v1/tryons/{tryon_id}")
    await server.get("/api/v1/tryons/00000000-0000-0000-0000-000000000000")  # 404
    await Server("snx_live_" + "x" * 43).get("/api/v1/account")  # no valid key: not logged

    rows = list(await db_session.scalars(select(ApiRequest).order_by(ApiRequest.id)))
    assert [(r.method, r.path, r.status_code) for r in rows] == [
        ("POST", "/api/v1/tryons", 202),
        ("GET", "/api/v1/tryons/{tryon_id}", 200),
        ("GET", "/api/v1/tryons/{tryon_id}", 404),
    ]
    assert all(r.duration_ms >= 0 for r in rows)


async def test_website_calls_are_not_logged(api, outbox, db_session, usage_log):
    await server_for(api, outbox)
    await api.get("/api/keys")
    await api.get("/api/tryons")
    assert (await db_session.scalars(select(ApiRequest))).first() is None


async def test_rate_limited_calls_are_logged_as_errors(api, outbox, db_session, usage_log, monkeypatch):
    monkeypatch.setattr(settings, "api_requests_per_minute", 1)
    server = await server_for(api, outbox)
    await server.get("/api/v1/account")
    assert (await server.get("/api/v1/account")).status_code == 429
    codes = [r.status_code for r in await db_session.scalars(select(ApiRequest).order_by(ApiRequest.id))]
    assert codes == [200, 429]


async def test_daily_usage_counts_requests_errors_tryons_and_credits(api, outbox, usage_log, ml):
    server = await server_for(api, outbox)
    await server.start(garment_image=image_bytes(), category="kurta")  # done: 1 credit
    ml.error = MLServiceError("down")
    await server.start(garment_image=image_bytes(), category="kurta")  # failed: refunded
    await server.start()  # 422, no try-on

    data = await usage(api, days=7)
    assert len(data["days"]) == 7 and data["timezone"] == "Asia/Karachi"
    today = data["days"][-1]
    assert today == {"date": today["date"], "requests": 3, "errors": 1, "tryons": 2, "credits": 1}
    assert all(d["requests"] == 0 for d in data["days"][:-1])
    assert data["totals"] == {"requests": 3, "errors": 1, "tryons": 2, "credits": 1}
    assert data["keys"][0]["name"] == "Shop" and data["keys"][0]["requests"] == 3


async def test_website_tryons_are_not_api_usage(api, outbox, usage_log):
    await server_for(api, outbox)
    await api.post(
        "/api/tryons",
        files={
            "person_image": ("me.png", image_bytes(), "image/png"),
            "garment_image": ("g.png", image_bytes(), "image/png"),
        },
        data={"category": "kurta"},
    )
    assert (await usage(api, days=1))["totals"]["tryons"] == 0


async def test_usage_by_key_and_filtering_one_key(api, outbox, usage_log):
    shop = await server_for(api, outbox, name="Shop")
    app_key = (await api.post("/api/keys", json={"name": "App"})).json()["data"]
    mobile = Server(app_key["key"])
    for _ in range(3):
        await shop.get("/api/v1/account")
    await mobile.get("/api/v1/account")

    data = await usage(api, days=30)
    assert {k["name"]: k["requests"] for k in data["keys"]} == {"Shop": 3, "App": 1}
    assert (await usage(api, days=30, key_id=app_key["id"]))["totals"]["requests"] == 1

    # A revoked key still shows while it has activity in the period.
    await api.delete(f"/api/keys/{app_key['id']}")
    revoked = [k for k in (await usage(api, days=30))["keys"] if k["name"] == "App"]
    assert revoked and revoked[0]["revoked"] is True


async def test_days_follow_pakistan_time_and_the_period(api, outbox, db_session, usage_log):
    await server_for(api, outbox)
    server = Server((await api.post("/api/keys", json={"name": "Two"})).json()["data"]["key"])
    await server.get("/api/v1/account")
    await server.get("/api/v1/account")
    rows = list(await db_session.scalars(select(ApiRequest).order_by(ApiRequest.id)))

    # 20:30 UTC yesterday is 01:30 today in Karachi (UTC+5): it belongs to today.
    tz = ZoneInfo("Asia/Karachi")
    today = datetime.now(tz).date()
    late_last_night_utc = datetime.combine(today, datetime.min.time(), tzinfo=tz) + timedelta(hours=1, minutes=30)
    await db_session.execute(
        update(ApiRequest).where(ApiRequest.id == rows[0].id).values(created_at=late_last_night_utc.astimezone(timezone.utc))
    )
    # 40 days ago is outside a 30-day period.
    await db_session.execute(
        update(ApiRequest)
        .where(ApiRequest.id == rows[1].id)
        .values(created_at=datetime.now(timezone.utc) - timedelta(days=40))
    )
    data = await usage(api, days=30)
    assert data["days"][-1]["date"] == today.isoformat() and data["days"][-1]["requests"] == 1
    assert data["totals"]["requests"] == 1


async def test_usage_is_private_and_needs_sign_in(api, outbox, make_client, usage_log):
    server = await server_for(api, outbox)
    await server.get("/api/v1/account")
    other = make_client()
    assert (await other.get("/api/keys/usage")).status_code == 401
    from tests.auth.conftest import register

    await register(other, outbox, email="bilal@example.com")
    data = await usage(other)
    assert data["totals"]["requests"] == 0 and data["keys"] == []
    assert (await other.get("/api/keys/usage/requests")).json()["data"] == []


async def test_recent_requests_newest_first(api, outbox, usage_log):
    server = await server_for(api, outbox)
    await server.get("/api/v1/account")
    await server.get("/api/v1/catalog")
    recent = (await api.get("/api/keys/usage/requests", params={"limit": 5})).json()["data"]
    assert [(r["method"], r["path"], r["status_code"], r["key_name"]) for r in recent] == [
        ("GET", "/api/v1/catalog", 200, "Shop"),
        ("GET", "/api/v1/account", 200, "Shop"),
    ]
    assert (await api.get("/api/keys/usage", params={"days": 91})).status_code == 422


async def test_a_broken_usage_log_never_breaks_the_call(api, outbox, db_session):
    server = await server_for(api, outbox)

    @asynccontextmanager
    async def broken():
        raise RuntimeError("database is down")
        yield  # pragma: no cover

    app.dependency_overrides[api_usage.get_usage_session_scope] = lambda: broken
    try:
        assert (await server.get("/api/v1/account")).status_code == 200
    finally:
        app.dependency_overrides.pop(api_usage.get_usage_session_scope, None)
    assert (await db_session.scalars(select(TryOn))).first() is None
