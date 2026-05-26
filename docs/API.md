# Party-Pilot – API Reference (concise)

All endpoints prefixed `/api`. Admin endpoints require `Authorization: Bearer <jwt>` from `/api/auth/demo-login` or `/api/auth/verify`.

## Auth (`routes/auth.py`)
| Method | Path | Body | Returns |
|--------|------|------|---------|
| POST | `/auth/request-magic-link` | `{email}` | `{message, dev_link?}` |
| POST | `/auth/verify` | `{token}` | `{token, email, is_super_admin}` |
| POST | `/auth/demo-login` | `{password}` | `{token, email, is_super_admin}` |
| GET  | `/auth/me` | – | `{email, is_super_admin}` |
| GET  | `/` | – | `{status: "ok"}` (health) |

## Admin users
| Method | Path | Notes |
|--------|------|-------|
| GET    | `/admin/users` | List all admin users |
| POST   | `/admin/users` | Add admin by email |
| DELETE | `/admin/users/{email}` | Remove admin |
| POST   | `/admin/reseed-party-pilot` | Force re-seed of Magic event |

## Events (`routes/events.py`)
| Method | Path | Notes |
|--------|------|-------|
| GET    | `/admin/events?group_id=&include_inactive=&inactive_only=` | List, scoped to caller's groups |
| POST   | `/admin/events` | Create event (assigned to personal group if no `group_id`) |
| GET    | `/admin/events/{id}` | Single event with songs |
| PUT    | `/admin/events/{id}` | Update metadata |
| POST   | `/admin/events/{id}/status` | `{status, confirm}` – `confirm=true` required to close or to thaw a frozen event |
| POST   | `/admin/events/{id}/duplicate` | Clone as draft |
| POST   | `/admin/events/{id}/deactivate` | Soft-hide |
| POST   | `/admin/events/{id}/activate` | Un-hide |
| DELETE | `/admin/events/{id}` | **410 Gone** – events cannot be deleted |

### Songs
| Method | Path | Notes |
|--------|------|-------|
| POST   | `/admin/events/{id}/songs` | Add manual song |
| PUT    | `/admin/events/{id}/songs/reorder` | `{song_ids: [...]}` |
| PUT    | `/admin/events/{id}/songs/{song_id}` | Patch |
| DELETE | `/admin/events/{id}/songs/{song_id}` | Single delete |
| POST   | `/admin/events/{id}/songs/bulk-delete` | `{song_ids: [...]}` |
| GET    | `/itunes/search?q=...` | Top-5 most relevant iTunes hits with previewUrl |

## Groups (`routes/groups.py`)
| Method | Path | Notes |
|--------|------|-------|
| GET    | `/admin/groups` | List all groups the caller is member of |
| POST   | `/admin/groups` | Create (caller becomes owner) |
| GET    | `/admin/groups/{id}` | Detail incl. members + `my_role` |
| PUT    | `/admin/groups/{id}` | Rename / toggle `public` |
| POST   | `/admin/groups/{id}/invites` | `{email?, role}` → returns `{token, link}` |
| GET    | `/admin/invites/{token}` | (no auth) – preview invite |
| POST   | `/admin/invites/{token}/accept` | Accept invite |
| PUT    | `/admin/groups/{id}/members/{email}` | Change role / approve pending |
| DELETE | `/admin/groups/{id}/members/{email}` | Remove |
| GET    | `/public/groups` | List public groups for landing-page tabs |
| GET    | `/public/g/{slug}` | Public group landing |

## Public voting (`routes/public.py`)
| Method | Path | Notes |
|--------|------|-------|
| GET    | `/public/events?group=<slug>` | Public events list (filter optional) |
| GET    | `/public/events/{slug}` | Full event + songs |
| POST   | `/public/events/{slug}/rate` | `{guest_id, song_id, rating}` |
| GET    | `/public/events/{slug}/my-ratings?guest_id=` | Resume voting on another device |
| POST   | `/public/events/{slug}/voucher` | `{guest_id, email}` – returns `{code, event_title}` |

## Live / heartbeats (`routes/live.py`)
| Method | Path | Notes |
|--------|------|-------|
| POST   | `/public/events/{slug}/heartbeat` | `{guest_id}` – TTL 30s |
| GET    | `/public/events/{slug}/live` | Anonymous live count |
| GET    | `/admin/events/{id}/live` | Full active-guest list (admin) |
| GET    | `/public/events/{slug}/top3` | Public top-3 ranking |
| GET    | `/public/last-email?guest_id=` | Smart email pre-fill |

## Analytics (`routes/analytics.py`)
| Method | Path | Notes |
|--------|------|-------|
| GET    | `/admin/events/{id}/analytics` | KPIs + ranking |
| GET    | `/admin/events/{id}/vouchers` | JSON voucher list |
| GET    | `/admin/events/{id}/vouchers.csv` | UTF-8-BOM CSV |
| GET    | `/admin/events/{id}/vouchers.pdf` | Voucher checklist PDF |
| GET    | `/admin/events/{id}/charts.pdf` | Charts/ranking PDF |

## Facts (`routes/facts.py`)
| Method | Path | Notes |
|--------|------|-------|
| GET    | `/admin/songs/{song_id}/facts` | Returns cached or freshly-generated facts (LLM) |
| POST   | `/admin/songs/{song_id}/facts/regenerate` | Force regenerate |
| PATCH  | `/admin/songs/{song_id}/facts/{idx}` | `{approved?, text?}` |
| GET    | `/public/songs/{song_id}/facts` | Approved facts only (Bar-Modus consumer) |

## Share cards (`routes/share.py`)
| Method | Path | Notes |
|--------|------|-------|
| GET    | `/admin/events/{id}/share/{fmt}` | `fmt ∈ {a4, story, post, banner}` → PNG |

## Magic events (`seed.py`)
| Method | Path | Notes |
|--------|------|-------|
| GET    | `/admin/magic/preview` | Random `{genre, itunes_term, location}` suggestion |
| POST   | `/admin/magic/create` | `{genre?, itunes_term?, location?}` – creates new event with 30 iTunes songs |

## Error conventions
- `400` – validation / business rule (e.g. confirmation missing)
- `401` – missing/invalid JWT
- `403` – authenticated but no permission
- `404` – resource missing
- `409` – conflict (e.g. trying to edit songs on a frozen event)
- `410` – gone (events can't be deleted)
- `502` – external integration failed (iTunes, LLM)
