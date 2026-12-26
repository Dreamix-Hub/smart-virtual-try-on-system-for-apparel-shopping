import base64
import json
import time
from urllib.parse import parse_qs, urlparse

import pytest
from sqlalchemy import select

from config import settings
from db.models import User
from services.google_oauth import (
    AuthRequest,
    GoogleAuthError,
    GoogleIdentity,
    code_challenge,
    get_google_oauth,
    identity_from_id_token,
)
from main import app
from tests.auth.conftest import register, signup

COOKIE = settings.session_cookie_name
FLOW = "senexa_google_flow"


class FakeGoogle:
    """Stands in for Google: /start redirects to a fake URL, identify() returns `identity`."""

    def __init__(self) -> None:
        self.identity = GoogleIdentity(sub="g-123", email="ayesha@example.com", email_verified=True, name="Ayesha Malik")
        self.fail = False
        self.seen: list[tuple[str, AuthRequest]] = []

    def authorize_url(self, request: AuthRequest) -> str:
        return f"https://google.test/auth?state={request.state}"

    async def identify(self, code: str, request: AuthRequest) -> GoogleIdentity:
        self.seen.append((code, request))
        if self.fail:
            raise GoogleAuthError("boom")
        return self.identity


@pytest.fixture
def google(client, monkeypatch):
    monkeypatch.setattr(settings, "google_client_id", "client-id.apps.googleusercontent.com")
    monkeypatch.setattr(settings, "google_client_secret", "secret")
    monkeypatch.setattr(settings, "frontend_url", "http://web.test")
    fake = FakeGoogle()
    app.dependency_overrides[get_google_oauth] = lambda: fake
    return fake


async def sign_in_with_google(client, next_path=None):
    """Run /start then /callback like a browser would. Returns the callback response."""
    start = await client.get("/api/auth/google/start", params={"next": next_path} if next_path else None)
    assert start.status_code == 303, start.text
    state = parse_qs(urlparse(start.headers["location"]).query)["state"][0]
    return await client.get("/api/auth/google/callback", params={"code": "the-code", "state": state})


def location(response) -> str:
    return response.headers["location"]


# --- start ---------------------------------------------------------------


async def test_providers_reports_google_only_when_configured(client, monkeypatch):
    monkeypatch.setattr(settings, "google_client_id", None)
    assert (await client.get("/api/auth/providers")).json()["data"] == {"password": True, "google": False}
    monkeypatch.setattr(settings, "google_client_id", "id")
    monkeypatch.setattr(settings, "google_client_secret", "secret")
    assert (await client.get("/api/auth/providers")).json()["data"]["google"] is True


async def test_start_without_configuration_goes_back_to_login(client, monkeypatch):
    monkeypatch.setattr(settings, "google_client_id", None)
    monkeypatch.setattr(settings, "frontend_url", "http://web.test")
    response = await client.get("/api/auth/google/start")
    assert response.status_code == 303
    assert location(response) == "http://web.test/login?error=google_unavailable"


async def test_start_sets_a_short_lived_flow_cookie(client, google):
    response = await client.get("/api/auth/google/start", params={"next": "/pricing"})
    assert location(response).startswith("https://google.test/auth?state=")
    cookie = response.headers["set-cookie"].lower()
    assert f"{FLOW}=" in cookie and "httponly" in cookie and "samesite=lax" in cookie
    assert "path=/api/auth/google" in cookie and "max-age=600" in cookie


async def test_start_is_rate_limited(client, google):
    for _ in range(30):
        await client.get("/api/auth/google/start")
    response = await client.get("/api/auth/google/start")
    assert location(response) == "http://web.test/login?error=rate_limited"


# --- callback: new and existing accounts ------------------------------------


async def test_new_google_user_gets_a_verified_account_and_is_signed_in(client, google, db_session):
    response = await sign_in_with_google(client, next_path="/pricing")

    assert response.status_code == 303 and location(response) == "http://web.test/pricing"
    assert f"{COOKIE}=" in response.headers.get("set-cookie", "")
    me = (await client.get("/api/auth/me")).json()["data"]
    assert me["email"] == "ayesha@example.com" and me["is_email_verified"] is True
    assert me["full_name"] == "Ayesha Malik"

    user = (await db_session.execute(select(User))).scalar_one()
    assert user.google_sub == "g-123" and user.password_hash is None
    assert google.seen[0][0] == "the-code"


async def test_returning_google_user_signs_into_the_same_account(client, google, make_client, db_session):
    await sign_in_with_google(client)
    other = make_client()
    other.cookies.clear()
    google.identity = GoogleIdentity(sub="g-123", email="ayesha@example.com", email_verified=True, name=None)
    response = await sign_in_with_google(other)

    assert location(response) == "http://web.test/"
    assert len((await db_session.execute(select(User))).scalars().all()) == 1


async def test_google_links_to_an_existing_verified_password_account(client, google, outbox, db_session):
    await register(client, outbox)  # email + password, verified
    await client.post("/api/auth/logout")

    await sign_in_with_google(client)
    user = (await db_session.execute(select(User))).scalar_one()
    assert user.google_sub == "g-123"
    assert user.password_hash is not None  # the owner's password keeps working
    login = await client.post("/api/auth/login", json={"email": "ayesha@example.com", "password": "correct horse battery"})
    assert login.status_code == 200


