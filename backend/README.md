# SENEXA backend

FastAPI service for try-on jobs, and (from phase B) accounts, credits and API keys.

## Setup

```bash
uv sync                       # installs runtime + dev dependencies into .venv
cp .env.example .env          # then fill in the values
docker compose up -d db       # local Postgres 16 on port 5433 (or use your own)
uv run alembic upgrade head   # create / update the database schema
uv run fastapi dev main.py    # http://localhost:8000, docs at /docs
```

Health checks: `GET /health` (process up) and `GET /health/db` (Postgres reachable, 503 if not).

## Database

- SQLAlchemy 2 (async, asyncpg) with Alembic migrations in `migrations/`.
- `db/base.py`: declarative `Base` with a constraint naming convention, and `TimestampMixin`.
- `db/session.py`: the engine and the `get_db` FastAPI dependency (one session per request).
- `db/models/`: ORM models. Import new models in `db/models/__init__.py` so Alembic sees them.
- `repositories/`: data-access functions (e.g. `repositories/users.py`).

### Tables

| Table   | Purpose |
|---------|---------|
| `users` | One account for the website and the developer API. Email is stored lower-case and unique. `password_hash` is empty for Google-only accounts; `email_verified_at` is empty until verified. |

### Changing the schema

```bash
# 1. edit or add a model in db/models/
uv run alembic revision --autogenerate -m "describe the change"
# 2. read the generated file in migrations/versions/ and fix anything autogenerate missed
uv run alembic upgrade head
```

`uv run alembic downgrade -1` undoes the last migration.

## Tests

Database tests run against a real, disposable Postgres database. Its schema is dropped and rebuilt by every run:

```bash
TEST_DATABASE_URL=postgresql+asyncpg://senexa:senexa@localhost:5433/senexa_test uv run pytest
```

Without `TEST_DATABASE_URL` the database tests are skipped. The test suite also checks that the models and migrations agree (`alembic check`).
