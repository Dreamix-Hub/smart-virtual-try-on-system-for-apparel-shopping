# SENEXA backend

FastAPI service for SENEXA: accounts, credits and try-ons (API keys come in phase E).

## Setup

```bash
uv sync                       # installs runtime + dev dependencies into .venv
cp .env.example .env          # then fill in the values
docker compose up -d db       # local Postgres 16 on port 5433 (or use your own)
uv run alembic upgrade head   # create / update the database schema
uv run fastapi dev main.py    # http://localhost:8000, docs at /docs
```

Health checks: `GET /health` (process up) and `GET /health/db` (Postgres reachable, 503 if not).

## Responses

Every answer is JSON: `{"status": true, "data": ...}` on success, and `{"status": false, "error": {"code", "message"}}` on any error, FastAPI's own included (`core/exceptions.py`): a missing or bad field is 422 `VALIDATION_ERROR` naming the field, an unknown address 404 `NOT_FOUND`, a wrong method 405 `METHOD_NOT_ALLOWED`, an unexpected failure 500 `INTERNAL_SERVER_ERROR`. The public API docs for developers are at `/developers` on the website (`web/src/app/(marketing)/developers/page.tsx`): keep them in step with `routers/v1.py`.

## Auth (email + password)

Cookie sessions: signing up or logging in sets an httpOnly, `SameSite=Lax` cookie (`senexa_session`, 30 days) holding a random token. The browser frontend should call the API through a same-site proxy (Next.js rewrites) so the cookie is first-party.

| Endpoint | What it does |
|----------|--------------|
| `POST /api/auth/signup` | `{email, password, full_name?}` → 201 with the user and a verification email; not signed in. 409 `EMAIL_ALREADY_REGISTERED`. |
| `POST /api/auth/login` | `{email, password}` → 200 with the user, signed in. 401 `INVALID_CREDENTIALS` (same for unknown email and wrong password), 403 `ACCOUNT_DISABLED`. 403 `EMAIL_NOT_VERIFIED` until the email is confirmed. |
| `POST /api/auth/logout` | Ends this session (204). Safe to call when logged out. |
| `POST /api/auth/logout-all` | Ends every session of the user (204). |
| `GET /api/auth/me` | The signed-in user, or 401 `NOT_AUTHENTICATED`. |
| `POST /api/auth/verify-email/resend` | `{email}` → always 202; emails a new link only to an unverified account (earlier links stop working). No login needed. 3/hour per email, 10/hour per IP. |
| `POST /api/auth/verify-email` | `{token}` → marks the email verified and signs in on this browser. 400 `INVALID_TOKEN`. |
| `POST /api/auth/forgot-password` | `{email}` → always 202; emails a reset link only if the account exists. 3/hour per email, 10/hour per IP. |
| `POST /api/auth/reset-password` | `{token, password}` → sets the password, marks the email verified, signs out every session (204). |
| `PATCH /api/auth/me` | `{full_name}` → updated user. |
| `POST /api/auth/change-password` | `{current_password, new_password}` → 204; signs out every other device. 400 `WRONG_PASSWORD`, 400 `NO_PASSWORD` (Google-only account: use forgot-password to add one). 10 per 15 min. |
| `GET /api/credits` | `{balance}` for the signed-in user. |
| `GET /api/credits/transactions?limit=20&before=<id>` | Credit history, newest first: `{items, next_before}`. |
| `GET /api/auth/providers` | `{password, google}`: which sign-in buttons the website shows. |
| `GET /api/auth/google/start?next=/path` | Redirects to Google's account chooser (browser navigation, not fetch). |
| `GET /api/auth/google/callback` | Google redirects back here; signs in and redirects to `FRONTEND_URL` + `next`, or to `/login?error=<code>`. |
| `GET /api/auth/session` | The signed-in user, or `data: null`; always 200. For pages that check on load. |

