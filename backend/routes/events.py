"""Event + song + iTunes routes. Also exports helpers reused elsewhere."""
from __future__ import annotations

import uuid
from typing import List, Optional

import httpx
from fastapi import APIRouter, Depends, HTTPException, Query

from core import (
    db, logger, _now, _slugify, get_current_admin,
    DEFAULT_VOUCHER_TITLE, DEFAULT_VOUCHER_TEXT, EVENT_STATUSES,
)
from models import (
    AuthMe, BulkDeleteRequest, Event, EventCreate, EventStatusUpdate, EventUpdate,
    ReorderRequest, Song, SongCreate, SongUpdate,
)
from routes.groups import _ensure_personal_group, _get_member  # noqa

router = APIRouter()


# --------------------------- Helpers (also imported by other modules) ----------
async def _aggregate_event_stats(event_ids: List[str]) -> dict:
    if not event_ids:
        return {}
    stats: dict = {eid: {"total_ratings": 0, "unique_guests": 0, "vouchers_count": 0} for eid in event_ids}
    rating_pipe = [
        {"$match": {"event_id": {"$in": event_ids}}},
        {"$group": {"_id": "$event_id", "total": {"$sum": 1},
                    "guests": {"$addToSet": "$guest_id"}}},
    ]
    async for r in db.ratings.aggregate(rating_pipe):
        s = stats.setdefault(r["_id"], {"total_ratings": 0, "unique_guests": 0, "vouchers_count": 0})
        s["total_ratings"] = r["total"]
        s["unique_guests"] = len(r.get("guests") or [])
    voucher_pipe = [
        {"$match": {"event_id": {"$in": event_ids}}},
        {"$group": {"_id": "$event_id", "count": {"$sum": 1}}},
    ]
    async for r in db.vouchers.aggregate(voucher_pipe):
        stats.setdefault(r["_id"], {"total_ratings": 0, "unique_guests": 0, "vouchers_count": 0})["vouchers_count"] = r["count"]
    return stats


async def _event_doc_to_model(doc: dict, songs: Optional[List[Song]] = None,
                              stats: Optional[dict] = None) -> Event:
    if songs is None:
        songs_docs = await db.songs.find({"event_id": doc["id"]}, {"_id": 0}).sort("order", 1).to_list(length=1000)
        songs = [Song(**s) for s in songs_docs]
    s = stats or {"total_ratings": 0, "unique_guests": 0, "vouchers_count": 0}
    return Event(
        id=doc["id"], slug=doc["slug"], title=doc["title"], genre=doc.get("genre"),
        location=doc["location"], event_date=doc["event_date"], voting_end=doc["voting_end"],
        voucher_threshold=int(doc.get("voucher_threshold") or 10),
        voucher_enabled=bool(doc.get("voucher_enabled", True)),
        voucher_title=doc.get("voucher_title") or DEFAULT_VOUCHER_TITLE,
        voucher_text=doc.get("voucher_text") or DEFAULT_VOUCHER_TEXT,
        show_live_top3=bool(doc.get("show_live_top3", True)),
        countdown_start_rank=doc.get("countdown_start_rank"),
        now_playing_song_id=doc.get("now_playing_song_id"),
        active=bool(doc.get("active", True)),
        status=doc.get("status") or ("active" if doc.get("frozen") else "draft"),
        frozen=bool(doc.get("frozen", False)),
        group_id=doc.get("group_id"),
        created_at=doc["created_at"], songs=songs,
        total_ratings=s["total_ratings"], unique_guests=s["unique_guests"],
        vouchers_count=s["vouchers_count"],
    )


async def _ensure_songs_editable(event_id: str):
    evt = await db.events.find_one({"id": event_id}, {"_id": 0})
    if not evt:
        raise HTTPException(status_code=404, detail="Event nicht gefunden")
    if evt.get("frozen"):
        raise HTTPException(
            status_code=409,
            detail="Songs können nicht mehr bearbeitet werden – das Event wurde bereits aktiviert (revisionssicher).",
        )
    return evt


