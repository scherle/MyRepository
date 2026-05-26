"""
Party-Pilot – shared infrastructure (env, db, JWT, helpers, mail).
Imported by all route modules and by server.py.
"""
from __future__ import annotations

import os
import secrets
import logging
import asyncio
from datetime import datetime, timezone, timedelta
from typing import Optional
from pathlib import Path

import jwt
from dotenv import load_dotenv
from fastapi import HTTPException, Header
from motor.motor_asyncio import AsyncIOMotorClient

# --------------------------------------------------------------------------- env
ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / ".env")

MONGO_URL = os.environ.get("MONGO_URL") or "mongodb://127.0.0.1:27017"
DB_NAME = os.environ.get("DB_NAME") or "song_voting_app"
JWT_SECRET = os.environ.get("JWT_SECRET") or "beatballot_default_jwt_secret_please_override_in_production"
SUPER_ADMIN_EMAIL = (os.environ.get("SUPER_ADMIN_EMAIL") or "steffen@scherle.de").lower().strip()
RESEND_API_KEY = (os.environ.get("RESEND_API_KEY") or "").strip()
SENDER_EMAIL = (os.environ.get("SENDER_EMAIL") or "onboarding@resend.dev").strip()
APP_PUBLIC_URL = (os.environ.get("APP_PUBLIC_URL") or "").rstrip("/")
AUTO_SEED = (os.environ.get("AUTO_SEED") or "true").lower() in ("1", "true", "yes")
DEMO_LOGIN_PASSWORD = os.environ.get("DEMO_LOGIN_PASSWORD") or "sGW4%D§4a87"
EMERGENT_LLM_KEY = os.environ.get("EMERGENT_LLM_KEY", "")

SMTP_HOST = (os.environ.get("SMTP_HOST") or "").strip()
SMTP_PORT = int(os.environ.get("SMTP_PORT") or "587")
SMTP_USER = (os.environ.get("SMTP_USER") or "").strip()
SMTP_PASSWORD = (os.environ.get("SMTP_PASSWORD") or "").strip()
SMTP_FROM = (os.environ.get("SMTP_FROM") or SMTP_USER or SENDER_EMAIL).strip()
SMTP_FROM_NAME = (os.environ.get("SMTP_FROM_NAME") or "Party-Pilot").strip()
SMTP_SECURITY = (os.environ.get("SMTP_SECURITY") or "tls").strip().lower()

DEFAULT_VOUCHER_TITLE = "Hol dir deinen Drink-Gutschein"
DEFAULT_VOUCHER_TEXT = "Bewerte mindestens {threshold} Song{s}, um deinen persönlichen QR-Code zu erhalten."

EVENT_STATUSES = {"draft", "active", "closed"}
STATUS_LABELS_DE = {"draft": "Entwurf", "active": "Aktiv", "closed": "Beendet"}
GROUP_ROLES = {"owner", "co_organizer", "readonly"}

logger = logging.getLogger("beatballot")
logging.basicConfig(level=logging.INFO)

client = AsyncIOMotorClient(MONGO_URL)
db = client[DB_NAME]


# ---------------------------------------------------------------------- helpers
def _now() -> datetime:
    return datetime.now(timezone.utc)


def _create_jwt(email: str) -> str:
    payload = {
        "email": email.lower(),
        "iat": int(_now().timestamp()),
        "exp": int((_now() + timedelta(days=14)).timestamp()),
    }
    return jwt.encode(payload, JWT_SECRET, algorithm="HS256")


def _slugify(text: str) -> str:
    import re
    slug = re.sub(r"[^a-zA-Z0-9]+", "-", text.lower()).strip("-")
    suffix = secrets.token_hex(3)
    return f"{slug[:40]}-{suffix}" if slug else suffix


async def _is_admin_email(email: str) -> bool:
    email = email.lower().strip()
    if email == SUPER_ADMIN_EMAIL:
        return True
    user = await db.admin_users.find_one({"email": email}, {"_id": 0})
    return user is not None


