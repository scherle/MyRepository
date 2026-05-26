# Party-Pilot – Architecture

> Snapshot for the **Claude Code** migration. Reflects the codebase as of 2026-05.

## High-level diagram

```
┌───────────────────────┐         HTTPS         ┌──────────────────────────────┐
│   Browser (React)     │ ────────────────────▶ │  FastAPI (uvicorn) on :8001  │
│   Vite-served prod    │ ◀──────────────────── │  All routes under /api/*     │
└───────────┬───────────┘                       └──────────┬───────────────────┘
            │                                              │
            │ axios baseURL = REACT_APP_BACKEND_URL+/api    │ Motor (async)
            │ JWT in localStorage (`bb_token`)              ▼
            │ Guest-ID in localStorage (`bb_guest_id`)   ┌─────────────────────┐
            ▼                                            │  MongoDB local      │
   ┌────────────────────┐                                │  (DB_NAME env var)  │
   │  Public landing /  │                                └─────────────────────┘
   │  /e/<slug> voting  │                                            ▲
   │  /admin/*         │                                            │
   └────────────────────┘                                            │
                                                                    │
   Outbound integrations (called from FastAPI):                     │
     • iTunes Search API (no key)                                   │
     • Anthropic Claude Sonnet 4.5 via Emergent LLM Key (song facts)│
     • Strato SMTP / Resend (magic-link emails)                     │
                                                                    │
   Planned:                                                         │
     • Spotify Web API (playlist auto-export, OAuth per owner)      │
     • Stripe (subscription per group)                              │
```

## Repo layout

```
/app
├── backend/
│   ├── server.py            ▸ FastAPI entrypoint, CORS, startup/shutdown, router mounting
│   ├── core.py              ▸ env, db client, JWT helpers, _slugify, mail (SMTP/Resend), get_current_admin
│   ├── models.py            ▸ ALL Pydantic models (Auth, Event, Song, Group, Public, Facts)
│   ├── seed.py              ▸ Magic-event seeding, demo-group bootstrap, /admin/magic/* endpoints
│   ├── requirements.txt
│   ├── .env                 ▸ MONGO_URL, DB_NAME, JWT_SECRET, SMTP_*, AUTO_SEED, EMERGENT_LLM_KEY
│   ├── routes/
│   │   ├── auth.py          ▸ magic-link, demo-login, admin users
│   │   ├── events.py        ▸ events CRUD, songs CRUD, status workflow, iTunes search
│   │   ├── groups.py        ▸ groups CRUD, members, invites, /public/g/<slug>, /public/groups
│   │   ├── public.py        ▸ public event listing, rating, voucher claim
│   │   ├── analytics.py     ▸ event analytics + charts.pdf + vouchers.csv/.pdf
│   │   ├── live.py          ▸ heartbeat, top3, live activity
│   │   ├── facts.py         ▸ LLM-generated song facts + approval
│   │   └── share.py         ▸ PNG share-card renderer
│   └── tests/
│       ├── backend_test.py                       (smoke + iterations 1-3)
│       └── test_phase3_groups_bulkdelete_status.py (Phase 3-4 features)
│
├── frontend/
│   ├── public/
│   │   ├── index.html
│   │   └── favicon.svg
│   ├── src/
│   │   ├── App.js                  ▸ React Router, AuthProvider, route definitions
│   │   ├── index.css               ▸ Tailwind, custom brand colors, grain-overlay
│   │   ├── components/
│   │   │   ├── AdminShell.jsx      ▸ nav, group switcher, logout
│   │   │   ├── AnalyticsContent.jsx▸ KPIs, ranking, share lightbox, facts manager (shared)
│   │   │   ├── Footer.jsx
│   │   │   └── ui/                 ▸ Shadcn (button, dialog, input, label, sonner, tabs)
│   │   ├── lib/
│   │   │   ├── api.js              ▸ axios instance, baseURL = REACT_APP_BACKEND_URL+'/api'
│   │   │   ├── auth.js             ▸ AuthProvider, useAuth, JWT in `bb_token`
│   │   │   └── utils.js
│   │   └── pages/
│   │       ├── LandingPage.jsx         ▸ public landing + group tabs
│   │       ├── PublicEventPage.jsx     ▸ guest voting (/e/<slug>)
│   │       ├── AdminLogin.jsx          ▸ Magic-link + Demo-password
│   │       ├── AdminDashboard.jsx      ▸ events grid + create dialog
│   │       ├── AdminEventEdit.jsx      ▸ Songs / Auswertung / Event-Daten tabs
│   │       ├── AdminAnalytics.jsx      ▸ standalone analytics route
│   │       ├── AdminGroups.jsx         ▸ groups CRUD + roles + invites
│   │       ├── AdminUsers.jsx          ▸ super-admin user management
│   │       ├── StagePage.jsx           ▸ Bar-Modus (/admin/events/:id/stage)
│   │       ├── InviteAccept.jsx        ▸ /admin/invite/:token landing
│   │       ├── Impressum.jsx
│   │       └── Datenschutz.jsx
│   └── package.json
│
├── docs/                    ▸ This Claude-Code handoff folder
│   ├── VISION.md
│   ├── ARCHITECTURE.md (you are here)
│   ├── BACKLOG.md
│   ├── DATA_MODEL.md
│   └── API.md
└── memory/                  ▸ PRD + test creds (consumed by previous E1 agents)
    ├── PRD.md
    └── test_credentials.md
```

