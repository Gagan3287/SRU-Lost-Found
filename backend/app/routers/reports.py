import uuid
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.database import get_db
from app.models import Item, Report
from app.schemas import ReportCreate

router = APIRouter(prefix="/reports", tags=["reports"])


def _parse_uuid(value: str) -> Optional[str]:
    try:
        return str(uuid.UUID(value))
    except (ValueError, AttributeError, TypeError):
        return None


@router.post("", status_code=201)
def create_report(body: ReportCreate, db: Session = Depends(get_db)):
    description = body.description.strip() if body.description else ""
    if len(description) < 10:
        raise HTTPException(400, "Description must be at least 10 characters")

    parsed_item_id: Optional[str] = None
    if body.item_id is not None and body.item_id.strip():
        parsed_item_id = _parse_uuid(body.item_id.strip())
        if not parsed_item_id:
            raise HTTPException(400, "Invalid item_id format")
        item_exists = db.query(Item.id).filter(Item.id == parsed_item_id).first()
        if not item_exists:
            raise HTTPException(404, "Referenced item not found")

    reported_contact = body.reported_contact.strip() if body.reported_contact else None
    if reported_contact and len(reported_contact) > 20:
        raise HTTPException(400, "reported_contact must be 20 characters or fewer")

    report = Report(
        item_id=parsed_item_id,
        reported_contact=reported_contact or None,
        description=description,
    )
    db.add(report)
    db.commit()
    return {"message": "Report submitted. Thank you for helping keep SRU safe."}
