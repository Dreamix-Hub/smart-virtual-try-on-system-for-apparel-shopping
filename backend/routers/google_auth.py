"""Sign in with Google (step 2.5).

The browser reaches these routes through the website's /api proxy, so the cookies set here
belong to the website's origin, like the session cookie. Both routes answer with redirects
back to the website: on failure to /login?error=<code>, which the log-in page explains.
"""

import logging
import secrets
from datetime import datetime, timezone
from urllib.parse import quote, urlencode

from fastapi import APIRouter, Depends, Request
from fastapi.responses import RedirectResponse
from sqlalchemy.ext.asyncio import AsyncSession

from config import settings
from core.auth import client_ip
from db.models import User
from db.session import get_db
from repositories.sessions import revoke_all_sessions
from repositories.users import (
    EmailAlreadyRegisteredError,
    create_user,
    get_user_by_email,
    get_user_by_google_sub,
)
from routers.auth import start_session
from services.credits import mark_email_verified
from services.google_oauth import (
    AuthRequest,
    GoogleAuthError,
    GoogleIdentity,
    GoogleOAuth,
    get_google_oauth,
    is_configured,
)
from services.rate_limit import RateLimiter, get_rate_limiter

logger = logging.getLogger(__name__)
router = APIRouter()

FLOW_COOKIE = "senexa_google_flow"
FLOW_COOKIE_PATH = "/api/auth/google"
FLOW_TTL_SECONDS = 10 * 60
GOOGLE_START_PER_IP = (30, 10 * 60)


def safe_next_path(value: str | None) -> str:
    """Same rule as the website: only paths on this site ("//x" and "/\\x" are other sites)."""
    if not value or not value.startswith("/") or value.startswith("//") or value.startswith("/\\"):
        return "/"
    return value


def to_frontend(path: str) -> str:
    return f"{settings.frontend_url.rstrip('/')}{path}"


def login_error(code: str, next_path: str = "/") -> RedirectResponse:
    query = {"error": code}
    if next_path != "/":
        query["next"] = next_path
    response = RedirectResponse(to_frontend(f"/login?{urlencode(query, quote_via=quote)}"), status_code=303)
    clear_flow_cookie(response)
    return response


def clear_flow_cookie(response: RedirectResponse) -> None:
    response.delete_cookie(
        FLOW_COOKIE, path=FLOW_COOKIE_PATH, httponly=True, secure=settings.session_cookie_secure, samesite="lax"
    )


@router.get("/google/start")
async def google_start(
    request: Request,
    next: str | None = None,
    google: GoogleOAuth = Depends(get_google_oauth),
    limiter: RateLimiter = Depends(get_rate_limiter),
):
    """Send the browser to Google's account chooser."""
    next_path = safe_next_path(next)
    if not is_configured():
        return login_error("google_unavailable", next_path)
    if await limiter.hit(f"google-start:ip:{client_ip(request)}", *GOOGLE_START_PER_IP) is not None:
        return login_error("rate_limited", next_path)

    flow = AuthRequest.new(next_path)
    response = RedirectResponse(google.authorize_url(flow), status_code=303)
    response.set_cookie(
        FLOW_COOKIE,
        flow.encode(),
        max_age=FLOW_TTL_SECONDS,
        path=FLOW_COOKIE_PATH,
        httponly=True,
        secure=settings.session_cookie_secure,
        # Lax still sends it on the top-level redirect back from Google.
        samesite="lax",
    )
    return response


@router.get("/google/callback")
async def google_callback(
    request: Request,
    code: str | None = None,
    state: str | None = None,
    error: str | None = None,
    db: AsyncSession = Depends(get_db),
    google: GoogleOAuth = Depends(get_google_oauth),
):
    """Google sends the browser back here. Sign in (creating or linking the account)."""
    flow = AuthRequest.decode(request.cookies.get(FLOW_COOKIE))
    next_path = flow.next_path if flow else "/"
    if error:  # e.g. access_denied when the user backs out of Google's screen
        return login_error("google_cancelled", next_path)
    # The state must match the cookie set by /start in this same browser (stops login CSRF).
    if flow is None or not code or not state or not secrets.compare_digest(state, flow.state):
        return login_error("google_failed", next_path)
    if not is_configured():
        return login_error("google_unavailable", next_path)

    try:
        identity = await google.identify(code, flow)
    except GoogleAuthError as exc:
        logger.warning("Google sign-in failed: %s", exc)
        return login_error("google_failed", next_path)
    if not identity.email_verified:
        return login_error("google_unverified", next_path)

    user, problem = await resolve_user(db, identity)
    if problem:
        return login_error(problem, next_path)
    assert user is not None
    if not user.is_active:
        await db.commit()
        return login_error("account_disabled", next_path)

    response = RedirectResponse(to_frontend(safe_next_path(next_path)), status_code=303)
    await start_session(db, user, request, response)
    clear_flow_cookie(response)
    return response


async def resolve_user(db: AsyncSession, identity: GoogleIdentity) -> tuple[User | None, str | None]:
    """Find the account for this Google identity, linking or creating one as needed.
    Returns (user, None) or (None, error code)."""
    user = await get_user_by_google_sub(db, identity.sub)
    if user is not None:
        return user, None

    now = datetime.now(timezone.utc)
    user = await get_user_by_email(db, identity.email)
    if user is not None:
        if user.google_sub is not None:  # the email belongs to a different Google account
            return None, "google_conflict"
        if not user.is_email_verified:
            # Someone signed up with this email but never proved they own it. Google just
            # proved this person does, so they get the account, and the unproven password
            # (which could be a squatter's) stops working.
            user.password_hash = None
            await revoke_all_sessions(db, user.id)
        await mark_email_verified(db, user)
        user.google_sub = identity.sub
        if not user.full_name and identity.name:
            user.full_name = identity.name
        return user, None

    try:
        user = await create_user(
            db, email=identity.email, full_name=identity.name, google_sub=identity.sub, email_verified_at=now
        )
    except EmailAlreadyRegisteredError:  # a sign-up with this email landed at the same moment
        return None, "google_failed"
    await mark_email_verified(db, user)  # the free credits
    return user, None
