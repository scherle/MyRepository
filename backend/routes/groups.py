"""Groups, members, invites + public group landing page."""
from __future__ import annotations

import os
import secrets
import uuid
from datetime import timedelta, timezone
from typing import List, Optional

from fastapi import APIRouter, Depends, HTTPException

from core import db, _now, _slugify, _is_admin_email, get_current_admin, GROUP_ROLES  # noqa
from models import (
    AuthMe, Group, GroupCreate, GroupDetail, GroupInviteCreate, GroupMember,
    GroupUpdate, MemberRoleUpdate,
)

router = APIRouter()


# ----------------------------- helpers (exported) ---------------------------
async def _get_member(group_id: str, email: str) -> Optional[dict]:
    return await db.group_members.find_one({"group_id": group_id, "email": email.lower()}, {"_id": 0})


async def _require_group_role(group_id: str, email: str, allowed: List[str]) -> dict:
    m = await _get_member(group_id, email.lower())
    if not m or m.get("status") != "active" or m.get("role") not in allowed:
        raise HTTPException(status_code=403, detail="Keine Berechtigung in dieser Gruppe")
    return m


async def _ensure_personal_group(email: str) -> dict:
    email = email.lower()
    existing_member = await db.group_members.find_one(
        {"email": email, "role": "owner", "status": "active", "is_personal": True}, {"_id": 0}
    )
    if existing_member:
        g = await db.groups.find_one({"id": existing_member["group_id"]}, {"_id": 0})
        if g:
            return g
    # Fallback: legacy personal groups didn't store is_personal on the member doc.
    legacy = await db.group_members.find_one(
        {"email": email, "role": "owner", "status": "active"}, {"_id": 0}
    )
    if legacy:
        g = await db.groups.find_one({"id": legacy["group_id"], "is_personal": True}, {"_id": 0})
        if g:
            return g
    gid = str(uuid.uuid4())
    # Personal group is named after the user (email local-part).
    user_name = email.split("@")[0] if "@" in email else email
    name = user_name
    slug = _slugify(f"{user_name}-{secrets.token_hex(2)}")
    g = {
        "id": gid, "slug": slug, "name": name, "active": True, "public": False,
        "created_at": _now(), "is_personal": True,
    }
    await db.groups.insert_one(g.copy())
    await db.group_members.insert_one({
        "group_id": gid, "email": email, "role": "owner", "status": "active",
        "joined_at": _now(), "is_personal": True,
    })
    return g


# --------------------------------- routes -----------------------------------
@router.get("/admin/groups", response_model=List[Group])
async def list_my_groups(current: AuthMe = Depends(get_current_admin)):
    email = current.email.lower()
    await _ensure_personal_group(email)
    members = await db.group_members.find({"email": email, "status": "active"}, {"_id": 0}).to_list(length=100)
    if not members:
        return []
    gids = [m["group_id"] for m in members]
    groups = await db.groups.find({"id": {"$in": gids}}, {"_id": 0}).sort("created_at", 1).to_list(length=100)
    return [Group(**{k: v for k, v in g.items() if k in {"id", "slug", "name", "created_at", "active", "public"}}) for g in groups]


@router.post("/admin/groups", response_model=Group)
async def create_group(payload: GroupCreate, current: AuthMe = Depends(get_current_admin)):
    gid = str(uuid.uuid4())
    slug = _slugify(payload.name) + "-" + secrets.token_hex(2)
    g = {"id": gid, "slug": slug, "name": payload.name, "active": True,
         "public": payload.public, "created_at": _now()}
    await db.groups.insert_one(g.copy())
    await db.group_members.insert_one({
        "group_id": gid, "email": current.email.lower(), "role": "owner",
        "status": "active", "joined_at": _now(),
    })
    return Group(**{k: g[k] for k in ("id", "slug", "name", "created_at", "active", "public")})


@router.get("/admin/groups/{group_id}", response_model=GroupDetail)
async def get_group(group_id: str, current: AuthMe = Depends(get_current_admin)):
    g = await db.groups.find_one({"id": group_id}, {"_id": 0})
    if not g:
        raise HTTPException(status_code=404, detail="Gruppe nicht gefunden")
    me = await _require_group_role(group_id, current.email, ["owner", "co_organizer", "readonly"])
    members = await db.group_members.find({"group_id": group_id}, {"_id": 0}).sort("joined_at", 1).to_list(length=200)
    return GroupDetail(
        id=g["id"], slug=g["slug"], name=g["name"], created_at=g["created_at"],
        active=g.get("active", True), public=g.get("public", True),
        my_role=me["role"],
        members=[GroupMember(email=m["email"], role=m["role"], status=m.get("status", "pending")) for m in members],
    )


@router.put("/admin/groups/{group_id}", response_model=Group)
async def update_group(group_id: str, payload: GroupUpdate, current: AuthMe = Depends(get_current_admin)):
    await _require_group_role(group_id, current.email, ["owner"])
    update = {k: v for k, v in payload.model_dump(exclude_none=True).items()}
    if update:
        await db.groups.update_one({"id": group_id}, {"$set": update})
    g = await db.groups.find_one({"id": group_id}, {"_id": 0})
    return Group(**{k: g[k] for k in ("id", "slug", "name", "created_at", "active", "public")})