## Frontend stack

- React 18 + React Router 6
- Tailwind 3 + Shadcn-UI (only the components we need — see `components/ui/`)
- `dnd-kit` for song reorder
- `lucide-react` icons (avoid emoji icons)
- `qrcode.react` for voucher QR
- `axios` for API
- `sonner` for toasts (re-exported from `components/ui/sonner.tsx`)
- No state-management library – React state + localStorage is enough

### Brand tokens (Tailwind)

| Token              | Hex       | Use                                       |
| ------------------ | --------- | ----------------------------------------- |
| `brand-primary`    | `#FF107A` | Hot pink, primary CTAs, ratings           |
| `brand-secondary`  | `#00F0FF` | Cyan, accents, links, "live" indicators   |
| `brand-success`    | `#39FFB6` | Green, "active" / live count              |
| `brand-error`      | `#FF4D4D` |                                          |
| `bg-secondary`     | `#0A0A0E` | Card background                          |
| Headings           | Outfit    | `font-heading` class                      |
| Body / mono        | Manrope   | default                                  |

### LocalStorage keys

| Key                            | Purpose                                            |
| ------------------------------ | -------------------------------------------------- |
| `bb_token`                     | Admin JWT (14-day expiry)                          |
| `bb_guest_id`                  | Anonymous guest id (UUID v4)                       |
| `chartparty_active_group`      | Currently selected group in AdminShell switcher    |
| `stage_reveal_rank`            | Bar-Modus: which rank to reveal as "now playing"   |
| `stage_hide_upcoming`          | Bar-Modus: hide ranks above current reveal         |

> Note: `chartparty_*` keys kept for backward compatibility despite the rebrand to Party-Pilot.

## Backend stack

- Python 3.11, FastAPI 0.115+, Pydantic v2
- Motor (async MongoDB driver, currently v3.6)
- `PyJWT` for tokens
- `reportlab` 4 for PDF generation
- `Pillow` + `qrcode` for PNG share-card rendering
- `emergentintegrations` for LLM access (Claude Sonnet 4.5 via Emergent universal LLM key)
- `resend` (optional) as SMTP fallback
- All routes prefixed `/api` – mounted in `server.py`:

