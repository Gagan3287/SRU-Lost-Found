"""
Standalone cleanup script — run by Render Cron Job daily.
Hard-deletes items, returned_items, and reports older than 10 days.
Usage:  python -m app.cleanup
"""
import os
import sys
from datetime import datetime, timedelta, timezone

from dotenv import load_dotenv

load_dotenv()

from app.database import SessionLocal
from app.models import Item, ReturnedItem, Report


def run_cleanup():
    db = SessionLocal()
    try:
        now = datetime.now(timezone.utc)

        # 1. Expired active items
        expired_items = db.query(Item).filter(Item.expires_at < now).all()
        items_count = len(expired_items)
        for item in expired_items:
            db.delete(item)

        # 2. Expired returned items audit log (>10 days since resolved)
        expired_returned = db.query(ReturnedItem).filter(ReturnedItem.expires_at < now).all()
        returned_count = len(expired_returned)
        for r_item in expired_returned:
            db.delete(r_item)

        # 3. Expired reports (>10 days since created)
        ten_days_ago = now - timedelta(days=10)
        expired_reports = db.query(Report).filter(Report.created_at < ten_days_ago).all()
        reports_count = len(expired_reports)
        for rep in expired_reports:
            db.delete(rep)

        db.commit()
        print(f"[Cleanup] Cleared {items_count} item(s), {returned_count} returned item(s), and {reports_count} report(s) at {now.isoformat()}")
    except Exception as exc:
        db.rollback()
        print(f"[Cleanup] ERROR: {exc}", file=sys.stderr)
        sys.exit(1)
    finally:
        db.close()


if __name__ == "__main__":
    run_cleanup()

