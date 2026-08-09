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
os.environ.setdefault("ADMIN_JWT_SECRET", "test-jwt-secret-for-testing-only")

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


# ── Returned Items Tests ──────────────────────────────────────────────────────

ADMIN_TOKEN = None


def _make_pw_hash(password: str) -> str:
    from passlib.context import CryptContext
    ctx = CryptContext(schemes=["bcrypt"], deprecated="auto")
    return ctx.hash(password)


def get_admin_token():
    """Get or create admin token for tests."""
    global ADMIN_TOKEN
    if ADMIN_TOKEN:
        return ADMIN_TOKEN
    pw_hash = _make_pw_hash("testpass123!")
    os.environ["ADMIN_USERNAME"] = "testadmin"
    os.environ["ADMIN_PASSWORD_HASH"] = pw_hash
    r = client.post("/admin/login", json={"username": "testadmin", "password": "testpass123!"})
    assert r.status_code == 200, r.text
    ADMIN_TOKEN = r.json()["access_token"]
    return ADMIN_TOKEN


def test_resolve_creates_returned_item_log():
    """Resolving an item should write a row to returned_items."""
    pw_hash = _make_pw_hash("testpass123!")
    os.environ["ADMIN_USERNAME"] = "testadmin"
    os.environ["ADMIN_PASSWORD_HASH"] = pw_hash

    # Create an item
    create_r = post_item(category="Bag")
    assert create_r.status_code == 201
    data = create_r.json()
    item_id = data["id"]
    token = data["manage_token"]

    # Resolve it with claimer info
    resolve_r = client.patch(f"/items/{item_id}/resolve", json={
        "manage_token": token,
        "claimer_roll_no": "21BCE1234",
        "claimer_contact": "9000000001",
    })
    assert resolve_r.status_code == 200

    # Original item should be gone
    get_r = client.get(f"/items/{item_id}")
    assert get_r.status_code == 404

    # Admin should now see it in returned-items
    admin_tok = get_admin_token()
    ret_r = client.get("/admin/returned-items", headers={"Authorization": f"Bearer {admin_tok}"})
    assert ret_r.status_code == 200
    body = ret_r.json()
    assert "returned_items" in body
    assert body["total"] >= 1

    # Find our specific returned item
    found = next((ri for ri in body["returned_items"] if ri["original_item_id"] == item_id), None)
    assert found is not None, "Resolved item not found in returned_items log"
    assert found["claimer_roll_no"] == "21BCE1234"
    assert found["claimer_contact"] == "9000000001"
    assert found["category"] == "Bag"
    assert found["poster_contact"] == "9876543210"


def test_admin_delete_returned_item():
    """Admin should be able to manually delete a returned item log entry."""
    pw_hash = _make_pw_hash("testpass123!")
    os.environ["ADMIN_USERNAME"] = "testadmin"
    os.environ["ADMIN_PASSWORD_HASH"] = pw_hash

    # Create and resolve an item to generate a returned_item row
    create_r = post_item(category="Wallet")
    assert create_r.status_code == 201
    data = create_r.json()
    resolve_r = client.patch(f"/items/{data['id']}/resolve", json={"manage_token": data["manage_token"]})
    assert resolve_r.status_code == 200

    # List and find a returned item to delete
    admin_tok = get_admin_token()
    ret_r = client.get("/admin/returned-items", headers={"Authorization": f"Bearer {admin_tok}"})
    assert ret_r.status_code == 200
    returned = ret_r.json()["returned_items"]
    assert len(returned) >= 1

    # Delete the first one
    ri_id = returned[0]["id"]
    del_r = client.delete(f"/admin/returned-items/{ri_id}", headers={"Authorization": f"Bearer {admin_tok}"})
    assert del_r.status_code == 200
    assert "deleted" in del_r.json()["message"].lower()

    # Confirm it's gone
    ret_r2 = client.get("/admin/returned-items", headers={"Authorization": f"Bearer {admin_tok}"})
    ids_after = [ri["id"] for ri in ret_r2.json()["returned_items"]]
    assert ri_id not in ids_after


def test_admin_returned_items_requires_auth():
    """Returned items endpoint should reject unauthenticated access."""
    r = client.get("/admin/returned-items")
    assert r.status_code == 401


def test_admin_delete_returned_item_not_found():
    """Deleting a non-existent returned item should return 404."""
    admin_tok = get_admin_token()
    r = client.delete(
        "/admin/returned-items/00000000-0000-0000-0000-000000000000",
        headers={"Authorization": f"Bearer {admin_tok}"}
    )
    assert r.status_code == 404

