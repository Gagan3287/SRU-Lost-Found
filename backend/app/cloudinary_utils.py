import logging
import os
import re
from typing import Optional
from urllib.parse import urlparse

import cloudinary
import cloudinary.uploader
from dotenv import load_dotenv

load_dotenv()

logger = logging.getLogger(__name__)

cloudinary.config(
    cloud_name=os.getenv("CLOUDINARY_CLOUD_NAME"),
    api_key=os.getenv("CLOUDINARY_API_KEY"),
    api_secret=os.getenv("CLOUDINARY_API_SECRET"),
    secure=True,
)


def upload_image(file_bytes: bytes, public_id: str) -> Optional[str]:
    """Upload image bytes to Cloudinary and return the optimised URL."""
    try:
        result = cloudinary.uploader.upload(
            file_bytes,
            public_id=public_id,
            folder="sru-lostandfound",
            transformation=[
                {"width": 800, "height": 800, "crop": "limit", "quality": "auto", "fetch_format": "auto"}
            ],
            overwrite=True,
        )
        return result.get("secure_url")
    except Exception as exc:
        logger.warning("[Cloudinary] Upload failed: %s", exc)
        return None


def _extract_public_id(image_url: str) -> Optional[str]:
    """Extract Cloudinary public_id (including folder) from a secure_url."""
    try:
        path = urlparse(image_url).path
        # Expected pattern: /<cloud>/image/upload/[transformations/][v12345/]folder/public_id.ext
        match = re.search(r"/upload/(?:v\d+/)?(.+?)(?:\.[^./?#]+)?$", path)
        if not match:
            return None
        public_id = match.group(1)
        # If transformation segments precede the folder, strip down to sru-lostandfound/...
        if "sru-lostandfound/" in public_id:
            public_id = public_id[public_id.index("sru-lostandfound/"):]
        return public_id
    except Exception:
        return None


def delete_image(image_url: Optional[str]) -> bool:
    """Best-effort delete of a Cloudinary asset. Never raises."""
    if not image_url:
        return False
    try:
        public_id = _extract_public_id(image_url)
        if not public_id:
            logger.warning("[Cloudinary] Could not extract public_id from URL: %s", image_url)
            return False
        cloudinary.uploader.destroy(public_id, invalidate=True)
        return True
    except Exception as exc:
        logger.warning("[Cloudinary] Delete failed for %s: %s", image_url, exc)
        return False
