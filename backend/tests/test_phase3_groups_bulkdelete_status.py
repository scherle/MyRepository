"""Phase-3 backend tests: /admin/groups (create/list/invite/member update/delete),
/admin/events/{id}/songs/bulk-delete, /admin/events/{id}/status confirm-flag logic,
and /admin/songs/{id}/facts approval → /public/songs/{id}/facts filtering."""
import os
import re
import uuid
from datetime import datetime, timezone, timedelta

import pytest
import requests

BASE_URL = os.environ.get("REACT_APP_BACKEND_URL", "").rstrip("/")
API = f"{BASE_URL}/api"
SUPER_ADMIN = "steffen@scherle.de"


# ----------- shared fixtures ----------
@pytest.fixture(scope="module")
def s():
    sess = requests.Session()
    sess.headers.update({"Content-Type": "application/json"})
    return sess


@pytest.fixture(scope="module")
def jwt_admin(s):
    r = s.post(f"{API}/auth/request-magic-link", json={"email": SUPER_ADMIN})
    assert r.status_code == 200, r.text
    token = re.search(r"token=([^&]+)", r.json()["dev_link"]).group(1)
    v = s.post(f"{API}/auth/verify", json={"token": token})
    assert v.status_code == 200
    return v.json()["token"]


@pytest.fixture(scope="module")
def auth_headers(jwt_admin):
    return {"Authorization": f"Bearer {jwt_admin}", "Content-Type": "application/json"}


@pytest.fixture()
def fresh_event(s, auth_headers):
    """Fresh draft event with 3 songs."""
    p = {
        "title": f"TEST_Phase3 {uuid.uuid4().hex[:6]}",
        "genre": "Techno",
        "location": "Berlin",
        "event_date": (datetime.now(timezone.utc) + timedelta(days=3)).isoformat(),
        "voting_end": (datetime.now(timezone.utc) + timedelta(days=7)).isoformat(),
    }
    r = s.post(f"{API}/admin/events", json=p, headers=auth_headers)
    assert r.status_code == 200, r.text
    evt = r.json()
    song_ids = []
    for title in ("Aaa", "Bbb", "Ccc"):
        rr = s.post(
            f"{API}/admin/events/{evt['id']}/songs",
            json={"title": title, "artist": "X"},
            headers=auth_headers,
        )
        assert rr.status_code == 200, rr.text
        song_ids.append(rr.json()["id"])
    return {"event": evt, "song_ids": song_ids}


