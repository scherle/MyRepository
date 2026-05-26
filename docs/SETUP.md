# Party-Pilot – Lokales Setup (außerhalb Emergent)

## Voraussetzungen

- Python 3.11+
- Node 18+
- Yarn (`npm i -g yarn`)
- MongoDB 6 oder 7 (lokal oder Docker)
- (Optional) `mkcert` für HTTPS in Dev

## 1. MongoDB starten

```bash
docker run --rm -d -p 27017:27017 --name party-pilot-mongo mongo:7
# oder lokal installiert:
mongod --dbpath /var/lib/mongodb
```

## 2. Backend einrichten

```bash
cd /app/backend
python -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
# Optional: Emergent LLM Library für Bar-Modus-Fakten
pip install emergentintegrations --extra-index-url https://d33sy5i8bnduwe.cloudfront.net/simple/
```

`/app/backend/.env` (minimal):

```
MONGO_URL=mongodb://127.0.0.1:27017
DB_NAME=partypilot
JWT_SECRET=ein_langes_zufaelliges_secret
SUPER_ADMIN_EMAIL=du@example.com
DEMO_LOGIN_PASSWORD=sGW4%D§4a87
AUTO_SEED=true
CORS_ORIGINS=http://localhost:3000

# Optional – Mail
SMTP_HOST=
SMTP_PORT=587
SMTP_USER=
SMTP_PASSWORD=
SMTP_FROM=
SMTP_FROM_NAME=Party-Pilot
SMTP_SECURITY=tls

# Optional – Bar-Modus Fakten (Claude über Emergent)
EMERGENT_LLM_KEY=sk-emergent-...

# Public URL für Magic-Link & QR
APP_PUBLIC_URL=http://localhost:3000
```

Server starten:

```bash
uvicorn server:app --reload --host 0.0.0.0 --port 8001
```

## 3. Frontend einrichten

```bash
cd /app/frontend
yarn install
```

`/app/frontend/.env`:

```
REACT_APP_BACKEND_URL=http://localhost:8001
WDS_SOCKET_PORT=3000
```

Frontend starten:

```bash
yarn start
```

→ Browser auf `http://localhost:3000`

## 4. Demo-Daten

Beim ersten Backend-Start (mit `AUTO_SEED=true`) wird automatisch:

1. Ein Super-Admin angelegt (`SUPER_ADMIN_EMAIL`)
2. Ein Demo-Admin angelegt (`demo@beatballot.app`)
3. Eine **Beispiele**-Gruppe angelegt (`/g/beispiele`, public)
4. Ein Party-Pilot-Magic-Event mit 30 iTunes-Songs befüllt

Demo-Login: `/admin/login` → Passwort `sGW4%D§4a87`

## 5. Tests laufen lassen

```bash
cd /app/backend
REACT_APP_BACKEND_URL="http://localhost:8001" python -m pytest tests/ -v
```

Erwartetes Ergebnis: 51 passed, 1 skipped.

## 6. Produktivdeployment (Vorschlag)

| Komponente | Empfehlung |
|------------|------------|
| Backend     | Render / Fly.io / Railway – Dockerfile mit `uvicorn server:app` |
| Frontend    | Vercel / Cloudflare Pages – Build mit `yarn build` |
| MongoDB     | MongoDB Atlas (M0 free tier reicht für den Anfang) |
| DNS / TLS   | Cloudflare + Let's Encrypt |
| Mail        | Resend (`RESEND_API_KEY`) oder eigener SMTP (Strato, Mailgun) |
| Monitoring  | Sentry für Backend + Frontend, UptimeRobot für `/api/` Health |

## 7. Migration von Emergent

- **Daten**: `mongodump` aus dem Emergent-Pod, `mongorestore` in eigener DB
- **Secrets**: `.env` neu generieren – JWT_SECRET muss neu gesetzt werden (existierende Tokens werden ungültig)
- **Routing**: lokal/Vercel keine `/api`-Prefix-Magie nötig – FastAPI mountet `/api` selbst (`api = APIRouter(prefix="/api")`)
- **Hot-Reload**: Statt Supervisor → einfach `uvicorn --reload` + `yarn start`

## 8. Wichtigste Befehle (Quick Reference)

```bash
# Backend neu starten
sudo supervisorctl restart backend     # auf Emergent
uvicorn server:app --reload            # lokal

# Frontend Hot-Reload (auf Emergent automatisch via yarn start)
yarn start                              # lokal

# Lint
cd backend && ruff check .
cd frontend && yarn lint

# Pytest
REACT_APP_BACKEND_URL="..." python -m pytest tests/

# DB reset (Vorsicht!)
mongosh partypilot --eval "db.dropDatabase()"
```
