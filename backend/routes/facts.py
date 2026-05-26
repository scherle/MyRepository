"""LLM-generated song facts."""
from __future__ import annotations

import secrets
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException

from core import db, logger, _now, get_current_admin, EMERGENT_LLM_KEY
from models import AuthMe, FactApprovalUpdate

router = APIRouter()


async def _regenerate_song_facts(song_id: str):
    song = await db.songs.find_one({"id": song_id}, {"_id": 0})
    if not song:
        raise HTTPException(status_code=404, detail="Song nicht gefunden")
    if not EMERGENT_LLM_KEY:
        return {"facts": [], "cached": False, "warning": "LLM-Key fehlt"}
    try:
        from emergentintegrations.llm.chat import LlmChat, UserMessage
        chat = LlmChat(
            api_key=EMERGENT_LLM_KEY,
            session_id=f"party-pilot-facts-{song_id}-{secrets.token_hex(3)}",
            system_message=(
                "Du bist ein cooler Musik-Quizmaster für eine Bar-Party. Du lieferst kurze, "
                "verlässliche, leicht verständliche Fakten auf Deutsch – kein Bullshit, keine Floskeln, "
                "keine ‚vielleicht‘-Formulierungen. Wenn du etwas nicht sicher weißt, lass es weg. "
                "Jeder Fakt: ein Satz, max. 25 Wörter."
            ),
        ).with_model("anthropic", "claude-sonnet-4-5-20250929")
        prompt = (
            f"Song: „{song['title']}\" von {song['artist']}.\n\n"
            "Liefere genau 10 spannende Fakten – Mischung aus Songgeschichte, Chartpositionen, "
            "Hintergrund, Künstler-Trivia. Format: nummerierte Liste 1. ... 10. ... – sonst NICHTS."
        )
        resp = await chat.send_message(UserMessage(text=prompt))
        lines = [ln.strip() for ln in str(resp).splitlines() if ln.strip()]
        texts = []
        for ln in lines:
            cleaned = ln
            for prefix in [f"{i}." for i in range(1, 11)] + [f"{i})" for i in range(1, 11)] + ["•", "-", "*"]:
                if cleaned.startswith(prefix):
                    cleaned = cleaned[len(prefix):].strip()
                    break
            if cleaned:
                texts.append(cleaned)
        texts = texts[:10]
        items = [{"text": t, "approved": True} for t in texts]
        if items:
            await db.song_facts.update_one(
                {"song_id": song_id},
                {"$set": {"song_id": song_id, "facts": items, "created_at": _now()}},
                upsert=True,
            )
        return {"facts": items, "cached": False}
    except Exception as e:
        logger.warning(f"Song-Facts LLM failed for {song_id}: {e}")
        raise HTTPException(status_code=502, detail="Fakten konnten nicht generiert werden")


@router.get("/admin/songs/{song_id}/facts")
async def song_facts(song_id: str, current: AuthMe = Depends(get_current_admin)):
    cached = await db.song_facts.find_one({"song_id": song_id}, {"_id": 0})
    if cached and cached.get("facts"):
        items = cached["facts"]
        if items and isinstance(items[0], str):
            items = [{"text": t, "approved": True} for t in items]
            await db.song_facts.update_one({"song_id": song_id}, {"$set": {"facts": items}})
        return {"facts": items, "cached": True}
    return await _regenerate_song_facts(song_id)


@router.post("/admin/songs/{song_id}/facts/regenerate")
async def regenerate_song_facts(song_id: str, current: AuthMe = Depends(get_current_admin)):
    return await _regenerate_song_facts(song_id)


@router.patch("/admin/songs/{song_id}/facts/{idx}")
async def update_song_fact(song_id: str, idx: int, payload: FactApprovalUpdate,
                           current: AuthMe = Depends(get_current_admin)):
    cached = await db.song_facts.find_one({"song_id": song_id}, {"_id": 0})
    if not cached or not cached.get("facts"):
        raise HTTPException(status_code=404, detail="Keine Fakten vorhanden")
    items = cached["facts"]
    if items and isinstance(items[0], str):
        items = [{"text": t, "approved": True} for t in items]
    if idx < 0 or idx >= len(items):
        raise HTTPException(status_code=400, detail="Ungültiger Index")
    if payload.approved is not None:
        items[idx]["approved"] = bool(payload.approved)
    if payload.text is not None:
        items[idx]["text"] = payload.text.strip()
    await db.song_facts.update_one({"song_id": song_id}, {"$set": {"facts": items}})
    return {"facts": items}


@router.get("/public/songs/{song_id}/facts")
async def public_song_facts(song_id: str):
    cached = await db.song_facts.find_one({"song_id": song_id}, {"_id": 0})
    if not cached or not cached.get("facts"):
        return {"facts": []}
    items = cached["facts"]
    if items and isinstance(items[0], str):
        items = [{"text": t, "approved": True} for t in items]
    return {"facts": [i for i in items if i.get("approved")]}