# Lazy-imported model to avoid circular imports
async def get_current_admin(authorization: Optional[str] = Header(None)):
    from models import AuthMe
    if not authorization or not authorization.lower().startswith("bearer "):
        raise HTTPException(status_code=401, detail="Not authenticated")
    token = authorization.split(" ", 1)[1].strip()
    try:
        payload = jwt.decode(token, JWT_SECRET, algorithms=["HS256"])
    except jwt.PyJWTError:
        raise HTTPException(status_code=401, detail="Invalid token")
    email = (payload.get("email") or "").lower()
    if not await _is_admin_email(email):
        raise HTTPException(status_code=403, detail="Nicht autorisiert")
    return AuthMe(email=email, is_super_admin=(email == SUPER_ADMIN_EMAIL))


# ----------------------------------------------------------- mail (SMTP / Resend)
def _smtp_send(to_email: str, subject: str, text: str, html: str) -> None:
    """Synchronous SMTP send – called via asyncio.to_thread."""
    import smtplib
    from email.message import EmailMessage
    from email.utils import formataddr

    msg = EmailMessage()
    msg["Subject"] = subject
    msg["From"] = formataddr((SMTP_FROM_NAME, SMTP_FROM))
    msg["To"] = to_email
    msg.set_content(text)
    msg.add_alternative(html, subtype="html")

    if SMTP_SECURITY == "ssl":
        server = smtplib.SMTP_SSL(SMTP_HOST, SMTP_PORT, timeout=15)
    else:
        server = smtplib.SMTP(SMTP_HOST, SMTP_PORT, timeout=15)
    try:
        server.ehlo()
        if SMTP_SECURITY == "tls":
            server.starttls()
            server.ehlo()
        if SMTP_USER and SMTP_PASSWORD:
            server.login(SMTP_USER, SMTP_PASSWORD)
        server.send_message(msg)
    finally:
        try:
            server.quit()
        except Exception:
            pass


async def _send_magic_email(to_email: str, magic_link: str) -> bool:
    """Send the magic-link mail (SMTP first, Resend fallback)."""
    html = f"""
    <div style=\"background:#050505;padding:40px 0;font-family:Manrope,Arial,sans-serif;color:#ffffff\">
      <table align=\"center\" width=\"560\" cellpadding=\"0\" cellspacing=\"0\" style=\"background:#0A0A0E;border-radius:24px;padding:40px;border:1px solid rgba(255,255,255,0.08)\">
        <tr><td style=\"font-family:Outfit,Arial,sans-serif;font-size:28px;font-weight:800;color:#FF107A;padding-bottom:8px\">Party-Pilot</td></tr>
        <tr><td style=\"color:#A1A1AA;font-size:14px;padding-bottom:24px;letter-spacing:2px;text-transform:uppercase\">Admin Magic Link</td></tr>
        <tr><td style=\"color:#ffffff;font-size:18px;padding-bottom:24px\">Klicke auf den Button, um dich bei Party-Pilot einzuloggen. Der Link ist 15 Minuten gültig.</td></tr>
        <tr><td>
          <a href=\"{magic_link}\" style=\"display:inline-block;background:#FF107A;color:#ffffff;padding:16px 32px;border-radius:999px;text-decoration:none;font-weight:700\">Jetzt einloggen</a>
        </td></tr>
        <tr><td style=\"color:#71717A;font-size:12px;padding-top:32px\">Falls der Button nicht funktioniert:<br><span style=\"word-break:break-all;color:#00F0FF\">{magic_link}</span></td></tr>
      </table>
    </div>
    """
    text = (
        f"Party-Pilot – Admin Magic Link\n\n"
        f"Klicke auf den Link, um dich einzuloggen (15 Minuten gültig):\n{magic_link}\n"
    )
    subject = "Dein Party-Pilot Magic-Link"

    if SMTP_HOST:
        try:
            await asyncio.to_thread(_smtp_send, to_email, subject, text, html)
            return True
        except Exception as e:
            logger.warning(f"SMTP send failed: {e}")

    if RESEND_API_KEY:
        try:
            import resend
            resend.api_key = RESEND_API_KEY
            params = {"from": SENDER_EMAIL, "to": [to_email], "subject": subject, "html": html}
            await asyncio.to_thread(resend.Emails.send, params)
            return True
        except Exception as e:
            logger.warning(f"Resend failed: {e}")

    return False