# ------------------------------ EVENTS -------------------------------------
@router.get("/admin/events", response_model=List[Event])
async def list_events(
    inactive_only: bool = False,
    include_inactive: bool = False,
    group_id: Optional[str] = None,
    current: AuthMe = Depends(get_current_admin),
):
    email = current.email.lower()
    member_docs = await db.group_members.find({"email": email, "status": "active"}, {"_id": 0}).to_list(length=200)
    my_group_ids = [m["group_id"] for m in member_docs]
    if not my_group_ids:
        await _ensure_personal_group(email)
        member_docs = await db.group_members.find({"email": email, "status": "active"}, {"_id": 0}).to_list(length=200)
        my_group_ids = [m["group_id"] for m in member_docs]
    if group_id:
        if group_id not in my_group_ids:
            raise HTTPException(status_code=403, detail="Keine Berechtigung in dieser Gruppe")
        gid_filter: dict = {"group_id": group_id}
    else:
        gid_filter = {"$or": [
            {"group_id": {"$in": my_group_ids}},
            {"group_id": {"$exists": False}},
            {"group_id": None},
        ]}
    if inactive_only:
        base = {"active": False}
    elif include_inactive:
        base = {}
    else:
        base = {"active": {"$ne": False}}
    query = {**base, **gid_filter}
    docs = await db.events.find(query, {"_id": 0}).sort("created_at", -1).to_list(length=500)
    event_ids = [d["id"] for d in docs]
    all_songs = await db.songs.find({"event_id": {"$in": event_ids}}, {"_id": 0}).sort("order", 1).to_list(length=20000)
    songs_by_event: dict = {}
    for s in all_songs:
        songs_by_event.setdefault(s["event_id"], []).append(
            Song(**{k: s[k] for k in ("id", "title", "artist", "artwork_url", "preview_url", "spotify_url", "order")})
        )
    stats_by_event = await _aggregate_event_stats(event_ids)
    return [
        await _event_doc_to_model(d, songs_by_event.get(d["id"], []), stats_by_event.get(d["id"]))
        for d in docs
    ]


@router.post("/admin/events", response_model=Event)
async def create_event(payload: EventCreate, current: AuthMe = Depends(get_current_admin)):
    email = current.email.lower()
    group_id = payload.group_id
    if group_id:
        m = await _get_member(group_id, email)
        if not m or m.get("status") != "active" or m["role"] not in ("owner", "co_organizer"):
            raise HTTPException(status_code=403, detail="Keine Berechtigung in dieser Gruppe")
    else:
        personal = await _ensure_personal_group(email)
        group_id = personal["id"]
    event_id = str(uuid.uuid4())
    doc = {
        "id": event_id, "slug": _slugify(payload.title), "title": payload.title,
        "genre": payload.genre, "location": payload.location,
        "event_date": payload.event_date, "voting_end": payload.voting_end,
        "voucher_threshold": payload.voucher_threshold,
        "voucher_enabled": payload.voucher_enabled,
        "voucher_title": payload.voucher_title or DEFAULT_VOUCHER_TITLE,
        "voucher_text": payload.voucher_text or DEFAULT_VOUCHER_TEXT,
        "show_live_top3": payload.show_live_top3,
        "countdown_start_rank": payload.countdown_start_rank,
        "status": "draft", "frozen": False, "active": True,
        "group_id": group_id, "created_at": _now(),
    }
    await db.events.insert_one(doc.copy())
    return await _event_doc_to_model(doc)


@router.get("/admin/events/{event_id}", response_model=Event)
async def get_event(event_id: str, current: AuthMe = Depends(get_current_admin)):
    doc = await db.events.find_one({"id": event_id}, {"_id": 0})
    if not doc:
        raise HTTPException(status_code=404, detail="Event nicht gefunden")
    stats = await _aggregate_event_stats([event_id])
    return await _event_doc_to_model(doc, stats=stats.get(event_id))


@router.put("/admin/events/{event_id}", response_model=Event)
async def update_event(event_id: str, payload: EventUpdate, current: AuthMe = Depends(get_current_admin)):
    update = {k: v for k, v in payload.model_dump(exclude_none=True).items()}
    if update:
        res = await db.events.update_one({"id": event_id}, {"$set": update})
        if res.matched_count == 0:
            raise HTTPException(status_code=404, detail="Event nicht gefunden")
    doc = await db.events.find_one({"id": event_id}, {"_id": 0})
    return await _event_doc_to_model(doc)


