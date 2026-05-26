"""BeatBallot backend test suite (pytest) — covers auth, admin users, events, songs, iTunes, public voting, voucher, analytics, demo-login (iter2), public events list (iter2), songs reorder (iter2)."""
import os
import random
import re
import uuid
from datetime import datetime, timezone, timedelta

import pytest
import requests

BASE_URL = os.environ.get("REACT_APP_BACKEND_URL", "https://event-tune-vote.preview.emergentagent.com").rstrip("/")
API = f"{BASE_URL}/api"
SUPER_ADMIN = "steffen@scherle.de"


# -------------------- fixtures --------------------
@pytest.fixture(scope="session")
def s():
    sess = requests.Session()
    sess.headers.update({"Content-Type": "application/json"})
    return sess


@pytest.fixture(scope="session")
def super_jwt(s):
    r = s.post(f"{API}/auth/request-magic-link", json={"email": SUPER_ADMIN})
    assert r.status_code == 200, r.text
    data = r.json()
    assert data.get("dev_link"), f"dev_link missing: {data}"
    token = re.search(r"token=([^&]+)", data["dev_link"]).group(1)
    v = s.post(f"{API}/auth/verify", json={"token": token})
    assert v.status_code == 200, v.text
    return v.json()["token"]


@pytest.fixture(scope="session")
def auth_headers(super_jwt):
    return {"Authorization": f"Bearer {super_jwt}", "Content-Type": "application/json"}


@pytest.fixture(scope="session")
def test_event(s, auth_headers):
    voting_end = (datetime.now(timezone.utc) + timedelta(days=7)).isoformat()
    event_date = (datetime.now(timezone.utc) + timedelta(days=3)).isoformat()
    payload = {
        "title": f"TEST_Event {uuid.uuid4().hex[:6]}",
        "genre": "Techno",
        "location": "Berlin",
        "event_date": event_date,
        "voting_end": voting_end,
    }
    r = s.post(f"{API}/admin/events", json=payload, headers=auth_headers)
    assert r.status_code == 200, r.text
    evt = r.json()
    yield evt
    s.delete(f"{API}/admin/events/{evt['id']}", headers=auth_headers)


# -------------------- health --------------------
def test_health(s):
    r = s.get(f"{API}/")
    assert r.status_code == 200
    assert r.json()["status"] == "ok"


# -------------------- auth --------------------
def test_magic_link_super_admin(s):
    r = s.post(f"{API}/auth/request-magic-link", json={"email": SUPER_ADMIN})
    assert r.status_code == 200
    body = r.json()
    assert body.get("dev_link"), body
    assert "token=" in body["dev_link"]


def test_magic_link_unauthorized_no_dev_link(s):
    r = s.post(f"{API}/auth/request-magic-link", json={"email": f"random_{uuid.uuid4().hex[:6]}@example.com"})
    assert r.status_code == 200
    body = r.json()
    assert body.get("dev_link") is None


def test_auth_me(s, auth_headers):
    r = s.get(f"{API}/auth/me", headers=auth_headers)
    assert r.status_code == 200
    body = r.json()
    assert body["email"] == SUPER_ADMIN
    assert body["is_super_admin"] is True


def test_auth_me_no_token(s):
    r = s.get(f"{API}/auth/me")
    assert r.status_code == 401


# -------------------- admin users --------------------
def test_admin_users_crud(s, auth_headers):
    test_email = f"test_admin_{uuid.uuid4().hex[:6]}@example.com"
    # create
    r = s.post(f"{API}/admin/users", json={"email": test_email}, headers=auth_headers)
    assert r.status_code == 200, r.text
    assert r.json()["email"] == test_email
    # list
    r = s.get(f"{API}/admin/users", headers=auth_headers)
    assert r.status_code == 200
    assert any(u["email"] == test_email for u in r.json())
    # cannot delete super admin
    r = s.delete(f"{API}/admin/users/{SUPER_ADMIN}", headers=auth_headers)
    assert r.status_code == 400
    # delete newly added admin
    r = s.delete(f"{API}/admin/users/{test_email}", headers=auth_headers)
    assert r.status_code == 200


