"""Analytics, vouchers, PDF exports."""
from __future__ import annotations

import io
from datetime import datetime
from typing import List

from fastapi import APIRouter, Depends, HTTPException
from fastapi.responses import StreamingResponse

from core import db, get_current_admin
from models import AuthMe, EventAnalytics, SongAnalytics, VoucherEntry

router = APIRouter()


@router.get("/admin/events/{event_id}/analytics", response_model=EventAnalytics)
async def event_analytics(event_id: str, current: AuthMe = Depends(get_current_admin)):
    evt = await db.events.find_one({"id": event_id}, {"_id": 0})
    if not evt:
        raise HTTPException(status_code=404, detail="Event nicht gefunden")
    songs = await db.songs.find({"event_id": event_id}, {"_id": 0}).to_list(length=200)
    pipeline = [
        {"$match": {"event_id": event_id}},
        {"$group": {"_id": "$song_id", "avg": {"$avg": "$rating"}, "count": {"$sum": 1}}},
    ]
    agg = {r["_id"]: r async for r in db.ratings.aggregate(pipeline)}
    song_stats = []
    for s in songs:
        a = agg.get(s["id"], {"avg": 0, "count": 0})
        song_stats.append({
            "id": s["id"], "title": s["title"], "artist": s["artist"],
            "artwork_url": s.get("artwork_url"),
            "avg_rating": round(float(a["avg"]) if a["count"] else 0, 2),
            "rating_count": int(a["count"]),
        })
    song_stats.sort(key=lambda x: (x["avg_rating"], x["rating_count"]), reverse=True)
    ranking = [SongAnalytics(rank=i + 1, **s) for i, s in enumerate(song_stats)]
    total_ratings = await db.ratings.count_documents({"event_id": event_id})
    unique_guests = len(await db.ratings.distinct("guest_id", {"event_id": event_id}))
    vouchers_claimed = await db.vouchers.count_documents({"event_id": event_id})
    return EventAnalytics(
        event_id=event_id, event_title=evt["title"],
        total_ratings=total_ratings, unique_guests=unique_guests,
        vouchers_claimed=vouchers_claimed, ranking=ranking,
    )


@router.get("/admin/events/{event_id}/vouchers", response_model=List[VoucherEntry])
async def list_vouchers(event_id: str, current: AuthMe = Depends(get_current_admin)):
    evt = await db.events.find_one({"id": event_id}, {"_id": 0})
    if not evt:
        raise HTTPException(status_code=404, detail="Event nicht gefunden")
    docs = await db.vouchers.find({"event_id": event_id}, {"_id": 0}).sort("created_at", 1).to_list(length=5000)
    return [VoucherEntry(code=d["code"], email=d.get("email") or None, created_at=d["created_at"]) for d in docs]


