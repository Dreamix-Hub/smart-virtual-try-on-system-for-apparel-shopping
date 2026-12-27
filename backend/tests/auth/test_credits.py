"""Credit wallet: the free grant, the ledger, atomic charges and the read API."""

import asyncio
import uuid

import pytest
from sqlalchemy import delete, func, select
from sqlalchemy.ext.asyncio import AsyncSession

from config import settings
from db.models import CreditKind, CreditTransaction, User
from repositories.users import create_user
from services import credits
from services.credits import InsufficientCreditsError
from tests.auth.conftest import register, signup
from tests.auth.test_google import FakeGoogle, sign_in_with_google  # noqa: F401
from services.google_oauth import get_google_oauth
from main import app

EMAIL = "ayesha@example.com"


async def ledger(db_session, user_id) -> list[CreditTransaction]:
    rows = await db_session.execute(
        select(CreditTransaction).where(CreditTransaction.user_id == user_id).order_by(CreditTransaction.created_at)
    )
    return list(rows.scalars())


async def the_user(db_session) -> User:
    return (await db_session.execute(select(User))).scalar_one()


# --- the free grant -----------------------------------------------------------


async def test_unverified_signup_gets_no_credits(client, db_session):
    await signup(client)
    user = await the_user(db_session)
    assert user.credit_balance == 0 and await ledger(db_session, user.id) == []


async def test_confirming_email_grants_the_free_credits(client, outbox, db_session):
    response = await register(client, outbox)
    assert response.json()["data"]["credit_balance"] == settings.signup_bonus_credits

    user = await the_user(db_session)
    [bonus] = await ledger(db_session, user.id)
    assert bonus.kind == CreditKind.SIGNUP_BONUS
    assert bonus.amount == bonus.balance_after == user.credit_balance == 3


async def test_the_free_credits_are_given_only_once(client, outbox, db_session):
    await register(client, outbox)
    user = await the_user(db_session)
    # Verifying again (another code path that marks the email verified) changes nothing.
    await credits.mark_email_verified(db_session, user)
    await credits.mark_email_verified(db_session, user)
    assert user.credit_balance == 3 and len(await ledger(db_session, user.id)) == 1


async def test_reset_link_on_unverified_account_grants_the_credits(client, outbox, db_session):
    await signup(client)
    await client.post("/api/auth/forgot-password", json={"email": EMAIL})
    token = outbox.last_token("/reset-password")
    await client.post("/api/auth/reset-password", json={"token": token, "password": "a brand new phrase"})
    assert (await the_user(db_session)).credit_balance == 3


async def test_google_sign_up_grants_the_credits(client, db_session, monkeypatch):
    monkeypatch.setattr(settings, "google_client_id", "id")
    monkeypatch.setattr(settings, "google_client_secret", "secret")
    app.dependency_overrides[get_google_oauth] = lambda: FakeGoogle()
    await sign_in_with_google(client)
    await client.post("/api/auth/logout")
    await sign_in_with_google(client)  # returning: no second bonus
    user = await the_user(db_session)
    assert user.credit_balance == 3 and len(await ledger(db_session, user.id)) == 1


async def test_bonus_can_be_switched_off(client, outbox, db_session, monkeypatch):
    monkeypatch.setattr(settings, "signup_bonus_credits", 0)
    await register(client, outbox)
    assert (await the_user(db_session)).credit_balance == 0


# --- charges and refunds --------------------------------------------------------


async def verified_user(db_session, balance_bonus=True) -> User:
    user = await create_user(db_session, email=f"{uuid.uuid4().hex[:8]}@example.com")
    if balance_bonus:
        await credits.mark_email_verified(db_session, user)
    return user


async def test_charge_and_refund_a_tryon(db_session):
    user = await verified_user(db_session)
    charge = await credits.charge_tryon(db_session, user.id, "t-1")
    assert charge.amount == -1 and charge.balance_after == 2 and user.credit_balance == 2

    refund = await credits.refund_tryon(db_session, user.id, "t-1")
    assert refund.amount == 1 and refund.balance_after == 3
    assert [t.kind for t in await ledger(db_session, user.id)] == [
        CreditKind.SIGNUP_BONUS,
        CreditKind.TRYON,
        CreditKind.REFUND,
    ]


async def test_charging_the_same_tryon_twice_charges_once(db_session):
    user = await verified_user(db_session)
    first = await credits.charge_tryon(db_session, user.id, "t-1")
    again = await credits.charge_tryon(db_session, user.id, "t-1")
    assert first.id == again.id and user.credit_balance == 2


async def test_cannot_go_below_zero(db_session):
    user = await verified_user(db_session)
    for n in range(3):
        await credits.charge_tryon(db_session, user.id, f"t-{n}")
    with pytest.raises(InsufficientCreditsError):
        await credits.charge_tryon(db_session, user.id, "t-4")
    await db_session.refresh(user)
    assert user.credit_balance == 0 and len(await ledger(db_session, user.id)) == 4  # bonus + 3


