# Reuse the auth fixtures (client, db_session, outbox, limiter ...) and the try-on fakes.
import pytest
from sqlalchemy import update

from db.models import User, UserRole
from tests.auth.conftest import client, db_session, engine, limiter, make_client, migrated_db, outbox, register  # noqa: F401
from tests.tryons.conftest import api, ml, storage  # noqa: F401


async def make_admin(db_session, email: str) -> None:
    await db_session.execute(update(User).where(User.email == email).values(role=UserRole.ADMIN))
    await db_session.flush()


@pytest.fixture
async def admin(api, outbox, db_session):
    """The test client, signed in as an admin (admin@example.com)."""
    await register(api, outbox, email="admin@example.com")
    await make_admin(db_session, "admin@example.com")
    return api


@pytest.fixture
async def customer(make_client, outbox):
    """Another browser, signed in as a normal verified user (sana@example.com)."""
    other = make_client()
    await register(other, outbox, email="sana@example.com")
    return other
