from datetime import date, datetime
from typing import Optional, List, Any

from pydantic import BaseModel, Field, field_validator


# ── Item Schemas ──────────────────────────────────────────────────────────

class ItemCreate(BaseModel):
    model_config = {"protected_namespaces": ()}

    type: str
    category: str
    custom_item_name: Optional[str] = None
    model_description: Optional[str] = None
    block: str
    room: Optional[str] = None
    date_occurred: date
    time_occurred: str
    contact_number: str = Field(..., min_length=10, max_length=15)
    description: Optional[str] = None

    @field_validator("type")
    @classmethod
    def validate_type(cls, v):
        if v not in ("lost", "found"):
            raise ValueError("type must be 'lost' or 'found'")
        return v


class ItemRead(BaseModel):
    id: Any                         # UUID or str depending on DB
    type: str
    category: str
    custom_item_name: Optional[str]
    model_description: Optional[str]
    block: str
    room: Optional[str]
    date_occurred: date
    time_occurred: str
    contact_number: str
    description: Optional[str]
    image_url: Optional[str]
    status: str
    created_at: datetime
    expires_at: datetime

    model_config = {"from_attributes": True, "protected_namespaces": ()}

    @field_validator("id", mode="before")
    @classmethod
    def coerce_id(cls, v):
        return str(v) if v is not None else v


class ItemReadWithToken(ItemRead):
    """Returned only on creation — includes manage_token."""
    model_config = {"from_attributes": True, "protected_namespaces": ()}
    manage_token: Any
    image_warning: Optional[str] = None

    @field_validator("manage_token", mode="before")
    @classmethod
    def coerce_token(cls, v):
        return str(v) if v is not None else v


class ResolveRequest(BaseModel):
    manage_token: str = Field(..., min_length=1, max_length=128)
    claimer_roll_no: Optional[str] = Field(None, max_length=32)
    claimer_contact: Optional[str] = Field(None, max_length=20)


class PaginatedItems(BaseModel):
    items: List[ItemRead]
    total: int
    page: int
    limit: int
    pages: int


# ── Stats Schema ──────────────────────────────────────────────────────────

class StatsRead(BaseModel):
    total_reunited: int
    active_lost: int
    active_found: int
    total_visits: int = 0


class VisitRead(BaseModel):
    total_visits: int


# ── Report Schema ─────────────────────────────────────────────────────────

class ReportCreate(BaseModel):
    item_id: Optional[str] = Field(None, max_length=64)
    reported_contact: Optional[str] = Field(None, max_length=20)
    description: str = Field(..., min_length=10, max_length=2000)


# ── Returned Item Schemas ─────────────────────────────────────────────────

class AdminReturnedItemRead(BaseModel):
    id: str
    original_item_id: str
    type: str
    category: str
    custom_item_name: Optional[str] = None
    block: str
    room: Optional[str] = None
    date_occurred: date
    time_occurred: str
    poster_contact: str
    claimer_roll_no: Optional[str] = None
    claimer_contact: Optional[str] = None
    resolved_at: datetime
    expires_at: datetime

    model_config = {"from_attributes": True, "protected_namespaces": ()}

    @field_validator("id", mode="before")
    @classmethod
    def coerce_id(cls, v):
        return str(v) if v is not None else v


class AdminPaginatedReturnedItems(BaseModel):
    returned_items: List[AdminReturnedItemRead]
    total: int
    page: int
    limit: int
    pages: int

