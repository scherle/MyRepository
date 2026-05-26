# Test Credentials

## Demo Admin (Password Login)
- Endpoint: `POST /api/auth/demo-login`
- Body: `{"password": "sGW4%D§4a87"}`
- Account: `demo@beatballot.app`
- Returns JWT — store under `localStorage['bb_token']`

## Super Admin (Magic-Link Login)
- Email: `steffen@scherle.de`
- Flow:
  1. POST `/api/auth/request-magic-link` with `{"email": "steffen@scherle.de"}`
  2. Response includes `dev_link` (since RESEND_API_KEY is empty in dev)
  3. Extract `token` from the URL query string `?token=...`
  4. POST `/api/auth/verify` with `{"token": "<token>"}`
  5. Response includes JWT `token` → send as `Authorization: Bearer <jwt>`

## Public voting
- No login required. Each browser generates a `guest_id` stored in localStorage under `bb_guest_id`.

## Notes
- Backend: `/app/backend/server.py` (~2300 lines, monolithic)
- Frontend: `/app/frontend/src`
- MongoDB local at 127.0.0.1:27017, DB name from env `DB_NAME`.
- Phase-3/4 tests at `/app/backend/tests/test_phase3_groups_bulkdelete_status.py`.
