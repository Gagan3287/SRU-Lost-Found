import logging
import math
import re
import secrets
import uuid
from datetime import date, datetime, timedelta, timezone
from typing import Optional

from fastapi import APIRouter, Depends, File, Form, HTTPException, Query, UploadFile
from sqlalchemy import func, or_
from sqlalchemy.orm import Session

from app.database import get_db
from app.models import Item, ItemStatus, ItemType, ReturnedItem, StatsCounter
from app.schemas import ItemRead, ItemReadWithToken, PaginatedItems, ResolveRequest
from app.cloudinary_utils import delete_image, upload_image

logger = logging.getLogger(__name__)
router = APIRouter(prefix="/items", tags=["items"])

IST = timezone(timedelta(hours=5, minutes=30))
MAX_IMAGE_BYTES = 5 * 1024 * 1024  # 5 MB
ALLOWED_IMAGE_TYPES = {
    "image/jpeg",
    "image/jpg",
    "image/png",
    "image/webp",
    "image/heic",
    "image/heif",
}
ALLOWED_IMAGE_EXTENSIONS = {".jpg", ".jpeg", ".png", ".webp", ".heic", ".heif"}


def _parse_uuid(value: str) -> Optional[str]:
    try:
        return str(uuid.UUID(value))
    except (ValueError, AttributeError, TypeError):
        return None


def _escape_like(term: str) -> str:
    return term.replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_")


def _validate_contact(raw: str) -> str:
    cleaned = raw.strip()
    if not re.fullmatch(r"\d{10}", cleaned):
        raise HTTPException(400, "contact_number must be exactly 10 digits")
    return cleaned


def _increment_reunited_counter(db: Session) -> None:
    """Increment the permanent stats_counter row (id=1) inside the caller's transaction."""
    counter = db.query(StatsCounter).filter(StatsCounter.id == 1).first()
    if counter is None:
        # Seed from existing returned_items so legacy deployments keep their baseline
        baseline = db.query(func.count(ReturnedItem.id)).scalar() or 0
        counter = StatsCounter(id=1, total_reunited=int(baseline) + 1)
        db.add(counter)
    else:
        counter.total_reunited = (counter.total_reunited or 0) + 1


# ─── Create Item ─────────────────────────────────────────────────────────────

@router.post("", response_model=ItemReadWithToken, status_code=201)
async def create_item(
    type: str = Form(...),
    category: str = Form(...),
    custom_item_name: Optional[str] = Form(None),
    model_description: Optional[str] = Form(None),
    block: str = Form(...),
    room: Optional[str] = Form(None),
    date_occurred: str = Form(...),
    time_occurred: str = Form(...),
    contact_number: str = Form(...),
    description: Optional[str] = Form(None),
    image: Optional[UploadFile] = File(None),
    db: Session = Depends(get_db),
):
    item_type = type.strip().lower()
    if item_type not in ("lost", "found"):
        raise HTTPException(400, "type must be 'lost' or 'found'")

    clean_category = category.strip()
    if not clean_category or len(clean_category) > 64:
        raise HTTPException(400, "category is required and must be 64 characters or fewer")

    clean_custom_name = custom_item_name.strip() if custom_item_name else None
    if clean_category == "Others" and not clean_custom_name:
        raise HTTPException(400, "custom_item_name is required when category is 'Others'")
    if clean_custom_name and len(clean_custom_name) > 128:
        raise HTTPException(400, "custom_item_name must be 128 characters or fewer")

    clean_model = model_description.strip() if model_description else None
    if clean_model and len(clean_model) > 256:
        raise HTTPException(400, "model_description must be 256 characters or fewer")

    clean_block = block.strip()
    if not clean_block or len(clean_block) > 64:
        raise HTTPException(400, "block is required and must be 64 characters or fewer")

    clean_room = room.strip() if room else None
    if clean_room in ("None", ""):
        clean_room = None
    if clean_room and len(clean_room) > 64:
        raise HTTPException(400, "room must be 64 characters or fewer")

    clean_time = time_occurred.strip()
    if not clean_time or len(clean_time) > 16:
        raise HTTPException(400, "time_occurred is required and must be 16 characters or fewer")

    clean_contact = _validate_contact(contact_number)

    clean_description = description.strip() if description else None
    if clean_description and len(clean_description) > 1000:
        raise HTTPException(400, "description must be 1000 characters or fewer")

    try:
        date_obj = date.fromisoformat(date_occurred.strip())
    except ValueError:
        raise HTTPException(400, "Invalid date_occurred format; use YYYY-MM-DD")

    # Validate against IST (Asia/Kolkata) so early-morning posts aren't rejected in UTC
    today_ist = datetime.now(IST).date()
    if date_obj > today_ist:
        raise HTTPException(400, "date_occurred cannot be in the future")

    image_url: Optional[str] = None
    image_warning: Optional[str] = None
    if image and image.filename:
        content_type = (image.content_type or "").lower()
        filename_lower = image.filename.lower()
        dot_idx = filename_lower.rfind(".")
        ext = filename_lower[dot_idx:] if dot_idx != -1 else ""
        if content_type not in ALLOWED_IMAGE_TYPES and ext not in ALLOWED_IMAGE_EXTENSIONS:
            raise HTTPException(
                400,
                "Unsupported image format. Please upload a JPEG, PNG, WEBP, or HEIC/HEIF image.",
            )

        # Read at most MAX_IMAGE_BYTES + 1 to avoid buffering unbounded payloads in memory
        contents = await image.read(MAX_IMAGE_BYTES + 1)
        if len(contents) > MAX_IMAGE_BYTES:
            raise HTTPException(400, "Image must be 5 MB or smaller.")

        if contents:
            public_id = f"item_{uuid.uuid4().hex}"
            image_url = upload_image(contents, public_id)
            if not image_url:
                image_warning = "Your post was saved, but the photo could not be uploaded."

    now = datetime.now(timezone.utc)
    item = Item(
        type=ItemType(item_type),
        category=clean_category,
        custom_item_name=clean_custom_name,
        model_description=clean_model,
        block=clean_block,
        room=clean_room,
        date_occurred=date_obj,
        time_occurred=clean_time,
        contact_number=clean_contact,
        description=clean_description,
        image_url=image_url,
        created_at=now,
    )
    db.add(item)
    db.commit()
    db.refresh(item)

    response_data = ItemReadWithToken.model_validate(item)
    response_data.image_warning = image_warning
    return response_data


