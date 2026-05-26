"""Magic-event seeding + admin seeding (used by startup and /admin/magic/*)."""
from __future__ import annotations

import secrets
import uuid
from datetime import timedelta
from typing import Optional

import httpx
from fastapi import APIRouter, Depends, HTTPException

from core import (
    db, logger, _now, _slugify, get_current_admin,
    DEFAULT_VOUCHER_TITLE, DEFAULT_VOUCHER_TEXT, SUPER_ADMIN_EMAIL,
)
from models import AuthMe, MagicCreateRequest, MagicPreview

router = APIRouter()
DEMO_ADMIN_EMAIL = "demo@beatballot.app"

CHART_PARTY_TITLE = "Party-Pilot #1 • Summer House"
CHART_PARTY_LOCATION = "Maya Bay, Balingen"

MAGIC_GENRES = [
    ("Summer House", "summer house"),
    ("90s Pop", "90s pop hits"),
    ("Dance Hits", "dance hits"),
    ("Hip Hop Goldies", "hip hop classics"),
    ("Latin Vibes", "latin pop"),
    ("Rock Anthems", "rock anthems"),
    ("R&B Smoothies", "rnb smooth"),
    ("Synthwave", "synthwave"),
    ("Indie Disco", "indie disco"),
    ("Reggaeton Heat", "reggaeton"),
    ("Funk & Soul", "funk soul classics"),
    ("Top 100 Charts", "pop top hits"),
    ("80s Pop", "80s pop hits"),
    ("Italo Disco", "italo disco"),
    ("Deep House", "deep house"),
]
MAGIC_LOCATIONS = [
    "Club Neon, Berlin", "Maya Bay, Balingen", "Sunset Lounge, Hamburg",
    "Loft 23, München", "Le Garage, Köln", "Studio 909, Frankfurt",
    "Beach Club, Sylt",
]


async def seed_magic_event(force: bool = False, theme: Optional[tuple] = None,
                           location: Optional[str] = None, group_id: Optional[str] = None):
    try:
        if not force:
            any_event = await db.events.find_one({}, {"_id": 0})
            if any_event:
                logger.info("Auto-seed: events already exist, skipping initial Magic Event.")
                return None
            theme = (CHART_PARTY_TITLE.split(" • ")[-1], "summer house")
        if theme is None:
            theme = secrets.choice(MAGIC_GENRES)
        genre_name, itunes_term = theme
        existing_count = await db.events.count_documents({"title": {"$regex": "^(Party-Pilot|Chartparty)"}})
        title = f"Party-Pilot #{existing_count + 1} • {genre_name}"
        location = location or secrets.choice(MAGIC_LOCATIONS)
        # Default: assign to the 'Beispiele' demo group when force=False (boot seed)
        # or when caller didn't specify one.
        if not group_id:
            demo = await _ensure_demo_group()
            group_id = demo["id"]
        event_id = str(uuid.uuid4())
        slug = _slugify(title)
        start = _now() + timedelta(days=7)
        await db.events.insert_one({
            "id": event_id, "slug": slug, "title": title, "genre": genre_name,
            "location": location, "group_id": group_id,
            "event_date": start.replace(hour=21, minute=0, second=0, microsecond=0),
            "voting_end": (start + timedelta(hours=5)).replace(minute=0, second=0, microsecond=0),
            "voucher_threshold": 10, "voucher_enabled": True,
            "voucher_title": DEFAULT_VOUCHER_TITLE, "voucher_text": DEFAULT_VOUCHER_TEXT,
            "show_live_top3": True, "status": "draft", "frozen": False,
            "active": True, "created_at": _now(),
        })
        logger.info(f"Magic Event created (slug={slug}, theme={genre_name}). Fetching songs from iTunes…")
        added = 0
        seen_track_ids = set()
        async with httpx.AsyncClient(timeout=10.0) as http:
            try:
                r = await http.get(
                    "https://itunes.apple.com/search",
                    params={"term": itunes_term, "entity": "song", "limit": 50, "country": "DE"},
                )
                r.raise_for_status()
                results = r.json().get("results", [])
            except Exception as e:
                logger.warning(f"Magic Event iTunes search failed for '{itunes_term}': {e}")
                results = []
            for pick in results:
                if added >= 30:
                    break
                if not pick.get("previewUrl"):
                    continue
                track_id = pick.get("trackId")
                if track_id in seen_track_ids:
                    continue
                seen_track_ids.add(track_id)
                artwork = (pick.get("artworkUrl100") or "").replace("100x100bb", "500x500bb") or None
                await db.songs.insert_one({
                    "id": str(uuid.uuid4()), "event_id": event_id,
                    "title": pick.get("trackName", ""), "artist": pick.get("artistName", ""),
                    "artwork_url": artwork, "preview_url": pick.get("previewUrl"),
                    "spotify_url": None, "order": added,
                })
                added += 1
        logger.info(f"Magic Event '{title}' finished with {added} songs.")
        return {"id": event_id, "slug": slug, "title": title, "song_count": added}
    except Exception as e:
        logger.warning(f"Magic Event seed failed: {e}")
        return None


