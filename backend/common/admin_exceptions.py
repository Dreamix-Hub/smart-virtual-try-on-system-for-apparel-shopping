from fastapi import status

from core.base_exception import AppException


class NotAdminException(AppException):
    def __init__(self) -> None:
        super().__init__(
            msg="This page is for SENEXA admins only.",
            code="NOT_ADMIN",
            status_code=status.HTTP_403_FORBIDDEN,
        )


class UserNotFoundException(AppException):
    def __init__(self) -> None:
        super().__init__(msg="No account with that id.", code="USER_NOT_FOUND", status_code=status.HTTP_404_NOT_FOUND)


class CannotChangeSelfException(AppException):
    def __init__(self) -> None:
        super().__init__(
            msg="You can't disable your own account or change your own role. Ask another admin.",
            code="CANNOT_CHANGE_SELF",
            status_code=status.HTTP_409_CONFLICT,
        )


class BalanceTooLowException(AppException):
    def __init__(self, balance: int) -> None:
        super().__init__(
            msg=f"This account has only {balance} credits, so you can remove at most {balance}.",
            code="BALANCE_TOO_LOW",
            status_code=status.HTTP_409_CONFLICT,
        )