def test_admin_users_requires_super(s):
    # non-admin: no JWT -> 401
    r = s.post(f"{API}/admin/users", json={"email": "x@y.com"})
    assert r.status_code == 401


# -------------------- events --------------------
def test_event_create_has_slug(test_event):
    assert test_event["slug"]
    assert "-" in test_event["slug"]


def test_event_get_update(s, auth_headers, test_event):
    r = s.get(f"{API}/admin/events/{test_event['id']}", headers=auth_headers)
    assert r.status_code == 200
    # update
    r = s.put(f"{API}/admin/events/{test_event['id']}", json={"location": "Hamburg"}, headers=auth_headers)
    assert r.status_code == 200
    assert r.json()["location"] == "Hamburg"
    # verify persistence
    r = s.get(f"{API}/admin/events/{test_event['id']}", headers=auth_headers)
    assert r.json()["location"] == "Hamburg"


def test_event_list(s, auth_headers, test_event):
    r = s.get(f"{API}/admin/events", headers=auth_headers)
    assert r.status_code == 200
    assert any(e["id"] == test_event["id"] for e in r.json())


# -------------------- songs --------------------
def test_songs_add_and_limit(s, auth_headers, test_event):
    evt_id = test_event["id"]
    song_ids = []
    for i in range(3):
        r = s.post(
            f"{API}/admin/events/{evt_id}/songs",
            json={"title": f"Song {i}", "artist": "Artist", "preview_url": "https://x.com/p.m4a"},
            headers=auth_headers,
        )
        assert r.status_code == 200, r.text
        song_ids.append(r.json()["id"])
    # verify
    r = s.get(f"{API}/admin/events/{evt_id}", headers=auth_headers)
    assert len(r.json()["songs"]) >= 3
    # delete one
    r = s.delete(f"{API}/admin/events/{evt_id}/songs/{song_ids[0]}", headers=auth_headers)
    assert r.status_code == 200


@pytest.mark.skip(reason="Phase 2 removed the 30-song hard limit — songs are now only gated by frozen flag.")
def test_song_31_rejected(s, auth_headers):
    # create dedicated event
    voting_end = (datetime.now(timezone.utc) + timedelta(days=7)).isoformat()
    event_date = (datetime.now(timezone.utc) + timedelta(days=3)).isoformat()
    r = s.post(f"{API}/admin/events", json={
        "title": f"TEST_Limit {uuid.uuid4().hex[:6]}", "location": "X",
        "event_date": event_date, "voting_end": voting_end,
    }, headers=auth_headers)
    evt_id = r.json()["id"]
    try:
        for i in range(30):
            rr = s.post(f"{API}/admin/events/{evt_id}/songs",
                        json={"title": f"S{i}", "artist": "A"}, headers=auth_headers)
            assert rr.status_code == 200, f"song {i} failed: {rr.text}"
        # 31st
        rr = s.post(f"{API}/admin/events/{evt_id}/songs",
                    json={"title": "S31", "artist": "A"}, headers=auth_headers)
        assert rr.status_code == 400
    finally:
        s.delete(f"{API}/admin/events/{evt_id}", headers=auth_headers)


# -------------------- iTunes search --------------------
def test_itunes_search(s, auth_headers):
    r = s.get(f"{API}/itunes/search", params={"q": "weeknd"}, headers=auth_headers)
    assert r.status_code == 200, r.text
    data = r.json()
    assert "results" in data
    assert len(data["results"]) > 0
    first = data["results"][0]
    assert "title" in first and "artist" in first and "preview_url" in first


def test_itunes_unauth(s):
    r = s.get(f"{API}/itunes/search", params={"q": "weeknd"})
    assert r.status_code == 401


