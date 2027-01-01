"""
API test suite for SRU Lost & Found.
Run with: pytest tests/ -v

Uses an in-memory SQLite database only — never connects to Supabase or creates test.db.
"""
import io
import os
from datetime import datetime, timedelta, timezone
from unittest.mock import patch

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

# Set env vars BEFORE importing app.main so load_dotenv(override=False) never
# reads the live Supabase DATABASE_URL or writes a leftover SQLite file.
os.environ["DATABASE_URL"] = "sqlite://"
os.environ["CLOUDINARY_CLOUD_NAME"] = "test"
os.environ["CLOUDINARY_API_KEY"] = "test"
os.environ["CLOUDINARY_API_SECRET"] = "test"
os.environ["ALLOWED_ORIGINS"] = "http://localhost:5173,http://127.0.0.1:5173"
os.environ["ADMIN_JWT_SECRET"] = "test-jwt-secret-for-testing-only"

from app.admin_auth import FAILED_LOGIN_ATTEMPTS  # noqa: E402
from app.database import Base, get_db  # noqa: E402
from app.main import app  # noqa: E402
from app.models import Item, ItemStatus, ItemType  # noqa: E402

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

IST = timezone(timedelta(hours=5, minutes=30))


# ── Helpers & Fixtures ────────────────────────────────────────────────────────

def _today_ist_str() -> str:
    return datetime.now(IST).date().isoformat()


def _make_pw_hash(password: str) -> str:
    from passlib.context import CryptContext
    ctx = CryptContext(schemes=["bcrypt"], deprecated="auto")
    return ctx.hash(password)


@pytest.fixture(autouse=True)
def reset_rate_limits():
    FAILED_LOGIN_ATTEMPTS.clear()
    yield
    FAILED_LOGIN_ATTEMPTS.clear()


@pytest.fixture
def admin_creds(monkeypatch):
    pw_hash = _make_pw_hash("testpass123!")
    monkeypatch.setenv("ADMIN_USERNAME", "testadmin")
    monkeypatch.setenv("ADMIN_PASSWORD_HASH", pw_hash)
    r = client.post("/admin/login", json={"username": "testadmin", "password": "testpass123!"})
    assert r.status_code == 200, r.text
    return {"username": "testadmin", "token": r.json()["access_token"]}


def post_item(**overrides):
    payload = {
        "type": "lost",
        "category": "Books",
        "block": "Block 1",
        "date_occurred": _today_ist_str(),
        "time_occurred": "10:00 AM",
        "contact_number": "9876543210",
    }
    payload.update(overrides)
    return client.post("/items", data=payload)


# ── Core API Tests ────────────────────────────────────────────────────────────

def test_health():
    r = client.get("/health")
    assert r.status_code == 200
    assert r.json()["status"] == "ok"


def test_cors_preflight_stats():
    r = client.options(
        "/stats",
        headers={
            "Origin": "http://localhost:5173",
            "Access-Control-Request-Method": "GET",
            "Access-Control-Request-Headers": "Cache-Control, Accept",
        },
    )
    assert r.status_code == 200
    assert r.headers.get("access-control-allow-origin") == "http://localhost:5173"
    allowed_headers = r.headers.get("access-control-allow-headers", "").lower()
    assert "cache-control" in allowed_headers
    assert "accept" in allowed_headers
    assert r.headers.get("access-control-allow-credentials") is None


def test_cors_preflight_admin():
    r = client.options(
        "/admin/items",
        headers={
            "Origin": "http://127.0.0.1:5173",
            "Access-Control-Request-Method": "DELETE",
            "Access-Control-Request-Headers": "Authorization, Content-Type",
        },
    )
    assert r.status_code == 200
    assert r.headers.get("access-control-allow-origin") == "http://127.0.0.1:5173"
    allowed_headers = r.headers.get("access-control-allow-headers", "").lower()
    assert "authorization" in allowed_headers
    assert "content-type" in allowed_headers
    allowed_methods = r.headers.get("access-control-allow-methods", "").upper()
    assert "DELETE" in allowed_methods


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


