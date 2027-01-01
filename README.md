# 🔵 SRU Lost & Found

<p align="center">
  <img src="frontend/public/og-image.png" alt="SRU Lost & Found" width="700"/>
</p>

<p align="center">
  <b>Report it. Find it. Get it back.</b><br/>
  A full-stack Lost & Found platform built for SR University students to reunite with their lost belongings around campus.
</p>

<p align="center">
  <a href="https://sru-lost-found.vercel.app"><b>🔗 Live App</b></a> ·
  <a href="#-tech-stack">Tech Stack</a> ·
  <a href="#-features">Features</a> ·
  <a href="#-getting-started-locally">Getting Started</a>
</p>

---

## 📖 About

Every semester, students lose (and find) countless items around campus — ID cards, water bottles, earbuds, keys, bags — with no easy way to report or track them. **SRU Lost & Found** solves this with a fast, zero-friction platform where any student can:

- 📤 **Report a lost item** — with category, block, room, date/time, and contact details
- 📥 **Post a found item** — so the owner can find it and claim it
- 🔍 **Search & filter** — by category, block, or keyword across all active posts
- ✅ **Resolve safely** — a private, tokenized link lets only the original poster mark an item as returned
- 🛡️ **Report misuse** — flag prank calls or unusual contact-number behavior
- 🧹 **Self-cleaning** — posts automatically expire and clear out after 30 days to keep the platform clutter-free

Built as a real, deployed tool for SR University — not just a demo.

---

## ✨ Features

| Category | Details |
|---|---|
| **Two-way reporting** | Separate, dedicated flows and pages for Lost items and Found items |
| **Smart location tagging** | Block dropdown dynamically loads real room numbers per block, with manual entry and "None" fallback for open areas |
| **Zero-login MVP** | No signup required to report or browse — contact numbers are visible directly, keeping friction low |
| **Secure resolve flow** | Each post gets a private `manage_token` link — only the poster can mark their own item resolved, preventing prank deletions |
| **Auto-expiry** | Items are automatically purged 30 days after posting via a scheduled Render Cron Job, keeping the database lean |
| **Admin dashboard** | Hidden, authenticated admin panel to moderate posts, review "unusual behaviour" reports, and catch duplicate/prank listings |
| **Abuse reporting** | Students can flag a contact number for harassment or prank calls directly from an item's detail page |
| **FAQ assistant** | Lightweight in-app help widget answering common "how do I…" questions |
| **Live stats** | Hero page shows real-time counts of active reports and successfully reunited items |
| **Mobile-first design** | Fully responsive, built for a student body that's primarily on phones |

---

## 🛠 Tech Stack

**Frontend**
- ⚛️ React (Vite)
- React Router v6
- Deployed on **Vercel**

**Backend**
- ⚡ FastAPI (Python)
- SQLAlchemy + Alembic migrations
- PyJWT + Passlib (bcrypt) for admin auth
- Deployed on **Render**

**Database**
- 🐘 PostgreSQL — hosted on **Supabase**

**Media**
- ☁️ Cloudinary — image hosting for item photos

**Infra**
- Render Cron Job — daily auto-expiry cleanup

---

## 🏗 Architecture

```
┌─────────────┐        HTTPS         ┌──────────────┐        ┌──────────────┐
│   Vercel    │ ───────────────────▶ │    Render     │ ─────▶ │   Supabase   │
│  (React)    │ ◀─────────────────── │  (FastAPI)    │ ◀───── │  (Postgres)  │
└─────────────┘        JSON API      └──────┬───────┘        └──────────────┘
                                             │
                                             ▼
                                      ┌──────────────┐
                                      │  Cloudinary   │
                                      │ (item images) │
                                      └──────────────┘
```

```
LOST-FOUND/
├── frontend/               # React + Vite app (deployed to Vercel)
│   ├── src/
│   │   ├── api/            # Axios client
│   │   ├── components/     # Navbar, ItemCard, modals, FAQ widget, etc.
│   │   ├── pages/          # Hero, Lost/Found feeds, Report form, Admin, Manage post
│   │   └── data/           # Block/room seed data
│   └── vercel.json
└── backend/                # FastAPI app (deployed to Render)
    ├── app/
    │   ├── routers/         # items, reports, stats, admin
    │   ├── models.py        # SQLAlchemy models
    │   ├── schemas.py       # Pydantic schemas
    │   ├── admin_auth.py    # JWT + rate-limited admin login
    │   └── cleanup.py       # Auto-expiry script (run via Render Cron)
    ├── alembic/              # DB migrations
    └── render.yaml
```

---

## 🔒 Security Notes

- **Resolve flow** uses a private, unguessable `manage_token` per post — the public detail page never exposes the resolve button; only someone with the token (from their own submission) can mark an item resolved.
- **Admin panel** is JWT-protected with bcrypt password hashing and rate-limited login attempts. The admin route is intentionally unlinked from the public UI.
- **No `.env` files or secrets are committed** — see `.env.example` in both `frontend/` and `backend/` for the required variables.
- **Reports** referencing a deleted item retain a paper trail (`item_id` set to `NULL` on delete) rather than being silently lost.

---

## 🚀 Getting Started Locally

### Prerequisites
- Node.js 18+
- Python 3.11
- A free [Supabase](https://supabase.com) project (Postgres)
- A free [Cloudinary](https://cloudinary.com) account

### Backend
```bash
cd backend
python -m venv venv
venv\Scripts\activate      # Windows
pip install -r requirements.txt
cp .env.example .env       # fill in your DATABASE_URL, Cloudinary keys, admin secrets
alembic upgrade head
uvicorn app.main:app --reload
```

### Frontend
```bash
cd frontend
npm install
cp .env.example .env       # set VITE_API_BASE_URL=http://localhost:8000
npm run dev
```

Visit `http://localhost:5173` 🎉

---

## 🌍 Deployment

| Layer | Platform | Notes |
|---|---|---|
| Frontend | [Vercel](https://vercel.com) | Root directory: `frontend`, framework: Vite |
| Backend | [Render](https://render.com) | Root directory: `backend`, `PYTHON_VERSION=3.11.9` env var required |
| Database | [Supabase](https://supabase.com) | Use the pooled (Transaction mode) connection string |
| Cleanup | Render Cron Job | Runs `backend/app/cleanup.py` daily |

---

## 👤 Author

**Vengala Gagan**
Pre-final year B.Tech CSE (AI & ML), SR University

- Portfolio: [vengala-gagan.vercel.app](https://vengala-gagan.vercel.app/)
- GitHub: [@Gagan3287](https://github.com/Gagan3287)

---

<p align="center">Built with 🤍 for SR University students</p>
