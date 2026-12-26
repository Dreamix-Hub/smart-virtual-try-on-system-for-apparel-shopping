import pytest
from sqlalchemy import inspect

from tests.db.conftest import alembic

pytestmark = pytest.mark.db


async def test_upgrade_creates_users_table(engine):
    async with engine.connect() as conn:
        tables = await conn.run_sync(lambda c: inspect(c).get_table_names())
    assert "users" in tables


def test_models_match_migrations(migrated_db):
    """Fails if a model changed without a matching migration."""
    result = alembic("check")
    assert "No new upgrade operations detected" in result.stdout + result.stderr


def test_downgrade_and_upgrade_round_trip(migrated_db):
    alembic("downgrade", "base")
    alembic("upgrade", "head")
