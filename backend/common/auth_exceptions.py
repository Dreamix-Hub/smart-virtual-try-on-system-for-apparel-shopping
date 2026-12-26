from fastapi import status

from core.base_exception import AppException


class EmailAlreadyRegisteredException(AppException):
    def __init__(self) -> None:
        super().__init__(
            msg="An account with this email already exists. Try logging in instead.",
            code="EMAIL_ALREADY_REGISTERED",
            status_code=status.HTTP_409_CONFLICT,
        )


class InvalidCredentialsException(AppException):
    def __init__(self) -> None:
        super().__init__(
            msg="Email or password is incorrect.",
            code="INVALID_CREDENTIALS",
            status_code=status.HTTP_401_UNAUTHORIZED,
        )


class AccountDisabledException(AppException):
    def __init__(self) -> None:
        super().__init__(
            msg="This account has been disabled. Contact support for help.",
            code="ACCOUNT_DISABLED",
            status_code=status.HTTP_403_FORBIDDEN,
        )


class NotAuthenticatedException(AppException):
    def __init__(self) -> None:
        super().__init__(
            msg="Please log in to continue.",
            code="NOT_AUTHENTICATED",
            status_code=status.HTTP_401_UNAUTHORIZED,
        )


class TooManyRequestsException(AppException):
    def __init__(self, retry_after: int) -> None:
        super().__init__(
            msg="Too many attempts. Please wait a few minutes and try again.",
            code="TOO_MANY_REQUESTS",
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            headers={"Retry-After": str(retry_after)},
        )


class InvalidTokenException(AppException):
    def __init__(self) -> None:
        super().__init__(
            msg="This link is invalid or has expired. Request a new one.",
            code="INVALID_TOKEN",
            status_code=status.HTTP_400_BAD_REQUEST,
        )


class EmailNotVerifiedException(AppException):
    def __init__(self) -> None:
        super().__init__(
            msg="Confirm your email to log in. Open the link we sent you, or request a new one.",
            code="EMAIL_NOT_VERIFIED",
            status_code=status.HTTP_403_FORBIDDEN,
        )


class WrongPasswordException(AppException):
    """Re-authentication failed (e.g. current password when changing it). Not a 401: the
    session itself is still fine."""

    def __init__(self) -> None:
        super().__init__(
            msg="Your current password is incorrect.",
            code="WRONG_PASSWORD",
            status_code=status.HTTP_400_BAD_REQUEST,
        )


class NoPasswordException(AppException):
    def __init__(self) -> None:
        super().__init__(
            msg="This account has no password yet (it signs in with Google). Use \"Forgot password\" to add one.",
            code="NO_PASSWORD",
            status_code=status.HTTP_400_BAD_REQUEST,
        )