def test_create_item_validation():
    assert post_item(contact_number="12345").status_code == 400
    assert post_item(contact_number="98765abcde").status_code == 400
    assert post_item(category="Others", custom_item_name="").status_code == 400
    future_date = (datetime.now(IST).date() + timedelta(days=2)).isoformat()
    assert post_item(date_occurred=future_date).status_code == 400
    assert post_item(type="invalid").status_code == 400


def test_create_item_image_validation():
    payload = {
        "type": "lost",
        "category": "Books",
        "block": "Block 1",
        "date_occurred": _today_ist_str(),
        "time_occurred": "10:00 AM",
        "contact_number": "9876543210",
    }
    # Unsupported MIME/extension rejected
    bad_file = {"image": ("notes.txt", io.BytesIO(b"hello"), "text/plain")}
    r = client.post("/items", data=payload, files=bad_file)
    assert r.status_code == 400

    # Oversized image (>5 MB) rejected
    big_bytes = b"\x89PNG" + (b"0" * (5 * 1024 * 1024 + 10))
    big_file = {"image": ("big.png", io.BytesIO(big_bytes), "image/png")}
    r_big = client.post("/items", data=payload, files=big_file)
    assert r_big.status_code == 400

    # Upload failure does not fail item creation; sets image_warning
    good_file = {"image": ("photo.heic", io.BytesIO(b"fakeheic"), "image/heic")}
    with patch("app.routers.items.upload_image", return_value=None):
        r_ok = client.post("/items", data=payload, files=good_file)
    assert r_ok.status_code == 201
    assert r_ok.json()["image_url"] is None
    assert r_ok.json()["image_warning"] is not None


def test_list_items_default_and_filter():
    r = client.get("/items")
    assert r.status_code == 200
    body = r.json()
    assert "items" in body
    assert "total" in body
    assert body["page"] == 1

    r_lost = client.get("/items", params={"type": "lost"})
    assert r_lost.status_code == 200
    for item in r_lost.json()["items"]:
        assert item["type"] == "lost"


def test_expired_items_filtered_from_list_and_stats():
    db = TestingSessionLocal()
    try:
        before_stats = client.get("/stats").json()
        expired = Item(
            type=ItemType.lost,
            category="Books",
            block="Block 1",
            room="ExpiredRoom99",
            date_occurred=datetime.now(IST).date(),
            time_occurred="09:00 AM",
            contact_number="9999988888",
            status=ItemStatus.active,
            created_at=datetime.now(timezone.utc) - timedelta(days=12),
            expires_at=datetime.now(timezone.utc) - timedelta(days=2),
        )
        db.add(expired)
        db.commit()
        expired_id = str(expired.id)

        listed = client.get("/items", params={"search": "ExpiredRoom99"}).json()
        assert all(i["id"] != expired_id for i in listed["items"])

        after_stats = client.get("/stats").json()
        assert after_stats["active_lost"] == before_stats["active_lost"]
    finally:
        db.close()


def test_search_room_and_wildcard_escape():
    created = post_item(room="UniqueLab42", description="100% cotton hoodie")
    assert created.status_code == 201
    item_id = created.json()["id"]

    by_room = client.get("/items", params={"search": "UniqueLab42"}).json()
    assert any(i["id"] == item_id for i in by_room["items"])

    # "%" should match literal "%", not every row
    by_wildcard = client.get("/items", params={"search": "100%"}).json()
    assert any(i["id"] == item_id for i in by_wildcard["items"])

    only_wild = client.get("/items", params={"search": "%%%"}).json()
    assert only_wild["total"] == 0


def test_invalid_uuids_return_404_not_500(admin_creds):
    headers = {"Authorization": f"Bearer {admin_creds['token']}"}
    assert client.get("/items/not-a-uuid").status_code == 404
    assert client.patch("/items/not-a-uuid/resolve", json={"manage_token": "abc"}).status_code == 404
    assert client.delete("/admin/items/not-a-uuid", headers=headers).status_code == 404
    assert client.delete("/admin/reports/not-a-uuid", headers=headers).status_code == 404
    assert client.delete("/admin/returned-items/not-a-uuid", headers=headers).status_code == 404


def test_get_item_detail_and_not_found():
    create_r = post_item()
    assert create_r.status_code == 201
    item_id = create_r.json()["id"]

    r = client.get(f"/items/{item_id}")
    assert r.status_code == 200
    assert r.json()["id"] == item_id

    assert client.get("/items/00000000-0000-0000-0000-000000000000").status_code == 404


