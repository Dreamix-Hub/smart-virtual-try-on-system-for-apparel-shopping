"""Email + password accounts, email verification and password reset. Google sign-in is in
routers/google_auth.py."""

from datetime import datetime, timedelta, timezone

from fastapi import APIRouter, BackgroundTasks, Depends, Request, Response, status
from sqlalchemy.ext.asyncio import AsyncSession

from common import SuccessResponse
from common.auth_exceptions import (
    AccountDisabledException,
    EmailAlreadyRegisteredException,
    EmailNotVerifiedException,
    NoPasswordException,
    WrongPasswordException,
    InvalidCredentialsException,
    InvalidTokenException,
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
from db.models import EmailTokenPurpose, User
from db.session import get_db
from models.auth import (
    ChangePasswordRequest,
    UpdateProfileRequest,
    ForgotPasswordRequest,
    LoginRequest,
    ResetPasswordRequest,
    SignupRequest,
    TokenRequest,
)
from models.user import UserRead
from repositories.email_tokens import invalidate_tokens, issue_token, redeem_token
from repositories.sessions import create_session, revoke_all_sessions, revoke_other_sessions, revoke_session
from repositories.users import (
    EmailAlreadyRegisteredError,
    create_user,
    get_user_by_email,
    get_user_by_id,
    normalize_email,
)
from services.email import (
    EmailSender,
    get_email_sender,
    password_reset_email,
    send_safely,
    verification_email,
)
from services.google_oauth import is_configured as google_is_configured
from services.passwords import hash_password, needs_rehash, verify_password
from services.rate_limit import RateLimiter, get_rate_limiter

router = APIRouter()

# (limit, window in seconds)
SIGNUP_PER_IP = (10, 60 * 60)
LOGIN_PER_IP_AND_EMAIL = (10, 15 * 60)
LOGIN_PER_IP = (50, 15 * 60)
VERIFY_RESEND_PER_EMAIL = (3, 60 * 60)
VERIFY_RESEND_PER_IP = (10, 60 * 60)
FORGOT_PER_IP = (10, 60 * 60)
FORGOT_PER_EMAIL = (3, 60 * 60)
CHANGE_PASSWORD_PER_USER = (10, 15 * 60)

VERIFY_TOKEN_TTL = timedelta(hours=24)
RESET_TOKEN_TTL = timedelta(minutes=60)


async def enforce(limiter: RateLimiter, key: str, rule: tuple[int, int]) -> None:
    retry_after = await limiter.hit(key, *rule)
    if retry_after is not None:
        raise TooManyRequestsException(retry_after)


async def queue_verification_email(
    db: AsyncSession, user: User, background: BackgroundTasks, sender: EmailSender
) -> None:
    token = await issue_token(db, user.id, EmailTokenPurpose.VERIFY_EMAIL, VERIFY_TOKEN_TTL)
    hours = int(VERIFY_TOKEN_TTL.total_seconds() // 3600)
    background.add_task(send_safely, sender, verification_email(user.email, token, hours))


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
    background: BackgroundTasks,
    db: AsyncSession = Depends(get_db),
    limiter: RateLimiter = Depends(get_rate_limiter),
    sender: EmailSender = Depends(get_email_sender),
):
    """Create an account and email a verification link. Does not sign in: the account
    can't be used until the email is confirmed (opening the link signs the user in)."""
    await enforce(limiter, f"signup:ip:{client_ip(request)}", SIGNUP_PER_IP)
    try:
        user = await create_user(
            db, email=body.email, password_hash=hash_password(body.password), full_name=body.full_name
        )
    except EmailAlreadyRegisteredError:
        raise EmailAlreadyRegisteredException()
    await queue_verification_email(db, user, background, sender)
    await db.commit()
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
    if not user.is_email_verified:
        raise EmailNotVerifiedException()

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


@router.patch("/me", response_model=SuccessResponse[UserRead])
async def update_me(
    body: UpdateProfileRequest, user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)
):
    """Edit the signed-in user's profile (just the name for now)."""
    if "full_name" in body.model_fields_set:
        user.full_name = body.full_name
    await db.commit()
    return SuccessResponse(data=UserRead.model_validate(user))


@router.post("/change-password", status_code=status.HTTP_204_NO_CONTENT)
async def change_password(
    body: ChangePasswordRequest,
    request: Request,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
    limiter: RateLimiter = Depends(get_rate_limiter),
):
    """Change the password (current one required). Signs out every other device; this one
    stays signed in. Google-only accounts add a password through "forgot password"."""
    await enforce(limiter, f"change-password:user:{user.id}", CHANGE_PASSWORD_PER_USER)
    if user.password_hash is None:
        raise NoPasswordException()
    if not verify_password(user.password_hash, body.current_password):
        raise WrongPasswordException()
    user.password_hash = hash_password(body.new_password)
    await revoke_other_sessions(db, user.id, keep_token=get_session_token(request))
    await invalidate_tokens(db, user.id, EmailTokenPurpose.RESET_PASSWORD)
    await db.commit()


