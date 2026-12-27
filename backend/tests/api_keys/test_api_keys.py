"""Developer API keys (step 5.1): managing them from the website and using them on /api/v1."""

from datetime import datetime, timedelta, timezone

from httpx import ASGITransport, AsyncClient
from sqlalchemy import select, update

from db.models import ApiKey, User
from main import app
from services import api_keys
from tests.auth.conftest import register


async def create(client, name="My shop"):
    return await client.post("/api/keys", json={"name": name})


async def v1_get(path, headers):
    """A request from a developer's server: its own client, so no session cookie."""
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as server:
        return await server.get(path, headers=headers)


async def account(client, key, header="bearer"):
    headers = {"Authorization": f"Bearer {key}"} if header == "bearer" else {"X-API-Key": key}
    return await v1_get("/api/v1/account", headers)


# --- managing keys ------------------------------------------------------------------


async def test_creating_a_key_shows_it_once(client, outbox, db_session):
    await register(client, outbox)
    response = await create(client, "  Daraz   store ")
    assert response.status_code == 201, response.text
    data = response.json()["data"]
    assert data["name"] == "Daraz store"
    assert data["key"].startswith("snx_live_") and len(data["key"]) > 40
    assert data["start"] == data["key"][: api_keys.START_LENGTH]
    assert data["last_used_at"] is None

    # Only the hash is stored, and the list never shows the key again.
    row = await db_session.scalar(select(ApiKey))
    assert row.key_hash == api_keys.hash_key(data["key"]) and data["key"] not in row.key_hash
    listed = (await client.get("/api/keys")).json()["data"]
    assert [k["id"] for k in listed] == [data["id"]]
    assert "key" not in listed[0] and "key_hash" not in listed[0]


async def test_keys_are_listed_newest_first_and_are_private(client, outbox, make_client):
    await register(client, outbox)
    first = (await create(client, "First")).json()["data"]
    second = (await create(client, "Second")).json()["data"]
    assert [k["name"] for k in (await client.get("/api/keys")).json()["data"]] == ["Second", "First"]

    other = make_client()
    await register(other, outbox, email="bilal@example.com")
    assert (await other.get("/api/keys")).json()["data"] == []
    assert (await other.delete(f"/api/keys/{first['id']}")).status_code == 404
    assert (await other.patch(f"/api/keys/{second['id']}", json={"name": "Mine now"})).status_code == 404


async def test_signed_out_and_unverified_users_cannot_manage_keys(client, outbox):
    assert (await client.get("/api/keys")).status_code == 401
    assert (await create(client)).status_code == 401
    await client.post("/api/auth/signup", json={"email": "new@example.com", "password": "correct horse battery"})
    assert (await create(client)).status_code == 401


async def test_names_are_required_and_short(client, outbox):
    await register(client, outbox)
    assert (await create(client, "   ")).status_code == 422
    assert (await create(client, "x" * 61)).status_code == 422


async def test_renaming_a_key(client, outbox):
    await register(client, outbox)
    key = (await create(client, "Old")).json()["data"]
    response = await client.patch(f"/api/keys/{key['id']}", json={"name": "Checkout page"})
    assert response.status_code == 200 and response.json()["data"]["name"] == "Checkout page"
    assert (await account(client, key["key"])).json()["data"]["key_name"] == "Checkout page"


async def test_at_most_ten_active_keys(client, outbox):
    await register(client, outbox)
    ids = [(await create(client, f"Key {i}")).json()["data"]["id"] for i in range(api_keys.MAX_ACTIVE_KEYS)]
    too_many = await create(client, "One more")
    assert too_many.status_code == 409 and too_many.json()["error"]["code"] == "TOO_MANY_API_KEYS"

    assert (await client.delete(f"/api/keys/{ids[0]}")).status_code == 204
    assert (await create(client, "One more")).status_code == 201


async def test_creating_keys_is_rate_limited(client, outbox, limiter):
    await register(client, outbox)
    for i in range(20):
        response = await create(client, f"Key {i}")
        assert response.status_code == 201
        await client.delete(f"/api/keys/{response.json()['data']['id']}")  # stay under 10 keys
    limited = await create(client, "Too fast")
    assert limited.status_code == 429


# --- using keys -------------------------------------------------------------------


async def test_a_key_opens_the_developer_api(client, outbox, db_session):
    await register(client, outbox)
    key = (await create(client, "Shop")).json()["data"]["key"]

    for header in ("bearer", "x-api-key"):
        response = await account(client, key, header)
        assert response.status_code == 200, response.text
        assert response.json()["data"] == {"credit_balance": 3, "key_name": "Shop"}

    row = await db_session.scalar(select(ApiKey))
    assert row.last_used_at is not None
    listed = (await client.get("/api/keys")).json()["data"][0]
    assert listed["last_used_at"] is not None


async def test_last_used_is_written_at_most_once_a_minute(client, outbox, db_session):
    await register(client, outbox)
    key = (await create(client)).json()["data"]["key"]
    await account(client, key)
    first = (await db_session.scalar(select(ApiKey))).last_used_at
    await account(client, key)
    await db_session.refresh(row := await db_session.scalar(select(ApiKey)))
    assert row.last_used_at == first

    an_hour_ago = datetime.now(timezone.utc) - timedelta(hours=1)
    await db_session.execute(update(ApiKey).values(last_used_at=an_hour_ago))
    await account(client, key)
    await db_session.refresh(row)
    assert row.last_used_at > an_hour_ago + timedelta(minutes=59)


async def test_missing_wrong_or_revoked_keys_are_refused(client, outbox):
    await register(client, outbox)
    key = (await create(client)).json()["data"]
    for bad in ["", "snx_live_" + "x" * 43, "not-a-key", key["key"][:-1]]:
        response = await v1_get("/api/v1/account", {"Authorization": f"Bearer {bad}"})
        assert response.status_code == 401
        assert response.json()["error"]["code"] == "INVALID_API_KEY"

    assert (await client.delete(f"/api/keys/{key['id']}")).status_code == 204
    assert (await account(client, key["key"])).status_code == 401
    assert (await client.get("/api/keys")).json()["data"] == []
    assert (await client.delete(f"/api/keys/{key['id']}")).status_code == 404


async def test_the_session_cookie_does_not_open_the_developer_api(client, outbox):
    await register(client, outbox)  # signed in, but no key
    assert (await client.get("/api/v1/account")).status_code == 401


async def test_keys_stop_working_when_the_account_is_disabled(client, outbox, db_session):
    await register(client, outbox)
    key = (await create(client)).json()["data"]["key"]
    await db_session.execute(update(User).values(is_active=False))
    assert (await account(client, key)).status_code == 401