- **Only verified accounts can use SENEXA.** Sign-up creates the account and emails a link but does not sign in; log-in answers 403 `EMAIL_NOT_VERIFIED` until the link is opened; opening it signs the user in. Sessions of unverified accounts are ignored, so every route behind `get_current_user` gets a verified, active user.
- Sign-up emails a verification link (valid 24 hours). Reset links are valid 60 minutes. Links are single-use, only the newest one works, and only a SHA-256 of each token is stored (`email_tokens` table).
- Google sign-in: authorization-code flow with PKCE, a one-time `state` and `nonce` held in a 10-minute cookie scoped to `/api/auth/google`. The ID token comes straight from Google's token endpoint over HTTPS (signature check not needed for this flow; issuer, audience, expiry and nonce are checked). Accounts are matched by Google id (`users.google_sub`), then by email; Google must report the email verified. Linking to an email that was signed up but never confirmed drops that account's password, so a squatter can't keep access. Google-only accounts have no password; "forgot password" adds one.
- Credits (1 credit = 1 try-on): only `services/credits.py` changes a balance, with one atomic `UPDATE … WHERE credit_balance + amount >= 0` plus a ledger row, so simultaneous try-ons can't overspend. Idempotency keys make retries safe (`tryon:<id>`, `signup-bonus:<user id>`). Every account gets `SIGNUP_BONUS_CREDITS` (default 3) once, when its email becomes verified (confirm link, Google, or reset link); the migration gave them to accounts verified earlier.
- Email: `EMAIL_BACKEND=console` prints messages, links included, to the backend log, so local development needs no mail account. `EMAIL_BACKEND=smtp` sends through any SMTP provider (see `.env.example`); for Brevo use `smtp-relay.brevo.com:587`, the SMTP login shown under SMTP & API → SMTP (it ends in `@smtp-brevo.com`), an SMTP key (`xsmtpsib-…`) as the password, and a sender address verified in Brevo as `EMAIL_FROM`. Links point at `FRONTEND_URL`.
- Passwords: Argon2id, 8–128 characters, no composition rules. Old hashes are upgraded on login.
- Rate limits (429 `TOO_MANY_REQUESTS` with `Retry-After`): signup 10/hour per IP; login 10 per 15 min per IP + email, 50 per 15 min per IP. Uses Redis (`RATE_LIMIT_BACKEND=redis`); `memory` is for local dev only.
- Protect a route with `user: User = Depends(get_current_user)` from `core/auth.py`.
- Behind a reverse proxy, run uvicorn with `--proxy-headers --forwarded-allow-ips=<proxy ip>` so rate limits see the real client IP.

## Try-ons

Signed-in, verified users only. Each try-on costs 1 credit, taken when it starts and refunded automatically if it fails.