async def test_google_takes_over_an_unverified_signup_and_drops_its_password(client, google, db_session):
    """Someone signed up with this email but never confirmed it: maybe a squatter. The Google
    user proved ownership, so they get the account and the unproven password stops working."""
    await signup(client)

    response = await sign_in_with_google(client)
    assert location(response) == "http://web.test/"
    user = (await db_session.execute(select(User))).scalar_one()
    assert user.is_email_verified and user.password_hash is None and user.google_sub == "g-123"
    login = await client.post("/api/auth/login", json={"email": "ayesha@example.com", "password": "correct horse battery"})
    assert login.status_code == 401


async def test_email_matched_by_google_is_case_insensitive(client, google, db_session):
    google.identity = GoogleIdentity(sub="g-9", email="Ayesha@Example.COM", email_verified=True, name=None)
    await sign_in_with_google(client)
    assert (await db_session.execute(select(User))).scalar_one().email == "ayesha@example.com"


# --- callback: refusals ------------------------------------------------------


async def test_unverified_google_email_is_refused(client, google, db_session):
    google.identity = GoogleIdentity(sub="g-1", email="x@example.com", email_verified=False, name=None)
    response = await sign_in_with_google(client)
    assert location(response) == "http://web.test/login?error=google_unverified"
    assert (await db_session.execute(select(User))).first() is None


async def test_email_linked_to_another_google_account_is_refused(client, google):
    await sign_in_with_google(client)
    await client.post("/api/auth/logout")
    google.identity = GoogleIdentity(sub="g-OTHER", email="ayesha@example.com", email_verified=True, name=None)
    response = await sign_in_with_google(client)
    assert location(response) == "http://web.test/login?error=google_conflict"


async def test_disabled_account_is_refused(client, google, db_session):
    await sign_in_with_google(client)
    await client.post("/api/auth/logout")
    user = (await db_session.execute(select(User))).scalar_one()
    user.is_active = False
    await db_session.flush()
    response = await sign_in_with_google(client)
    assert location(response) == "http://web.test/login?error=account_disabled"
    assert COOKIE not in client.cookies


async def test_state_must_match_this_browsers_cookie(client, google, make_client):
    """Login CSRF: a callback URL made in the attacker's browser must not work in the victim's."""
    start = await client.get("/api/auth/google/start")
    state = parse_qs(urlparse(start.headers["location"]).query)["state"][0]

    victim = make_client()
    victim.cookies.clear()
    response = await victim.get("/api/auth/google/callback", params={"code": "c", "state": state})
    assert location(response) == "http://web.test/login?error=google_failed"

    wrong = await client.get("/api/auth/google/callback", params={"code": "c", "state": "not-it"})
    assert location(wrong) == "http://web.test/login?error=google_failed"
    assert google.seen == []  # never even asked Google


async def test_cancel_on_googles_screen(client, google):
    await client.get("/api/auth/google/start", params={"next": "/pricing"})
    response = await client.get("/api/auth/google/callback", params={"error": "access_denied"})
    assert location(response) == "http://web.test/login?error=google_cancelled&next=%2Fpricing"


async def test_failed_code_exchange(client, google):
    google.fail = True
    response = await sign_in_with_google(client)
    assert location(response) == "http://web.test/login?error=google_failed"


async def test_next_cannot_point_to_another_site(client, google):
    for bad in ["//evil.com", "https://evil.com", "/\\evil.com"]:
        client.cookies.clear()
        response = await sign_in_with_google(client, next_path=bad)
        assert location(response) == "http://web.test/"


async def test_flow_cookie_is_cleared_after_callback(client, google):
    response = await sign_in_with_google(client)
    assert f'{FLOW}=""' in response.headers.get("set-cookie", "") or "max-age=0" in response.headers.get("set-cookie", "").lower()


# --- id_token checks ----------------------------------------------------------


def make_id_token(**overrides) -> str:
    claims = {
        "iss": "https://accounts.google.com",
        "aud": "cid",
        "exp": time.time() + 300,
        "nonce": "n1",
        "sub": "123",
        "email": "a@example.com",
        "email_verified": True,
        "name": "A",
    } | overrides
    enc = lambda d: base64.urlsafe_b64encode(json.dumps(d).encode()).decode().rstrip("=")  # noqa: E731
    return f"{enc({'alg': 'RS256'})}.{enc(claims)}.sig"


def test_id_token_accepted_when_claims_match():
    identity = identity_from_id_token(make_id_token(), client_id="cid", nonce="n1")
    assert identity == GoogleIdentity(sub="123", email="a@example.com", email_verified=True, name="A")


@pytest.mark.parametrize(
    "overrides",
    [
        {"iss": "https://evil.example"},
        {"aud": "someone-else"},
        {"exp": time.time() - 3600},
        {"nonce": "other"},
        {"sub": ""},
        {"email": None},
    ],
)
def test_id_token_rejected(overrides):
    with pytest.raises(GoogleAuthError):
        identity_from_id_token(make_id_token(**overrides), client_id="cid", nonce="n1")


def test_garbage_id_token_rejected():
    with pytest.raises(GoogleAuthError):
        identity_from_id_token("not-a-jwt", client_id="cid", nonce="n1")


def test_pkce_challenge_is_unpadded_base64url_sha256():
    import hashlib

    verifier = AuthRequest.new("/").code_verifier
    expected = base64.urlsafe_b64encode(hashlib.sha256(verifier.encode("ascii")).digest()).decode().rstrip("=")
    challenge = code_challenge(verifier)
    assert challenge == expected and len(challenge) == 43 and "=" not in challenge
    assert 43 <= len(verifier) <= 128  # RFC 7636 length limits
