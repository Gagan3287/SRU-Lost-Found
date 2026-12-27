import csv
import io
import logging
import math
import os
import secrets
import uuid
from typing import Optional, List, Set, Tuple
from datetime import date, datetime

from fastapi import APIRouter, Depends, HTTPException, Query, Request, status
from fastapi.responses import StreamingResponse
from pydantic import BaseModel
from sqlalchemy import func
from sqlalchemy.orm import Session, joinedload

from app.cloudinary_utils import delete_image
from app.database import get_db
from app.models import Item, ItemStatus, ItemType, Report, ReturnedItem
from app.schemas import AdminReturnedItemRead, AdminPaginatedReturnedItems
from app.admin_auth import (
    check_rate_limit,
    clear_failed_logins,
    create_admin_access_token,
    get_current_admin,
    record_failed_login,
    verify_password,
)

logger = logging.getLogger(__name__)
router = APIRouter(prefix="/admin", tags=["admin"])


def _parse_uuid(value: str) -> Optional[str]:
    try:
        return str(uuid.UUID(value))
    except (ValueError, AttributeError, TypeError):
        return None


# ─── Schemas ─────────────────────────────────────────────────────────────────

class LoginRequest(BaseModel):
    username: str
    password: str


class LoginResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"


class AdminItemRead(BaseModel):
    id: str
    type: str
    category: str
    custom_item_name: Optional[str] = None
    model_description: Optional[str] = None
    block: str
    room: Optional[str] = None
    date_occurred: date
    time_occurred: str
    contact_number: str
    description: Optional[str] = None
    image_url: Optional[str] = None
    status: str
    claimer_roll_no: Optional[str] = None
    claimer_contact: Optional[str] = None
    created_at: datetime
    expires_at: datetime
    is_possible_duplicate: bool = False

    model_config = {"from_attributes": True, "protected_namespaces": ()}


class AdminPaginatedItems(BaseModel):
    items: List[AdminItemRead]
    total: int
    page: int
    limit: int
    pages: int


class ReportItemSummary(BaseModel):
    id: str
    category: str
    custom_item_name: Optional[str] = None
    block: str
    room: Optional[str] = None
    type: str
    status: str

    model_config = {"from_attributes": True}


class AdminReportRead(BaseModel):
    id: str
    item_id: Optional[str] = None
    reported_contact: Optional[str] = None
    description: str
    created_at: datetime
    item: Optional[ReportItemSummary] = None

    model_config = {"from_attributes": True}


class AdminPaginatedReports(BaseModel):
    reports: List[AdminReportRead]
    total: int
    page: int
    limit: int
    pages: int


# ─── Login Endpoint ───────────────────────────────────────────────────────────

@router.post("/login", response_model=LoginResponse)
def admin_login(body: LoginRequest, request: Request):
    """
    Authenticate admin credentials with rate limiting and return a short-lived JWT.
    """
    check_rate_limit(request)

    expected_username = os.getenv("ADMIN_USERNAME")
    expected_password_hash = os.getenv("ADMIN_PASSWORD_HASH")

    if not expected_username or not expected_password_hash:
        # Server env not configured properly
        record_failed_login(request)
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid credentials",
        )

    clean_expected_username = expected_username.strip()
    username_match = secrets.compare_digest(body.username.strip(), clean_expected_username)
    password_match = verify_password(body.password, expected_password_hash)

    if not username_match or not password_match:
        record_failed_login(request)
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid credentials",
        )

    clear_failed_logins(request)
    token = create_admin_access_token(username=clean_expected_username)
    return LoginResponse(access_token=token)


def _get_duplicate_keys(db: Session) -> Set[Tuple[str, str, str, date]]:
    """Find (category, block, room, date_occurred) tuples occurring > 1 time across ALL items."""
    rows = (
        db.query(
            func.lower(Item.category),
            func.lower(Item.block),
            func.lower(func.coalesce(Item.room, "")),
            Item.date_occurred,
        )
        .group_by(
            func.lower(Item.category),
            func.lower(Item.block),
            func.lower(func.coalesce(Item.room, "")),
            Item.date_occurred,
        )
        .having(func.count(Item.id) > 1)
        .all()
    )
    return {(r[0] or "", r[1] or "", r[2] or "", r[3]) for r in rows}


def _csv_safe(value: object) -> str:
    """Prevent spreadsheet formula injection on CSV export."""
    if value is None:
        return ""
    s = str(value)
    if s and s[0] in ("=", "+", "-", "@", "\t", "\r"):
        return "'" + s
    return s


# ─── Moderation: Items ────────────────────────────────────────────────────────