# ─── List Items ───────────────────────────────────────────────────────────────

@router.get("", response_model=PaginatedItems)
def list_items(
    type: Optional[str] = Query(None),
    block: Optional[str] = Query(None),
    category: Optional[str] = Query(None),
    search: Optional[str] = Query(None),
    has_photo: Optional[bool] = Query(None),
    sort: Optional[str] = Query("newest"),
    page: int = Query(1, ge=1),
    limit: int = Query(12, ge=1, le=50),
    db: Session = Depends(get_db),
):
    now = datetime.now(timezone.utc)
    q = db.query(Item).filter(
        Item.status == ItemStatus.active,
        Item.expires_at > now,
    )

    if type in ("lost", "found"):
        q = q.filter(Item.type == ItemType(type))
    if block:
        q = q.filter(Item.block == block.strip())
    if category:
        q = q.filter(Item.category == category.strip())
    if has_photo:
        q = q.filter(Item.image_url.isnot(None), Item.image_url != "")
    if search:
        escaped = _escape_like(search.strip().lower())
        term = f"%{escaped}%"
        q = q.filter(
            or_(
                func.lower(Item.category).like(term, escape="\\"),
                func.lower(Item.block).like(term, escape="\\"),
                func.lower(Item.room).like(term, escape="\\"),
                func.lower(Item.description).like(term, escape="\\"),
                func.lower(Item.custom_item_name).like(term, escape="\\"),
                func.lower(Item.model_description).like(term, escape="\\"),
            )
        )

    total = q.count()

    sort_key = (sort or "newest").strip().lower()
    if sort_key == "oldest":
        order_clauses = (Item.created_at.asc(),)
    elif sort_key == "date_desc":
        order_clauses = (Item.date_occurred.desc(), Item.created_at.desc())
    elif sort_key == "date_asc":
        order_clauses = (Item.date_occurred.asc(), Item.created_at.asc())
    else:
        order_clauses = (Item.created_at.desc(),)

    items = q.order_by(*order_clauses).offset((page - 1) * limit).limit(limit).all()

    return PaginatedItems(
        items=items,
        total=total,
        page=page,
        limit=limit,
        pages=math.ceil(total / limit) if total else 1,
    )


# ─── Get Single Item ──────────────────────────────────────────────────────────

@router.get("/{item_id}", response_model=ItemRead)
def get_item(item_id: str, db: Session = Depends(get_db)):
    parsed_id = _parse_uuid(item_id)
    if not parsed_id:
        raise HTTPException(404, "Item not found")
    item = db.query(Item).filter(Item.id == parsed_id).first()
    if not item:
        raise HTTPException(404, "Item not found")
    return item


# ─── Resolve Item (requires manage_token) ────────────────────────────────────

@router.patch("/{item_id}/resolve", status_code=200)
def resolve_item(
    item_id: str,
    body: ResolveRequest,
    db: Session = Depends(get_db),
):
    parsed_id = _parse_uuid(item_id)
    if not parsed_id:
        raise HTTPException(404, "Item not found")

    item = db.query(Item).filter(Item.id == parsed_id).first()
    if not item:
        raise HTTPException(404, "Item not found")

    # Normalise both to lowercase strings for constant-time comparison
    stored_token = str(item.manage_token).lower().strip()
    given_token = str(body.manage_token).lower().strip()

    if not secrets.compare_digest(stored_token, given_token):
        raise HTTPException(403, "Invalid manage token")

    image_url_to_delete = item.image_url

    claimer_roll_no = body.claimer_roll_no.strip() if body.claimer_roll_no else None
    claimer_contact = body.claimer_contact.strip() if body.claimer_contact else None

    returned_item = ReturnedItem(
        original_item_id=str(item.id),
        type=item.type.value if hasattr(item.type, "value") else str(item.type),
        category=item.category,
        custom_item_name=item.custom_item_name,
        block=item.block,
        room=item.room,
        date_occurred=item.date_occurred,
        time_occurred=item.time_occurred,
        poster_contact=item.contact_number,
        claimer_roll_no=claimer_roll_no or None,
        claimer_contact=claimer_contact or None,
        resolved_at=datetime.now(timezone.utc),
    )
    db.add(returned_item)
    _increment_reunited_counter(db)

    db.delete(item)
    db.commit()

    # Best-effort Cloudinary cleanup after DB commit so it never blocks/fails resolution
    if image_url_to_delete:
        try:
            delete_image(image_url_to_delete)
        except Exception as exc:
            logger.warning("Failed to delete Cloudinary image on resolve: %s", exc)

    return {"message": "Item resolved and removed successfully"}
