"""
Standalone cleanup script — run by Render Cron Job daily.
Hard-deletes items, returned_items, and reports older than 30 days.
Usage:  python -m app.cleanup
"""
import logging
import sys
from datetime import datetime, timedelta, timezone

from dotenv import load_dotenv
from sqlalchemy import or_

load_dotenv()

from app.cloudinary_utils import delete_image
from app.database import SessionLocal
from app.models import Item, ItemStatus, ReturnedItem, Report

logger = logging.getLogger(__name__)


def run_cleanup():
    db = SessionLocal()
    try:
        now = datetime.now(timezone.utc)

        # 1. Expired items (either past expires_at or flagged expired)
        expired_items = (
            db.query(Item)
            .filter(or_(Item.expires_at < now, Item.status == ItemStatus.expired))
            .all()
        )
        items_count = len(expired_items)
        image_urls = [item.image_url for item in expired_items if item.image_url]
        for item in expired_items:
            db.delete(item)

        # 2. Expired returned items audit log (>30 days since resolved)
        expired_returned = db.query(ReturnedItem).filter(ReturnedItem.expires_at < now).all()
        returned_count = len(expired_returned)
        for r_item in expired_returned:
            db.delete(r_item)

        # 3. Expired reports (>30 days since created)
        thirty_days_ago = now - timedelta(days=30)
        expired_reports = db.query(Report).filter(Report.created_at < thirty_days_ago).all()
        reports_count = len(expired_reports)
        for rep in expired_reports:
            db.delete(rep)

        db.commit()

        # Best-effort Cloudinary cleanup after DB commit
        for url in image_urls:
            try:
                delete_image(url)
            except Exception as exc:
                logger.warning("[Cleanup] Failed to delete Cloudinary image %s: %s", url, exc)

        print(f"[Cleanup] Cleared {items_count} item(s), {returned_count} returned item(s), and {reports_count} report(s) at {now.isoformat()}")
    except Exception as exc:
        db.rollback()
        print(f"[Cleanup] ERROR: {exc}", file=sys.stderr)
        sys.exit(1)
    finally:
        db.close()


if __name__ == "__main__":
    run_cleanup()