# -------------------- public event + ratings --------------------
@pytest.fixture(scope="session")
def public_event_with_songs(s, auth_headers):
    voting_end = (datetime.now(timezone.utc) + timedelta(days=7)).isoformat()
    event_date = (datetime.now(timezone.utc) + timedelta(days=3)).isoformat()
    r = s.post(f"{API}/admin/events", json={
        "title": f"TEST_Public {uuid.uuid4().hex[:6]}", "location": "Loc",
        "event_date": event_date, "voting_end": voting_end,
    }, headers=auth_headers)
    evt = r.json()
    for i in range(3):
        s.post(f"{API}/admin/events/{evt['id']}/songs",
               json={"title": f"PSong {i}", "artist": "Artist"}, headers=auth_headers)
    # Phase 2: new events start as 'draft'. For public voting tests, activate it.
    s.post(f"{API}/admin/events/{evt['id']}/status",
           json={"status": "active"}, headers=auth_headers)
    # refetch to get songs with ids
    r = s.get(f"{API}/admin/events/{evt['id']}", headers=auth_headers)
    evt = r.json()
    yield evt
    s.delete(f"{API}/admin/events/{evt['id']}", headers=auth_headers)


def test_public_event_get(s, public_event_with_songs):
    slug = public_event_with_songs["slug"]
    r = s.get(f"{API}/public/events/{slug}")
    assert r.status_code == 200
    data = r.json()
    assert data["voting_open"] is True
    assert len(data["songs"]) == 3


def test_public_event_404(s):
    r = s.get(f"{API}/public/events/does-not-exist-xyz")
    assert r.status_code == 404


def test_public_rate_flow(s, public_event_with_songs):
    slug = public_event_with_songs["slug"]
    song_id = public_event_with_songs["songs"][0]["id"]
    guest = f"guest_{uuid.uuid4().hex[:8]}"
    # rate
    r = s.post(f"{API}/public/events/{slug}/rate",
               json={"guest_id": guest, "song_id": song_id, "rating": 4})
    assert r.status_code == 200, r.text
    # rate again - should update not duplicate
    r = s.post(f"{API}/public/events/{slug}/rate",
               json={"guest_id": guest, "song_id": song_id, "rating": 5})
    assert r.status_code == 200
    # my-ratings
    r = s.get(f"{API}/public/events/{slug}/my-ratings", params={"guest_id": guest})
    assert r.status_code == 200
    ratings = r.json()["ratings"]
    assert ratings[song_id] == 5


def test_public_rate_invalid(s, public_event_with_songs):
    slug = public_event_with_songs["slug"]
    song_id = public_event_with_songs["songs"][0]["id"]
    r = s.post(f"{API}/public/events/{slug}/rate",
               json={"guest_id": "g1", "song_id": song_id, "rating": 7})
    assert r.status_code == 422


# -------------------- voucher --------------------
def test_voucher_requires_rating(s, public_event_with_songs):
    slug = public_event_with_songs["slug"]
    guest = f"guest_{uuid.uuid4().hex[:8]}"
    r = s.post(f"{API}/public/events/{slug}/voucher",
               json={"guest_id": guest, "email": "voucher@test.com"})
    assert r.status_code == 400


def test_voucher_idempotent(s, public_event_with_songs):
    slug = public_event_with_songs["slug"]
    guest = f"guest_{uuid.uuid4().hex[:8]}"
    # threshold = min(10 default, total_songs=3) = 3; rate all 3 songs
    for sng in public_event_with_songs["songs"]:
        s.post(f"{API}/public/events/{slug}/rate",
               json={"guest_id": guest, "song_id": sng["id"], "rating": 3})
    r1 = s.post(f"{API}/public/events/{slug}/voucher",
                json={"guest_id": guest, "email": "voucher@test.com"})
    assert r1.status_code == 200, r1.text
    code1 = r1.json()["code"]
    assert code1.split("-")[0].isalpha()
    r2 = s.post(f"{API}/public/events/{slug}/voucher",
                json={"guest_id": guest, "email": "voucher@test.com"})
    assert r2.status_code == 200
    assert r2.json()["code"] == code1


