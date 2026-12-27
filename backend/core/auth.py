"""Auth dependencies and cookie helpers shared by routers."""

from datetime import timedelta

from fastapi import Depends, Request, Response
from sqlalchemy.ext.asyncio import AsyncSession

from common.admin_exceptions import NotAdminException
from common.auth_exceptions import NotAuthenticatedException
from config import settings
from db.models import User
from db.session import get_db
from repositories.sessions import get_active_session

SESSION_TTL = timedelta(days=settings.session_ttl_days)


def set_session_cookie(response: Response, token: str) -> None:
    response.set_cookie(
        key=settings.session_cookie_name,
        value=token,
        max_age=int(SESSION_TTL.total_seconds()),
        httponly=True,  # not readable from JavaScript
        secure=settings.session_cookie_secure,
        samesite="lax",  # not sent on cross-site POSTs (CSRF protection)
        domain=settings.session_cookie_domain,
        path="/",
    )


def clear_session_cookie(response: Response) -> None:
    response.delete_cookie(
        key=settings.session_cookie_name,
        httponly=True,
        secure=settings.session_cookie_secure,
        samesite="lax",
        domain=settings.session_cookie_domain,
        path="/",
    )


def get_session_token(request: Request) -> str | None:
    return request.cookies.get(settings.session_cookie_name) or None


async def get_optional_user(request: Request, db: AsyncSession = Depends(get_db)) -> User | None:
    """The signed-in user, or None. Only active accounts with a verified email count:
    a session belonging to an unverified account (e.g. one created before verification
    was required) is ignored."""
    token = get_session_token(request)
    if not token:
        return None
    user_session = await get_active_session(db, token)
    user = user_session.user if user_session else None
    if user is None or not user.is_active or not user.is_email_verified:
        return None
    return user


async def get_current_user(user: User | None = Depends(get_optional_user)) -> User:
    """Dependency for protected routes: the signed-in, active, verified user, or 401."""
    if user is None:
        raise NotAuthenticatedException()
    return user


async def get_admin_user(user: User = Depends(get_current_user)) -> User:
    """Dependency for admin routes: a signed-in admin, or 401 (signed out) / 403 (not an admin)."""
    if not user.is_admin:
        raise NotAdminException()
    return user


def client_ip(request: Request) -> str | None:
    # Behind a proxy, run uvicorn with --proxy-headers --forwarded-allow-ips=<proxy>
    # so request.client reflects X-Forwarded-For.
    return request.client.host if request.client else None
