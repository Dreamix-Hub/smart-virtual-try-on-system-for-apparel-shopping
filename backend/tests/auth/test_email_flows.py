from datetime import datetime, timedelta, timezone

import pytest
from sqlalchemy import update

from config import settings
from db.models import EmailToken, User
from services.email import password_reset_email, verification_email
from tests.auth.conftest import register, signup

pytestmark = pytest.mark.db

PASSWORD = "correct horse battery"
EMAIL = "ayesha@example.com"


# --- verification -----------------------------------------------------------


async def test_signup_emails_a_verification_link_that_verifies(client, outbox):
    await signup(client)

    assert len(outbox.sent) == 1
    assert outbox.sent[0].to == EMAIL
    assert f"{settings.frontend_url}/verify-email?token=" in outbox.sent[0].text

    token = outbox.last_token("/verify-email")
    response = await client.post("/api/auth/verify-email", json={"token": token})
    assert response.status_code == 200
    assert response.json()["data"]["is_email_verified"] is True
    assert (await client.get("/api/auth/me")).json()["data"]["is_email_verified"] is True


async def test_verification_link_works_once(client, outbox):
    await signup(client)
    token = outbox.last_token("/verify-email")
    assert (await client.post("/api/auth/verify-email", json={"token": token})).status_code == 200

    again = await client.post("/api/auth/verify-email", json={"token": token})
    assert again.status_code == 400
    assert again.json()["error"]["code"] == "INVALID_TOKEN"


async def test_verification_link_signs_in_whichever_device_opens_it(client, make_client, outbox):
    await signup(client)
    token = outbox.last_token("/verify-email")

    phone = make_client()
    assert (await phone.post("/api/auth/verify-email", json={"token": token})).status_code == 200
    assert (await phone.get("/api/auth/me")).status_code == 200
    assert (await client.get("/api/auth/me")).status_code == 401  # the sign-up browser isn't signed in


@pytest.mark.parametrize("token", ["made-up", "x" * 200])
async def test_unknown_token_is_rejected(client, token):
    response = await client.post("/api/auth/verify-email", json={"token": token})
    assert response.status_code == 400


async def test_expired_verification_link_is_rejected(client, outbox, db_session):
    await signup(client)
    token = outbox.last_token("/verify-email")
    await db_session.execute(update(EmailToken).values(expires_at=datetime.now(timezone.utc) - timedelta(seconds=1)))

    assert (await client.post("/api/auth/verify-email", json={"token": token})).status_code == 400


async def test_resend_replaces_the_old_link(client, outbox):
    await signup(client)
    old = outbox.last_token("/verify-email")

    assert (await client.post("/api/auth/verify-email/resend", json={"email": EMAIL})).status_code == 202
    new = outbox.last_token("/verify-email")
    assert new != old

    assert (await client.post("/api/auth/verify-email", json={"token": old})).status_code == 400
    assert (await client.post("/api/auth/verify-email", json={"token": new})).status_code == 200


async def test_resend_needs_no_login_and_is_rate_limited(client, outbox):
    await signup(client)
    for _ in range(3):
        assert (await client.post("/api/auth/verify-email/resend", json={"email": EMAIL})).status_code == 202
    assert (await client.post("/api/auth/verify-email/resend", json={"email": EMAIL})).status_code == 429


async def test_resend_looks_the_same_for_unknown_emails(client, outbox):
    await signup(client)
    outbox.sent.clear()

    known = await client.post("/api/auth/verify-email/resend", json={"email": EMAIL})
    unknown = await client.post("/api/auth/verify-email/resend", json={"email": "nobody@example.com"})

    assert known.status_code == unknown.status_code == 202
    assert known.json() == unknown.json()
    assert [e.to for e in outbox.sent] == [EMAIL]


async def test_resend_does_nothing_once_verified(client, outbox):
    await register(client, outbox)
    sent_before = len(outbox.sent)

    assert (await client.post("/api/auth/verify-email/resend", json={"email": EMAIL})).status_code == 202
    assert len(outbox.sent) == sent_before


# --- password reset ---------------------------------------------------------


async def test_forgot_password_looks_the_same_for_unknown_emails(client, outbox):
    await signup(client)
    outbox.sent.clear()

    known = await client.post("/api/auth/forgot-password", json={"email": "AYESHA@example.com"})
    unknown = await client.post("/api/auth/forgot-password", json={"email": "nobody@example.com"})

    assert known.status_code == unknown.status_code == 202
    assert known.json() == unknown.json()
    assert [e.to for e in outbox.sent] == [EMAIL]
    assert f"{settings.frontend_url}/reset-password?token=" in outbox.sent[0].text


