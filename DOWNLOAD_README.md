# Party-Pilot – Source Bundle (Handover)

Dieser Tarball ist das **vollständige Onboarding-Paket** für jede:n neue:n Entwickler:in. Stand: 2026-05.

## TL;DR

Du bist neu im Projekt? Lies in dieser Reihenfolge:

1. **`docs/README.md`** – 30 Sekunden Einstieg + Don'ts
2. **`docs/VISION.md`** – Was bauen wir und für wen? (5 min)
3. **`docs/SETUP.md`** – Lokales Setup (Backend + Frontend + MongoDB)
4. **`docs/ARCHITECTURE.md`** – Stack-Übersicht, Auth, Status-Workflow
5. **`docs/API.md`** + **`docs/DATA_MODEL.md`** – Referenz beim Coden
6. **`docs/BACKLOG.md`** – Was steht als nächstes an?
7. **`memory/PRD.md`** – Vollständiges Produktdokument (Original)
8. **`memory/test_credentials.md`** – Demo-Logins für Tests

## Inhalt des Archivs

```
DOWNLOAD_README.md      ← du bist hier
backend/                FastAPI – server.py, core.py, routes/, models.py, seed.py, tests/, .env, requirements.txt
frontend/               React (CRA) – src/, public/, package.json, yarn.lock, tailwind.config.js, .env
docs/                   Handover-Dokumentation (siehe oben)
memory/                 PRD + Test-Credentials
```

**Nicht enthalten:** `node_modules/`, `__pycache__/`, `.venv/`, Build-Artefakte, `.git`, Test-Reports, `.pytest_cache/`. Das wird mit `yarn install` / `pip install -r requirements.txt` automatisch wiederhergestellt.

## Quick Start nach dem Auspacken

```bash
tar -xzf party-pilot-source-YYYY-MM-DD.tar.gz
cd party-pilot-source-YYYY-MM-DD

# Backend
cd backend
python3.11 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
# Optional, für LLM-generierte Song-Fakten:
pip install emergentintegrations --extra-index-url https://d33sy5i8bnduwe.cloudfront.net/simple/
uvicorn server:app --reload --port 8001 &

# Frontend (in zweitem Terminal)
cd ../frontend
yarn install
yarn start
```

Demo-Login: `demo@beatballot.app` / Passwort siehe `memory/test_credentials.md`.

## Wichtige `.env`-Variablen (Pflicht)

### `backend/.env`

```
MONGO_URL=mongodb://127.0.0.1:27017
DB_NAME=partypilot
JWT_SECRET=<langer-random-string>
SUPER_ADMIN_EMAIL=du@example.com
DEMO_LOGIN_PASSWORD=sGW4%D§4a87
AUTO_SEED=true
```

### `frontend/.env`

```
REACT_APP_BACKEND_URL=http://localhost:8001
```

Detailliertes Setup, optionale Variablen (SMTP, LLM-Key, Emergent-spezifika) → `docs/SETUP.md`.

## Tests

```bash
cd backend
REACT_APP_BACKEND_URL="http://localhost:8001" python -m pytest tests/ -v
```

Erwartetes Ergebnis: **51 passed, 1 skipped**.

## Sicherheitshinweis

Dieses Archiv enthält die aktuellen `.env`-Dateien, **inklusive aller Secrets** (JWT-Key, SMTP-Credentials, ggf. LLM-Key).
- Vor dem Hochladen auf GitHub die `.env`-Dateien **rausnehmen oder neu generieren**.
- `JWT_SECRET` für Production immer frisch erzeugen, sonst sind alte Admin-Tokens weiter gültig.

## Lizenz & Kontakt

Eigentümer: Steffen Scherle · party-pilot@scherle.de · +49 171 2229796
Lizenz: bisher proprietär, kein Open-Source-Push geplant.