@router.post("/admin/groups/{group_id}/invites")
async def create_invite(group_id: str, payload: GroupInviteCreate, current: AuthMe = Depends(get_current_admin)):
    await _require_group_role(group_id, current.email, ["owner"])
    if payload.role not in GROUP_ROLES or payload.role == "owner":
        raise HTTPException(status_code=400, detail="Ungültige Rolle")
    token = secrets.token_urlsafe(18)
    await db.group_invites.insert_one({
        "token": token, "group_id": group_id,
        "email": (payload.email or "").lower() or None,
        "role": payload.role, "used": False, "created_at": _now(),
        "expires_at": _now() + timedelta(days=14),
    })
    public_url = os.environ.get("PUBLIC_URL", "").rstrip("/") or os.environ.get("REACT_APP_BACKEND_URL", "").rstrip("/")
    link = f"{public_url}/admin/invite/{token}" if public_url else f"party-pilot-invite://{token}"
    return {"token": token, "link": link, "role": payload.role, "email": payload.email}


@router.get("/admin/invites/{token}")
async def get_invite(token: str):
    inv = await db.group_invites.find_one({"token": token, "used": False}, {"_id": 0})
    if not inv:
        raise HTTPException(status_code=404, detail="Einladung ungültig oder bereits verwendet")
    exp = inv["expires_at"]
    if exp.tzinfo is None:
        exp = exp.replace(tzinfo=timezone.utc)
    if exp < _now():
        raise HTTPException(status_code=410, detail="Einladung abgelaufen")
    g = await db.groups.find_one({"id": inv["group_id"]}, {"_id": 0})
    return {"group_name": g.get("name") if g else "?", "role": inv["role"], "email": inv.get("email")}


@router.post("/admin/invites/{token}/accept")
async def accept_invite(token: str, current: AuthMe = Depends(get_current_admin)):
    inv = await db.group_invites.find_one({"token": token, "used": False}, {"_id": 0})
    if not inv:
        raise HTTPException(status_code=404, detail="Einladung ungültig")
    email = current.email.lower()
    if inv.get("email") and inv["email"] != email:
        raise HTTPException(status_code=403, detail="Diese Einladung gilt für eine andere E-Mail-Adresse")
    status = "active" if inv.get("email") else "pending"
    await db.group_members.update_one(
        {"group_id": inv["group_id"], "email": email},
        {"$set": {
            "group_id": inv["group_id"], "email": email,
            "role": inv["role"], "status": status, "joined_at": _now(),
        }},
        upsert=True,
    )
    await db.group_invites.update_one({"token": token}, {"$set": {"used": True, "used_at": _now()}})
    return {"ok": True, "status": status, "group_id": inv["group_id"]}


@router.put("/admin/groups/{group_id}/members/{email}")
async def update_member(group_id: str, email: str, payload: MemberRoleUpdate, current: AuthMe = Depends(get_current_admin)):
    await _require_group_role(group_id, current.email, ["owner"])
    target = email.lower()
    update = {}
    if payload.role:
        if payload.role not in GROUP_ROLES:
            raise HTTPException(status_code=400, detail="Ungültige Rolle")
        update["role"] = payload.role
    if payload.status in ("active", "pending"):
        update["status"] = payload.status
    if update:
        await db.group_members.update_one({"group_id": group_id, "email": target}, {"$set": update})
    return {"ok": True}


@router.delete("/admin/groups/{group_id}/members/{email}")
async def delete_member(group_id: str, email: str, current: AuthMe = Depends(get_current_admin)):
    me = await _require_group_role(group_id, current.email, ["owner"])
    target = email.lower()
    if target == me["email"]:
        raise HTTPException(status_code=400, detail="Du kannst dich selbst nicht entfernen")
    await db.group_members.delete_one({"group_id": group_id, "email": target})
    return {"ok": True}


@router.get("/public/groups")
async def list_public_groups():
    """Public-facing list of visible groups (default: Beispiele + any group with public=True)."""
    groups = await db.groups.find(
        {
            "active": {"$ne": False},
            "public": True,
            "is_personal": {"$ne": True},
            "name": {"$not": {"$regex": "^TEST_"}},
        },
        {"_id": 0},
    ).sort("created_at", 1).to_list(length=200)
    if not groups:
        return {"groups": []}
    gids = [g["id"] for g in groups]
    # Count public events per group (status != draft AND active).
    pipeline = [
        {"$match": {"group_id": {"$in": gids}, "active": {"$ne": False}, "status": {"$ne": "draft"}}},
        {"$group": {"_id": "$group_id", "n": {"$sum": 1}}},
    ]
    counts = {r["_id"]: r["n"] async for r in db.events.aggregate(pipeline)}
    out = []
    for g in groups:
        out.append({
            "id": g["id"], "slug": g["slug"], "name": g["name"],
            "is_default": bool(g.get("is_default", False)),
            "event_count": counts.get(g["id"], 0),
        })
    return {"groups": out}


@router.get("/public/g/{group_slug}")
async def public_group_events(group_slug: str):
    g = await db.groups.find_one({"slug": group_slug, "active": {"$ne": False}}, {"_id": 0})
    if not g or not g.get("public", True):
        raise HTTPException(status_code=404, detail="Gruppe nicht gefunden")
    docs = await db.events.find(
        {"group_id": g["id"], "active": {"$ne": False}, "status": {"$ne": "draft"}},
        {"_id": 0},
    ).sort("event_date", -1).to_list(length=200)
    summaries = []
    for d in docs:
        voting_end = d["voting_end"]
        if voting_end.tzinfo is None:
            voting_end = voting_end.replace(tzinfo=timezone.utc)
        summaries.append({
            "slug": d["slug"], "title": d["title"], "genre": d.get("genre"),
            "location": d["location"], "event_date": d["event_date"],
            "voting_end": d["voting_end"],
            "voting_open": (d.get("status") == "active") and voting_end >= _now(),
            "status": d.get("status") or "draft",
        })
    return {"group": {"name": g["name"], "slug": g["slug"]}, "events": summaries}