async def test_reset_password_changes_password_and_signs_out_everywhere(client, make_client, outbox):
    await register(client, outbox)
    phone = make_client()
    await phone.post("/api/auth/login", json={"email": EMAIL, "password": PASSWORD})

    await client.post("/api/auth/forgot-password", json={"email": EMAIL})
    token = outbox.last_token("/reset-password")
    response = await client.post("/api/auth/reset-password", json={"token": token, "password": "a brand new phrase"})
    assert response.status_code == 204

    # Every existing session is gone.
    assert (await client.get("/api/auth/me")).status_code == 401
    assert (await phone.get("/api/auth/me")).status_code == 401
    # Old password no longer works, the new one does.
    old = await client.post("/api/auth/login", json={"email": EMAIL, "password": PASSWORD})
    assert old.status_code == 401
    new = await client.post("/api/auth/login", json={"email": EMAIL, "password": "a brand new phrase"})
    assert new.status_code == 200
    assert new.json()["data"]["is_email_verified"] is True


async def test_reset_link_also_verifies_an_unverified_account(client, outbox):
    await signup(client)
    await client.post("/api/auth/forgot-password", json={"email": EMAIL})
    token = outbox.last_token("/reset-password")
    await client.post("/api/auth/reset-password", json={"token": token, "password": "a brand new phrase"})

    # Opening the reset link proved inbox ownership, so the account can now log in.
    login = await client.post("/api/auth/login", json={"email": EMAIL, "password": "a brand new phrase"})
    assert login.status_code == 200


async def test_reset_link_works_once_and_only_the_newest(client, outbox):
    await signup(client)
    await client.post("/api/auth/forgot-password", json={"email": EMAIL})
    first = outbox.last_token("/reset-password")
    await client.post("/api/auth/forgot-password", json={"email": EMAIL})
    second = outbox.last_token("/reset-password")

    body = {"password": "another long phrase"}
    assert (await client.post("/api/auth/reset-password", json={**body, "token": first})).status_code == 400
    assert (await client.post("/api/auth/reset-password", json={**body, "token": second})).status_code == 204
    assert (await client.post("/api/auth/reset-password", json={**body, "token": second})).status_code == 400


async def test_tokens_only_work_for_their_purpose(client, outbox):
    await signup(client)
    verify_token = outbox.last_token("/verify-email")
    await client.post("/api/auth/forgot-password", json={"email": EMAIL})
    reset_token = outbox.last_token("/reset-password")

    wrong_reset = await client.post("/api/auth/reset-password", json={"token": verify_token, "password": "whatever long"})
    assert wrong_reset.status_code == 400
    assert (await client.post("/api/auth/verify-email", json={"token": reset_token})).status_code == 400


async def test_reset_password_validates_length(client, outbox):
    await signup(client)
    await client.post("/api/auth/forgot-password", json={"email": EMAIL})
    token = outbox.last_token("/reset-password")
    assert (await client.post("/api/auth/reset-password", json={"token": token, "password": "short"})).status_code == 422


async def test_google_only_account_can_set_a_password_by_reset(client, outbox, db_session):
    db_session.add(User(email="google@example.com", password_hash=None))
    await db_session.flush()

    await client.post("/api/auth/forgot-password", json={"email": "google@example.com"})
    token = outbox.last_token("/reset-password")
    await client.post("/api/auth/reset-password", json={"token": token, "password": "now with a password"})

    login = await client.post("/api/auth/login", json={"email": "google@example.com", "password": "now with a password"})
    assert login.status_code == 200


async def test_disabled_account_gets_no_reset_email(client, outbox, db_session):
    await signup(client)
    await db_session.execute(update(User).values(is_active=False))
    outbox.sent.clear()

    assert (await client.post("/api/auth/forgot-password", json={"email": EMAIL})).status_code == 202
    assert outbox.sent == []


async def test_forgot_password_is_rate_limited_per_email(client):
    for _ in range(3):
        assert (await client.post("/api/auth/forgot-password", json={"email": "x@example.com"})).status_code == 202
    assert (await client.post("/api/auth/forgot-password", json={"email": "x@example.com"})).status_code == 429


# --- templates --------------------------------------------------------------


def test_email_templates_include_the_link_in_text_and_html():
    for email, path in [
        (verification_email("a@example.com", "TOKEN123", 24), "/verify-email"),
        (password_reset_email("a@example.com", "TOKEN123", 60), "/reset-password"),
    ]:
        link = f"{settings.frontend_url}{path}?token=TOKEN123"
        assert link in email.text and link in email.html