@router.get("/providers", response_model=SuccessResponse[dict[str, bool]])
async def providers():
    """Which sign-in methods are switched on, so the website shows only those buttons."""
    return SuccessResponse(data={"password": True, "google": google_is_configured()})


@router.get("/session", response_model=SuccessResponse[UserRead | None])
async def session(user: User | None = Depends(get_optional_user)):
    """Who is signed in, if anyone. Always 200 (data is null when signed out), so
    pages can check on load without logging a 401 for every visitor."""
    return SuccessResponse(data=UserRead.model_validate(user) if user else None)


# --- email verification -----------------------------------------------------


@router.post("/verify-email/resend", response_model=SuccessResponse[None], status_code=status.HTTP_202_ACCEPTED)
async def resend_verification_email(
    body: ForgotPasswordRequest,
    request: Request,
    background: BackgroundTasks,
    db: AsyncSession = Depends(get_db),
    limiter: RateLimiter = Depends(get_rate_limiter),
    sender: EmailSender = Depends(get_email_sender),
):
    """Email a fresh verification link (earlier links stop working). Needs no session,
    since unverified accounts can't sign in. Always 202, so it doesn't reveal which
    emails are registered or verified."""
    email = normalize_email(body.email)
    await enforce(limiter, f"verify-resend:ip:{client_ip(request)}", VERIFY_RESEND_PER_IP)
    await enforce(limiter, f"verify-resend:email:{email}", VERIFY_RESEND_PER_EMAIL)

    user = await get_user_by_email(db, email)
    if user is not None and user.is_active and not user.is_email_verified:
        await queue_verification_email(db, user, background, sender)
        await db.commit()
    return SuccessResponse(data=None)


@router.post("/verify-email", response_model=SuccessResponse[UserRead])
async def verify_email(
    body: TokenRequest, request: Request, response: Response, db: AsyncSession = Depends(get_db)
):
    """Redeem a verification link and sign the user in on this browser (opening the
    link proves they own the inbox). Works on any device."""
    user_id = await redeem_token(db, body.token, EmailTokenPurpose.VERIFY_EMAIL)
    user = await get_user_by_id(db, user_id) if user_id else None
    if user is None:
        raise InvalidTokenException()
    if user.email_verified_at is None:
        user.email_verified_at = datetime.now(timezone.utc)
    if not user.is_active:
        await db.commit()
        raise AccountDisabledException()
    await start_session(db, user, request, response)
    return SuccessResponse(data=UserRead.model_validate(user))


# --- password reset ---------------------------------------------------------


@router.post("/forgot-password", response_model=SuccessResponse[None], status_code=status.HTTP_202_ACCEPTED)
async def forgot_password(
    body: ForgotPasswordRequest,
    request: Request,
    background: BackgroundTasks,
    db: AsyncSession = Depends(get_db),
    limiter: RateLimiter = Depends(get_rate_limiter),
    sender: EmailSender = Depends(get_email_sender),
):
    """Email a reset link if the account exists. The response is the same either way,
    so this can't be used to find out which emails are registered."""
    email = normalize_email(body.email)
    await enforce(limiter, f"forgot:ip:{client_ip(request)}", FORGOT_PER_IP)
    await enforce(limiter, f"forgot:email:{email}", FORGOT_PER_EMAIL)

    user = await get_user_by_email(db, email)
    if user is not None and user.is_active:
        token = await issue_token(db, user.id, EmailTokenPurpose.RESET_PASSWORD, RESET_TOKEN_TTL)
        await db.commit()
        minutes = int(RESET_TOKEN_TTL.total_seconds() // 60)
        background.add_task(send_safely, sender, password_reset_email(user.email, token, minutes))
    return SuccessResponse(data=None)


@router.post("/reset-password", status_code=status.HTTP_204_NO_CONTENT)
async def reset_password(body: ResetPasswordRequest, response: Response, db: AsyncSession = Depends(get_db)):
    """Set a new password from a reset link. Signs out every existing session."""
    user_id = await redeem_token(db, body.token, EmailTokenPurpose.RESET_PASSWORD)
    user = await get_user_by_id(db, user_id) if user_id else None
    if user is None:
        raise InvalidTokenException()

    user.password_hash = hash_password(body.password)
    if user.email_verified_at is None:  # opening the link proves they own the inbox
        user.email_verified_at = datetime.now(timezone.utc)
    await invalidate_tokens(db, user.id, EmailTokenPurpose.RESET_PASSWORD)
    await revoke_all_sessions(db, user.id)
    await db.commit()
    clear_session_cookie(response)
