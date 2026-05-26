"""Public-facing event listing, rating, voucher generation."""
from __future__ import annotations

import secrets
from datetime import timezone
from typing import List, Optional

from fastapi import APIRouter, HTTPException, Query

from core import db, _now, DEFAULT_VOUCHER_TITLE, DEFAULT_VOUCHER_TEXT
from models import (
    PublicEvent, PublicEventSummary, PublicSong,
    RateRequest, VoucherRequest, VoucherResponse,
)

router = APIRouter()


# ----------------------------- voucher helpers -----------------------------
VOUCHER_WORDS = [
    "APFEL", "BIRNE", "KIRSCHE", "TRAUBE", "ZITRONE", "MANGO", "BANANE", "MELONE",
    "BEERE", "PFIRSICH", "ANANAS", "PFLAUME",
    "PIZZA", "BREZEL", "WAFFEL", "KEKS", "BONBON", "KUCHEN", "KAKAO", "HONIG",
    "SENF", "ZUCKER", "SALZ", "NUDEL", "MOEHRE", "GURKE", "TOMATE", "KARTOFFEL",
    "TIGER", "PANDA", "ADLER", "KOALA", "OTTER", "HASE", "BIBER", "IGEL",
    "FUCHS", "PFERD", "MAUS", "WAL", "ZEBRA", "LOEWE", "BAER", "GIRAFFE",
    "DELFIN", "ROBBE", "SCHAF", "ZIEGE", "KATER", "HUND", "KATZE",
    "PINGUIN", "EULE", "SCHWAN", "FASAN", "PAPAGEI", "SPATZ", "MOEWE",
    "SCHILDKROETE", "HAMSTER", "EICHHORN", "MURMEL", "DACHS", "LUCHS",
    "STERN", "MOND", "SONNE", "WOLKE", "REGEN", "SCHNEE", "WIND", "FLUSS",
    "BERG", "MEER", "WALD", "WIESE", "GARTEN", "INSEL", "FELS", "HUEGEL",
    "BAUM", "BLUME", "ROSE", "TULPE", "GRAS", "BLATT", "EICHE", "TANNE",
    "REGENBOGEN", "DONNER", "BLITZ", "BRISE", "NEBEL",
    "HAUS", "BURG", "TURM", "BRUECKE", "ZELT", "HUETTE", "SCHLOSS",
    "RAKETE", "PLANET", "KOMET", "GALAXIE", "UFO",
    "ZUG", "AUTO", "SCHIFF", "KUTSCHE", "ROLLER", "FAHRRAD", "BOOT",
    "GITARRE", "KLAVIER", "GEIGE", "HARFE", "TROMMEL", "FLOETE", "TUBA",
    "HAPPY", "LUCKY", "SUNNY", "FUNKY", "MERRY", "COOL", "MAGIC",
    "TANZ", "LACHEN", "FUNKE", "GLITZER",
    "DRACHE", "ZAUBERER", "RITTER", "FEE", "PIRAT", "ELFE", "TROLL",
    "BLASE", "BALLON", "PUZZLE", "MURMEL", "DRACHEN", "BAUSTEIN",
    "RUBIN", "PERLE", "BERNSTEIN", "OPAL", "KORALLE", "JADE", "TOPAS",
]
VOUCHER_WORDS = [w for w in dict.fromkeys(VOUCHER_WORDS) if len(w) <= 10]


def _make_voucher_code() -> str:
    word = secrets.choice(VOUCHER_WORDS)
    number = secrets.randbelow(99) + 1
    return f"{word}-{number}"


async def _make_unique_voucher_code(event_id: str) -> str:
    for _ in range(8):
        code = _make_voucher_code()
        if not await db.vouchers.find_one({"event_id": event_id, "code": code}, {"_id": 0}):
            return code
    word = secrets.choice(VOUCHER_WORDS)
    return f"{word}-{secrets.randbelow(999) + 100}"


# --------------------------------- routes ----------------------------------
@router.get("/public/events", response_model=List[PublicEventSummary])
async def public_events_list(group: Optional[str] = Query(None, description="Group slug filter")):
    base_filter = {"active": {"$ne": False}, "status": {"$ne": "draft"}}
    if group:
        g = await db.groups.find_one(
            {"slug": group, "active": {"$ne": False}, "public": True}, {"_id": 0},
        )
        if not g:
            raise HTTPException(status_code=404, detail="Gruppe nicht gefunden")
        base_filter["group_id"] = g["id"]
    docs = await db.events.find(base_filter, {"_id": 0}).sort("event_date", -1).to_list(length=200)
    event_ids = [d["id"] for d in docs]
    pipeline = [
        {"$match": {"event_id": {"$in": event_ids}}},
        {"$group": {"_id": "$event_id", "count": {"$sum": 1}}},
    ]
    song_counts = {r["_id"]: r["count"] async for r in db.songs.aggregate(pipeline)}
    summaries = []
    for d in docs:
        voting_end = d["voting_end"]
        if voting_end.tzinfo is None:
            voting_end = voting_end.replace(tzinfo=timezone.utc)
        status = d.get("status") or "draft"
        voting_open = status == "active" and voting_end >= _now()
        summaries.append(PublicEventSummary(
            slug=d["slug"], title=d["title"], genre=d.get("genre"),
            location=d["location"], event_date=d["event_date"],
            voting_end=d["voting_end"], voting_open=voting_open,
            status=status, song_count=song_counts.get(d["id"], 0),
        ))
    summaries.sort(key=lambda s: (not s.voting_open, -s.event_date.timestamp()))
    return summaries