async def _ensure_demo_group() -> dict:
    """The shared 'Beispiele' group that holds all auto-seeded Magic Events.
    It's owned by the super-admin, public, and gets `is_default=True` so the
    landing-page picks it by default. Demo admin is added as readonly member."""
    existing = await db.groups.find_one({"slug": "beispiele"}, {"_id": 0})
    if existing:
        await db.groups.update_one(
            {"slug": "beispiele"},
            {"$set": {"public": True, "active": True, "is_default": True, "name": "Beispiele"}},
        )
        gid = existing["id"]
    else:
        gid = str(uuid.uuid4())
        g = {
            "id": gid, "slug": "beispiele", "name": "Beispiele",
            "active": True, "public": True, "is_default": True,
            "created_at": _now(),
        }
        await db.groups.insert_one(g.copy())
        logger.info("Demo group 'Beispiele' created.")
    # Owner: super-admin
    if SUPER_ADMIN_EMAIL:
        await db.group_members.update_one(
            {"group_id": gid, "email": SUPER_ADMIN_EMAIL},
            {"$set": {
                "group_id": gid, "email": SUPER_ADMIN_EMAIL, "role": "owner",
                "status": "active", "joined_at": _now(),
            }},
            upsert=True,
        )
    # Co-organizer: demo admin (so they can see & demo the events)
    await db.group_members.update_one(
        {"group_id": gid, "email": DEMO_ADMIN_EMAIL},
        {"$set": {
            "group_id": gid, "email": DEMO_ADMIN_EMAIL, "role": "co_organizer",
            "status": "active", "joined_at": _now(),
        }},
        upsert=True,
    )
    return await db.groups.find_one({"id": gid}, {"_id": 0})


async def seed_admins():
    try:
        if SUPER_ADMIN_EMAIL:
            await db.admin_users.update_one(
                {"email": SUPER_ADMIN_EMAIL},
                {"$setOnInsert": {"email": SUPER_ADMIN_EMAIL, "is_super_admin": True, "created_at": _now()}},
                upsert=True,
            )
        await db.admin_users.update_one(
            {"email": DEMO_ADMIN_EMAIL},
            {"$setOnInsert": {"email": DEMO_ADMIN_EMAIL, "is_super_admin": False, "created_at": _now()}},
            upsert=True,
        )
        logger.info("Auto-seed: admins ensured.")
    except Exception as e:
        logger.warning(f"Auto-seed admins failed: {e}")


@router.get("/admin/magic/preview", response_model=MagicPreview)
async def magic_preview(current: AuthMe = Depends(get_current_admin)):
    g, t = secrets.choice(MAGIC_GENRES)
    loc = secrets.choice(MAGIC_LOCATIONS)
    return MagicPreview(genre=g, itunes_term=t, location=loc)


@router.post("/admin/magic/create")
async def magic_create(payload: MagicCreateRequest, current: AuthMe = Depends(get_current_admin)):
    theme = None
    if payload.genre and payload.itunes_term:
        theme = (payload.genre, payload.itunes_term)
    result = await seed_magic_event(force=True, theme=theme, location=payload.location)
    if not result:
        raise HTTPException(status_code=500, detail="Magic Event konnte nicht angelegt werden")
    return result
