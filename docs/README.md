# Party-Pilot – Claude Code Handoff

Diese `/app/docs/` Sammlung dokumentiert den Stand der App für einen Umzug von der Emergent-Plattform zu **Claude Code** (lokale Entwicklung mit dem Anthropic CLI).

| Datei | Inhalt |
|-------|--------|
| [VISION.md](./VISION.md) | Produkt-Vision, Personas, Core-Loops, Strategic Bets |
| [ARCHITECTURE.md](./ARCHITECTURE.md) | Repo-Layout, Stack, Hosting-Modell, Auth-Flow, Status-Workflow |
| [DATA_MODEL.md](./DATA_MODEL.md) | Alle Mongo-Collections, Felder, Indizes, Konventionen |
| [API.md](./API.md) | Vollständige REST-Endpoint-Referenz |
| [BACKLOG.md](./BACKLOG.md) | Priorisierter Backlog inkl. erledigter Phasen |
| [SETUP.md](./SETUP.md) | Lokales Setup (MongoDB, venv, frontend) ohne Emergent-Plattform |

## Schneller Einstieg

1. Mongo lokal: `mongod` (oder Docker `mongo:7`), DB-Name in `backend/.env` setzen
2. Backend: `cd backend && python -m venv .venv && source .venv/bin/activate && pip install -r requirements.txt && uvicorn server:app --reload --port 8001`
3. Frontend: `cd frontend && yarn install && yarn start`
4. `.env`-Variablen ausfüllen (siehe [SETUP.md](./SETUP.md))
5. Demo-Login: `sGW4%D§4a87` für `demo@beatballot.app`

## Wichtigste „Don'ts"

- **Niemals** `_id` in API-Responses leaken – immer `{"_id": 0}` Projection verwenden
- **Niemals** `datetime.utcnow()` – immer `datetime.now(timezone.utc)`
- **Niemals** harte ENV-Defaults im Code (siehe `core.py` – `os.environ.get(...)` mit explizitem Default, nicht `os.environ[...]`)
- **Niemals** den `/api`-Prefix vergessen – sonst routet das Emergent-Ingress nicht richtig (relevant nur, wenn ihr noch auf Emergent deployt)
- **Niemals** Frontend-API-Calls hart-kodieren – immer `process.env.REACT_APP_BACKEND_URL`
