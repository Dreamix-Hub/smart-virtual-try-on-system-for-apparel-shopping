from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from starlette.exceptions import HTTPException as StarletteHTTPException

from core.base_exception import AppException

from common.responses import (
    ErrorResponse,
    ErrorDetail,
)

HTTP_ERROR_CODES = {404: "NOT_FOUND", 405: "METHOD_NOT_ALLOWED"}


def validation_message(exc: RequestValidationError) -> str:
    """The first problem, readable: "person_image: Field required"."""
    errors = exc.errors()
    if not errors:
        return "The request is not valid."
    first = errors[0]
    field = ".".join(str(part) for part in first.get("loc", ()) if part not in ("body", "query", "path", "header"))
    message = first.get("msg", "Invalid value")
    return f"{field}: {message}" if field else message


def error_json(status_code: int, code: str, message: str, headers=None) -> JSONResponse:
    response = ErrorResponse(error=ErrorDetail(code=code, message=message))
    return JSONResponse(status_code=status_code, content=response.model_dump(), headers=headers)


def register_exception_handlers(app: FastAPI):
    """Every error, including FastAPI's own (bad input, unknown address), answers with the
    same envelope: {"status": false, "error": {"code", "message"}}. API clients rely on it."""

    @app.exception_handler(RequestValidationError)
    async def validation_exception_handler(request: Request, exc: RequestValidationError):
        return error_json(422, "VALIDATION_ERROR", validation_message(exc))

    @app.exception_handler(StarletteHTTPException)
    async def http_exception_handler(request: Request, exc: StarletteHTTPException):
        message = exc.detail if isinstance(exc.detail, str) else "Request failed."
        code = HTTP_ERROR_CODES.get(exc.status_code, "HTTP_ERROR")
        return error_json(exc.status_code, code, message, getattr(exc, "headers", None))

 
    @app.exception_handler(AppException)
    async def app_exception_handler(
        request: Request,
        exc: AppException,
):
        response = ErrorResponse(
        error=ErrorDetail(
            code=exc.code,
            message=exc.message,
        )
    )
        return JSONResponse(
            status_code=exc.status_code,
            content=response.model_dump(),
            headers=exc.headers,
    )
        
    @app.exception_handler(Exception)
    async def unexpected_exception_handler(
        request: Request,
        exc: Exception,
    ):
        response = ErrorResponse(
            error=ErrorDetail(
                code="INTERNAL_SERVER_ERROR",
                message="Something went wrong.",
            )
        )
        return JSONResponse(
            status_code=500,
            content=response.model_dump(),
        )