| Endpoint | What it does |
|----------|--------------|
| `POST /api/tryons` | Multipart: `person_image` plus either `garment_id` (a catalogue garment) or `garment_image` with its `category` (`kurta`, `shalwar_kameez`, `waistcoat`); images JPEG/PNG/WebP up to 5 MB each. 422 `GARMENT_REQUIRED` for both or neither, 404 `CATALOG_GARMENT_NOT_FOUND` → 202 with the try-on, `status: "pending"`. 402 `INSUFFICIENT_CREDITS`, 400 `INVALID_FILE_FORMAT` / `FILE_SIZE_IS_TOO_LARGE`, 429 `TRYONS_IN_PROGRESS` (more than `TRYON_MAX_ACTIVE_PER_USER`, default 2, still running) or `TOO_MANY_REQUESTS` (30/hour). |
| `GET /api/tryons/{id}` | Poll this every 2–3 s until `status` is `done` (`result_url` set) or `failed` (`error_message` says the credit was refunded). Someone else's try-on is 404. |
| `GET /api/tryons?limit=20&before=<id>` | The user's try-ons, newest first: `{items, next_before}`. |
| `GET /api/catalog?category=` | Public. Active catalogue garments in display order: `id, slug, name, description, category, image_url`. |
| `GET /api/catalog/{slug}/image` | The garment's picture (from `catalog_images/`, cached a day). |
| `GET /api/keys` | Signed in. Your active API keys, newest first: `id, name, start, created_at, last_used_at` (never the key). |
| `POST /api/keys` | Signed in. `{name}` → 201 with the full `key` (`snx_live_…`), shown only this once. Up to 10 active keys (409 `TOO_MANY_API_KEYS`); 20 creations an hour. |
| `PATCH /api/keys/{id}` | Signed in. Rename: `{name}`. |
| `DELETE /api/keys/{id}` | Signed in. Revoke: 204, the key stops working at once. 404 `API_KEY_NOT_FOUND`. |
| `GET /api/keys/usage?days=&key_id=` | Signed in. Your API use for the last `days` days (1–90, default 30, today included), one entry per day in `USAGE_TIMEZONE`: `{date, requests, errors, tryons, credits}`, plus `totals`, per-key `keys: [{id, name, start, revoked, requests, tryons}]` and `timezone`. `key_id` narrows the days and totals to one key. |
| `GET /api/keys/usage/requests?limit=&key_id=` | Signed in. Your latest API calls, newest first (default 20, up to 100): `{id, key_name, method, path, status_code, duration_ms, created_at}`. `path` is the route (`/api/v1/tryons/{tryon_id}`), never ids or query strings. |
| `GET /api/v1/account` | **API key**, as `Authorization: Bearer <key>` or `X-API-Key`. Checks the key: `{credit_balance, key_name}`. The session cookie does not work here. 401 `INVALID_API_KEY`. Every `/api/v1` call counts against the key's limit (`API_REQUESTS_PER_MINUTE`, default 120): 429 `RATE_LIMITED` with `Retry-After`. |
| `GET /api/v1/catalog?category=` | API key. Catalogue garments: `id, name, description, category, image_url` (absolute). Pass `id` as `garment_id`. |
| `POST /api/v1/tryons` | API key. Same multipart as `POST /api/tryons` (`person_image` + `garment_id`, or `garment_image` + `category`); 1 credit from the key's account, refunded on failure. 202 with `{id, status, category, garment_id, result_url, error, created_at, completed_at}`. Up to `API_TRYONS_PER_HOUR` per key (300) and `API_MAX_ACTIVE_TRYONS` running at once (5). |
| `GET /api/v1/tryons/{id}` | API key. Poll until `status` is `done` (`result_url`) or `failed` (`error`). Other accounts' try-ons are 404. |
| `GET /api/v1/tryons?limit=&before=` | API key. The account's try-ons (website and API), newest first, paged with `next_before`. |

- API usage (`core/api_usage_middleware.py`, `services/api_usage.py`): every `/api/v1` call made with a valid key, including refused and rate-limited ones, is logged in `api_requests` (key, method, route, status, time taken) after the answer is ready, in its own transaction, so logging never slows or breaks the call. Calls without a valid key aren't logged. Logs are kept `API_USAGE_RETENTION_DAYS` (90). Try-on and credit counts come from the `tryons` table (`api_key_id`), so they match billing.
| `DELETE /api/tryons/{id}` | Deletes a finished try-on and, in the background, its three images from Cloudinary (204). Credits are untouched: the ledger keeps its entries. 409 `TRYON_IN_PROGRESS` while it is still being created; 404 if it isn't yours. |