# -------------------- analytics --------------------
def test_analytics(s, auth_headers, public_event_with_songs):
    evt_id = public_event_with_songs["id"]
    slug = public_event_with_songs["slug"]
    # add ratings from 2 guests
    song_ids = [sng["id"] for sng in public_event_with_songs["songs"]]
    for gi, g in enumerate(["ga", "gb"]):
        for i, sid in enumerate(song_ids):
            s.post(f"{API}/public/events/{slug}/rate",
                   json={"guest_id": f"TEST_{g}", "song_id": sid, "rating": (i % 5) + 1})
    r = s.get(f"{API}/admin/events/{evt_id}/analytics", headers=auth_headers)
    assert r.status_code == 200, r.text
    data = r.json()
    assert data["unique_guests"] >= 2
    assert data["total_ratings"] >= 6
    assert len(data["ranking"]) == len(song_ids)
    # ranks are 1..N
    ranks = sorted([x["rank"] for x in data["ranking"]])
    assert ranks == list(range(1, len(song_ids) + 1))


# -------------------- ITERATION 2: demo-login --------------------
def test_demo_login_returns_jwt_and_email(s):
    r = s.post(f"{API}/auth/demo-login", json={"password": "sGW4%D§4a87"})
    assert r.status_code == 200, r.text
    data = r.json()
    assert data["email"] == "demo@beatballot.app"
    assert data["is_super_admin"] is False
    assert isinstance(data["token"], str) and len(data["token"]) > 20


def test_demo_login_idempotent_and_jwt_valid(s):
    # call twice in a row, must not error/duplicate
    r1 = s.post(f"{API}/auth/demo-login", json={"password": "sGW4%D§4a87"})
    assert r1.status_code == 200
    r2 = s.post(f"{API}/auth/demo-login", json={"password": "sGW4%D§4a87"})
    assert r2.status_code == 200
    token = r2.json()["token"]
    me = s.get(f"{API}/auth/me", headers={"Authorization": f"Bearer {token}"})
    assert me.status_code == 200
    body = me.json()
    assert body["email"] == "demo@beatballot.app"
    assert body["is_super_admin"] is False


# -------------------- ITERATION 2: public events list --------------------
def test_public_events_list_no_auth(s):
    r = s.get(f"{API}/public/events")
    assert r.status_code == 200
    assert isinstance(r.json(), list)


def test_public_events_includes_seed_event(s):
    r = s.get(f"{API}/public/events")
    assert r.status_code == 200
    items = r.json()
    # Phase 2 renamed "Chart-Party" → "Chartparty"; Phase 5 renamed to "Party-Pilot".
    candidates = ("partypilot", "chartparty")
    chart = next((e for e in items if e["title"].lower().replace("-", "").startswith(candidates)), None)
    assert chart is not None, f"Seed event not found in public events: {[e['title'] for e in items]}"
    assert chart["song_count"] > 0
    assert chart["slug"]


# -------------------- ITERATION 2: songs reorder --------------------
def test_songs_reorder_persists(s, auth_headers):
    # create event with 5 songs
    voting_end = (datetime.now(timezone.utc) + timedelta(days=7)).isoformat()
    event_date = (datetime.now(timezone.utc) + timedelta(days=3)).isoformat()
    r = s.post(f"{API}/admin/events", json={
        "title": f"TEST_Reorder {uuid.uuid4().hex[:6]}", "location": "X",
        "event_date": event_date, "voting_end": voting_end,
    }, headers=auth_headers)
    assert r.status_code == 200
    evt_id = r.json()["id"]
    try:
        for i in range(5):
            s.post(f"{API}/admin/events/{evt_id}/songs",
                   json={"title": f"R{i}", "artist": "A"}, headers=auth_headers)
        # fetch songs
        evt = s.get(f"{API}/admin/events/{evt_id}", headers=auth_headers).json()
        original_ids = [sg["id"] for sg in evt["songs"]]
        assert len(original_ids) == 5
        shuffled = original_ids.copy()
        random.seed(42)
        random.shuffle(shuffled)
        # ensure actually shuffled
        if shuffled == original_ids:
            shuffled = list(reversed(original_ids))

        rr = s.put(f"{API}/admin/events/{evt_id}/songs/reorder",
                   json={"song_ids": shuffled}, headers=auth_headers)
        assert rr.status_code == 200, rr.text
        assert rr.json() == {"ok": True}

        # verify persistence
        evt2 = s.get(f"{API}/admin/events/{evt_id}", headers=auth_headers).json()
        # songs returned ordered by 'order' ascending
        new_order_ids = [sg["id"] for sg in evt2["songs"]]
        assert new_order_ids == shuffled, f"expected {shuffled}, got {new_order_ids}"
        # verify .order field matches index
        for idx, sg in enumerate(evt2["songs"]):
            assert sg["order"] == idx
    finally:
        s.delete(f"{API}/admin/events/{evt_id}", headers=auth_headers)