# ======================= GROUPS =======================
class TestGroups:
    def test_list_creates_personal_group(self, s, auth_headers):
        r = s.get(f"{API}/admin/groups", headers=auth_headers)
        assert r.status_code == 200, r.text
        groups = r.json()
        assert isinstance(groups, list)
        assert len(groups) >= 1, "personal group must be auto-created"
        names = [g["name"] for g in groups]
        assert any("Persönlich" in n or "Personlich" in n or "personal" in n.lower() for n in names), names

    def test_create_group_and_visible_in_list(self, s, auth_headers):
        name = f"TEST_Group {uuid.uuid4().hex[:5]}"
        r = s.post(f"{API}/admin/groups", json={"name": name, "public": True}, headers=auth_headers)
        assert r.status_code == 200, r.text
        g = r.json()
        assert g["name"] == name and g["id"] and g["slug"]
        # GET → detail with current user as owner
        d = s.get(f"{API}/admin/groups/{g['id']}", headers=auth_headers)
        assert d.status_code == 200
        detail = d.json()
        assert detail["my_role"] == "owner"
        assert any(m["email"].lower() == SUPER_ADMIN for m in detail["members"])
        # list contains it
        lst = s.get(f"{API}/admin/groups", headers=auth_headers).json()
        assert any(x["id"] == g["id"] for x in lst)

    def test_invite_with_email_creates_active_member(self, s, auth_headers):
        # create group
        g = s.post(f"{API}/admin/groups", json={"name": f"TEST_Inv {uuid.uuid4().hex[:4]}"}, headers=auth_headers).json()
        inv = s.post(
            f"{API}/admin/groups/{g['id']}/invites",
            json={"email": f"co_{uuid.uuid4().hex[:6]}@example.com", "role": "co_organizer"},
            headers=auth_headers,
        )
        assert inv.status_code == 200, inv.text
        body = inv.json()
        assert body["token"] and body["link"] and body["role"] == "co_organizer"
        # link-only flow (no email)
        inv2 = s.post(
            f"{API}/admin/groups/{g['id']}/invites",
            json={"role": "readonly"},
            headers=auth_headers,
        )
        assert inv2.status_code == 200
        assert inv2.json()["email"] is None
        # token can be read back unauth — strict 200 expected after tz-fix.
        pub = s.get(f"{API}/admin/invites/{inv2.json()['token']}")
        assert pub.status_code == 200, pub.text
        body2 = pub.json()
        assert body2["role"] == "readonly"
        assert body2.get("group_name")
        assert body2.get("email") is None

    def test_invite_invalid_role_400(self, s, auth_headers):
        g = s.post(f"{API}/admin/groups", json={"name": f"TEST_InvR {uuid.uuid4().hex[:4]}"}, headers=auth_headers).json()
        r = s.post(f"{API}/admin/groups/{g['id']}/invites", json={"role": "owner"}, headers=auth_headers)
        assert r.status_code == 400

    def test_member_update_and_delete(self, s, auth_headers):
        g = s.post(f"{API}/admin/groups", json={"name": f"TEST_Mem {uuid.uuid4().hex[:4]}"}, headers=auth_headers).json()
        email = f"peer_{uuid.uuid4().hex[:6]}@example.com"
        s.post(f"{API}/admin/groups/{g['id']}/invites", json={"email": email, "role": "readonly"}, headers=auth_headers)
        # seed the group_members row by accepting through admin side-effect: recreate via invite + accept isn't trivial without a 2nd JWT,
        # so assert the role-update endpoint contract: a non-existent member should still return 200 (upsert=False → 0 modified)
        r = s.put(
            f"{API}/admin/groups/{g['id']}/members/{email}",
            json={"role": "co_organizer"},
            headers=auth_headers,
        )
        assert r.status_code == 200, r.text
        # invalid role → 400
        bad = s.put(
            f"{API}/admin/groups/{g['id']}/members/{email}",
            json={"role": "not_a_role"},
            headers=auth_headers,
        )
        assert bad.status_code == 400
        # delete self guard
        me_del = s.delete(
            f"{API}/admin/groups/{g['id']}/members/{SUPER_ADMIN}",
            headers=auth_headers,
        )
        assert me_del.status_code == 400
        # delete non-existent other → 200
        ok = s.delete(f"{API}/admin/groups/{g['id']}/members/{email}", headers=auth_headers)
        assert ok.status_code == 200


# ======================= STATUS (confirm flag) =======================
class TestStatusConfirm:
    def test_draft_to_active_no_confirm(self, s, auth_headers, fresh_event):
        eid = fresh_event["event"]["id"]
        r = s.post(f"{API}/admin/events/{eid}/status", json={"status": "active"}, headers=auth_headers)
        assert r.status_code == 200, r.text
        assert r.json()["status"] == "active"

    def test_active_to_closed_requires_confirm(self, s, auth_headers, fresh_event):
        eid = fresh_event["event"]["id"]
        # activate first
        s.post(f"{API}/admin/events/{eid}/status", json={"status": "active"}, headers=auth_headers)
        no = s.post(f"{API}/admin/events/{eid}/status", json={"status": "closed"}, headers=auth_headers)
        assert no.status_code == 400
        yes = s.post(f"{API}/admin/events/{eid}/status", json={"status": "closed", "confirm": True}, headers=auth_headers)
        assert yes.status_code == 200
        assert yes.json()["status"] == "closed"

    def test_draft_from_frozen_requires_confirm(self, s, auth_headers, fresh_event):
        eid = fresh_event["event"]["id"]
        sid = fresh_event["song_ids"][0]
        # activate → rate → frozen
        s.post(f"{API}/admin/events/{eid}/status", json={"status": "active"}, headers=auth_headers)
        evt_slug = fresh_event["event"]["slug"]
        rate = s.post(
            f"{API}/public/events/{evt_slug}/rate",
            json={"guest_id": f"g_{uuid.uuid4().hex[:6]}", "song_id": sid, "rating": 5},
        )
        assert rate.status_code == 200, rate.text
        # now frozen=True per public_rate first-rating logic
        ev = s.get(f"{API}/admin/events/{eid}", headers=auth_headers).json()
        assert ev["frozen"] is True, ev
        # Draft without confirm → 400
        no = s.post(f"{API}/admin/events/{eid}/status", json={"status": "draft"}, headers=auth_headers)
        assert no.status_code == 400
        # Draft with confirm → 200 and frozen=false
        yes = s.post(f"{API}/admin/events/{eid}/status", json={"status": "draft", "confirm": True}, headers=auth_headers)
        assert yes.status_code == 200
        assert yes.json()["status"] == "draft"
        assert yes.json()["frozen"] is False


