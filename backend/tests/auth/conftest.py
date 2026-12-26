import pytest
from httpx import ASGITransport, AsyncClient

from db.session import get_db
from main import app
from services.email import Email, get_email_sender
from services.rate_limit import MemoryRateLimiter, get_rate_limiter

# Reuse the database fixtures (migrated_db, engine, db_session).
from tests.db.conftest import db_session, engine, migrated_db  # noqa: F401


@pytest.fixture
def limiter():
    return MemoryRateLimiter()


class Outbox:
    """Captures emails instead of sending them."""

    def __init__(self) -> None:
        self.sent: list[Email] = []

    async def send(self, email: Email) -> None:
        self.sent.append(email)

    def last_token(self, path: str) -> str:
        """The token from the newest email linking to `path` (e.g. "/verify-email")."""
        for email in reversed(self.sent):
            marker = f"{path}?token="
            if marker in email.text:
                return email.text.split(marker, 1)[1].split()[0]
        raise AssertionError(f"no email with a {path} link")


@pytest.fixture
def outbox():
    return Outbox()


@pytest.fixture
async def client(db_session, limiter, outbox):
    async def override_db():
        yield db_session

    app.dependency_overrides[get_db] = override_db
    app.dependency_overrides[get_rate_limiter] = lambda: limiter
    app.dependency_overrides[get_email_sender] = lambda: outbox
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


async def register(client, outbox, email="ayesha@example.com", password="correct horse battery", **extra):
    """Sign up and open the verification link, as a real user would. Leaves `client`
    signed in. Returns the verify-email response."""
    response = await signup(client, email=email, password=password, **extra)
    assert response.status_code == 201, response.text
    token = outbox.last_token("/verify-email")
    verified = await client.post("/api/auth/verify-email", json={"token": token})
    assert verified.status_code == 200, verified.text
    return verified
