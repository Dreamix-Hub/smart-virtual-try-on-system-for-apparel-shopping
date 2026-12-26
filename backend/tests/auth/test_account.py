"""Profile edits and password changes from the dashboard settings page."""

from sqlalchemy import select

from db.models import User
from tests.auth.conftest import register

PASSWORD = "correct horse battery"
EMAIL = "ayesha@example.com"


async def test_me_reports_sign_in_methods(client, outbox):
    await register(client, outbox)
    data = (await client.get("/api/auth/me")).json()["data"]
    assert data["has_password"] is True and data["google_linked"] is False


async def test_update_name(client, outbox):
    await register(client, outbox, full_name="Ayesha")

    response = await client.patch("/api/auth/me", json={"full_name": "  Ayesha Malik  "})
    assert response.status_code == 200 and response.json()["data"]["full_name"] == "Ayesha Malik"

    cleared = await client.patch("/api/auth/me", json={"full_name": "   "})
    assert cleared.json()["data"]["full_name"] is None

    untouched = await client.patch("/api/auth/me", json={})
    assert untouched.json()["data"]["full_name"] is None


async def test_update_name_needs_login_and_limits_length(client, outbox):
    assert (await client.patch("/api/auth/me", json={"full_name": "x"})).status_code == 401
    await register(client, outbox)
    assert (await client.patch("/api/auth/me", json={"full_name": "x" * 121})).status_code == 422


async def test_change_password_keeps_this_device_and_signs_out_others(client, make_client, outbox):
    await register(client, outbox)
    phone = make_client()
    phone.cookies.clear()
    assert (await phone.post("/api/auth/login", json={"email": EMAIL, "password": PASSWORD})).status_code == 200

    response = await client.post(
        "/api/auth/change-password", json={"current_password": PASSWORD, "new_password": "a whole new phrase"}
    )
    assert response.status_code == 204
    assert (await client.get("/api/auth/me")).status_code == 200  # still signed in here
    assert (await phone.get("/api/auth/me")).status_code == 401  # signed out elsewhere

    old = await phone.post("/api/auth/login", json={"email": EMAIL, "password": PASSWORD})
    new = await phone.post("/api/auth/login", json={"email": EMAIL, "password": "a whole new phrase"})
    assert old.status_code == 401 and new.status_code == 200


async def test_change_password_rejects_wrong_current_password(client, outbox):
    await register(client, outbox)
    response = await client.post(
        "/api/auth/change-password", json={"current_password": "not it", "new_password": "a whole new phrase"}
    )
    assert response.status_code == 400 and response.json()["error"]["code"] == "WRONG_PASSWORD"
    assert (await client.get("/api/auth/me")).status_code == 200  # a typo doesn't sign you out


async def test_change_password_validates_new_password(client, outbox):
    await register(client, outbox)
    response = await client.post("/api/auth/change-password", json={"current_password": PASSWORD, "new_password": "short"})
    assert response.status_code == 422


async def test_change_password_is_rate_limited(client, outbox):
    await register(client, outbox)
    body = {"current_password": "not it", "new_password": "a whole new phrase"}
    for _ in range(10):
        await client.post("/api/auth/change-password", json=body)
    assert (await client.post("/api/auth/change-password", json=body)).status_code == 429


async def test_google_only_account_has_no_password_to_change(client, outbox, db_session):
    await register(client, outbox)
    user = (await db_session.execute(select(User))).scalar_one()
    user.password_hash = None
    user.google_sub = "g-1"
    await db_session.flush()

    me = (await client.get("/api/auth/me")).json()["data"]
    assert me["has_password"] is False and me["google_linked"] is True
    response = await client.post(
        "/api/auth/change-password", json={"current_password": "anything", "new_password": "a whole new phrase"}
    )
    assert response.status_code == 400 and response.json()["error"]["code"] == "NO_PASSWORD"
