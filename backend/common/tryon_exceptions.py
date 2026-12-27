from fastapi import status

from core.base_exception import AppException


class InsufficientCreditsException(AppException):
    def __init__(self) -> None:
        super().__init__(
            msg="You're out of credits. Buy a credit pack to keep trying on.",
            code="INSUFFICIENT_CREDITS",
            status_code=status.HTTP_402_PAYMENT_REQUIRED,
        )


class TooManyActiveTryOnsException(AppException):
    def __init__(self, limit: int) -> None:
        super().__init__(
            msg=f"You already have {limit} try-ons in progress. Wait for one to finish.",
            code="TRYONS_IN_PROGRESS",
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
        )


class TryOnNotFoundException(AppException):
    def __init__(self) -> None:
        super().__init__(msg="Try-on not found.", code="TRYON_NOT_FOUND", status_code=status.HTTP_404_NOT_FOUND)


class TryOnInProgressException(AppException):
    def __init__(self) -> None:
        super().__init__(
            msg="This try-on is still being created. You can delete it once it's finished.",
            code="TRYON_IN_PROGRESS",
            status_code=status.HTTP_409_CONFLICT,
        )


class CatalogGarmentNotFoundException(AppException):
    def __init__(self) -> None:
        super().__init__(
            msg="That garment isn't in the catalogue any more. Choose another one.",
            code="CATALOG_GARMENT_NOT_FOUND",
            status_code=status.HTTP_404_NOT_FOUND,
        )


class GarmentChoiceException(AppException):
    def __init__(self, msg: str) -> None:
        super().__init__(msg=msg, code="GARMENT_REQUIRED", status_code=422)
