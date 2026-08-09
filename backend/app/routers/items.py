import math
import uuid
from datetime import datetime, timezone
from typing import Optional

from fastapi import APIRouter, Depends, File, Form, HTTPException, Query, UploadFile
from sqlalchemy import func, or_
from sqlalchemy.orm import Session

from app.database import get_db
from app.models import Item, ItemStatus, ItemType, ReturnedItem
from app.schemas import ItemRead, ItemReadWithToken, PaginatedItems, ResolveRequest
from app.cloudinary_utils import upload_image

router = APIRouter(prefix="/items", tags=["items"])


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
    if type not in ("lost", "found"):
        raise HTTPException(400, "type must be 'lost' or 'found'")

    try:
        from datetime import date
        date_obj = date.fromisoformat(date_occurred)
    except ValueError:
        raise HTTPException(400, "Invalid date_occurred format; use YYYY-MM-DD")

    image_url: Optional[str] = None
    if image and image.filename:
        contents = await image.read()
        public_id = f"item_{uuid.uuid4().hex}"
        image_url = upload_image(contents, public_id)

    now = datetime.now(timezone.utc)
    item = Item(
        type=ItemType(type),
        category=category,
        custom_item_name=custom_item_name or None,
        model_description=model_description or None,
        block=block,
        room=room if room and room not in ("None", "") else None,
        date_occurred=date_obj,
        time_occurred=time_occurred,
        contact_number=contact_number,
        description=description or None,
        image_url=image_url,
        created_at=now,
    )
    db.add(item)
    db.commit()
    db.refresh(item)
    return item


# ─── List Items ───────────────────────────────────────────────────────────────

@router.get("", response_model=PaginatedItems)
def list_items(
    type: Optional[str] = Query(None),
    block: Optional[str] = Query(None),
    category: Optional[str] = Query(None),
    search: Optional[str] = Query(None),
    page: int = Query(1, ge=1),
    limit: int = Query(12, ge=1, le=50),
    db: Session = Depends(get_db),
):
    q = db.query(Item).filter(Item.status == ItemStatus.active)

    if type in ("lost", "found"):
        q = q.filter(Item.type == ItemType(type))
    if block:
        q = q.filter(Item.block == block)
    if category:
        q = q.filter(Item.category == category)
    if search:
        term = f"%{search.lower()}%"
        q = q.filter(
            or_(
                func.lower(Item.category).like(term),
                func.lower(Item.block).like(term),
                func.lower(Item.description).like(term),
                func.lower(Item.custom_item_name).like(term),
                func.lower(Item.model_description).like(term),
            )
        )

    total = q.count()
    items = q.order_by(Item.created_at.desc()).offset((page - 1) * limit).limit(limit).all()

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
    item = db.query(Item).filter(Item.id == item_id).first()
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
    item = db.query(Item).filter(Item.id == item_id).first()
    if not item:
        raise HTTPException(404, "Item not found")

    # Normalise both to lowercase strings for comparison (works for UUID objects and str)
    stored_token = str(item.manage_token).lower().strip()
    given_token  = str(body.manage_token).lower().strip()

    if stored_token != given_token:
        raise HTTPException(403, "Invalid manage token")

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
        claimer_roll_no=body.claimer_roll_no,
        claimer_contact=body.claimer_contact,
        resolved_at=datetime.now(timezone.utc),
    )
    db.add(returned_item)

    db.delete(item)
    db.commit()

    return {"message": "Item resolved and removed successfully"}
