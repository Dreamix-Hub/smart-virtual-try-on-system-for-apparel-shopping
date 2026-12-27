from contextlib import asynccontextmanager
from io import BytesIO

import pytest
from PIL import Image

from main import app
from routers.tryons import get_session_scope
from services.image_storage import get_image_storage
from services.ml_client import MLServiceError, get_ml_client

# Reuse the auth fixtures (client, db_session, outbox, limiter ...).
from tests.auth.conftest import client, db_session, engine, limiter, make_client, migrated_db, outbox  # noqa: F401


def image_bytes(size=(600, 900), mode="RGB", fmt="PNG") -> bytes:
    out = BytesIO()
    Image.new(mode, size, "white" if mode == "RGB" else None).save(out, format=fmt)
    return out.getvalue()


class FakeStorage:
    def __init__(self) -> None:
        self.uploads: list[tuple[str, bytes]] = []
        self.deleted: list[str] = []
        self.fail = False

    async def upload(self, data: bytes, folder: str) -> str:
        if self.fail:
            raise RuntimeError("cloudinary is down")
        self.uploads.append((folder, data))
        return f"https://img.test/{folder}/{len(self.uploads)}.jpg"

    async def delete(self, url: str) -> None:
        self.deleted.append(url)


class FakeML:
    def __init__(self) -> None:
        self.calls: list[tuple[str, str, str]] = []
        self.error: Exception | None = None

    async def generate(self, person_url, garment_url, category):
        self.calls.append((person_url, garment_url, category.value))
        if self.error is not None:
            raise self.error
        return "https://img.test/result.jpg"


@pytest.fixture
def storage():
    return FakeStorage()


@pytest.fixture
def ml():
    return FakeML()


@pytest.fixture
async def api(client, db_session, storage, ml):
    """The test client, with the background job using fakes and the test transaction.
    httpx's ASGI transport waits for background tasks, so a POST returns after the job."""

    @asynccontextmanager
    async def scope():
        yield db_session

    app.dependency_overrides[get_image_storage] = lambda: storage
    app.dependency_overrides[get_ml_client] = lambda: ml
    app.dependency_overrides[get_session_scope] = lambda: scope
    return client


__all__ = ["MLServiceError", "image_bytes"]