```python
api = APIRouter(prefix="/api")
api.include_router(auth_routes.router)
api.include_router(events_routes.router)
api.include_router(groups_routes.router)
api.include_router(public_routes.router)
api.include_router(analytics_routes.router)
api.include_router(live_routes.router)
api.include_router(facts_routes.router)
api.include_router(share_routes.router)
api.include_router(seed_module.router)
app.include_router(api)
```

## Hosting model (current)

- Single Kubernetes pod via Emergent platform
- Supervisor manages two processes: `frontend` (yarn start on :3000), `backend` (uvicorn server:app on :8001)
- Ingress: any URL prefixed `/api` goes to :8001, everything else to :3000
- Hot reload on both, restart only needed for `.env` changes / new pip deps
- `/opt/plugins-venv` is the Python venv used by uvicorn (not `/root/.venv`)

## Known operational gotcha

- The pod-venv (`/opt/plugins-venv`) sometimes loses installed packages on pod recycling. If `motor` or `emergentintegrations` are missing, reinstall with:
  ```bash
  /opt/plugins-venv/bin/python -m pip install -r /app/backend/requirements.txt
  /opt/plugins-venv/bin/python -m pip install emergentintegrations \
      --extra-index-url https://d33sy5i8bnduwe.cloudfront.net/simple/
  sudo supervisorctl restart backend
  ```
- For Claude Code / self-hosted: stick all deps in `requirements.txt`, no `--extra-index-url` needed except for `emergentintegrations` (Emergent-internal package).

## Status workflow (events)

```
        ┌──────────┐  Voting jetzt aktivieren  ┌──────────┐
        │  draft   │ ─────────────────────────▶│  active  │
        └──────────┘                            └──────────┘
              ▲                                       │ Voting beenden (confirm=true)
              │ Zurück in Entwurf                     ▼
              │  (confirm=true wenn frozen)     ┌──────────┐
              └─────────────────────────────────│  closed  │
                                                └──────────┘

  `frozen=true` wird beim ersten eingehenden Rating gesetzt – ab dann ist
  die Songliste revisionssicher gesperrt (Drag/Add/Delete deaktiviert),
  egal in welchem Status.
```

## Auth flow

1. **Magic-Link**: `POST /api/auth/request-magic-link` → SMTP mails a `?token=...` URL (15 min TTL) → user opens `/admin/verify?token=...` → `POST /api/auth/verify` returns JWT.
2. **Demo-Login**: `POST /api/auth/demo-login` with the shared password (`sGW4%D§4a87`) returns a JWT for `demo@beatballot.app` (a co-organiser of the "Beispiele" group).
3. Frontend stores JWT in `localStorage['bb_token']`; axios attaches `Authorization: Bearer <jwt>` for every `/admin/*` call.
4. The super-admin is `steffen@scherle.de` (from `SUPER_ADMIN_EMAIL` env).

## Group-permission model

| Role            | Read events | Edit events | Manage members | Manage subscription (later) |
| --------------- | ----------- | ----------- | -------------- | --------------------------- |
| `owner`         | ✓           | ✓           | ✓              | ✓                           |
| `co_organizer`  | ✓           | ✓           |                |                             |
| `readonly`      | ✓           |             |                |                             |

- Every admin user has at least a "personal group" (auto-created on first `/admin/groups` GET, slug = user-name-suffix, `is_personal=true`, private by default).
- Demo group `Beispiele` (slug `beispiele`) is bootstrapped on startup, holds all seeded Party-Pilot events, `public=true`, `is_default=true`.

## Testing

- `pytest` lives in `/app/backend/tests/`
- Two test files: `backend_test.py` (smoke + iterations 1-3) and `test_phase3_groups_bulkdelete_status.py` (Phase 3+ features)
- Tests hit the **deployed** API at `REACT_APP_BACKEND_URL` (preview URL) via `requests` – no in-process TestClient.
- Run with `REACT_APP_BACKEND_URL="..." python -m pytest`
- Last run: **51 passed, 1 skipped, 0 failed**.
