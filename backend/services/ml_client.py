"""Client for the ML service that renders try-ons. Overridden in tests."""

from functools import lru_cache
from typing import Protocol

import httpx

from config import settings
from db.models import GarmentCategory


class MLServiceError(Exception):
    """The ML service failed or answered with something unusable."""


class MLClient(Protocol):
    async def generate(self, person_url: str, garment_url: str, category: GarmentCategory) -> str:
        """Render the try-on and return the result image's URL."""
        ...


class HttpMLClient:
    async def generate(self, person_url: str, garment_url: str, category: GarmentCategory) -> str:
        try:
            async with httpx.AsyncClient(timeout=settings.tryon_ml_timeout_seconds) as client:
                response = await client.post(
                    f"{settings.ML_SERVICE_URL.rstrip('/')}/api/generate",
                    json={"self_url": person_url, "garment_url": garment_url, "category": category.value},
                )
        except httpx.HTTPError as exc:
            raise MLServiceError(f"request failed: {type(exc).__name__}: {exc}") from exc
        if response.status_code != 200:
            raise MLServiceError(f"HTTP {response.status_code}: {response.text[:500]}")
        try:
            result_url = response.json().get("result_url")
        except ValueError as exc:
            raise MLServiceError("response is not JSON") from exc
        if not isinstance(result_url, str) or not result_url.startswith("https://"):
            raise MLServiceError(f"unusable result_url: {result_url!r}")
        return result_url


@lru_cache
def get_ml_client() -> MLClient:
    return HttpMLClient()
