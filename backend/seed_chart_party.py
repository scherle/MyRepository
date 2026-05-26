"""One-off seed: creates 'Chart-Party' event with 30 Summer House songs via iTunes."""
import asyncio
import os
import uuid
import re
import secrets
from datetime import datetime, timezone
from pathlib import Path

import httpx
from dotenv import load_dotenv
from motor.motor_asyncio import AsyncIOMotorClient

load_dotenv(Path(__file__).parent / ".env")

MONGO_URL = os.environ["MONGO_URL"]
DB_NAME = os.environ["DB_NAME"]

client = AsyncIOMotorClient(MONGO_URL)
db = client[DB_NAME]


def slugify(text: str) -> str:
    slug = re.sub(r"[^a-zA-Z0-9]+", "-", text.lower()).strip("-")
    return f"{slug[:40]}-{secrets.token_hex(3)}" if slug else secrets.token_hex(6)


# Curated summer-house / EDM charts tracks with reliable iTunes hits
CANDIDATES = [
    ("Summer of Love", "Shawn Mendes Tainy"),
    ("Titanium", "David Guetta Sia"),
    ("Wake Me Up", "Avicii"),
    ("Don't You Worry Child", "Swedish House Mafia"),
    ("Summertime Sadness", "Lana Del Rey Cedric Gervais"),
    ("Lean On", "Major Lazer MO"),
    ("Cold Heart", "Elton John Dua Lipa"),
    ("Miracle", "Calvin Harris Ellie Goulding"),
    ("One Kiss", "Calvin Harris Dua Lipa"),
    ("Heat Waves", "Glass Animals"),
    ("Summer", "Calvin Harris"),
    ("In My Mind", "Dynoro Gigi D'Agostino"),
    ("Sweet Dreams", "La Bouche"),
    ("Promises", "Calvin Harris Sam Smith"),
    ("Stole The Show", "Kygo Parson James"),
    ("Firestone", "Kygo Conrad Sewell"),
    ("Good Feeling", "Flo Rida"),
    ("Call on Me", "Eric Prydz"),
    ("Solo", "Clean Bandit Demi Lovato"),
    ("Drinkee", "Sofi Tukker"),
    ("Prayer in C", "Robin Schulz Lilly Wood"),
    ("Sun Goes Down", "Robin Schulz"),
    ("Sing Me to Sleep", "Alan Walker"),
    ("Starboy", "The Weeknd Daft Punk"),
    ("Lush Life", "Zara Larsson"),
    ("Cheap Thrills", "Sia Sean Paul"),
    ("Body", "Loud Luxury Brando"),
    ("Blinding Lights", "The Weeknd"),
    ("Paradise", "Meduza Dermot Kennedy"),
    ("Lose Control", "Meduza Becky Hill"),
    ("Peaches", "Justin Bieber Daniel Caesar"),
    ("Dance Monkey", "Tones and I"),
    ("Galway Girl", "Ed Sheeran"),
    ("Levitating", "Dua Lipa"),
]


async def itunes_pick(term: str):
    url = "https://itunes.apple.com/search"
    params = {"term": term, "entity": "song", "limit": 5, "country": "DE"}
    async with httpx.AsyncClient(timeout=10.0) as http:
        r = await http.get(url, params=params)
        r.raise_for_status()
        data = r.json()
    for item in data.get("results", []):
        if item.get("previewUrl"):
            return item
    return None


async def main():
    # Ensure indexes
    try:
        await db.events.create_index("slug", unique=True)
    except Exception:
        pass

    # Skip if already exists
    existing = await db.events.find_one({"title": "Chart-Party"}, {"_id": 0})
    if existing:
        print(f"Event 'Chart-Party' exists (slug={existing['slug']}) – deleting songs and re-seeding.")
        await db.songs.delete_many({"event_id": existing["id"]})
        await db.ratings.delete_many({"event_id": existing["id"]})
        await db.vouchers.delete_many({"event_id": existing["id"]})
        event_id = existing["id"]
        slug = existing["slug"]
    else:
        event_id = str(uuid.uuid4())
        slug = slugify("Chart-Party")
        doc = {
            "id": event_id,
            "slug": slug,
            "title": "Chart-Party",
            "genre": "Summer House",
            "location": "Club Neon, Berlin",
            "event_date": datetime(2026, 5, 20, 21, 0, tzinfo=timezone.utc),
            "voting_end": datetime(2026, 5, 21, 2, 0, tzinfo=timezone.utc),
            "created_at": datetime.now(timezone.utc),
        }
        await db.events.insert_one(doc.copy())
        print(f"Created event slug={slug}")

    count = 0
    for term_tuple in CANDIDATES:
        if count >= 30:
            break
        term = " ".join(term_tuple)
        item = await itunes_pick(term)
        if not item:
            print(f"  [skip] no preview for: {term}")
            continue
        artwork = item.get("artworkUrl100") or ""
        artwork_hd = artwork.replace("100x100bb", "500x500bb") if artwork else None
        song = {
            "id": str(uuid.uuid4()),
            "event_id": event_id,
            "title": item.get("trackName", ""),
            "artist": item.get("artistName", ""),
            "artwork_url": artwork_hd,
            "preview_url": item.get("previewUrl"),
            "spotify_url": None,
            "order": count,
        }
        await db.songs.insert_one(song.copy())
        count += 1
        print(f"  [{count:02d}/30] {song['title']} — {song['artist']}")
        await asyncio.sleep(0.15)

    print(f"\nDone. {count} songs added to event '{slug}'.")
    print(f"Public URL: /e/{slug}")


if __name__ == "__main__":
    asyncio.run(main())
