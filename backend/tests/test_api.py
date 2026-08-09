"""
Smoke tests for SRU Lost & Found API.
Run with: pytest tests/ -v

Requires a running database (set DATABASE_URL in .env or environment).
Uses TestClient (no real HTTP server needed).
"""
import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine, text
from sqlalchemy.orm import sessionmaker
import os

os.environ.setdefault("DATABASE_URL", "sqlite:///./test.db")
os.environ.setdefault("CLOUDINARY_CLOUD_NAME", "test")
os.environ.setdefault("CLOUDINARY_API_KEY", "test")
os.environ.setdefault("CLOUDINARY_API_SECRET", "test")
os.environ.setdefault("ALLOWED_ORIGINS", "*")

from app.main import app
from app.database import Base, get_db
from sqlalchemy.pool import StaticPool

# ── In-memory SQLite for tests ────────────────────────────────────────────────
SQLALCHEMY_DATABASE_URL = "sqlite://"

engine = create_engine(
    SQLALCHEMY_DATABASE_URL,
    connect_args={"check_same_thread": False},
    poolclass=StaticPool,
)
TestingSessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)

Base.metadata.create_all(bind=engine)


def override_get_db():
    db = TestingSessionLocal()
    try:
        yield db
    finally:
        db.close()


app.dependency_overrides[get_db] = override_get_db

client = TestClient(app)


# ── Helpers ───────────────────────────────────────────────────────────────────

def post_item(**overrides):
    payload = {
        "type": "lost",
        "category": "Books",
        "block": "Block 1",
        "date_occurred": "2026-08-01",
        "time_occurred": "10:00 AM",
        "contact_number": "9876543210",
    }
    payload.update(overrides)
    return client.post("/items", data=payload)


# ── Tests ─────────────────────────────────────────────────────────────────────

def test_health():
    r = client.get("/health")
    assert r.status_code == 200
    assert r.json()["status"] == "ok"


def test_create_lost_item():
    r = post_item(type="lost", category="Electronics", description="Black laptop")
    assert r.status_code == 201, r.text
    data = r.json()
    assert data["type"] == "lost"
    assert data["category"] == "Electronics"
    assert "manage_token" in data
    assert "id" in data


def test_create_found_item():
    r = post_item(type="found", category="Keys", block="Library")
    assert r.status_code == 201
    assert r.json()["type"] == "found"


def test_list_items_default():
    r = client.get("/items")
    assert r.status_code == 200
    body = r.json()
    assert "items" in body
    assert "total" in body
    assert body["page"] == 1


def test_list_items_filter_type():
    r = client.get("/items", params={"type": "lost"})
    assert r.status_code == 200
    for item in r.json()["items"]:
        assert item["type"] == "lost"


def test_get_item_detail():
    create_r = post_item()
    assert create_r.status_code == 201
    item_id = create_r.json()["id"]

    r = client.get(f"/items/{item_id}")
    assert r.status_code == 200
    assert r.json()["id"] == item_id


def test_get_item_not_found():
    r = client.get("/items/00000000-0000-0000-0000-000000000000")
    assert r.status_code == 404


def test_resolve_item_valid_token():
    create_r = post_item()
    data = create_r.json()
    item_id = data["id"]
    token   = data["manage_token"]

    r = client.patch(f"/items/{item_id}/resolve", json={"manage_token": token})
    assert r.status_code == 200

    # Item should now be gone
    r2 = client.get(f"/items/{item_id}")
    assert r2.status_code == 404


def test_resolve_item_wrong_token():
    create_r = post_item()
    item_id  = create_r.json()["id"]

    r = client.patch(f"/items/{item_id}/resolve", json={
        "manage_token": "00000000-0000-0000-0000-000000000000"
    })
    assert r.status_code == 403


def test_stats_endpoint():
    r = client.get("/stats")
    assert r.status_code == 200
    body = r.json()
    assert "active_lost" in body
    assert "active_found" in body
    assert "total_reunited" in body


def test_create_report():
    r = client.post("/reports", json={"description": "Prank calls from this number."})
    assert r.status_code == 201


def test_create_report_too_short():
    r = client.post("/reports", json={"description": "short"})
    assert r.status_code in (400, 422)
