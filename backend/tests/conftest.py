"""Shared test setup.

Database tests need a disposable Postgres database:

    TEST_DATABASE_URL=postgresql+asyncpg://user:pass@localhost:5432/senexa_test uv run pytest

The schema in that database is dropped and recreated by the test run. Without
TEST_DATABASE_URL, tests marked `db` are skipped.
"""

import os

import pytest

TEST_DATABASE_URL = os.environ.get("TEST_DATABASE_URL")

# config.Settings requires these at import time. Tests never call Cloudinary,
# Redis or the ML service, so placeholder values are enough.
for key, value in {
    "CLOUD_NAME": "test",
    "API_KEY": "test",
    "API_SECRET": "test",
    "CLOUDINARY_URL": "cloudinary://test:test@test",
    "REDIS_URL": "redis://localhost:6379/15",
    "ML_SERVICE_URL": "http://localhost:9999",
}.items():
    os.environ.setdefault(key, value)
# Plain-http test client, and per-process rate limits (no Redis needed).
os.environ["SESSION_COOKIE_SECURE"] = "false"
os.environ["RATE_LIMIT_BACKEND"] = "memory"
os.environ["DATABASE_URL"] = TEST_DATABASE_URL or "postgresql+asyncpg://unused@localhost/unused"


def pytest_collection_modifyitems(config, items):
    if TEST_DATABASE_URL:
        return
    skip = pytest.mark.skip(reason="TEST_DATABASE_URL is not set")
    for item in items:
        if "db" in item.keywords:
            item.add_marker(skip)


def pytest_configure(config):
    config.addinivalue_line("markers", "db: needs a Postgres database (TEST_DATABASE_URL)")
