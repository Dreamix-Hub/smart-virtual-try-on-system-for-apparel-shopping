"""Where try-on images are stored (Cloudinary). Overridden in tests."""

from functools import lru_cache
from typing import Protocol

from starlette.concurrency import run_in_threadpool


class ImageStorage(Protocol):
    async def upload(self, data: bytes, folder: str) -> str:
        """Store the image and return its HTTPS URL."""
        ...


class CloudinaryStorage:
    async def upload(self, data: bytes, folder: str) -> str:
        from services.cloudinary_service import image_upload_sync

        # The Cloudinary SDK is blocking; keep it off the event loop.
        return await run_in_threadpool(image_upload_sync, data, folder)


@lru_cache
def get_image_storage() -> ImageStorage:
    return CloudinaryStorage()
