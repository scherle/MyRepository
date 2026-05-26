"""
Party-Pilot FastAPI entrypoint.

This file used to be a 2.300-line monolith. It now mounts thematic routers
from `/app/backend/routes/*.py`. Domain code lives in:

  • core.py          – env, db, JWT, mail
  • models.py        – all Pydantic models
  • routes/auth.py   – magic-link, demo-login, admin users
  • routes/events.py – events + songs + iTunes search
  • routes/groups.py – groups, members, invites + /public/g/:slug
  • routes/public.py – public event listing, rating, voucher
  • routes/analytics.py – KPIs + voucher list/PDF/CSV + charts.pdf
  • routes/live.py   – heartbeats, top3, last-email
  • routes/facts.py  – LLM-generated song facts
  • routes/share.py  – PNG share-cards
  • seed.py          – magic-event + admin seeding
"""
from __future__ import annotations

import asyncio
import os

from fastapi import APIRouter, FastAPI
from fastapi.middleware.cors import CORSMiddleware

from core import client, db, logger, _now, AUTO_SEED, DEFAULT_VOUCHER_TITLE, DEFAULT_VOUCHER_TEXT
from routes import auth as auth_routes
from routes import events as events_routes
from routes import groups as groups_routes
from routes import public as public_routes
from routes import analytics as analytics_routes
from routes import live as live_routes
from routes import facts as facts_routes
from routes import share as share_routes
from routes import export as export_routes
import seed as seed_module
from seed import seed_admins, seed_magic_event, _ensure_demo_group

app = FastAPI(title="Party-Pilot API")

cors_origins = os.environ.get("CORS_ORIGINS", "*").split(",")
app.add_middleware(
    CORSMiddleware,
    allow_origins=cors_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# All routes are mounted under /api so the kubernetes ingress routes them.
api = APIRouter(prefix="/api")
api.include_router(auth_routes.router)
api.include_router(events_routes.router)
api.include_router(groups_routes.router)
api.include_router(public_routes.router)
api.include_router(analytics_routes.router)
api.include_router(live_routes.router)
api.include_router(facts_routes.router)
api.include_router(share_routes.router)
api.include_router(export_routes.router)
api.include_router(seed_module.router)  # /admin/magic/*

app.include_router(api)


@app.on_event("startup")
async def startup():
    indexes = [
        (db.events, "slug", {"unique": True}),
        (db.events, "id", {"unique": True}),
        (db.songs, [("event_id", 1), ("order", 1)], {}),
        (db.songs, "id", {"unique": True}),
        (db.ratings, [("event_id", 1), ("song_id", 1), ("guest_id", 1)], {"unique": True}),
        (db.vouchers, [("event_id", 1), ("guest_id", 1)], {"unique": True}),
        (db.magic_links, "token", {"unique": True}),
        (db.magic_links, "expires_at", {"expireAfterSeconds": 3600}),
        (db.admin_users, "email", {"unique": True}),
        (db.heartbeats, [("event_id", 1), ("guest_id", 1)], {"unique": True}),
        (db.heartbeats, "last_seen", {"expireAfterSeconds": 600}),
        (db.song_facts, "song_id", {"unique": True}),
        (db.groups, "slug", {"unique": True}),
        (db.group_members, [("group_id", 1), ("email", 1)], {"unique": True}),
        (db.group_invites, "token", {"unique": True}),
    ]

    async def _bootstrap():
        for coll, keys, opts in indexes:
            try:
                await coll.create_index(keys, **opts)
            except Exception as e:
                logger.warning(f"create_index skipped for {coll.name} {keys}: {e}")
        try:
            await db.events.update_many(
                {"status": {"$exists": False}},
                {"$set": {"status": "active", "frozen": True}},
            )
            await db.events.update_many(
                {"voucher_enabled": {"$exists": False}},
                {"$set": {
                    "voucher_enabled": True,
                    "voucher_title": DEFAULT_VOUCHER_TITLE,
                    "voucher_text": DEFAULT_VOUCHER_TEXT,
                }},
            )
        except Exception as e:
            logger.warning(f"Phase-2 backfill skipped: {e}")
        if AUTO_SEED:
            await seed_admins()
            demo_group = await _ensure_demo_group()
            # Reassign all Party-Pilot/Chartparty seed events to the demo group AND
            # set them to status=active so they show up on the public landing page.
            # Voting end is pushed 30 days out so the events stay open during the demo.
            try:
                from datetime import timedelta as _td
                # Step 1: rename legacy "Chartparty …" titles to "Party-Pilot …".
                legacy = await db.events.find(
                    {"title": {"$regex": "^Chartparty"}}, {"_id": 0, "id": 1, "title": 1},
                ).to_list(length=500)
                for ev in legacy:
                    new_title = ev["title"].replace("Chartparty", "Party-Pilot", 1)
                    await db.events.update_one({"id": ev["id"]}, {"$set": {"title": new_title}})
                # Step 2: assign seed events to the demo group + activate them.
                await db.events.update_many(
                    {"title": {"$regex": "^(Party-Pilot|Chartparty)"}},
                    {"$set": {
                        "group_id": demo_group["id"],
                        "status": "active",
                        "voting_end": _now() + _td(days=30),
                        "active": True,
                    }},
                )
            except Exception as e:
                logger.warning(f"Demo-group backfill skipped: {e}")
            await seed_magic_event()
        logger.info("Party-Pilot bootstrap finished")

    asyncio.create_task(_bootstrap())
    logger.info("Party-Pilot backend ready")


@app.on_event("shutdown")
async def shutdown():
    client.close()
