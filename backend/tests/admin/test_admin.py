"""Admin back office (phase F): who may use it, accounts, credit adjustments, failed try-ons."""

import uuid

from sqlalchemy import select

from db.models import AdminAction, CreditKind, CreditTransaction, User
from tests.admin.conftest import make_admin
from tests.auth.conftest import register
from tests.tryons.conftest import MLServiceError, image_bytes


async def user_id(db_session, email):
    return (await db_session.execute(select(User.id).where(User.email == email))).scalar_one()


async def start_tryon(client):
    return await client.post(
        "/api/tryons",
        files={
            "person_image": ("me.png", image_bytes(), "image/png"),
            "garment_image": ("g.png", image_bytes(), "image/png"),
        },
        data={"category": "kurta"},
    )


# ------------------------------------------------------------------ access


async def test_only_admins_get_in(api, outbox, make_client, customer):
    signed_out = make_client()
    for path in ("/api/admin/stats", "/api/admin/users", "/api/admin/tryons"):
        assert (await signed_out.get(path)).status_code == 401
        response = await customer.get(path)
        assert response.status_code == 403 and response.json()["error"]["code"] == "NOT_ADMIN"


async def test_the_session_says_who_is_an_admin(admin, customer):
    assert (await admin.get("/api/auth/session")).json()["data"]["role"] == "admin"
    assert (await customer.get("/api/auth/session")).json()["data"]["role"] == "user"


async def test_a_disabled_admin_is_locked_out(admin, outbox, make_client, db_session):
    other_admin = make_client()
    await register(other_admin, outbox, email="farah@example.com")
    await make_admin(db_session, "farah@example.com")
    me = await user_id(db_session, "admin@example.com")
    assert (await other_admin.patch(f"/api/admin/users/{me}", json={"is_active": False})).status_code == 200
    assert (await admin.get("/api/admin/stats")).status_code == 401


# ------------------------------------------------------------------ overview


async def test_stats_count_accounts_tryons_and_credits(admin, customer, ml):
    await start_tryon(customer)  # done
    ml.error = MLServiceError("down")
    await start_tryon(customer)  # failed, refunded

    data = (await admin.get("/api/admin/stats")).json()["data"]
    assert data["users"] == {"total": 2, "verified": 2, "new_7d": 2, "disabled": 0, "admins": 1}
    assert data["tryons"] == {"last_24h": 2, "last_7d": 2, "done_7d": 1, "failed_7d": 1, "api_7d": 0}
    assert data["credits_spent_7d"] == 1
    assert len(data["daily_tryons"]) == 14
    assert data["daily_tryons"][-1] | {"date": None} == {"date": None, "tryons": 2, "done": 1, "failed": 1}


# ------------------------------------------------------------------ accounts


async def test_users_list_searches_and_filters(admin, customer, outbox, make_client):
    unverified = make_client()
    await unverified.post(
        "/api/auth/signup", json={"email": "zara@example.com", "password": "correct horse battery"}
    )
    page = (await admin.get("/api/admin/users")).json()["data"]
    assert page["total"] == 3
    # All three accounts share one test transaction (and so one created_at): compare as a set.
    assert {u["email"] for u in page["items"]} == {"zara@example.com", "sana@example.com", "admin@example.com"}
    assert "password_hash" not in page["items"][0]

    assert [u["email"] for u in (await admin.get("/api/admin/users?q=SANA")).json()["data"]["items"]] == [
        "sana@example.com"
    ]
    assert [u["email"] for u in (await admin.get("/api/admin/users?status=unverified")).json()["data"]["items"]] == [
        "zara@example.com"
    ]
    assert [u["email"] for u in (await admin.get("/api/admin/users?role=admin")).json()["data"]["items"]] == [
        "admin@example.com"
    ]
    two = (await admin.get("/api/admin/users?limit=2&offset=2")).json()["data"]
    assert two["total"] == 3 and len(two["items"]) == 1
    assert two["items"][0]["email"] not in {u["email"] for u in (await admin.get("/api/admin/users?limit=2")).json()["data"]["items"]}


async def test_user_detail(admin, customer, db_session, ml):
    await start_tryon(customer)
    sana = await user_id(db_session, "sana@example.com")
    data = (await admin.get(f"/api/admin/users/{sana}")).json()["data"]
    assert data["user"]["email"] == "sana@example.com" and data["user"]["credit_balance"] == 2
    assert data["tryons_total"] == 1 and data["tryons_done"] == 1
    assert [t["kind"] for t in data["transactions"]] == ["tryon", "signup_bonus"]
    assert (await admin.get(f"/api/admin/users/{uuid.uuid4()}")).json()["error"]["code"] == "USER_NOT_FOUND"


async def test_disabling_signs_out_and_stops_api_keys(admin, customer, db_session):
    key = (await customer.post("/api/keys", json={"name": "Shop"})).json()["data"]["key"]
    sana = await user_id(db_session, "sana@example.com")

    response = await admin.patch(f"/api/admin/users/{sana}", json={"is_active": False})
    assert response.status_code == 200 and response.json()["data"]["is_active"] is False
    assert (await customer.get("/api/auth/session")).json()["data"] is None
    from tests.api_keys.test_v1_tryons import Server

    assert (await Server(key).get("/api/v1/account")).status_code == 401

    await admin.patch(f"/api/admin/users/{sana}", json={"is_active": True})
    assert (await Server(key).get("/api/v1/account")).status_code == 200  # keys survive; sessions don't
    actions = [a.action for a in await db_session.scalars(select(AdminAction).order_by(AdminAction.created_at))]
    assert actions == ["account.disable", "account.enable"]


