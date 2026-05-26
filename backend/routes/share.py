"""Social poster / share-card PNG renderer."""
from __future__ import annotations

import io
import os

from fastapi import APIRouter, Depends, HTTPException
from fastapi.responses import StreamingResponse

from core import db, get_current_admin
from models import AuthMe

router = APIRouter()


def _social_render(event: dict, fmt: str) -> bytes:
    from PIL import Image, ImageDraw, ImageFont
    import qrcode

    sizes = {
        "a4": (1240, 1754),
        "story": (1080, 1920),
        "post": (1080, 1080),
        "banner": (1200, 630),
    }
    if fmt not in sizes:
        raise HTTPException(status_code=400, detail="Unbekanntes Format")
    w, h = sizes[fmt]
    img = Image.new("RGB", (w, h), (10, 10, 12))
    glow = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    gd = ImageDraw.Draw(glow)
    gd.ellipse((-w // 3, -h // 3, w // 2, h // 2), fill=(255, 16, 122, 90))
    gd.ellipse((w // 2, h // 2, w + w // 3, h + h // 3), fill=(0, 240, 255, 60))
    img = Image.alpha_composite(img.convert("RGBA"), glow).convert("RGB")
    draw = ImageDraw.Draw(img)

    def font(sz: int):
        for path in [
            "/usr/share/fonts/truetype/dejavu/DejaVu-Sans-Bold.ttf",
            "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf",
            "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf",
        ]:
            try:
                return ImageFont.truetype(path, sz)
            except Exception:
                continue
        return ImageFont.load_default()

    pad = max(40, w // 18)
    cy = pad
    draw.text((pad, cy), "PARTY-PILOT", font=font(max(28, w // 32)), fill=(255, 16, 122))
    cy += max(50, w // 22)
    title_size = max(48, w // 12) if fmt != "banner" else max(48, w // 20)
    draw.text((pad, cy), event["title"][:40], font=font(title_size), fill=(255, 255, 255))
    cy += int(title_size * 1.2)
    if event.get("genre"):
        draw.text((pad, cy), event["genre"][:30], font=font(max(24, w // 36)), fill=(0, 240, 255))
        cy += max(40, w // 26)
    cy += pad // 2
    draw.text((pad, cy), event["location"][:40], font=font(max(28, w // 30)), fill=(220, 220, 220))
    cy += max(44, w // 28)
    when = event["event_date"]
    when_str = when.strftime("%d.%m.%Y · %H:%M") if hasattr(when, "strftime") else str(when)
    draw.text((pad, cy), when_str, font=font(max(28, w // 30)), fill=(220, 220, 220))

    qr_size = int(min(w, h) * 0.32)
    public_url = os.environ.get("PUBLIC_URL", "").rstrip("/") or os.environ.get("REACT_APP_BACKEND_URL", "").rstrip("/")
    qr_data = f"{public_url}/e/{event['slug']}" if public_url else f"party-pilot://{event['slug']}"
    qr = qrcode.QRCode(box_size=10, border=2, error_correction=qrcode.constants.ERROR_CORRECT_M)
    qr.add_data(qr_data)
    qr.make(fit=True)
    qr_img = qr.make_image(fill_color="black", back_color="white").convert("RGB").resize((qr_size, qr_size))
    qr_x = w - pad - qr_size
    qr_y = h - pad - qr_size
    img.paste(qr_img, (qr_x, qr_y))
    draw.text((qr_x, qr_y - max(36, w // 30)), "Scan & vote",
              font=font(max(26, w // 34)), fill=(255, 255, 255))
    draw.text((pad, h - pad - max(24, w // 50)), public_url or "party-pilot.app",
              font=font(max(20, w // 50)), fill=(160, 160, 160))

    out = io.BytesIO()
    img.save(out, format="PNG", optimize=True)
    out.seek(0)
    return out.getvalue()


@router.get("/admin/events/{event_id}/share/{fmt}")
async def event_share_image(event_id: str, fmt: str, current: AuthMe = Depends(get_current_admin)):
    evt = await db.events.find_one({"id": event_id}, {"_id": 0})
    if not evt:
        raise HTTPException(status_code=404, detail="Event nicht gefunden")
    data = _social_render(evt, fmt)
    return StreamingResponse(
        io.BytesIO(data), media_type="image/png",
        headers={"Content-Disposition": f"attachment; filename=party-pilot-{evt['slug']}-{fmt}.png"},
    )
