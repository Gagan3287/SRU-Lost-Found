from fastapi import APIRouter, Depends, Response
from sqlalchemy.orm import Session

from app.database import get_db
from app.models import Item, ItemStatus, ItemType
from app.schemas import StatsRead

router = APIRouter(prefix="/stats", tags=["stats"])


@router.get("", response_model=StatsRead)
def get_stats(response: Response, db: Session = Depends(get_db)):
    # Prevent browser/proxy from caching stats — they must always reflect live DB counts.
    response.headers["Cache-Control"] = "no-store"

    active_lost = (
        db.query(Item)
        .filter(Item.status == ItemStatus.active, Item.type == ItemType.lost)
        .count()
    )
    active_found = (
        db.query(Item)
        .filter(Item.status == ItemStatus.active, Item.type == ItemType.found)
        .count()
    )
    # "Reunited" = items that were ever resolved; since we hard-delete on resolve,
    # we keep a simple counter in a separate small table — for now approximate with
    # a static seed of 0 (will grow as the app is used and a counter table is added).
    # TODO: add a resolved_count table in a future iteration.
    total_reunited = 0

    return StatsRead(
        total_reunited=total_reunited,
        active_lost=active_lost,
        active_found=active_found,
    )