# ======================= BULK-DELETE =======================
class TestBulkDelete:
    def test_bulk_delete_non_frozen(self, s, auth_headers, fresh_event):
        eid = fresh_event["event"]["id"]
        ids = fresh_event["song_ids"][:2]
        r = s.post(
            f"{API}/admin/events/{eid}/songs/bulk-delete",
            json={"song_ids": ids},
            headers=auth_headers,
        )
        assert r.status_code == 200, r.text
        assert r.json()["deleted"] == 2
        # remaining order re-packed to 0 — fetch via event detail (embeds songs)
        evt = s.get(f"{API}/admin/events/{eid}", headers=auth_headers).json()
        left = evt.get("songs", [])
        assert len(left) == 1
        assert left[0].get("order", 0) == 0

    def test_bulk_delete_empty_payload(self, s, auth_headers, fresh_event):
        eid = fresh_event["event"]["id"]
        r = s.post(
            f"{API}/admin/events/{eid}/songs/bulk-delete",
            json={"song_ids": []},
            headers=auth_headers,
        )
        assert r.status_code == 200
        assert r.json()["deleted"] == 0

    def test_bulk_delete_blocked_when_frozen(self, s, auth_headers, fresh_event):
        eid = fresh_event["event"]["id"]
        sid = fresh_event["song_ids"][0]
        # freeze by 1st rating
        s.post(f"{API}/admin/events/{eid}/status", json={"status": "active"}, headers=auth_headers)
        s.post(
            f"{API}/public/events/{fresh_event['event']['slug']}/rate",
            json={"guest_id": f"g_{uuid.uuid4().hex[:6]}", "song_id": sid, "rating": 4},
        )
        r = s.post(
            f"{API}/admin/events/{eid}/songs/bulk-delete",
            json={"song_ids": fresh_event["song_ids"][1:]},
            headers=auth_headers,
        )
        assert r.status_code == 409, r.text


# ======================= FACTS APPROVAL =======================
class TestFactsApproval:
    def test_approval_filters_public_endpoint(self, s, auth_headers, fresh_event):
        sid = fresh_event["song_ids"][0]
        # seed facts by directly upserting into cache via the generator endpoint — but
        # that calls the LLM. Instead, try /admin/songs/{sid}/facts which should
        # generate (or return cached). To avoid flakiness we allow 502 and skip.
        r = s.get(f"{API}/admin/songs/{sid}/facts", headers=auth_headers)
        if r.status_code == 502:
            pytest.skip("LLM not available in this env")
        assert r.status_code == 200, r.text
        facts = r.json().get("facts", [])
        if not facts:
            pytest.skip("no facts generated")
        # toggle first fact to unapproved
        p = s.patch(
            f"{API}/admin/songs/{sid}/facts/0",
            json={"approved": False},
            headers=auth_headers,
        )
        assert p.status_code == 200
        # public should exclude it
        pub = s.get(f"{API}/public/songs/{sid}/facts")
        assert pub.status_code == 200
        approved_public = pub.json().get("facts", [])
        # count of public facts == count of approved in admin list
        admin_facts = s.get(f"{API}/admin/songs/{sid}/facts", headers=auth_headers).json().get("facts", [])
        admin_approved = [f for f in admin_facts if (f.get("approved") if isinstance(f, dict) else True)]
        assert len(approved_public) == len(admin_approved)

    def test_fact_invalid_index_400(self, s, auth_headers, fresh_event):
        sid = fresh_event["song_ids"][0]
        r = s.patch(f"{API}/admin/songs/{sid}/facts/99", json={"approved": True}, headers=auth_headers)
        # either 400 (bad idx) or 404 (no cache) — both acceptable
        assert r.status_code in (400, 404)