def test_songs_reorder_requires_auth(s, auth_headers):
    # create event + one song
    voting_end = (datetime.now(timezone.utc) + timedelta(days=7)).isoformat()
    event_date = (datetime.now(timezone.utc) + timedelta(days=3)).isoformat()
    r = s.post(f"{API}/admin/events", json={
        "title": f"TEST_RAuth {uuid.uuid4().hex[:6]}", "location": "X",
        "event_date": event_date, "voting_end": voting_end,
    }, headers=auth_headers)
    evt_id = r.json()["id"]
    try:
        rr = requests.put(f"{API}/admin/events/{evt_id}/songs/reorder",
                          json={"song_ids": []})
        assert rr.status_code == 401
    finally:
        s.delete(f"{API}/admin/events/{evt_id}", headers=auth_headers)


def test_song_update_not_shadowed_by_reorder(s, auth_headers):
    """PUT /admin/events/{event_id}/songs/{song_id} (update) must still work — reorder route is /songs/reorder."""
    voting_end = (datetime.now(timezone.utc) + timedelta(days=7)).isoformat()
    event_date = (datetime.now(timezone.utc) + timedelta(days=3)).isoformat()
    r = s.post(f"{API}/admin/events", json={
        "title": f"TEST_Update {uuid.uuid4().hex[:6]}", "location": "X",
        "event_date": event_date, "voting_end": voting_end,
    }, headers=auth_headers)
    evt_id = r.json()["id"]
    try:
        sr = s.post(f"{API}/admin/events/{evt_id}/songs",
                    json={"title": "Old", "artist": "A"}, headers=auth_headers)
        sid = sr.json()["id"]
        ur = s.put(f"{API}/admin/events/{evt_id}/songs/{sid}",
                   json={"title": "NewTitle"}, headers=auth_headers)
        assert ur.status_code == 200, ur.text
        assert ur.json()["title"] == "NewTitle"
        # verify
        evt = s.get(f"{API}/admin/events/{evt_id}", headers=auth_headers).json()
        assert evt["songs"][0]["title"] == "NewTitle"
    finally:
        s.delete(f"{API}/admin/events/{evt_id}", headers=auth_headers)



# ==================== Phase 2 tests (iter3) ====================
# Status lifecycle (draft/active/closed), frozen songs lock, duplicate event,
# admin event stats, public list filters drafts, voucher toggle, rate requires active.
import pytest as _pytest  # already imported; alias only to keep section self-contained


def _mk_event(s, auth_headers, title_prefix="TEST_P2", voucher_enabled=True):
    voting_end = (datetime.now(timezone.utc) + timedelta(days=7)).isoformat()
    event_date = (datetime.now(timezone.utc) + timedelta(days=3)).isoformat()
    r = s.post(f"{API}/admin/events", json={
        "title": f"{title_prefix}_{uuid.uuid4().hex[:6]}",
        "genre": "House", "location": "Berlin",
        "event_date": event_date, "voting_end": voting_end,
        "voucher_enabled": voucher_enabled,
    }, headers=auth_headers)
    assert r.status_code == 200, r.text
    return r.json()


