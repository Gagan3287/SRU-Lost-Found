"""
Standalone cleanup script — run by Render Cron Job daily.
Hard-deletes items where expires_at < now().
Usage:  python -m app.cleanup
"""
import os
import sys
from datetime import datetime, timezone

from dotenv import load_dotenv

load_dotenv()

from app.database import SessionLocal
from app.models import Item


def run_cleanup():
    db = SessionLocal()
    try:
        now = datetime.now(timezone.utc)
        expired = db.query(Item).filter(Item.expires_at < now).all()
        count = len(expired)
        for item in expired:
            db.delete(item)
        db.commit()
        print(f"[Cleanup] Deleted {count} expired item(s) at {now.isoformat()}")
    except Exception as exc:
        db.rollback()
        print(f"[Cleanup] ERROR: {exc}", file=sys.stderr)
        sys.exit(1)
    finally:
        db.close()


if __name__ == "__main__":
    run_cleanup()
