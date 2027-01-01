import os
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from dotenv import load_dotenv

load_dotenv()

from app.database import engine, Base
from app.routers import admin, items, reports, stats

# Auto-create tables on startup (useful for local dev with SQLite;
# on production Render, Alembic handles migrations instead)
Base.metadata.create_all(bind=engine)

app = FastAPI(
    title="SRU Lost & Found API",
    version="1.0.0",
    description="Backend for SR University Campus Lost & Found platform",
)

# ─── CORS ────────────────────────────────────────────────────────────────────
raw_origins = os.getenv("ALLOWED_ORIGINS", "http://localhost:5173,http://127.0.0.1:5173")
origins = [o.strip() for o in raw_origins.split(",") if o.strip()]

app.add_middleware(
    CORSMiddleware,
    allow_origins=origins,
    allow_credentials=False,
    allow_methods=["GET", "POST", "PATCH", "DELETE", "OPTIONS"],
    allow_headers=["Authorization", "Content-Type", "Accept", "Cache-Control"],
)

# ─── Routers ─────────────────────────────────────────────────────────────────
app.include_router(admin.router)
app.include_router(items.router)
app.include_router(reports.router)
app.include_router(stats.router)


@app.get("/health")
def health():
    return {"status": "ok"}