# --- status endpoint: sets frozen=true when active ---
def test_status_active_no_longer_sets_frozen(s, auth_headers):
    """Phase-3 change: frozen is only set on first rating, not on activation."""
    evt = _mk_event(s, auth_headers)
    assert evt["status"] == "draft"
    assert evt["frozen"] is False
    r = s.post(f"{API}/admin/events/{evt['id']}/status",
               json={"status": "active"}, headers=auth_headers)
    assert r.status_code == 200, r.text
    data = r.json()
    assert data["status"] == "active"
    assert data["frozen"] is False  # <-- Phase-3 new contract
    g = s.get(f"{API}/admin/events/{evt['id']}", headers=auth_headers).json()
    assert g["status"] == "active" and g["frozen"] is False


def test_status_closed_requires_confirm(s, auth_headers):
    """Phase-3: closing requires {confirm: true}."""
    evt = _mk_event(s, auth_headers)
    s.post(f"{API}/admin/events/{evt['id']}/status", json={"status": "active"}, headers=auth_headers)
    no = s.post(f"{API}/admin/events/{evt['id']}/status", json={"status": "closed"}, headers=auth_headers)
    assert no.status_code == 400
    r = s.post(f"{API}/admin/events/{evt['id']}/status", json={"status": "closed", "confirm": True}, headers=auth_headers)
    assert r.status_code == 200
    assert r.json()["status"] == "closed"


def test_status_invalid_returns_400(s, auth_headers):
    evt = _mk_event(s, auth_headers)
    r = s.post(f"{API}/admin/events/{evt['id']}/status",
               json={"status": "running"}, headers=auth_headers)
    assert r.status_code == 400


# --- frozen song lock: 409 ---
def test_add_song_to_frozen_event_returns_409(s, auth_headers):
    """Phase-3: frozen triggers on first rating, not activation. Simulate that."""
    evt = _mk_event(s, auth_headers)
    r0 = s.post(f"{API}/admin/events/{evt['id']}/songs",
                json={"title": "Pre", "artist": "A"}, headers=auth_headers)
    assert r0.status_code == 200
    # Activate, then rate once → frozen
    s.post(f"{API}/admin/events/{evt['id']}/status", json={"status": "active"}, headers=auth_headers)
    sid = r0.json()["id"]
    s.post(f"{API}/public/events/{evt['slug']}/rate",
           json={"guest_id": "g_freeze_test", "song_id": sid, "rating": 5})
    r = s.post(f"{API}/admin/events/{evt['id']}/songs",
               json={"title": "Post", "artist": "B"}, headers=auth_headers)
    assert r.status_code == 409, r.text
    rd = s.delete(f"{API}/admin/events/{evt['id']}/songs/{sid}", headers=auth_headers)
    assert rd.status_code == 409


# --- duplicate event ---
def test_duplicate_event_copies_songs_as_draft(s, auth_headers):
    evt = _mk_event(s, auth_headers, title_prefix="TEST_DupSrc")
    # add 3 songs
    for i in range(3):
        s.post(f"{API}/admin/events/{evt['id']}/songs",
               json={"title": f"Song {i}", "artist": "X"}, headers=auth_headers)
    # activate -> frozen to prove the copy starts fresh (draft/non-frozen)
    s.post(f"{API}/admin/events/{evt['id']}/status", json={"status": "active"}, headers=auth_headers)

    r = s.post(f"{API}/admin/events/{evt['id']}/duplicate", headers=auth_headers)
    assert r.status_code == 200, r.text
    dup = r.json()
    assert dup["id"] != evt["id"]
    assert dup["slug"] != evt["slug"]
    assert dup["title"].startswith("Kopie von ")
    assert dup["status"] == "draft"
    assert dup["frozen"] is False
    assert len(dup["songs"]) == 3
    # Duplicate is editable — adding a song should succeed
    add = s.post(f"{API}/admin/events/{dup['id']}/songs",
                 json={"title": "Fresh", "artist": "Y"}, headers=auth_headers)
    assert add.status_code == 200


def test_duplicate_nonexistent_returns_404(s, auth_headers):
    r = s.post(f"{API}/admin/events/{uuid.uuid4()}/duplicate", headers=auth_headers)
    assert r.status_code == 404


