import subprocess
import sys
from pathlib import Path

import pytest
from sqlalchemy import pool
from sqlalchemy.ext.asyncio import AsyncSession, create_async_engine

from tests.conftest import TEST_DATABASE_URL

BACKEND_DIR = Path(__file__).resolve().parents[2]


def alembic(*args: str) -> subprocess.CompletedProcess:
    return subprocess.run(
        [sys.executable, "-m", "alembic", "-x", f"db_url={TEST_DATABASE_URL}", *args],
        cwd=BACKEND_DIR,
        capture_output=True,
        text=True,
        check=True,
    )


@pytest.fixture(scope="session")
def migrated_db():
    """Fresh schema for the run, built by the real migrations (not create_all)."""
    alembic("downgrade", "base")
    alembic("upgrade", "head")
    yield


@pytest.fixture(scope="session")
async def engine(migrated_db):
    engine = create_async_engine(TEST_DATABASE_URL, poolclass=pool.NullPool)
    yield engine
    await engine.dispose()


@pytest.fixture
async def db_session(engine):
    """A session inside a transaction that is rolled back after each test."""
    async with engine.connect() as connection:
        transaction = await connection.begin()
        session = AsyncSession(
            bind=connection, expire_on_commit=False, join_transaction_mode="create_savepoint"
        )
        try:
            yield session
        finally:
            await session.close()
            await transaction.rollback()
