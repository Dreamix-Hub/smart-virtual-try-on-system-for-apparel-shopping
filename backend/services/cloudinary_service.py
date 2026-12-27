from io import BytesIO

import cloudinary
import cloudinary.uploader

from config import settings

cloudinary.config(
    cloud_name=settings.CLOUD_NAME,
    api_key=settings.API_KEY.get_secret_value(),
    api_secret=settings.API_SECRET.get_secret_value(),
    secure=True,
)

UPLOAD_TIMEOUT_SECONDS = 60


def image_upload_sync(file_bytes: bytes, folder: str) -> str:
    """Upload image bytes to Cloudinary and return the secure URL (blocking call)."""
    result = cloudinary.uploader.upload(
        file=BytesIO(file_bytes), folder=folder, resource_type="image", timeout=UPLOAD_TIMEOUT_SECONDS
    )
    return result["secure_url"]
