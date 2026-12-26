import hashlib
from datetime import datetime, timedelta, timezone

import pytest
from sqlalchemy import select, update

from config import settings
from db.models import User, UserSession
from tests.auth.conftest import signup

pytestmark = pytest.mark.db

COOKIE = settings.session_cookie_name
PASSWORD = "correct horse battery"


# --- signup -----------------------------------------------------------------


async def test_signup_creates_account_and_signs_in(client, db_session):
    response = await signup(client, email="Ayesha@Example.com", full_name="  Ayesha Malik ")

    assert response.status_code == 201
    data = response.json()["data"]
    assert data["email"] == "ayesha@example.com"
    assert data["full_name"] == "Ayesha Malik"
    assert data["is_email_verified"] is False
    assert "password_hash" not in data

    set_cookie = response.headers["set-cookie"].lower()
    assert f"{COOKIE}=" in set_cookie and "httponly" in set_cookie and "samesite=lax" in set_cookie

    me = await client.get("/api/auth/me")
    assert me.status_code == 200 and me.json()["data"]["email"] == "ayesha@example.com"

    user = (await db_session.execute(select(User))).scalar_one()
    assert user.password_hash.startswith("$argon2id$")
    assert user.last_login_at is not None


async def test_signup_rejects_existing_email_in_any_case(client):
    await signup(client, email="sara@example.com")
    response = await signup(client, email="SARA@example.com")

    assert response.status_code == 409
    assert response.json()["error"]["code"] == "EMAIL_ALREADY_REGISTERED"


@pytest.mark.parametrize(
    "payload",
    [
        {"email": "not-an-email", "password": PASSWORD},
        {"email": "short@example.com", "password": "1234567"},
        {"email": "long@example.com", "password": "x" * 129},
    ],
)
async def test_signup_validates_input(client, payload):
    response = await client.post("/api/auth/signup", json=payload)
    assert response.status_code == 422


# --- login ------------------------------------------------------------------


async def test_login_with_correct_password(client, make_client):
    await signup(client)
    browser = make_client()

    response = await browser.post("/api/auth/login", json={"email": " AYESHA@example.com", "password": PASSWORD})

    assert response.status_code == 200
    assert response.json()["data"]["email"] == "ayesha@example.com"
    assert (await browser.get("/api/auth/me")).status_code == 200
    # A new session, not the signup one.
    assert browser.cookies[COOKIE] != client.cookies[COOKIE]


async def test_wrong_password_and_unknown_email_look_the_same(client):
    await signup(client)

    wrong = await client.post("/api/auth/login", json={"email": "ayesha@example.com", "password": "nope-nope"})
    unknown = await client.post("/api/auth/login", json={"email": "who@example.com", "password": "nope-nope"})

    assert wrong.status_code == unknown.status_code == 401
    assert wrong.json() == unknown.json()
    assert wrong.json()["error"]["code"] == "INVALID_CREDENTIALS"


async def test_google_only_account_cannot_log_in_with_a_password(client, db_session):
    db_session.add(User(email="google@example.com", password_hash=None))
    await db_session.flush()

    response = await client.post("/api/auth/login", json={"email": "google@example.com", "password": PASSWORD})
    assert response.status_code == 401


async def test_disabled_account(client, db_session):
    await signup(client)
    await db_session.execute(update(User).values(is_active=False))

    # Existing session stops working.
    assert (await client.get("/api/auth/me")).status_code == 401
    # Wrong password still says "incorrect" (doesn't reveal the account state)...
    wrong = await client.post("/api/auth/login", json={"email": "ayesha@example.com", "password": "nope-nope"})
    assert wrong.status_code == 401
    # ...the right password gets the clear message.
    right = await client.post("/api/auth/login", json={"email": "ayesha@example.com", "password": PASSWORD})
    assert right.status_code == 403
    assert right.json()["error"]["code"] == "ACCOUNT_DISABLED"


# --- sessions ---------------------------------------------------------------


async def test_me_requires_a_valid_session(client):
    assert (await client.get("/api/auth/me")).status_code == 401
    client.cookies.set(COOKIE, "made-up-token")
    response = await client.get("/api/auth/me")
    assert response.status_code == 401
    assert response.json()["error"]["code"] == "NOT_AUTHENTICATED"


async def test_session_endpoint_is_200_either_way(client):
    signed_out = await client.get("/api/auth/session")
    assert signed_out.status_code == 200 and signed_out.json()["data"] is None

    await signup(client)
    signed_in = await client.get("/api/auth/session")
    assert signed_in.status_code == 200 and signed_in.json()["data"]["email"] == "ayesha@example.com"


async def test_only_a_hash_of_the_token_is_stored(client, db_session):
    await signup(client)
    token = client.cookies[COOKIE]
    row = (await db_session.execute(select(UserSession))).scalar_one()

    assert row.token_hash != token
    assert row.token_hash == hashlib.sha256(token.encode()).hexdigest()


async def test_expired_session_is_rejected(client, db_session):
    await signup(client)
    await db_session.execute(
        update(UserSession).values(expires_at=datetime.now(timezone.utc) - timedelta(seconds=1))
    )
    assert (await client.get("/api/auth/me")).status_code == 401


async def test_logout_revokes_the_session_server_side(client):
    await signup(client)
    token = client.cookies[COOKIE]

    response = await client.post("/api/auth/logout")
    assert response.status_code == 204
    assert f'{COOKIE}=""' in response.headers["set-cookie"] or "max-age=0" in response.headers["set-cookie"].lower()

    # Replaying the old token (e.g. a stolen cookie) no longer works.
    client.cookies.set(COOKIE, token)
    assert (await client.get("/api/auth/me")).status_code == 401


async def test_logout_when_not_logged_in_is_harmless(client):
    assert (await client.post("/api/auth/logout")).status_code == 204


async def test_logout_all_ends_every_session(client, make_client):
    await signup(client)
    phone = make_client()
    await phone.post("/api/auth/login", json={"email": "ayesha@example.com", "password": PASSWORD})
    assert (await phone.get("/api/auth/me")).status_code == 200

    assert (await client.post("/api/auth/logout-all")).status_code == 204
    assert (await phone.get("/api/auth/me")).status_code == 401


async def test_cookie_is_secure_when_configured(client, monkeypatch):
    monkeypatch.setattr(settings, "session_cookie_secure", True)
    response = await signup(client)
    assert "secure" in response.headers["set-cookie"].lower()


# --- rate limiting ----------------------------------------------------------


async def test_repeated_failed_logins_are_rate_limited(client):
    await signup(client)
    body = {"email": "ayesha@example.com", "password": "wrong-guess"}
    for _ in range(10):
        assert (await client.post("/api/auth/login", json=body)).status_code == 401

    blocked = await client.post("/api/auth/login", json={**body, "password": PASSWORD})
    assert blocked.status_code == 429
    assert blocked.json()["error"]["code"] == "TOO_MANY_REQUESTS"
    assert int(blocked.headers["retry-after"]) > 0


async def test_signups_are_rate_limited_per_ip(client):
    for i in range(10):
        assert (await signup(client, email=f"user{i}@example.com")).status_code == 201
    assert (await signup(client, email="user10@example.com")).status_code == 429