def test_resolve_item_valid_and_wrong_token():
    create_r = post_item()
    data = create_r.json()
    item_id = data["id"]
    token = data["manage_token"]

    r_bad = client.patch(
        f"/items/{item_id}/resolve",
        json={"manage_token": "00000000-0000-0000-0000-000000000000"},
    )
    assert r_bad.status_code == 403

    r_ok = client.patch(f"/items/{item_id}/resolve", json={"manage_token": token})
    assert r_ok.status_code == 200
    assert client.get(f"/items/{item_id}").status_code == 404


def test_stats_endpoint_and_permanent_reunited_counter(admin_creds):
    headers = {"Authorization": f"Bearer {admin_creds['token']}"}
    initial = client.get("/stats").json()
    assert {"active_lost", "active_found", "total_reunited"}.issubset(initial.keys())

    # Create and resolve an item — counter must increment by 1
    created = post_item(category="Bag").json()
    with patch("app.routers.items.delete_image", side_effect=RuntimeError("boom")):
        resolve_r = client.patch(
            f"/items/{created['id']}/resolve",
            json={
                "manage_token": created["manage_token"],
                "claimer_roll_no": "21BCE1234",
                "claimer_contact": "9000000001",
            },
        )
    # Cloudinary failure must NOT fail resolution
    assert resolve_r.status_code == 200

    after_resolve = client.get("/stats").json()
    assert after_resolve["total_reunited"] == initial["total_reunited"] + 1

    # Admin deleting the returned_items row must NOT decrement total_reunited
    ret_list = client.get("/admin/returned-items", headers=headers).json()["returned_items"]
    entry = next(ri for ri in ret_list if ri["original_item_id"] == created["id"])
    assert entry["claimer_roll_no"] == "21BCE1234"
    del_r = client.delete(f"/admin/returned-items/{entry['id']}", headers=headers)
    assert del_r.status_code == 200

    after_admin_del = client.get("/stats").json()
    assert after_admin_del["total_reunited"] == after_resolve["total_reunited"]

    # Admin hard-deleting an active item must NOT change total_reunited
    active = post_item(category="Keys").json()
    assert client.delete(f"/admin/items/{active['id']}", headers=headers).status_code == 200
    after_hard_del = client.get("/stats").json()
    assert after_hard_del["total_reunited"] == after_resolve["total_reunited"]


def test_create_report_validation():
    assert client.post("/reports", json={"description": "Prank calls from this number."}).status_code == 201
    assert client.post("/reports", json={"description": "short"}).status_code in (400, 422)
    assert client.post(
        "/reports",
        json={"item_id": "not-a-uuid", "description": "Valid length report message."},
    ).status_code == 400
    assert client.post(
        "/reports",
        json={
            "item_id": "00000000-0000-0000-0000-000000000000",
            "description": "Valid length report message.",
        },
    ).status_code == 404


def test_admin_returned_items_requires_auth():
    assert client.get("/admin/returned-items").status_code == 401


def test_admin_username_whitespace_and_xff_rate_limit(monkeypatch):
    pw_hash = _make_pw_hash("testpass123!")
    monkeypatch.setenv("ADMIN_USERNAME", "  trimmedadmin  ")
    monkeypatch.setenv("ADMIN_PASSWORD_HASH", pw_hash)

    login = client.post("/admin/login", json={"username": "trimmedadmin", "password": "testpass123!"})
    assert login.status_code == 200
    tok = login.json()["access_token"]

    # Subsequent admin call must succeed even with trailing whitespace in env var
    r_items = client.get("/admin/items", headers={"Authorization": f"Bearer {tok}"})
    assert r_items.status_code == 200

    # Spoofing left-most X-Forwarded-For must NOT bypass rate limit
    for i in range(5):
        r = client.post(
            "/admin/login",
            json={"username": "trimmedadmin", "password": "wrong"},
            headers={"X-Forwarded-For": f"10.0.0.{i}, 203.0.113.50"},
        )
        assert r.status_code == 401

    blocked = client.post(
        "/admin/login",
        json={"username": "trimmedadmin", "password": "wrong"},
        headers={"X-Forwarded-For": "192.0.2.99, 203.0.113.50"},
    )
    assert blocked.status_code == 429