@router.get("/items", response_model=AdminPaginatedItems)
def admin_list_items(
    status_filter: Optional[str] = Query(None, alias="status"),
    type_filter: Optional[str] = Query(None, alias="type"),
    page: int = Query(1, ge=1),
    limit: int = Query(20, ge=1, le=100),
    db: Session = Depends(get_db),
    _admin: str = Depends(get_current_admin),
):
    """
    List ALL items (active, resolved, expired) for admin moderation review,
    including global duplicate detection across all pages.
    """
    q = db.query(Item)

    if status_filter and status_filter.lower() in ("active", "resolved", "expired"):
        q = q.filter(Item.status == ItemStatus(status_filter.lower()))

    if type_filter and type_filter.lower() in ("lost", "found"):
        q = q.filter(Item.type == ItemType(type_filter.lower()))

    total = q.count()
    items = q.order_by(Item.created_at.desc()).offset((page - 1) * limit).limit(limit).all()
    duplicate_keys = _get_duplicate_keys(db)

    # Coerce item IDs and manage_tokens to string format for safety
    formatted_items = []
    for item in items:
        dup_key = (
            (item.category or "").lower(),
            (item.block or "").lower(),
            (item.room or "").lower(),
            item.date_occurred,
        )
        item_dict = {
            "id": str(item.id),
            "type": item.type.value if hasattr(item.type, "value") else str(item.type),
            "category": item.category,
            "custom_item_name": item.custom_item_name,
            "model_description": item.model_description,
            "block": item.block,
            "room": item.room,
            "date_occurred": item.date_occurred,
            "time_occurred": item.time_occurred,
            "contact_number": item.contact_number,
            "description": item.description,
            "image_url": item.image_url,
            "status": item.status.value if hasattr(item.status, "value") else str(item.status),
            "claimer_roll_no": item.claimer_roll_no,
            "claimer_contact": item.claimer_contact,
            "created_at": item.created_at,
            "expires_at": item.expires_at,
            "is_possible_duplicate": dup_key in duplicate_keys,
        }
        formatted_items.append(AdminItemRead(**item_dict))

    return AdminPaginatedItems(
        items=formatted_items,
        total=total,
        page=page,
        limit=limit,
        pages=math.ceil(total / limit) if total else 1,
    )


@router.get("/items/export")
def admin_export_items_csv(
    status_filter: Optional[str] = Query(None, alias="status"),
    type_filter: Optional[str] = Query(None, alias="type"),
    db: Session = Depends(get_db),
    _admin: str = Depends(get_current_admin),
):
    """Export all matching items as a downloadable CSV for campus moderation records."""
    q = db.query(Item)
    if status_filter and status_filter.lower() in ("active", "resolved", "expired"):
        q = q.filter(Item.status == ItemStatus(status_filter.lower()))
    if type_filter and type_filter.lower() in ("lost", "found"):
        q = q.filter(Item.type == ItemType(type_filter.lower()))

    items = q.order_by(Item.created_at.desc()).all()
    duplicate_keys = _get_duplicate_keys(db)

    buf = io.StringIO()
    writer = csv.writer(buf)
    writer.writerow([
        "id", "type", "category", "custom_item_name", "model_description",
        "block", "room", "date_occurred", "time_occurred", "contact_number",
        "description", "status", "possible_duplicate", "created_at", "expires_at",
    ])
    for item in items:
        dup_key = (
            (item.category or "").lower(),
            (item.block or "").lower(),
            (item.room or "").lower(),
            item.date_occurred,
        )
        writer.writerow([
            _csv_safe(item.id),
            _csv_safe(item.type.value if hasattr(item.type, "value") else item.type),
            _csv_safe(item.category),
            _csv_safe(item.custom_item_name),
            _csv_safe(item.model_description),
            _csv_safe(item.block),
            _csv_safe(item.room),
            _csv_safe(item.date_occurred),
            _csv_safe(item.time_occurred),
            _csv_safe(item.contact_number),
            _csv_safe(item.description),
            _csv_safe(item.status.value if hasattr(item.status, "value") else item.status),
            "yes" if dup_key in duplicate_keys else "no",
            _csv_safe(item.created_at.isoformat() if item.created_at else ""),
            _csv_safe(item.expires_at.isoformat() if item.expires_at else ""),
        ])

    buf.seek(0)
    return StreamingResponse(
        iter([buf.getvalue()]),
        media_type="text/csv; charset=utf-8",
        headers={"Content-Disposition": 'attachment; filename="sru-lost-found-items.csv"'},
    )


