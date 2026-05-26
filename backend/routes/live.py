"""Heartbeat / live presence / top3 / smart-prefill endpoints."""
from __future__ import annotations

from datetime import datetime, timedelta
from typing import List

from fastapi import APIRouter, Depends, HTTPException

from core import db, _now, get_current_admin
from models import AuthMe, HeartbeatRequest, LiveGuestEntry

router = APIRouter()
HEARTBEAT_TTL_SEC = 30


@router.post("/public/events/{slug}/heartbeat")
async def public_heartbeat(slug: str, payload: HeartbeatRequest):
    evt = await db.events.find_one({"slug": slug, "active": {"$ne": False}}, {"_id": 0})
    if not evt:
        raise HTTPException(status_code=404, detail="Event nicht gefunden")
    now = _now()
    await db.heartbeats.update_one(
        {"event_id": evt["id"], "guest_id": payload.guest_id},
        {"$set": {"event_id": evt["id"], "guest_id": payload.guest_id, "last_seen": now}},
        upsert=True,
    )
    cutoff = now - timedelta(seconds=HEARTBEAT_TTL_SEC)
    await db.heartbeats.delete_many({"last_seen": {"$lt": cutoff - timedelta(minutes=10)}})
    active = await db.heartbeats.count_documents({"event_id": evt["id"], "last_seen": {"$gte": cutoff}})
    return {"active": active}


@router.get("/public/events/{slug}/live")
async def public_live_count(slug: str):
    evt = await db.events.find_one({"slug": slug, "active": {"$ne": False}}, {"_id": 0})
    if not evt:
        raise HTTPException(status_code=404, detail="Event nicht gefunden")
    cutoff = _now() - timedelta(seconds=HEARTBEAT_TTL_SEC)
    active = await db.heartbeats.count_documents({"event_id": evt["id"], "last_seen": {"$gte": cutoff}})
    return {"active": active}


@router.get("/admin/events/{event_id}/live", response_model=List[LiveGuestEntry])
async def admin_live_guests(event_id: str, current: AuthMe = Depends(get_current_admin)):
    cutoff = _now() - timedelta(seconds=HEARTBEAT_TTL_SEC)
    docs = await db.heartbeats.find(
        {"event_id": event_id, "last_seen": {"$gte": cutoff}},
        {"_id": 0},
    ).sort("last_seen", -1).to_list(length=500)
    if not docs:
        return []
    guest_ids = [d["guest_id"] for d in docs]
    rate_counts: dict = {gid: 0 for gid in guest_ids}
    pipeline = [
        {"$match": {"event_id": event_id, "guest_id": {"$in": guest_ids}}},
        {"$group": {"_id": "$guest_id", "n": {"$sum": 1}}},
    ]
    async for r in db.ratings.aggregate(pipeline):
        rate_counts[r["_id"]] = r["n"]
    return [LiveGuestEntry(guest_id=d["guest_id"], last_seen=d["last_seen"], rated=rate_counts.get(d["guest_id"], 0)) for d in docs]


@router.get("/public/events/{slug}/top3")
async def public_top3(slug: str):
    evt = await db.events.find_one({"slug": slug, "active": {"$ne": False}}, {"_id": 0})
    if not evt:
        raise HTTPException(status_code=404, detail="Event nicht gefunden")
    pipeline = [
        {"$match": {"event_id": evt["id"]}},
        {"$group": {"_id": "$song_id", "avg": {"$avg": "$rating"}, "n": {"$sum": 1}}},
        {"$match": {"n": {"$gte": 2}}},
        {"$sort": {"avg": -1, "n": -1}},
        {"$limit": 3},
    ]
    rows = [r async for r in db.ratings.aggregate(pipeline)]
    if not rows:
        return {"top": []}
    songs_by_id = {s["id"]: s async for s in db.songs.find({"id": {"$in": [r["_id"] for r in rows]}}, {"_id": 0})}
    out = []
    for r in rows:
        s = songs_by_id.get(r["_id"])
        if not s:
            continue
        out.append({
            "title": s["title"], "artist": s["artist"],
            "artwork_url": s.get("artwork_url"),
            "avg": round(r["avg"], 2), "n": r["n"],
        })
    return {"top": out}


@router.get("/public/last-email")
async def public_last_email(guest_id: str):
    doc = await db.vouchers.find_one({"guest_id": guest_id}, {"_id": 0}, sort=[("created_at", -1)])
    return {"email": (doc or {}).get("email", None)}