@router.post("/admin/events/{event_id}/status", response_model=Event)
async def set_event_status(event_id: str, payload: EventStatusUpdate,
                           current: AuthMe = Depends(get_current_admin)):
    if payload.status not in EVENT_STATUSES:
        raise HTTPException(status_code=400, detail="Ungültiger Status")
    doc = await db.events.find_one({"id": event_id}, {"_id": 0})
    if not doc:
        raise HTTPException(status_code=404, detail="Event nicht gefunden")
    set_fields: dict = {"status": payload.status}
    if payload.status == "closed" and not payload.confirm:
        raise HTTPException(status_code=400, detail="Bitte das Beenden bestätigen")
    if payload.status == "draft" and doc.get("frozen") and not payload.confirm:
        raise HTTPException(status_code=400, detail="Revisionssicherheit muss bestätigt aufgehoben werden")
    if payload.status == "draft" and payload.confirm:
        set_fields["frozen"] = False
    await db.events.update_one({"id": event_id}, {"$set": set_fields})
    doc = await db.events.find_one({"id": event_id}, {"_id": 0})
    return await _event_doc_to_model(doc)


@router.post("/admin/events/{event_id}/duplicate", response_model=Event)
async def duplicate_event(event_id: str, current: AuthMe = Depends(get_current_admin)):
    src = await db.events.find_one({"id": event_id}, {"_id": 0})
    if not src:
        raise HTTPException(status_code=404, detail="Event nicht gefunden")
    new_id = str(uuid.uuid4())
    new_title = f"Kopie von {src['title']}"
    new_doc = {
        "id": new_id, "slug": _slugify(new_title), "title": new_title,
        "genre": src.get("genre"), "location": src["location"],
        "event_date": src["event_date"], "voting_end": src["voting_end"],
        "voucher_threshold": int(src.get("voucher_threshold") or 10),
        "voucher_enabled": bool(src.get("voucher_enabled", True)),
        "voucher_title": src.get("voucher_title") or DEFAULT_VOUCHER_TITLE,
        "voucher_text": src.get("voucher_text") or DEFAULT_VOUCHER_TEXT,
        "status": "draft", "frozen": False, "active": True, "created_at": _now(),
    }
    await db.events.insert_one(new_doc.copy())
    src_songs = await db.songs.find({"event_id": event_id}, {"_id": 0}).sort("order", 1).to_list(length=1000)
    for s in src_songs:
        await db.songs.insert_one({
            "id": str(uuid.uuid4()), "event_id": new_id,
            "title": s["title"], "artist": s["artist"],
            "artwork_url": s.get("artwork_url"), "preview_url": s.get("preview_url"),
            "spotify_url": s.get("spotify_url"), "order": int(s.get("order", 0)),
        })
    return await _event_doc_to_model(new_doc)


@router.delete("/admin/events/{event_id}")
async def delete_event(event_id: str, current: AuthMe = Depends(get_current_admin)):
    raise HTTPException(
        status_code=410,
        detail="Events können nicht gelöscht werden. Nutze stattdessen 'Deaktivieren'.",
    )


@router.post("/admin/events/{event_id}/deactivate")
async def deactivate_event(event_id: str, current: AuthMe = Depends(get_current_admin)):
    res = await db.events.update_one({"id": event_id}, {"$set": {"active": False}})
    if res.matched_count == 0:
        raise HTTPException(status_code=404, detail="Event nicht gefunden")
    return {"ok": True}


@router.post("/admin/events/{event_id}/activate")
async def activate_event(event_id: str, current: AuthMe = Depends(get_current_admin)):
    res = await db.events.update_one({"id": event_id}, {"$set": {"active": True}})
    if res.matched_count == 0:
        raise HTTPException(status_code=404, detail="Event nicht gefunden")
    return {"ok": True}


# ------------------------------ SONGS --------------------------------------
@router.post("/admin/events/{event_id}/songs", response_model=Song)
async def add_song(event_id: str, payload: SongCreate, current: AuthMe = Depends(get_current_admin)):
    await _ensure_songs_editable(event_id)
    count = await db.songs.count_documents({"event_id": event_id})
    song_id = str(uuid.uuid4())
    doc = {
        "id": song_id, "event_id": event_id,
        "title": payload.title, "artist": payload.artist,
        "artwork_url": payload.artwork_url, "preview_url": payload.preview_url,
        "spotify_url": payload.spotify_url, "order": count,
    }
    await db.songs.insert_one(doc.copy())
    return Song(**{k: doc[k] for k in ("id", "title", "artist", "artwork_url", "preview_url", "spotify_url", "order")})