@router.delete("/items/{item_id}", status_code=200)
def admin_delete_item(
    item_id: str,
    db: Session = Depends(get_db),
    _admin: str = Depends(get_current_admin),
):
    """
    Hard-delete any item directly, bypassing manage_token requirement.
    """
    parsed_id = _parse_uuid(item_id)
    if not parsed_id:
        raise HTTPException(404, "Item not found")
    item = db.query(Item).filter(Item.id == parsed_id).first()
    if not item:
        raise HTTPException(404, "Item not found")

    image_url_to_delete = item.image_url
    db.delete(item)
    db.commit()

    if image_url_to_delete:
        try:
            delete_image(image_url_to_delete)
        except Exception as exc:
            logger.warning("Failed to delete Cloudinary image on admin delete: %s", exc)

    return {"message": "Item deleted successfully"}


# ─── Moderation: Reports ──────────────────────────────────────────────────────

@router.get("/reports", response_model=AdminPaginatedReports)
def admin_list_reports(
    page: int = Query(1, ge=1),
    limit: int = Query(20, ge=1, le=100),
    db: Session = Depends(get_db),
    _admin: str = Depends(get_current_admin),
):
    """
    List all unusual-behaviour reports submitted by students.
    """
    q = db.query(Report).options(joinedload(Report.item))
    total = q.count()
    reports = q.order_by(Report.created_at.desc()).offset((page - 1) * limit).limit(limit).all()

    formatted_reports = []
    for r in reports:
        item_summary = None
        if r.item:
            item_summary = ReportItemSummary(
                id=str(r.item.id),
                category=r.item.category,
                custom_item_name=r.item.custom_item_name,
                block=r.item.block,
                room=r.item.room,
                type=r.item.type.value if hasattr(r.item.type, "value") else str(r.item.type),
                status=r.item.status.value if hasattr(r.item.status, "value") else str(r.item.status),
            )

        formatted_reports.append(
            AdminReportRead(
                id=str(r.id),
                item_id=str(r.item_id) if r.item_id else None,
                reported_contact=r.reported_contact,
                description=r.description,
                created_at=r.created_at,
                item=item_summary,
            )
        )

    return AdminPaginatedReports(
        reports=formatted_reports,
        total=total,
        page=page,
        limit=limit,
        pages=math.ceil(total / limit) if total else 1,
    )


@router.delete("/reports/{report_id}", status_code=200)
def admin_delete_report(
    report_id: str,
    db: Session = Depends(get_db),
    _admin: str = Depends(get_current_admin),
):
    """
    Dismiss / clear a handled unusual-behaviour report.
    """
    parsed_id = _parse_uuid(report_id)
    if not parsed_id:
        raise HTTPException(404, "Report not found")
    report = db.query(Report).filter(Report.id == parsed_id).first()
    if not report:
        raise HTTPException(404, "Report not found")

    db.delete(report)
    db.commit()
    return {"message": "Report dismissed successfully"}


# ─── Moderation: Returned Items ───────────────────────────────────────────────

@router.get("/returned-items", response_model=AdminPaginatedReturnedItems)
def admin_list_returned_items(
    page: int = Query(1, ge=1),
    limit: int = Query(20, ge=1, le=100),
    db: Session = Depends(get_db),
    _admin: str = Depends(get_current_admin),
):
    """
    List all returned/resolved items for admin audit review.
    """
    q = db.query(ReturnedItem)
    total = q.count()
    items = q.order_by(ReturnedItem.resolved_at.desc()).offset((page - 1) * limit).limit(limit).all()

    formatted_items = []
    for item in items:
        item_dict = {
            "id": str(item.id),
            "original_item_id": str(item.original_item_id),
            "type": item.type,
            "category": item.category,
            "custom_item_name": item.custom_item_name,
            "block": item.block,
            "room": item.room,
            "date_occurred": item.date_occurred,
            "time_occurred": item.time_occurred,
            "poster_contact": item.poster_contact,
            "claimer_roll_no": item.claimer_roll_no,
            "claimer_contact": item.claimer_contact,
            "resolved_at": item.resolved_at,
            "expires_at": item.expires_at,
        }
        formatted_items.append(AdminReturnedItemRead(**item_dict))

    return AdminPaginatedReturnedItems(
        returned_items=formatted_items,
        total=total,
        page=page,
        limit=limit,
        pages=math.ceil(total / limit) if total else 1,
    )


@router.delete("/returned-items/{returned_id}", status_code=200)
def admin_delete_returned_item(
    returned_id: str,
    db: Session = Depends(get_db),
    _admin: str = Depends(get_current_admin),
):
    """
    Hard-delete a returned item log entry manually.
    """
    parsed_id = _parse_uuid(returned_id)
    if not parsed_id:
        raise HTTPException(404, "Returned item log entry not found")
    item = db.query(ReturnedItem).filter(ReturnedItem.id == parsed_id).first()
    if not item:
        raise HTTPException(404, "Returned item log entry not found")

    db.delete(item)
    db.commit()
    return {"message": "Returned item log entry deleted successfully"}

