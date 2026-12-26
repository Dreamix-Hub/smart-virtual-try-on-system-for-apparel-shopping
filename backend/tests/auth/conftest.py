import pytest
from httpx import ASGITransport, AsyncClient

from db.session import get_db
from main import app
from services.rate_limit import MemoryRateLimiter, get_rate_limiter

# Reuse the database fixtures (migrated_db, engine, db_session).
from tests.db.conftest import db_session, engine, migrated_db  # noqa: F401


@pytest.fixture
def limiter():
    return MemoryRateLimiter()


@pytest.fixture
async def client(db_session, limiter):
    async def override_db():
        yield db_session

    app.dependency_overrides[get_db] = override_db
    app.dependency_overrides[get_rate_limiter] = lambda: limiter
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
        yield client
    app.dependency_overrides.clear()


@pytest.fixture
async def make_client(client):
    """Extra clients = extra browsers with their own cookie jars (same app overrides)."""
    clients: list[AsyncClient] = []

    def factory() -> AsyncClient:
        c = AsyncClient(transport=ASGITransport(app=app), base_url="http://test")
        clients.append(c)
        return c

    yield factory
    for c in clients:
        await c.aclose()


async def signup(client, email="ayesha@example.com", password="correct horse battery", **extra):
    return await client.post("/api/auth/signup", json={"email": email, "password": password, **extra})