@router.get("/admin/events/{event_id}/charts.pdf")
async def charts_pdf(event_id: str, current: AuthMe = Depends(get_current_admin)):
    evt = await db.events.find_one({"id": event_id}, {"_id": 0})
    if not evt:
        raise HTTPException(status_code=404, detail="Event nicht gefunden")
    songs = await db.songs.find({"event_id": event_id}, {"_id": 0}).to_list(length=200)
    pipeline = [
        {"$match": {"event_id": event_id}},
        {"$group": {"_id": "$song_id", "avg": {"$avg": "$rating"}, "count": {"$sum": 1}}},
    ]
    agg = {r["_id"]: r async for r in db.ratings.aggregate(pipeline)}
    rows = []
    for s in songs:
        a = agg.get(s["id"], {"avg": 0, "count": 0})
        rows.append({"title": s["title"], "artist": s["artist"],
                     "avg": round(float(a["avg"]) if a["count"] else 0, 2),
                     "count": int(a["count"])})
    rows.sort(key=lambda r: (r["avg"], r["count"]), reverse=True)
    total_ratings = await db.ratings.count_documents({"event_id": event_id})
    unique_guests = len(await db.ratings.distinct("guest_id", {"event_id": event_id}))

    from io import BytesIO
    from reportlab.lib.pagesizes import A4
    from reportlab.lib import colors
    from reportlab.lib.units import mm
    from reportlab.pdfgen import canvas

    buf = BytesIO()
    c = canvas.Canvas(buf, pagesize=A4)
    width, height = A4
    rows_per_page = 18
    total_pages = max(1, (len(rows) + rows_per_page - 1) // rows_per_page)

    def header(page_num: int):
        c.setFillColor(colors.HexColor("#FF107A"))
        c.setFont("Helvetica-Bold", 22)
        c.drawString(20 * mm, height - 20 * mm, "Party-Pilot")
        c.setFillColor(colors.HexColor("#333333"))
        c.setFont("Helvetica-Bold", 14)
        c.drawString(20 * mm, height - 28 * mm, "Charts – Ranking")
        c.setFont("Helvetica", 10)
        c.setFillColor(colors.HexColor("#666666"))
        c.drawString(20 * mm, height - 34 * mm, evt["title"])
        c.drawString(20 * mm, height - 38 * mm, f"{evt['location']} · {evt['event_date'].strftime('%d.%m.%Y %H:%M')}")
        c.drawRightString(width - 20 * mm, height - 20 * mm, datetime.now().strftime("%d.%m.%Y %H:%M"))
        c.drawRightString(width - 20 * mm, height - 25 * mm, f"Seite {page_num} / {total_pages}")
        c.drawRightString(width - 20 * mm, height - 30 * mm, f"{len(rows)} Songs · {total_ratings} Bewertungen · {unique_guests} Gäste")
        c.setStrokeColor(colors.HexColor("#FF107A"))
        c.setLineWidth(1.2)
        c.line(20 * mm, height - 42 * mm, width - 20 * mm, height - 42 * mm)
        c.setFillColor(colors.HexColor("#999999"))
        c.setFont("Helvetica-Bold", 8)
        c.drawString(20 * mm, height - 50 * mm, "PLATZ")
        c.drawString(38 * mm, height - 50 * mm, "TITEL")
        c.drawString(102 * mm, height - 50 * mm, "KÜNSTLER")
        c.drawRightString(width - 38 * mm, height - 50 * mm, "Ø-RATING")
        c.drawRightString(width - 20 * mm, height - 50 * mm, "BEWERTUNGEN")

    if not rows:
        header(1)
        c.setFillColor(colors.HexColor("#888888"))
        c.setFont("Helvetica", 12)
        c.drawString(20 * mm, height - 60 * mm, "Noch keine Songs / Bewertungen.")
    else:
        for idx, r in enumerate(rows):
            page_num = idx // rows_per_page + 1
            row_idx = idx % rows_per_page
            if row_idx == 0:
                if idx > 0:
                    c.showPage()
                header(page_num)
            y = height - 58 * mm - row_idx * 11 * mm
            rank = idx + 1
            c.setFillColor(colors.HexColor("#FF107A") if rank == 1 else colors.HexColor("#7928CA") if rank <= 3 else colors.HexColor("#999999"))
            c.setFont("Helvetica-Bold", 14)
            c.drawString(20 * mm, y + 1 * mm, f"#{rank}")
            c.setFillColor(colors.HexColor("#222222"))
            c.setFont("Helvetica-Bold", 10)
            title_text = r["title"]
            if c.stringWidth(title_text, "Helvetica-Bold", 10) > 60 * mm:
                while title_text and c.stringWidth(title_text + "…", "Helvetica-Bold", 10) > 60 * mm:
                    title_text = title_text[:-1]
                title_text = title_text.rstrip() + "…"
            c.drawString(38 * mm, y + 1 * mm, title_text)
            c.setFillColor(colors.HexColor("#666666"))
            c.setFont("Helvetica", 9)
            artist_text = r["artist"]
            if c.stringWidth(artist_text, "Helvetica", 9) > 38 * mm:
                while artist_text and c.stringWidth(artist_text + "…", "Helvetica", 9) > 38 * mm:
                    artist_text = artist_text[:-1]
                artist_text = artist_text.rstrip() + "…"
            c.drawString(102 * mm, y + 1 * mm, artist_text)
            c.setFillColor(colors.HexColor("#FF107A"))
            c.setFont("Helvetica-Bold", 12)
            c.drawRightString(width - 38 * mm, y + 1 * mm, f"{r['avg']:.2f} ★")
            c.setFillColor(colors.HexColor("#888888"))
            c.setFont("Helvetica", 9)
            c.drawRightString(width - 20 * mm, y + 1 * mm, f"{r['count']}")
            c.setStrokeColor(colors.HexColor("#EEEEEE"))
            c.setLineWidth(0.3)
            c.line(20 * mm, y - 2 * mm, width - 20 * mm, y - 2 * mm)
    c.save()
    buf.seek(0)
    filename = f"party-pilot-charts-{evt['slug']}.pdf"
    return StreamingResponse(buf, media_type="application/pdf",
                             headers={"Content-Disposition": f"attachment; filename={filename}"})


@router.get("/admin/events/{event_id}/vouchers.csv")
async def vouchers_csv(event_id: str, current: AuthMe = Depends(get_current_admin)):
    evt = await db.events.find_one({"id": event_id}, {"_id": 0})
    if not evt:
        raise HTTPException(status_code=404, detail="Event nicht gefunden")
    docs = await db.vouchers.find({"event_id": event_id}, {"_id": 0}).sort("created_at", 1).to_list(length=10000)
    out = io.StringIO()
    out.write("code;email;ausgegeben\n")
    for v in docs:
        ts = v["created_at"]
        ts_str = ts.strftime("%Y-%m-%d %H:%M") if hasattr(ts, "strftime") else str(ts)
        email = (v.get("email") or "").replace(";", ",")
        code = (v.get("code") or "").replace(";", "")
        out.write(f"{code};{email};{ts_str}\n")
    data = out.getvalue().encode("utf-8-sig")
    return StreamingResponse(io.BytesIO(data), media_type="text/csv; charset=utf-8",
                             headers={"Content-Disposition": f"attachment; filename=party-pilot-gutscheine-{evt['slug']}.csv"})


@router.get("/admin/events/{event_id}/vouchers.pdf")
async def vouchers_pdf(event_id: str, current: AuthMe = Depends(get_current_admin)):
    evt = await db.events.find_one({"id": event_id}, {"_id": 0})
    if not evt:
        raise HTTPException(status_code=404, detail="Event nicht gefunden")
    docs = await db.vouchers.find({"event_id": event_id}, {"_id": 0}).sort("created_at", 1).to_list(length=5000)

    from io import BytesIO
    from reportlab.lib.pagesizes import A4
    from reportlab.lib import colors
    from reportlab.lib.units import mm
    from reportlab.pdfgen import canvas

    buf = BytesIO()
    c = canvas.Canvas(buf, pagesize=A4)
    width, height = A4

    def draw_page_header(page_num: int, total_pages: int):
        c.setFillColor(colors.HexColor("#FF107A"))
        c.setFont("Helvetica-Bold", 22)
        c.drawString(20 * mm, height - 20 * mm, "Party-Pilot")
        c.setFillColor(colors.HexColor("#333333"))
        c.setFont("Helvetica-Bold", 14)
        c.drawString(20 * mm, height - 28 * mm, "Drink-Gutscheine")
        c.setFont("Helvetica", 10)
        c.setFillColor(colors.HexColor("#666666"))
        c.drawString(20 * mm, height - 34 * mm, evt["title"])
        c.drawString(20 * mm, height - 38 * mm, f"{evt['location']} · {evt['event_date'].strftime('%d.%m.%Y %H:%M')}")
        c.drawRightString(width - 20 * mm, height - 20 * mm, datetime.now().strftime("%d.%m.%Y %H:%M"))
        c.drawRightString(width - 20 * mm, height - 25 * mm, f"Seite {page_num} / {total_pages}")
        c.drawRightString(width - 20 * mm, height - 30 * mm, f"{len(docs)} Gutschein(e)")
        c.setStrokeColor(colors.HexColor("#FF107A"))
        c.setLineWidth(1.2)
        c.line(20 * mm, height - 42 * mm, width - 20 * mm, height - 42 * mm)

    if not docs:
        draw_page_header(1, 1)
        c.setFillColor(colors.HexColor("#888888"))
        c.setFont("Helvetica", 12)
        c.drawString(20 * mm, height - 60 * mm, "Noch keine Gutscheine ausgegeben.")
    else:
        rows_per_page = 18
        total_pages = (len(docs) + rows_per_page - 1) // rows_per_page
        for idx, v in enumerate(docs):
            page_num = idx // rows_per_page + 1
            row_idx = idx % rows_per_page
            if row_idx == 0:
                if idx > 0:
                    c.showPage()
                draw_page_header(page_num, total_pages)
                c.setFillColor(colors.HexColor("#999999"))
                c.setFont("Helvetica-Bold", 8)
                c.drawString(20 * mm, height - 50 * mm, "✓")
                c.drawString(32 * mm, height - 50 * mm, "CODE")
                c.drawString(78 * mm, height - 50 * mm, "E-MAIL")
                c.drawRightString(width - 20 * mm, height - 50 * mm, "AUSGEGEBEN")
            y = height - 58 * mm - row_idx * 11 * mm
            c.setStrokeColor(colors.HexColor("#333333"))
            c.setLineWidth(0.8)
            c.rect(20 * mm, y - 1 * mm, 6 * mm, 6 * mm, stroke=1, fill=0)
            c.setFillColor(colors.HexColor("#FF107A"))
            c.setFont("Courier-Bold", 11)
            c.drawString(32 * mm, y + 1 * mm, v["code"])
            c.setFillColor(colors.HexColor("#333333"))
            c.setFont("Helvetica", 10)
            email_text = v.get("email") or "—"
            max_email_w = (width - 20 * mm) - 78 * mm - 30 * mm
            if c.stringWidth(email_text, "Helvetica", 10) > max_email_w:
                while email_text and c.stringWidth(email_text + "…", "Helvetica", 10) > max_email_w:
                    email_text = email_text[:-1]
                email_text = email_text.rstrip() + "…"
            c.drawString(78 * mm, y + 1 * mm, email_text)
            c.setFillColor(colors.HexColor("#888888"))
            c.setFont("Helvetica", 9)
            created = v["created_at"]
            if hasattr(created, "strftime"):
                c.drawRightString(width - 20 * mm, y + 1 * mm, created.strftime("%d.%m. %H:%M"))
            c.setStrokeColor(colors.HexColor("#EEEEEE"))
            c.setLineWidth(0.3)
            c.line(20 * mm, y - 2 * mm, width - 20 * mm, y - 2 * mm)
    c.save()
    buf.seek(0)
    filename = f"party-pilot-gutscheine-{evt['slug']}.pdf"
    return StreamingResponse(buf, media_type="application/pdf",
                             headers={"Content-Disposition": f"attachment; filename={filename}"})
