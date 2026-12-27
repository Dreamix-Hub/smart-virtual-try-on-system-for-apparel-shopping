"""Logs every developer API call made with a valid key (see services/api_usage.py)."""

import time

from fastapi import FastAPI, Request

from core.logging_config import logger
from services import api_usage

API_PREFIX = "/api/v1"


def install(app: FastAPI) -> None:
    @app.middleware("http")
    async def log_api_usage(request: Request, call_next):
        if not request.url.path.startswith(API_PREFIX + "/"):
            return await call_next(request)
        started = time.perf_counter()
        response = await call_next(request)
        key = getattr(request.state, "api_key", None)
        if key is not None:
            # The route template ("/tryons/{tryon_id}"); included routers report it without
            # their prefix, so put /api/v1 back. Fall back to the raw path.
            template = getattr(request.scope.get("route"), "path", None)
            path = request.url.path if template is None else template
            if not path.startswith(API_PREFIX):
                path = API_PREFIX + path
            try:
                factory = app.dependency_overrides.get(
                    api_usage.get_usage_session_scope, api_usage.get_usage_session_scope
                )
                await api_usage.record(
                    factory(),
                    key=key,
                    method=request.method,
                    path=path,
                    status_code=response.status_code,
                    duration_ms=round((time.perf_counter() - started) * 1000),
                )
            except Exception:  # the log must never break the call itself
                logger.exception("couldn't log an API request")
        return response
