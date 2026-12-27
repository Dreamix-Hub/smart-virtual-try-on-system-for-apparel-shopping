from io import BytesIO

from fastapi import UploadFile
from PIL import Image, ImageOps, UnidentifiedImageError

from common.image_exception import InvalidImageFileFormatException, LargeImageFileSizeException
from config import settings

TARGET_SIZE = (768, 1024)  # what the try-on model expects (width, height)


async def read_upload(file: UploadFile) -> bytes:
    """Read an upload, refusing anything over the size limit without reading all of it."""
    limit = settings.max_image_upload_size_bytes
    content = await file.read(limit + 1)
    if len(content) > limit:
        raise LargeImageFileSizeException()
    return content


def prepare_image(content: bytes) -> bytes:
    """Decode, apply the phone's rotation (EXIF), convert to RGB, resize to 768x1024 and
    re-encode as JPEG. Raises InvalidImageFileFormatException for anything that isn't a
    readable image (including decompression bombs)."""
    try:
        with Image.open(BytesIO(content)) as img:
            img.load()
            img = ImageOps.exif_transpose(img)
            if img.mode in ("RGBA", "LA", "P"):
                # Transparent areas (e.g. ghost-mannequin product shots) become white, not black.
                rgba = img.convert("RGBA")
                img = Image.new("RGB", rgba.size, "white")
                img.paste(rgba, mask=rgba.getchannel("A"))
            else:
                img = img.convert("RGB")
            resized = img.resize(TARGET_SIZE, Image.Resampling.LANCZOS)
    except (UnidentifiedImageError, Image.DecompressionBombError, OSError, ValueError):
        raise InvalidImageFileFormatException()
    output = BytesIO()
    resized.save(output, format="JPEG", quality=92)
    return output.getvalue()
