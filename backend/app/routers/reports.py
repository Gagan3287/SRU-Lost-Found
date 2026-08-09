from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.database import get_db
from app.models import Report
from app.schemas import ReportCreate

router = APIRouter(prefix="/reports", tags=["reports"])


@router.post("", status_code=201)
def create_report(body: ReportCreate, db: Session = Depends(get_db)):
    if not body.description or len(body.description.strip()) < 10:
        raise HTTPException(400, "Description must be at least 10 characters")

    report = Report(
        item_id=body.item_id,
        reported_contact=body.reported_contact,
        description=body.description.strip(),
    )
    db.add(report)
    db.commit()
    return {"message": "Report submitted. Thank you for helping keep SRU safe."}
