"""Auth + admin user routes."""
from __future__ import annotations

import secrets
from datetime import timedelta, timezone
from typing import List

from fastapi import APIRouter, Depends, HTTPException, Request

from core import (
    db, logger, _now, _create_jwt, _is_admin_email, _send_magic_email,
    get_current_admin, APP_PUBLIC_URL, DEMO_LOGIN_PASSWORD, SUPER_ADMIN_EMAIL,
)
from models import (
    AdminUser, AdminUserCreate, AuthMe, DemoLoginRequest,
    MagicLinkRequest, MagicLinkResponse, VerifyTokenRequest,
)

router = APIRouter()
DEMO_ADMIN_EMAIL = "demo@beatballot.app"


@router.get("/")
async def health():
    return {"status": "ok"}


@router.post("/auth/request-magic-link", response_model=MagicLinkResponse)
async def request_magic_link(payload: MagicLinkRequest, request: Request):
    email = payload.email.lower().strip()
    if not await _is_admin_email(email):
        return MagicLinkResponse(message="Falls die E-Mail autorisiert ist, wurde ein Link gesendet.")

    token = secrets.token_urlsafe(32)
    await db.magic_links.insert_one({
        "token": token, "email": email,
        "expires_at": _now() + timedelta(minutes=15),
        "used": False, "created_at": _now(),
    })

    if APP_PUBLIC_URL:
        base = APP_PUBLIC_URL
    else:
        forwarded_proto = request.headers.get("x-forwarded-proto") or request.url.scheme
        forwarded_host = request.headers.get("x-forwarded-host") or request.headers.get("host")
        base = f"{forwarded_proto}://{forwarded_host}" if forwarded_host else ""
    magic_link = f"{base}/admin/verify?token={token}" if base else f"/admin/verify?token={token}"

    if await _send_magic_email(email, magic_link):
        return MagicLinkResponse(message="Magic-Link wurde an deine E-Mail gesendet.")
    logger.info(f"[DEV MAGIC-LINK] {email} -> {magic_link}")
    return MagicLinkResponse(
        message="E-Mail-Versand nicht konfiguriert. Nutze den Entwickler-Link unten.",
        dev_link=magic_link,
    )


@router.post("/auth/verify")
async def auth_verify(payload: VerifyTokenRequest):
    doc = await db.magic_links.find_one({"token": payload.token}, {"_id": 0})
    if not doc:
        raise HTTPException(status_code=400, detail="Ungültiger Link")
    if doc.get("used"):
        raise HTTPException(status_code=400, detail="Link bereits verwendet")
    expires_at = doc["expires_at"]
    if expires_at.tzinfo is None:
        expires_at = expires_at.replace(tzinfo=timezone.utc)
    if expires_at < _now():
        raise HTTPException(status_code=400, detail="Link abgelaufen")
    email = doc["email"]
    if not await _is_admin_email(email):
        raise HTTPException(status_code=403, detail="Nicht autorisiert")
    await db.magic_links.update_one({"token": payload.token}, {"$set": {"used": True}})
    return {"token": _create_jwt(email), "email": email, "is_super_admin": email == SUPER_ADMIN_EMAIL}


@router.get("/auth/me", response_model=AuthMe)
async def auth_me(current: AuthMe = Depends(get_current_admin)):
    return current


@router.post("/auth/demo-login")
async def demo_login(payload: DemoLoginRequest):
    if not secrets.compare_digest(
        (payload.password or "").encode("utf-8"),
        DEMO_LOGIN_PASSWORD.encode("utf-8"),
    ):
        raise HTTPException(status_code=401, detail="Falsches Passwort")
    existing = await db.admin_users.find_one({"email": DEMO_ADMIN_EMAIL}, {"_id": 0})
    if not existing:
        await db.admin_users.insert_one({
            "email": DEMO_ADMIN_EMAIL, "is_super_admin": False, "created_at": _now(),
        })
    return {"token": _create_jwt(DEMO_ADMIN_EMAIL), "email": DEMO_ADMIN_EMAIL, "is_super_admin": False}


@router.post("/admin/reseed-party-pilot")
async def reseed_chart_party(current: AuthMe = Depends(get_current_admin)):
    from seed import seed_admins, seed_magic_event  # type: ignore
    await seed_admins()
    result = await seed_magic_event(force=True)
    if not result:
        raise HTTPException(status_code=500, detail="Magic Event konnte nicht angelegt werden")
    return {"ok": True, "id": result["id"], "slug": result["slug"],
            "title": result["title"], "song_count": result["song_count"]}


# --------------------------- ADMIN USERS -----------------------------------
@router.get("/admin/users", response_model=List[AdminUser])
async def list_admins(current: AuthMe = Depends(get_current_admin)):
    users = await db.admin_users.find({}, {"_id": 0}).to_list(length=500)
    result = [AdminUser(**u) for u in users]
    if SUPER_ADMIN_EMAIL and not any(u.email == SUPER_ADMIN_EMAIL for u in result):
        result.insert(0, AdminUser(email=SUPER_ADMIN_EMAIL, is_super_admin=True, created_at=_now()))
    return result


@router.post("/admin/users", response_model=AdminUser)
async def add_admin(payload: AdminUserCreate, current: AuthMe = Depends(get_current_admin)):
    email = payload.email.lower().strip()
    existing = await db.admin_users.find_one({"email": email}, {"_id": 0})
    if existing:
        return AdminUser(**existing)
    doc = {"email": email, "is_super_admin": False, "created_at": _now()}
    await db.admin_users.insert_one(doc.copy())
    return AdminUser(**doc)


@router.delete("/admin/users/{email}")
async def delete_admin(email: str, current: AuthMe = Depends(get_current_admin)):
    email = email.lower().strip()
    if email == SUPER_ADMIN_EMAIL:
        raise HTTPException(status_code=400, detail="Super-Admin kann nicht entfernt werden")
    if email == current.email:
        raise HTTPException(status_code=400, detail="Du kannst dich nicht selbst entfernen")
    await db.admin_users.delete_one({"email": email})
    return {"ok": True}
