from fastapi import status

from core.base_exception import AppException


class InvalidApiKeyException(AppException):
    def __init__(self) -> None:
        super().__init__(
            msg="Missing or invalid API key. Send it as 'Authorization: Bearer <key>'.",
            code="INVALID_API_KEY",
            status_code=status.HTTP_401_UNAUTHORIZED,
        )


class TooManyApiKeysException(AppException):
    def __init__(self, limit: int) -> None:
        super().__init__(
            msg=f"You can have up to {limit} API keys. Revoke one you no longer use first.",
            code="TOO_MANY_API_KEYS",
            status_code=status.HTTP_409_CONFLICT,
        )


class ApiKeyNotFoundException(AppException):
    def __init__(self) -> None:
        super().__init__(
            msg="That API key doesn't exist or has already been revoked.",
            code="API_KEY_NOT_FOUND",
            status_code=status.HTTP_404_NOT_FOUND,
        )


class ApiRateLimitedException(AppException):
    def __init__(self, per_minute: int, retry_after: int) -> None:
        super().__init__(
            msg=f"Too many requests: this key may make {per_minute} a minute. Wait {retry_after} seconds.",
            code="RATE_LIMITED",
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            headers={"Retry-After": str(retry_after)},
        )