async def test_idempotency_key_belongs_to_one_user(db_session):
    a = await verified_user(db_session)
    b = await verified_user(db_session)
    await credits.charge_tryon(db_session, a.id, "shared")
    with pytest.raises(ValueError):
        await credits.charge_tryon(db_session, b.id, "shared")


async def test_zero_amount_is_refused(db_session):
    user = await verified_user(db_session)
    with pytest.raises(ValueError):
        await credits.apply(db_session, user.id, 0, CreditKind.ADJUSTMENT, "nothing")


async def test_simultaneous_charges_cannot_overspend(engine):
    """Two try-ons racing for the last credit, on separate connections that really commit:
    exactly one wins and the balance ends at zero, never -1."""
    async with AsyncSession(engine, expire_on_commit=False) as setup:
        user = await create_user(setup, email=f"race-{uuid.uuid4().hex[:8]}@example.com")
        await credits.apply(setup, user.id, 1, CreditKind.ADJUSTMENT, "one credit")
        await setup.commit()

    async def try_charge(tryon_id: str) -> bool:
        async with AsyncSession(engine) as session:
            try:
                await credits.charge_tryon(session, user.id, tryon_id)
                await session.commit()
                return True
            except InsufficientCreditsError:
                await session.rollback()
                return False

    try:
        results = await asyncio.gather(try_charge("race-a"), try_charge("race-b"))
        assert sorted(results) == [False, True]
        async with AsyncSession(engine) as check:
            balance = await check.scalar(select(User.credit_balance).where(User.id == user.id))
            charges = await check.scalar(
                select(func.count()).where(CreditTransaction.user_id == user.id, CreditTransaction.amount < 0)
            )
        assert balance == 0 and charges == 1
    finally:
        async with AsyncSession(engine) as cleanup:
            await cleanup.execute(delete(CreditTransaction).where(CreditTransaction.user_id == user.id))
            await cleanup.execute(delete(User).where(User.id == user.id))
            await cleanup.commit()


async def test_same_tryon_charged_twice_at_once_charges_once(engine):
    async with AsyncSession(engine, expire_on_commit=False) as setup:
        user = await create_user(setup, email=f"dup-{uuid.uuid4().hex[:8]}@example.com")
        await credits.apply(setup, user.id, 5, CreditKind.ADJUSTMENT, "five credits")
        await setup.commit()

    async def charge() -> uuid.UUID:
        async with AsyncSession(engine) as session:
            transaction = await credits.charge_tryon(session, user.id, "same-tryon")
            transaction_id = transaction.id
            await session.commit()
            return transaction_id

    try:
        first, second = await asyncio.gather(charge(), charge())
        assert first == second
        async with AsyncSession(engine) as check:
            assert await check.scalar(select(User.credit_balance).where(User.id == user.id)) == 4
    finally:
        async with AsyncSession(engine) as cleanup:
            await cleanup.execute(delete(CreditTransaction).where(CreditTransaction.user_id == user.id))
            await cleanup.execute(delete(User).where(User.id == user.id))
            await cleanup.commit()


# --- the API ----------------------------------------------------------------------


async def test_credits_api_needs_login(client):
    assert (await client.get("/api/credits")).status_code == 401
    assert (await client.get("/api/credits/transactions")).status_code == 401


async def test_balance_and_history(client, outbox, db_session):
    await register(client, outbox)
    user = await the_user(db_session)
    await credits.charge_tryon(db_session, user.id, "t-1")

    assert (await client.get("/api/credits")).json()["data"] == {"balance": 2}
    page = (await client.get("/api/credits/transactions")).json()["data"]
    assert [(t["kind"], t["amount"], t["balance_after"]) for t in page["items"]] == [
        ("tryon", -1, 2),
        ("signup_bonus", 3, 3),
    ]
    assert page["next_before"] is None
    assert "idempotency_key" not in page["items"][0]


async def test_history_pages_through_everything_once(client, outbox, db_session):
    await register(client, outbox)
    user = await the_user(db_session)
    for n in range(4):
        await credits.apply(db_session, user.id, 1, CreditKind.ADJUSTMENT, f"bonus {n}")

    seen, before = [], None
    while True:
        params = {"limit": 2} | ({"before": before} if before else {})
        page = (await client.get("/api/credits/transactions", params=params)).json()["data"]
        seen += [t["id"] for t in page["items"]]
        before = page["next_before"]
        if before is None:
            break
    assert len(seen) == len(set(seen)) == 5


async def test_cannot_page_with_someone_elses_transaction(client, outbox, db_session):
    other = await verified_user(db_session)
    [their_bonus] = await ledger(db_session, other.id)
    await register(client, outbox)
    page = (await client.get("/api/credits/transactions", params={"before": str(their_bonus.id)})).json()["data"]
    assert page == {"items": [], "next_before": None}
