# Import every model here so Alembic autogenerate sees all tables.
from db.models.session import UserSession
from db.models.user import User

__all__ = ["User", "UserSession"]