@router.get("/public/events/{slug}", response_model=PublicEvent)
async def public_event(slug: str):
    doc = await db.events.find_one({"slug": slug, "active": {"$ne": False}}, {"_id": 0})
    if not doc:
        raise HTTPException(status_code=404, detail="Event nicht gefunden")
    songs_docs = await db.songs.find({"event_id": doc["id"]}, {"_id": 0}).sort("order", 1).to_list(length=200)
    voting_end = doc["voting_end"]
    if voting_end.tzinfo is None:
        voting_end = voting_end.replace(tzinfo=timezone.utc)
    status = doc.get("status") or "draft"
    voting_open = status == "active" and voting_end >= _now()
    return PublicEvent(
        id=doc["id"], slug=doc["slug"], title=doc["title"], genre=doc.get("genre"),
        location=doc["location"], event_date=doc["event_date"], voting_end=doc["voting_end"],
        voting_open=voting_open, status=status,
        voucher_threshold=int(doc.get("voucher_threshold") or 10),
        voucher_enabled=bool(doc.get("voucher_enabled", True)),
        voucher_title=doc.get("voucher_title") or DEFAULT_VOUCHER_TITLE,
        voucher_text=doc.get("voucher_text") or DEFAULT_VOUCHER_TEXT,
        show_live_top3=bool(doc.get("show_live_top3", True)),
        songs=[PublicSong(
            id=s["id"], title=s["title"], artist=s["artist"],
            artwork_url=s.get("artwork_url"), preview_url=s.get("preview_url"),
            spotify_url=s.get("spotify_url"),
        ) for s in songs_docs],
    )


@router.post("/public/events/{slug}/rate")
async def public_rate(slug: str, payload: RateRequest):
    evt = await db.events.find_one({"slug": slug}, {"_id": 0})
    if not evt:
        raise HTTPException(status_code=404, detail="Event nicht gefunden")
    status = evt.get("status") or "draft"
    if status != "active":
        raise HTTPException(status_code=400, detail="Abstimmung nicht aktiv")
    voting_end = evt["voting_end"]
    if voting_end.tzinfo is None:
        voting_end = voting_end.replace(tzinfo=timezone.utc)
    if voting_end < _now():
        await db.events.update_one({"id": evt["id"]}, {"$set": {"status": "closed"}})
        raise HTTPException(status_code=400, detail="Abstimmung beendet")
    song = await db.songs.find_one({"id": payload.song_id, "event_id": evt["id"]}, {"_id": 0})
    if not song:
        raise HTTPException(status_code=404, detail="Song nicht gefunden")
    await db.ratings.update_one(
        {"event_id": evt["id"], "song_id": payload.song_id, "guest_id": payload.guest_id},
        {"$set": {
            "event_id": evt["id"], "song_id": payload.song_id,
            "guest_id": payload.guest_id, "rating": payload.rating,
            "updated_at": _now(),
        }},
        upsert=True,
    )
    if not evt.get("frozen"):
        await db.events.update_one({"id": evt["id"]}, {"$set": {"frozen": True}})
    return {"ok": True}


@router.get("/public/events/{slug}/my-ratings")
async def public_my_ratings(slug: str, guest_id: str):
    evt = await db.events.find_one({"slug": slug}, {"_id": 0})
    if not evt:
        raise HTTPException(status_code=404, detail="Event nicht gefunden")
    docs = await db.ratings.find({"event_id": evt["id"], "guest_id": guest_id}, {"_id": 0}).to_list(length=200)
    return {"ratings": {d["song_id"]: d["rating"] for d in docs}}


@router.post("/public/events/{slug}/voucher", response_model=VoucherResponse)
async def public_voucher(slug: str, payload: VoucherRequest):
    evt = await db.events.find_one({"slug": slug}, {"_id": 0})
    if not evt:
        raise HTTPException(status_code=404, detail="Event nicht gefunden")
    if not bool(evt.get("voucher_enabled", True)):
        raise HTTPException(status_code=400, detail="Für dieses Event gibt es keinen Gutschein")
    total_songs = await db.songs.count_documents({"event_id": evt["id"]})
    configured = int(evt.get("voucher_threshold") or 10)
    threshold = min(configured, max(1, total_songs))
    rating_count = await db.ratings.count_documents({"event_id": evt["id"], "guest_id": payload.guest_id})
    if rating_count < threshold:
        raise HTTPException(
            status_code=400,
            detail=f"Bitte bewerte mindestens {threshold} Songs (bisher {rating_count})",
        )
    existing = await db.vouchers.find_one({"event_id": evt["id"], "guest_id": payload.guest_id}, {"_id": 0})
    if existing:
        return VoucherResponse(code=existing["code"], event_title=evt["title"])
    code = _make_voucher_code()
    doc = {
        "code": code, "event_id": evt["id"], "guest_id": payload.guest_id,
        "email": payload.email.lower().strip() if payload.email else "",
        "created_at": _now(),
    }
    await db.vouchers.insert_one(doc.copy())
    return VoucherResponse(code=code, event_title=evt["title"])