def test_admin_delete_returned_item_not_found(admin_creds):
    headers = {"Authorization": f"Bearer {admin_creds['token']}"}
    r = client.delete(
        "/admin/returned-items/00000000-0000-0000-0000-000000000000",
        headers=headers,
    )
    assert r.status_code == 404


def test_visit_counter_increments_and_persists():
    before = client.get("/stats").json()
    assert "total_visits" in before

    v1 = client.post("/stats/visit")
    assert v1.status_code == 200
    assert v1.json()["total_visits"] == before["total_visits"] + 1

    v2 = client.post("/stats/visit")
    assert v2.status_code == 200
    assert v2.json()["total_visits"] == before["total_visits"] + 2

    after = client.get("/stats").json()
    assert after["total_visits"] == before["total_visits"] + 2


def test_list_items_sort_and_has_photo():
    db = TestingSessionLocal()
    try:
        older = Item(
            type=ItemType.found,
            category="Bottles",
            block="Canteen",
            date_occurred=datetime.now(IST).date() - timedelta(days=3),
            time_occurred="08:00 AM",
            contact_number="9876543210",
            description="OlderPhotoItemTest",
            image_url="https://res.cloudinary.com/demo/image/upload/sample.jpg",
            status=ItemStatus.active,
            created_at=datetime.now(timezone.utc) - timedelta(days=3),
            expires_at=datetime.now(timezone.utc) + timedelta(days=7),
        )
        newer = Item(
            type=ItemType.found,
            category="Bottles",
            block="Canteen",
            date_occurred=datetime.now(IST).date(),
            time_occurred="11:00 AM",
            contact_number="9876543210",
            description="NewerNoPhotoItemTest",
            image_url=None,
            status=ItemStatus.active,
            created_at=datetime.now(timezone.utc),
            expires_at=datetime.now(timezone.utc) + timedelta(days=10),
        )
        db.add_all([older, newer])
        db.commit()
        older_id, newer_id = str(older.id), str(newer.id)

        with_photo = client.get("/items", params={"has_photo": "true", "search": "ItemTest"}).json()
        assert any(i["id"] == older_id for i in with_photo["items"])
        assert all(i["id"] != newer_id for i in with_photo["items"])

        oldest_first = client.get("/items", params={"sort": "oldest", "category": "Bottles", "block": "Canteen"}).json()
        ids = [i["id"] for i in oldest_first["items"]]
        assert ids.index(older_id) < ids.index(newer_id)
    finally:
        db.close()


def test_admin_global_duplicates_and_csv_export(admin_creds):
    headers = {"Authorization": f"Bearer {admin_creds['token']}"}
    a = post_item(category="Keys", block="Parking", room="SlotA").json()
    b = post_item(category="Keys", block="Parking", room="SlotA").json()

    listed = client.get("/admin/items", params={"limit": 100}, headers=headers).json()["items"]
    item_a = next(i for i in listed if i["id"] == a["id"])
    item_b = next(i for i in listed if i["id"] == b["id"])
    assert item_a["is_possible_duplicate"] is True
    assert item_b["is_possible_duplicate"] is True

    # Confirm cross-page detection works even when limit=1
    page1 = client.get("/admin/items", params={"limit": 1, "page": 1}, headers=headers).json()["items"]
    assert page1[0]["is_possible_duplicate"] is True

    # Confirm CSV export works and requires auth
    assert client.get("/admin/items/export").status_code == 401
    csv_resp = client.get("/admin/items/export", headers=headers)
    assert csv_resp.status_code == 200
    assert "text/csv" in csv_resp.headers.get("content-type", "")
    assert "possible_duplicate" in csv_resp.text
    assert a["id"] in csv_resp.text


def test_default_expiry_is_30_days():
    created = post_item(category="Books").json()
    created_at = datetime.fromisoformat(created["created_at"].replace("Z", "+00:00"))
    expires_at = datetime.fromisoformat(created["expires_at"].replace("Z", "+00:00"))
    delta_days = (expires_at - created_at).total_seconds() / 86400
    assert 29.9 <= delta_days <= 30.1
