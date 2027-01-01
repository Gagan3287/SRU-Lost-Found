from datetime import datetime, timezone

from fastapi import APIRouter, Depends, Response
from sqlalchemy.orm import Session

from app.database import get_db
from app.models import Item, ItemStatus, ItemType, StatsCounter
from app.schemas import StatsRead, VisitRead

router = APIRouter(prefix="/stats", tags=["stats"])


@router.get("", response_model=StatsRead)
def get_stats(response: Response, db: Session = Depends(get_db)):
    # Prevent browser/proxy from caching stats — they must always reflect live DB counts.
    response.headers["Cache-Control"] = "no-store"

    now = datetime.now(timezone.utc)
    active_lost = (
        db.query(Item)
        .filter(
            Item.status == ItemStatus.active,
            Item.type == ItemType.lost,
            Item.expires_at > now,
        )
        .count()
    )
    active_found = (
        db.query(Item)
        .filter(
            Item.status == ItemStatus.active,
            Item.type == ItemType.found,
            Item.expires_at > now,
        )
        .count()
    )

    counter = db.query(StatsCounter).filter(StatsCounter.id == 1).first()
    total_reunited = int(counter.total_reunited) if counter else 0
    total_visits = int(counter.total_visits or 0) if counter else 0

    return StatsRead(
        total_reunited=total_reunited,
        active_lost=active_lost,
        active_found=active_found,
        total_visits=total_visits,
    )


@router.post("/visit", response_model=VisitRead)
def record_visit(response: Response, db: Session = Depends(get_db)):
    """Increment the permanent site-visit counter by 1 and return the updated total."""
    response.headers["Cache-Control"] = "no-store"

    counter = db.query(StatsCounter).filter(StatsCounter.id == 1).first()
    if counter is None:
        counter = StatsCounter(id=1, total_reunited=0, total_visits=1)
        db.add(counter)
    else:
        counter.total_visits = int(counter.total_visits or 0) + 1

    db.commit()
    db.refresh(counter)
    return VisitRead(total_visits=int(counter.total_visits or 0))
