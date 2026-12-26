import pytest
from httpx import ASGITransport, AsyncClient

from db.session import get_db
from main import app

pytestmark = pytest.mark.db


@pytest.fixture
async def client():
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
        yield client
    app.dependency_overrides.clear()


async def test_health_db_ok(client, db_session):
    async def override():
        yield db_session

    app.dependency_overrides[get_db] = override
    response = await client.get("/health/db")
    assert response.status_code == 200
    assert response.json() == {"message": "database ok"}


async def test_health_db_reports_503_when_database_is_down(client):
    class BrokenSession:
        async def execute(self, *args, **kwargs):
            raise ConnectionRefusedError("postgres is down")

    async def override():
        yield BrokenSession()

    app.dependency_overrides[get_db] = override
    response = await client.get("/health/db")
    assert response.status_code == 503
    assert response.json() == {"message": "database unavailable"}