async def test_roles_can_change_but_not_your_own(admin, customer, db_session):
    sana = await user_id(db_session, "sana@example.com")
    assert (await admin.patch(f"/api/admin/users/{sana}", json={"role": "admin"})).json()["data"]["role"] == "admin"
    assert (await customer.get("/api/admin/stats")).status_code == 200
    action = (await db_session.scalars(select(AdminAction))).one()
    assert action.action == "role.change" and action.details == {"from": "user", "to": "admin"}

    me = await user_id(db_session, "admin@example.com")
    for change in ({"role": "user"}, {"is_active": False}):
        response = await admin.patch(f"/api/admin/users/{me}", json=change)
        assert response.status_code == 409 and response.json()["error"]["code"] == "CANNOT_CHANGE_SELF"


# ------------------------------------------------------------------ credits


async def test_adding_credits_shows_in_the_users_history(admin, customer, db_session):
    sana = await user_id(db_session, "sana@example.com")
    body = {"amount": 10, "reason": "Sorry about the outage on Friday", "request_id": str(uuid.uuid4())}
    response = await admin.post(f"/api/admin/users/{sana}/credits", json=body)
    assert response.status_code == 200, response.text
    assert response.json()["data"]["balance"] == 13

    history = (await customer.get("/api/credits/transactions")).json()["data"]["items"]
    assert history[0]["kind"] == "adjustment" and history[0]["amount"] == 10
    assert history[0]["description"] == "Sorry about the outage on Friday"
    action = (await db_session.scalars(select(AdminAction))).one()
    assert action.action == "credits.adjust" and action.details["amount"] == 10


async def test_a_repeated_request_applies_once(admin, customer, db_session):
    sana = await user_id(db_session, "sana@example.com")
    body = {"amount": 5, "reason": "Goodwill", "request_id": str(uuid.uuid4())}
    first = await admin.post(f"/api/admin/users/{sana}/credits", json=body)
    second = await admin.post(f"/api/admin/users/{sana}/credits", json=body)
    assert first.json()["data"] == second.json()["data"]
    adjustments = await db_session.scalars(
        select(CreditTransaction).where(CreditTransaction.kind == CreditKind.ADJUSTMENT)
    )
    assert len(list(adjustments)) == 1
    assert len(list(await db_session.scalars(select(AdminAction)))) == 1


async def test_removing_credits_stops_at_zero(admin, customer, db_session):
    sana = await user_id(db_session, "sana@example.com")
    too_many = {"amount": -4, "reason": "Duplicate bonus", "request_id": str(uuid.uuid4())}
    response = await admin.post(f"/api/admin/users/{sana}/credits", json=too_many)
    assert response.status_code == 409 and response.json()["error"]["code"] == "BALANCE_TOO_LOW"
    ok = {"amount": -3, "reason": "Duplicate bonus", "request_id": str(uuid.uuid4())}
    assert (await admin.post(f"/api/admin/users/{sana}/credits", json=ok)).json()["data"]["balance"] == 0


async def test_adjustments_are_checked(admin, customer, db_session):
    sana = await user_id(db_session, "sana@example.com")
    for bad in (
        {"amount": 0, "reason": "Nothing", "request_id": str(uuid.uuid4())},
        {"amount": 1001, "reason": "Too much", "request_id": str(uuid.uuid4())},
        {"amount": 5, "reason": "  ", "request_id": str(uuid.uuid4())},
        {"amount": 5, "reason": "No id"},
    ):
        response = await admin.post(f"/api/admin/users/{sana}/credits", json=bad)
        assert response.status_code == 422 and response.json()["error"]["code"] == "VALIDATION_ERROR", bad
    other = {"amount": 5, "reason": "Nobody", "request_id": str(uuid.uuid4())}
    assert (await admin.post(f"/api/admin/users/{uuid.uuid4()}/credits", json=other)).status_code == 404


async def test_customers_cannot_adjust_credits(admin, customer, db_session):
    sana = await user_id(db_session, "sana@example.com")
    body = {"amount": 100, "reason": "Free money", "request_id": str(uuid.uuid4())}
    assert (await customer.post(f"/api/admin/users/{sana}/credits", json=body)).status_code == 403
    assert (await customer.get("/api/credits")).json()["data"]["balance"] == 3


# ------------------------------------------------------------------ failed try-ons


async def test_failed_tryons_show_the_cause_and_the_refund(admin, customer, ml):
    await start_tryon(customer)  # done: not listed
    ml.error = MLServiceError("connection refused by 127.0.0.1:8001")
    await start_tryon(customer)

    page = (await admin.get("/api/admin/tryons")).json()["data"]
    assert page["total"] == 1
    row = page["items"][0]
    assert row["status"] == "failed" and row["user_email"] == "sana@example.com"
    assert row["refunded"] is True and "connection refused" in row["failure_detail"]
    assert row["error_message"].startswith("We couldn't create this try-on")

    everything = (await admin.get("/api/admin/tryons?status=done")).json()["data"]
    assert everything["total"] == 1 and everything["items"][0]["status"] == "done"