# --- admin list exposes key stats ---
def test_admin_events_list_has_stats_fields(s, auth_headers):
    r = s.get(f"{API}/admin/events", headers=auth_headers)
    assert r.status_code == 200
    events = r.json()
    assert len(events) > 0
    for e in events:
        assert "total_ratings" in e
        assert "unique_guests" in e
        assert "vouchers_count" in e
        assert isinstance(e["total_ratings"], int)
        assert isinstance(e["unique_guests"], int)
        assert isinstance(e["vouchers_count"], int)


# --- public list filters out drafts ---
def test_public_events_excludes_drafts(s, auth_headers):
    draft = _mk_event(s, auth_headers, title_prefix="TEST_Draft")
    r = s.get(f"{API}/public/events")
    assert r.status_code == 200
    slugs = [e["slug"] for e in r.json()]
    assert draft["slug"] not in slugs, "Draft event must not appear in /public/events"
    # Now activate and confirm it shows up
    s.post(f"{API}/admin/events/{draft['id']}/status", json={"status": "active"}, headers=auth_headers)
    r2 = s.get(f"{API}/public/events")
    slugs2 = [e["slug"] for e in r2.json()]
    assert draft["slug"] in slugs2


# --- public event includes voucher_* fields ---
def test_public_event_returns_voucher_fields(s, auth_headers):
    evt = _mk_event(s, auth_headers, title_prefix="TEST_PubVch")
    s.put(f"{API}/admin/events/{evt['id']}",
          json={"voucher_title": "Custom Title", "voucher_text": "Custom Text {threshold}"},
          headers=auth_headers)
    s.post(f"{API}/admin/events/{evt['id']}/status", json={"status": "active"}, headers=auth_headers)
    r = s.get(f"{API}/public/events/{evt['slug']}")
    assert r.status_code == 200
    data = r.json()
    assert data["voucher_enabled"] is True
    assert data["voucher_title"] == "Custom Title"
    assert data["voucher_text"] == "Custom Text {threshold}"
    assert data["status"] == "active"


# --- rate requires status=active ---
def test_rate_returns_400_when_not_active(s, auth_headers):
    evt = _mk_event(s, auth_headers, title_prefix="TEST_RateDraft")
    sg = s.post(f"{API}/admin/events/{evt['id']}/songs",
                json={"title": "X", "artist": "Y"}, headers=auth_headers).json()
    # slug exists, but status=draft
    r = s.post(f"{API}/public/events/{evt['slug']}/rate",
               json={"guest_id": "g1", "song_id": sg["id"], "rating": 5})
    assert r.status_code == 400, r.text
    # Activate → should succeed
    s.post(f"{API}/admin/events/{evt['id']}/status", json={"status": "active"}, headers=auth_headers)
    r2 = s.post(f"{API}/public/events/{evt['slug']}/rate",
                json={"guest_id": "g1", "song_id": sg["id"], "rating": 5})
    assert r2.status_code == 200
    # Close (requires confirm now) → 400 again
    s.post(f"{API}/admin/events/{evt['id']}/status", json={"status": "closed", "confirm": True}, headers=auth_headers)
    r3 = s.post(f"{API}/public/events/{evt['slug']}/rate",
                json={"guest_id": "g1", "song_id": sg["id"], "rating": 4})
    assert r3.status_code == 400


# --- voucher endpoint respects voucher_enabled=false ---
def test_voucher_disabled_returns_400(s, auth_headers):
    evt = _mk_event(s, auth_headers, title_prefix="TEST_NoVch", voucher_enabled=False)
    sg = s.post(f"{API}/admin/events/{evt['id']}/songs",
                json={"title": "X", "artist": "Y"}, headers=auth_headers).json()
    s.post(f"{API}/admin/events/{evt['id']}/status", json={"status": "active"}, headers=auth_headers)
    # rate once (not needed to pass threshold — voucher check short-circuits first)
    s.post(f"{API}/public/events/{evt['slug']}/rate",
           json={"guest_id": "g2", "song_id": sg["id"], "rating": 5})
    r = s.post(f"{API}/public/events/{evt['slug']}/voucher", json={"guest_id": "g2", "email": "v@example.com"})
    assert r.status_code == 400, r.text
    assert "Gutschein" in r.json().get("detail", "")