- Flow (`services/tryons.py`): the request checks the images (and fixes phone rotation, converts to RGB, resizes to 768×1024 JPEG) before any credit is taken, then creates the try-on and charges the credit in one transaction. A background task uploads both images to Cloudinary, calls the ML service (`POST {ML_SERVICE_URL}/api/generate` → `{result_url}`), and records `done` or `failed`. Any failure, including a bug, refunds the credit.
- Status only moves forward (`pending → processing → done | failed`), enforced in SQL, so a late result can't revive a try-on that already failed and a credit is refunded at most once.
- If the server restarts mid-job, the try-on is marked failed and refunded once it has been unfinished for `TRYON_TIMEOUT_MINUTES` (default 10). This runs whenever the user starts or views try-ons.
- `error_message` is safe to show to the user; the technical cause is logged and kept in `tryons.failure_detail`.
- Storage and the ML service sit behind small interfaces (`services/image_storage.py`, `services/ml_client.py`) that tests replace with fakes.

## Admin

Admins see every account in the dashboard (`/dashboard/admin`): overview numbers, accounts, credit changes and failed try-ons. Make the first admin from the command line, inside `backend/` (the account must exist and have a verified email):

```bash
uv run python -m scripts.make_admin you@example.com
uv run python -m scripts.make_admin you@example.com --revoke   # back to a normal user
```

After that, admins can make other admins from an account's page. Every route below needs a signed-in admin: 401 signed out, 403 `NOT_ADMIN` for everyone else.

| Endpoint | What it does |
|----------|--------------|
| `GET /api/admin/stats` | Accounts (total, verified, new this week, disabled, admins), try-ons (24 h, 7 days, done, failed, via the API), credits spent in 7 days, active API keys, try-ons per day for 14 days, and the 10 latest admin actions. |
| `GET /api/admin/users?q=&status=&role=&limit=&offset=` | Accounts, newest first, with `tryon_count`, and `total`. `q` searches email and name (or an exact id); `status` is `active`, `unverified` or `disabled`; `role` is `user` or `admin`. |
| `GET /api/admin/users/{id}` | One account: its numbers, the latest 20 credit changes and 10 try-ons (with `failure_detail`), and admin actions on it. 404 `USER_NOT_FOUND`. |
| `PATCH /api/admin/users/{id}` | `{is_active}` disables (signs it out everywhere and stops its API keys) or enables the account; `{role}` makes it `admin` or `user`. 409 `CANNOT_CHANGE_SELF` on your own account. |
| `POST /api/admin/users/{id}/credits` | `{amount, reason, request_id}`: add (positive) or remove (negative) up to 1000 credits, as an `adjustment` in the ledger. `reason` is shown to the account holder. The same `request_id` applies once. 409 `BALANCE_TOO_LOW` if removing more than the balance. |
| `GET /api/admin/tryons?status=&limit=&offset=` | Try-ons of every account, newest first, `failed` by default: owner's email, API key, the technical `failure_detail`, and whether the credit was `refunded`. |

Every change an admin makes is written to `admin_actions` (who, what, to whom, when), in the same transaction as the change.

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
| `email_tokens` | Single-use links for email verification and password reset: SHA-256 of the token, purpose, expiry, used time. |
| `users.google_sub` | Google's account id for users who signed in with Google (unique). |
| `credit_transactions` | Append-only credit ledger: amount (+/−), balance after, kind (signup_bonus, purchase, tryon, refund, adjustment), idempotency key. `users.credit_balance` is the running total (never below 0). |
| `tryons` | One row per try-on: user, status, category, person/garment/result image URLs, user-facing error and technical failure detail, created and completed times, and `api_key_id` when it was started through the developer API (null from the website). |
| `catalog_garments` | Garments to try on without a photo: slug, name, description, category, picture file in `catalog_images/`, the Cloudinary copy made on first use (`uploaded_image_url`), active flag, sort order. Seeded with three placeholders. `tryons.catalog_garment_id` links a try-on to it; deleting such a try-on keeps the shared picture. |
| `api_keys` | Developer API keys: owner, name, `start` (first characters, to tell keys apart), SHA-256 of the key (the key itself is never stored), created, last used (updated at most once a minute), revoked. Revoked keys stay, for usage history. |
| `sessions` | Signed-in browsers. Stores only a SHA-256 of the cookie token, with expiry, user agent and IP. Deleting a row logs that browser out. |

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
