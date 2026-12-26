"""Email + password accounts (step 2.2). Google sign-in and email verification come later."""

from datetime import datetime, timezone

from fastapi import APIRouter, Depends, Request, Response, status
from sqlalchemy.ext.asyncio import AsyncSession

from common import SuccessResponse
from common.auth_exceptions import (
    AccountDisabledException,
    EmailAlreadyRegisteredException,
    InvalidCredentialsException,
    TooManyRequestsException,
)
from core.auth import (
    SESSION_TTL,
    clear_session_cookie,
    client_ip,
    get_current_user,
    get_optional_user,
    get_session_token,
    set_session_cookie,
)
from db.models import User
from db.session import get_db
from models.auth import LoginRequest, SignupRequest
from models.user import UserRead
from repositories.sessions import create_session, revoke_all_sessions, revoke_session
from repositories.users import (
    EmailAlreadyRegisteredError,
    create_user,
    get_user_by_email,
    normalize_email,
)
from services.passwords import hash_password, needs_rehash, verify_password
from services.rate_limit import RateLimiter, get_rate_limiter

router = APIRouter()

# (limit, window in seconds)
SIGNUP_PER_IP = (10, 60 * 60)
LOGIN_PER_IP_AND_EMAIL = (10, 15 * 60)
LOGIN_PER_IP = (50, 15 * 60)


async def enforce(limiter: RateLimiter, key: str, rule: tuple[int, int]) -> None:
    retry_after = await limiter.hit(key, *rule)
    if retry_after is not None:
        raise TooManyRequestsException(retry_after)


async def start_session(db: AsyncSession, user: User, request: Request, response: Response) -> None:
    token, _ = await create_session(
        db,
        user,
        ttl=SESSION_TTL,
        user_agent=request.headers.get("user-agent"),
        ip_address=client_ip(request),
    )
    user.last_login_at = datetime.now(timezone.utc)
    await db.commit()
    set_session_cookie(response, token)


@router.post("/signup", response_model=SuccessResponse[UserRead], status_code=status.HTTP_201_CREATED)
async def signup(
    body: SignupRequest,
    request: Request,
    response: Response,
    db: AsyncSession = Depends(get_db),
    limiter: RateLimiter = Depends(get_rate_limiter),
):
    """Create an account and sign it in. Email verification is step 2.4."""
    await enforce(limiter, f"signup:ip:{client_ip(request)}", SIGNUP_PER_IP)
    try:
        user = await create_user(
            db, email=body.email, password_hash=hash_password(body.password), full_name=body.full_name
        )
    except EmailAlreadyRegisteredError:
        raise EmailAlreadyRegisteredException()
    await start_session(db, user, request, response)
    return SuccessResponse(data=UserRead.model_validate(user))


@router.post("/login", response_model=SuccessResponse[UserRead])
async def login(
    body: LoginRequest,
    request: Request,
    response: Response,
    db: AsyncSession = Depends(get_db),
    limiter: RateLimiter = Depends(get_rate_limiter),
):
    ip = client_ip(request)
    await enforce(limiter, f"login:ip:{ip}", LOGIN_PER_IP)
    await enforce(limiter, f"login:ip-email:{ip}:{normalize_email(body.email)}", LOGIN_PER_IP_AND_EMAIL)

    user = await get_user_by_email(db, body.email)
    # verify_password runs even for unknown emails, so timing doesn't reveal which emails exist.
    if not verify_password(user.password_hash if user else None, body.password) or user is None:
        raise InvalidCredentialsException()
    if not user.is_active:
        raise AccountDisabledException()

    if needs_rehash(user.password_hash):  # hashing parameters were raised since this hash was made
        user.password_hash = hash_password(body.password)
    await start_session(db, user, request, response)
    return SuccessResponse(data=UserRead.model_validate(user))


@router.post("/logout", status_code=status.HTTP_204_NO_CONTENT)
async def logout(request: Request, response: Response, db: AsyncSession = Depends(get_db)):
    """End this browser's session. Safe to call when already logged out."""
    token = get_session_token(request)
    if token:
        await revoke_session(db, token)
        await db.commit()
    clear_session_cookie(response)


@router.post("/logout-all", status_code=status.HTTP_204_NO_CONTENT)
async def logout_all(
    response: Response, user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)
):
    """End every session of the signed-in user, on all devices."""
    await revoke_all_sessions(db, user.id)
    await db.commit()
    clear_session_cookie(response)


@router.get("/me", response_model=SuccessResponse[UserRead])
async def me(user: User = Depends(get_current_user)):
    return SuccessResponse(data=UserRead.model_validate(user))


@router.get("/session", response_model=SuccessResponse[UserRead | None])
async def session(user: User | None = Depends(get_optional_user)):
    """Who is signed in, if anyone. Always 200 (data is null when signed out), so
    pages can check on load without logging a 401 for every visitor."""
    return SuccessResponse(data=UserRead.model_validate(user) if user else None)