@router.put("/admin/events/{event_id}/songs/reorder")
async def reorder_songs(event_id: str, payload: ReorderRequest, current: AuthMe = Depends(get_current_admin)):
    await _ensure_songs_editable(event_id)
    for idx, sid in enumerate(payload.song_ids):
        await db.songs.update_one({"id": sid, "event_id": event_id}, {"$set": {"order": idx}})
    return {"ok": True}


@router.put("/admin/events/{event_id}/songs/{song_id}", response_model=Song)
async def update_song(event_id: str, song_id: str, payload: SongUpdate, current: AuthMe = Depends(get_current_admin)):
    await _ensure_songs_editable(event_id)
    update = {k: v for k, v in payload.model_dump(exclude_none=True).items()}
    if update:
        res = await db.songs.update_one({"id": song_id, "event_id": event_id}, {"$set": update})
        if res.matched_count == 0:
            raise HTTPException(status_code=404, detail="Song nicht gefunden")
    doc = await db.songs.find_one({"id": song_id, "event_id": event_id}, {"_id": 0})
    return Song(**{k: doc[k] for k in ("id", "title", "artist", "artwork_url", "preview_url", "spotify_url", "order")})


@router.delete("/admin/events/{event_id}/songs/{song_id}")
async def delete_song(event_id: str, song_id: str, current: AuthMe = Depends(get_current_admin)):
    await _ensure_songs_editable(event_id)
    await db.songs.delete_one({"id": song_id, "event_id": event_id})
    await db.ratings.delete_many({"song_id": song_id})
    return {"ok": True}


@router.post("/admin/events/{event_id}/songs/bulk-delete")
async def bulk_delete_songs(event_id: str, payload: BulkDeleteRequest, current: AuthMe = Depends(get_current_admin)):
    await _ensure_songs_editable(event_id)
    if not payload.song_ids:
        return {"deleted": 0}
    res = await db.songs.delete_many({"id": {"$in": payload.song_ids}, "event_id": event_id})
    await db.ratings.delete_many({"song_id": {"$in": payload.song_ids}})
    remaining = await db.songs.find({"event_id": event_id}, {"_id": 0, "id": 1}).sort("order", 1).to_list(length=10000)
    for idx, s in enumerate(remaining):
        await db.songs.update_one({"id": s["id"]}, {"$set": {"order": idx}})
    return {"deleted": res.deleted_count}


# --------------------------- iTunes SEARCH ---------------------------------
@router.get("/itunes/search")
async def itunes_search(q: str = Query(..., min_length=1), current: AuthMe = Depends(get_current_admin)):
    url = "https://itunes.apple.com/search"
    params = {"term": q, "entity": "song", "limit": 25, "country": "DE", "media": "music"}
    async with httpx.AsyncClient(timeout=10.0) as client_http:
        try:
            r = await client_http.get(url, params=params)
            r.raise_for_status()
            data = r.json()
        except Exception as e:
            logger.warning(f"iTunes search failed: {e}")
            raise HTTPException(status_code=502, detail="iTunes-Suche fehlgeschlagen")
    raw = data.get("results", [])
    seen = set()
    results = []
    for item in raw:
        if not item.get("previewUrl"):
            continue
        key = (item.get("trackName", "").lower(), item.get("artistName", "").lower())
        if key in seen:
            continue
        seen.add(key)
        artwork = item.get("artworkUrl100") or ""
        artwork_hd = artwork.replace("100x100bb", "300x300bb") if artwork else ""
        results.append({
            "title": item.get("trackName", ""),
            "artist": item.get("artistName", ""),
            "album": item.get("collectionName", ""),
            "artwork_url": artwork_hd,
            "preview_url": item.get("previewUrl"),
            "track_view_url": item.get("trackViewUrl"),
        })
        if len(results) >= 5:
            break
    return {"results": results}
