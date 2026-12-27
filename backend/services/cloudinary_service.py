import re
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


# https://res.cloudinary.com/<cloud>/image/upload/v1712345678/tryon/person/abc123.jpg
_URL = re.compile(r"^https://res\.cloudinary\.com/(?P<cloud>[^/]+)/image/upload/(?:v\d+/)?(?P<public_id>.+)\.\w+$")


def public_id_from_url(url: str) -> str | None:
    """The public id of an image in our Cloudinary account, or None for any other URL."""
    match = _URL.match(url)
    if not match or match["cloud"] != settings.CLOUD_NAME:
        return None
    return match["public_id"]


def image_delete_sync(url: str) -> None:
    """Delete an image from our Cloudinary account (blocking). Other URLs are ignored."""
    public_id = public_id_from_url(url)
    if public_id is None:
        return
    cloudinary.uploader.destroy(public_id, resource_type="image", invalidate=True, timeout=UPLOAD_TIMEOUT_SECONDS)
