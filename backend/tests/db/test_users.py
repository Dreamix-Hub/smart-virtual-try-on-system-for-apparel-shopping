import pytest
from sqlalchemy import text
from sqlalchemy.exc import IntegrityError

from models.user import UserRead
from repositories.users import (
    EmailAlreadyRegisteredError,
    create_user,
    get_user_by_email,
    get_user_by_id,
)

pytestmark = pytest.mark.db


async def test_create_user_normalizes_email_and_sets_defaults(db_session):
    user = await create_user(db_session, email="  Ali.Khan@Example.COM ", password_hash="hash", full_name="Ali Khan")

    assert user.email == "ali.khan@example.com"
    assert user.is_active is True
    assert user.is_email_verified is False
    assert user.created_at is not None and user.created_at.tzinfo is not None
    assert user.updated_at is not None


async def test_email_is_unique_regardless_of_case(db_session):
    await create_user(db_session, email="sara@example.com")
    with pytest.raises(EmailAlreadyRegisteredError):
        await create_user(db_session, email="SARA@example.com")


async def test_google_only_account_has_no_password(db_session):
    user = await create_user(db_session, email="google-user@example.com")
    assert user.password_hash is None


async def test_lookup_by_email_ignores_case_and_by_id(db_session):
    user = await create_user(db_session, email="bilal@example.com")

    assert (await get_user_by_email(db_session, " Bilal@Example.com")).id == user.id
    assert (await get_user_by_id(db_session, user.id)).email == "bilal@example.com"
    assert await get_user_by_email(db_session, "nobody@example.com") is None


async def test_database_rejects_mixed_case_email(db_session):
    """The CHECK constraint guards uniqueness even if code skips normalize_email."""
    with pytest.raises(IntegrityError, match="ck_users_email_lowercase"):
        await db_session.execute(text("INSERT INTO users (id, email) VALUES (gen_random_uuid(), 'Mixed@Example.com')"))


async def test_public_schema_hides_password_hash(db_session):
    user = await create_user(db_session, email="hina@example.com", password_hash="secret-hash")
    data = UserRead.model_validate(user).model_dump()

    assert "password_hash" not in data
    assert data["email"] == "hina@example.com"
    assert data["is_email_verified"] is False
