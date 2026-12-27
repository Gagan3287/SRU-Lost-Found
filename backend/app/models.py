import uuid
import enum
from datetime import datetime, timedelta, timezone

from sqlalchemy import (
    Column, String, Text, Date, DateTime, Enum as SAEnum,
    Index, Integer, func, types, ForeignKey,
)
from sqlalchemy.orm import relationship

from app.database import Base


# ── DB-agnostic UUID column ────────────────────────────────────────────────
# Stores as native UUID on PostgreSQL, as a 36-char string on SQLite.
class UUIDType(types.TypeDecorator):
    impl = types.String(36)
    cache_ok = True

    def load_dialect_impl(self, dialect):
        if dialect.name == "postgresql":
            from sqlalchemy.dialects.postgresql import UUID as PG_UUID
            return dialect.type_descriptor(PG_UUID(as_uuid=True))
        return dialect.type_descriptor(types.String(36))

    def process_bind_param(self, value, dialect):
        if value is None:
            return None
        if isinstance(value, uuid.UUID):
            return str(value) if dialect.name != "postgresql" else value
        try:
            return str(uuid.UUID(str(value))) if dialect.name != "postgresql" else uuid.UUID(str(value))
        except (ValueError, AttributeError):
            return str(value)

    def process_result_value(self, value, dialect):
        if value is None:
            return None
        if isinstance(value, uuid.UUID):
            return value
        try:
            return uuid.UUID(str(value))
        except (ValueError, AttributeError):
            return value


# ── Enums ─────────────────────────────────────────────────────────────────
class ItemType(str, enum.Enum):
    lost = "lost"
    found = "found"


class ItemStatus(str, enum.Enum):
    active = "active"
    resolved = "resolved"
    expired = "expired"


# ── Item Model ─────────────────────────────────────────────────────────────
class Item(Base):
    __tablename__ = "items"

    id           = Column(UUIDType, primary_key=True, default=uuid.uuid4)
    manage_token = Column(UUIDType, nullable=False, default=uuid.uuid4, unique=True, index=True)

    type              = Column(SAEnum(ItemType),   nullable=False)
    category          = Column(String(64),         nullable=False)
    custom_item_name  = Column(String(128),        nullable=True)
    model_description = Column(String(256),        nullable=True)

    block = Column(String(64), nullable=False, index=True)
    room  = Column(String(64), nullable=True)

    date_occurred = Column(Date,       nullable=False)
    time_occurred = Column(String(16), nullable=False)

    contact_number = Column(String(20), nullable=False)
    description    = Column(Text,       nullable=True)
    image_url      = Column(String(512),nullable=True)

    status          = Column(SAEnum(ItemStatus), nullable=False, default=ItemStatus.active, server_default="active", index=True)
    claimer_roll_no = Column(String(32), nullable=True)
    claimer_contact = Column(String(20), nullable=True)

    created_at = Column(
        DateTime(timezone=True),
        nullable=False,
        server_default=func.now(),
        default=lambda: datetime.now(timezone.utc),
        index=True,
    )
    expires_at = Column(DateTime(timezone=True), nullable=False)

    __table_args__ = (
        Index("ix_items_category",    "category"),
        Index("ix_items_block_status","block", "status"),
        Index("ix_items_type_status", "type",  "status"),
        Index("ix_items_expires_at",  "expires_at"),
    )

    def __init__(self, **kwargs):
        created = kwargs.get("created_at") or datetime.now(timezone.utc)
        kwargs["created_at"] = created
        if "expires_at" not in kwargs or kwargs["expires_at"] is None:
            kwargs["expires_at"] = created + timedelta(days=10)
        super().__init__(**kwargs)


# ── Report Model ───────────────────────────────────────────────────────────
class Report(Base):
    """Unusual-behaviour reports — admin-only visibility."""
    __tablename__ = "reports"

    id               = Column(UUIDType,   primary_key=True, default=uuid.uuid4)
    item_id          = Column(UUIDType,   ForeignKey("items.id", ondelete="SET NULL"), nullable=True)
    reported_contact = Column(String(20), nullable=True)
    description      = Column(Text,       nullable=False)
    created_at       = Column(
        DateTime(timezone=True),
        nullable=False,
        server_default=func.now(),
        default=lambda: datetime.now(timezone.utc),
    )

    item = relationship("Item", backref="reports")


# ── Returned Item Model ───────────────────────────────────────────────────
class ReturnedItem(Base):
    """Log of resolved items kept for audit before hard cleanup."""
    __tablename__ = "returned_items"

    id               = Column(UUIDType, primary_key=True, default=uuid.uuid4)
    original_item_id = Column(String(36), nullable=False)

    type             = Column(String(16), nullable=False)
    category         = Column(String(64), nullable=False)
    custom_item_name = Column(String(128), nullable=True)

    block            = Column(String(64), nullable=False)
    room             = Column(String(64), nullable=True)

    date_occurred    = Column(Date, nullable=False)
    time_occurred    = Column(String(16), nullable=False)

    poster_contact   = Column(String(20), nullable=False)
    claimer_roll_no  = Column(String(32), nullable=True)
    claimer_contact  = Column(String(20), nullable=True)

    resolved_at      = Column(
        DateTime(timezone=True),
        nullable=False,
        server_default=func.now(),
        default=lambda: datetime.now(timezone.utc),
        index=True,
    )
    expires_at       = Column(DateTime(timezone=True), nullable=False, index=True)

    def __init__(self, **kwargs):
        resolved = kwargs.get("resolved_at") or datetime.now(timezone.utc)
        kwargs["resolved_at"] = resolved
        if "expires_at" not in kwargs or kwargs["expires_at"] is None:
            kwargs["expires_at"] = resolved + timedelta(days=10)
        super().__init__(**kwargs)


# ── Stats Counter Model ────────────────────────────────────────────────────
class StatsCounter(Base):
    """Permanent monotonic counters for resolved/reunited items and site visits."""
    __tablename__ = "stats_counter"

    id             = Column(Integer, primary_key=True)
    total_reunited = Column(Integer, nullable=False, default=0, server_default="0")
    total_visits   = Column(Integer, nullable=False, default=0, server_default="0")

