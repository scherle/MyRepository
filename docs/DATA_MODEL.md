# Party-Pilot – MongoDB Data Model

Snapshot of all collections, indexes and the shape of documents. Times are stored as BSON `datetime` (UTC – use `datetime.now(timezone.utc)`); on read normalise via `dt.tzinfo or dt.replace(tzinfo=timezone.utc)`.

> All Mongo `_id` is excluded from API responses via projection `{"_id": 0}`. Domain ids are UUID-v4 strings stored in the explicit `id` field on the document.

## `events`

| Field | Type | Notes |
|-------|------|-------|
| `id` | `str` (uuid) | unique |
| `slug` | `str` | unique, kebab-case + random suffix |
| `title` | `str` | |
| `genre` | `str?` | |
| `location` | `str` | |
| `event_date` | `datetime` | when the party is |
| `voting_end` | `datetime` | voting auto-closes after this |
| `voucher_threshold` | `int` | min ratings to claim voucher |
| `voucher_enabled` | `bool` | per-event toggle |
| `voucher_title` | `str` | overrides default ("Hol dir deinen Drink-Gutschein") |
| `voucher_text` | `str` | supports `{threshold}` & `{s}` placeholders |
| `show_live_top3` | `bool` | top-3 widget visibility |
| `countdown_start_rank` | `int?` | (Bar-Modus – planned, currently unused) |
| `now_playing_song_id` | `str?` | (Bar-Modus – planned) |
| `status` | `"draft" \| "active" \| "closed"` | UI gates voting on this |
| `frozen` | `bool` | flipped to true on first rating; locks songlist |
| `active` | `bool` | soft-delete flag |
| `group_id` | `str?` (uuid) | FK → `groups.id` |
| `created_at` | `datetime` | |

Indexes: `id` (unique), `slug` (unique).

## `songs`

| Field | Type | Notes |
|-------|------|-------|
| `id` | `str` (uuid) | unique |
| `event_id` | `str` (uuid) | FK → events |
| `title`, `artist` | `str` | |
| `artwork_url`, `preview_url`, `spotify_url` | `str?` | |
| `order` | `int` | for drag-reorder |

Indexes: `id` (unique), `(event_id, order)`.

## `ratings`

| Field | Type | Notes |
|-------|------|-------|
| `event_id`, `song_id` | `str` | |
| `guest_id` | `str` (uuid) | from `localStorage['bb_guest_id']` |
| `rating` | `int` 1..5 | |
| `updated_at` | `datetime` | |

Indexes: `(event_id, song_id, guest_id)` unique.

## `vouchers`

| Field | Type | Notes |
|-------|------|-------|
| `code` | `str` | e.g. `KEKS-85` |
| `event_id`, `guest_id` | `str` | |
| `email` | `str` | required for issuance |
| `created_at` | `datetime` | |

Indexes: `(event_id, guest_id)` unique.

## `magic_links`

| Field | Type | Notes |
|-------|------|-------|
| `token` | `str` | unique |
| `email` | `str` | lower-cased |
| `expires_at` | `datetime` | TTL index → auto-purge after 1h |
| `used` | `bool` | |
| `created_at` | `datetime` | |

Indexes: `token` (unique), `expires_at` (TTL 3600s).

## `admin_users`

| Field | Type | Notes |
|-------|------|-------|
| `email` | `str` | unique |
| `is_super_admin` | `bool` | only set for `SUPER_ADMIN_EMAIL` |
| `created_at` | `datetime` | |

Indexes: `email` (unique). Super-admin is implicit if email matches `SUPER_ADMIN_EMAIL`, even without a doc.

## `heartbeats`

| Field | Type | Notes |
|-------|------|-------|
| `event_id`, `guest_id` | `str` | |
| `last_seen` | `datetime` | TTL index → auto-purge after 10 min |

Indexes: `(event_id, guest_id)` unique, `last_seen` (TTL 600s).

## `song_facts`

| Field | Type | Notes |
|-------|------|-------|
| `song_id` | `str` | unique |
| `facts` | `list[{text: str, approved: bool}]` | up to 10 items |
| `created_at` | `datetime` | when LLM was last called |

Indexes: `song_id` (unique).

## `groups`

| Field | Type | Notes |
|-------|------|-------|
| `id` | `str` (uuid) | |
| `slug` | `str` | unique |
| `name` | `str` | |
| `active` | `bool` | soft-flag |
| `public` | `bool` | drives `/public/groups` visibility |
| `is_personal` | `bool?` | true for auto-created per-user groups |
| `is_default` | `bool?` | true for `beispiele` |
| `created_at` | `datetime` | |

Indexes: `slug` (unique).

## `group_members`

| Field | Type | Notes |
|-------|------|-------|
| `group_id`, `email` | `str` | |
| `role` | `"owner" \| "co_organizer" \| "readonly"` | |
| `status` | `"active" \| "pending"` | invite-link without email starts as pending |
| `joined_at` | `datetime` | |
| `is_personal` | `bool?` | true for auto-created per-user group memberships |

Indexes: `(group_id, email)` unique.

## `group_invites`

| Field | Type | Notes |
|-------|------|-------|
| `token` | `str` | unique |
| `group_id` | `str` | |
| `email` | `str?` | if set → direct active join; if null → pending |
| `role` | `"co_organizer" \| "readonly"` | owner cannot be invited |
| `used` | `bool` | one-shot |
| `created_at`, `expires_at`, `used_at` | `datetime` | 14-day expiry |

Indexes: `token` (unique).

## Mongo ObjectId discipline

The codebase NEVER returns `_id`. Every read uses `{"_id": 0}` projection. Every write reuses `.copy()` to avoid Mongo mutating the dict with an `_id`. If you spot a `_id` field leaking via API responses, this is a regression that breaks JSON serialization for downstream consumers.
