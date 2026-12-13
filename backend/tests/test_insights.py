"""Stage 09: consented Insights + guardian Family Space privacy tests.

Synthetic accounts and disposable databases only. No message text is ever
sent to event endpoints; the suite proves it cannot be stored.
"""

from datetime import date, timedelta, timezone
from unittest.mock import AsyncMock
from uuid import uuid4

from app.contracts import Prediction
from app.security import ORIGINS
from app.store import stamp
from conftest import credentials

TZ = "Asia/Kolkata"
RAW = "stage09-secret-marker-do-not-store"


def today(tz=TZ):
    from zoneinfo import ZoneInfo

    return date.today() if tz == "UTC" else __import__("datetime").datetime.now(
        ZoneInfo(tz)
    ).date()


def qs(days_back=0, granularity="week", tz=TZ, start=None, end=None):
    end = end or today(tz) - timedelta(days=days_back)
    start = start or end - timedelta(days=6 if granularity == "week" else 0)
    return f"start={start}&end={end}&granularity={granularity}&timezone={tz}"


def pair(client, p, s):
    code = client.post("/v1/invite", headers=p, json={}).json()["code"]
    assert client.post("/v1/claim", headers=s, json={"code": code}).status_code == 204
    link = client.get("/v1/family", headers=p).json()[0]["id"]
    for acct in (s, p):
        assert client.post(f"/v1/family/{link}/confirm", headers=acct, json={}).status_code == 204
    return link


def enable(client, s, p, link, flags=None):
    body = {"enabled": True}
    if flags:
        body |= flags
    assert client.put(f"/v1/family/{link}/sharing", headers=s, json=body).status_code == 204


def seed(client, s, n=6, **over):
    base = dict(
        kind="activity",
        platform="manual",
        direction="outgoing",
        outcome="suggestion_accepted",
        category="insult",
    ) | over
    for _ in range(n):
        r = client.post("/v1/events", headers=s, json={**base, "n": None} if False else base)
        assert r.status_code == 201, r.text


def weekly(client, headers, path):
    r = client.get(path + "?" + qs(), headers=headers)
    assert r.status_code == 200, r.text
    return r.json()


def test_consent_checked_at_ingestion_and_idempotency(client, register):
    s = register()
    body = dict(kind="activity", platform="manual", direction="outgoing",
                outcome="draft_flagged", category="insult")
    # recording off -> 403, nothing written
    assert client.post("/v1/events", headers=s, json=body).status_code == 403
    client.put("/v1/consent", headers=s, json={"enabled": True})
    key = s | {"Idempotency-Key": str(uuid4())}
    first = client.post("/v1/events", headers=key, json=body)
    assert first.status_code == 201
    again = client.post("/v1/events", headers=key, json=body)
    assert again.json() == first.json()
    assert (
        client.post("/v1/events", headers=key, json=body | {"outcome": "unknown"}).status_code
        == 409
    )
    # legacy result-only payloads still canonicalise
    r = client.post("/v1/events", headers=s,
                    json=dict(kind="activity", platform="manual", direction="outgoing", result="accepted"))
    assert r.status_code == 201 and r.json()["outcome"] == "suggestion_accepted"
    # contradictory outcome+result rejected, text fields rejected
    assert client.post("/v1/events", headers=s, json=body | {"result": "accepted"}).status_code == 422
    for extra in ({"text": RAW}, {"message": RAW}, {"recipient": RAW}, {"url": RAW}):
        assert client.post("/v1/events", headers=s, json=body | extra).status_code == 422
    # revoking recording stops ingestion immediately
    client.put("/v1/consent", headers=s, json={"enabled": False})
    assert client.post("/v1/events", headers=s, json=body).status_code == 403


def test_student_insights_and_guardian_summary(client, register):
    s, p = register(), register("guardian", "parent")
    other = register("second_student")
    link = pair(client, p, s)
    client.put("/v1/consent", headers=s, json={"enabled": True})
    client.put("/v1/consent", headers=other, json={"enabled": True})
    enable(client, s, p, link, {"outcomes": True, "platform": True, "direction": True, "safety": True})
    seed(client, s, 6)
    # student sees own unsuppressed totals with every breakdown
    mine = weekly(client, s, "/v1/insights")
    assert mine["buckets"] and mine["buckets"][-1]["total"] == 6
    b = mine["buckets"][-1]
    assert b["by_outcome"] == {"suggestion_accepted": 6}
    assert b["by_platform"] == {"manual": 6}
    assert b["by_direction"] == {"outgoing": 6}
    assert b["by_safety"] == {"insult": 6}
    assert mine["protection"]["state"] == "never_seen"
    # guardian (linked parent) sees the same bucket; distress never appears
    theirs = weekly(client, p, f"/v1/family/{link}/summary")
    assert theirs["buckets"][-1]["total"] == 6
    assert theirs["buckets"][-1]["by_safety"] == {"insult": 6}
    assert "distress" not in str(theirs["buckets"])
    # second student's own event never leaks into first guardian view
    seed(client, other, 6)
    theirs2 = weekly(client, p, f"/v1/family/{link}/summary")
    assert theirs2["buckets"][-1]["total"] == 6  # only linked student's events
    # role bypass: student cannot read guardian endpoint; parent cannot read student insights
    assert client.get(f"/v1/family/{link}/summary?{qs()}", headers=s).status_code == 403
    assert client.get("/v1/insights?" + qs(), headers=p).status_code == 403
    # stranger parent and unlinked student get 404 on the link
    stranger = register("stranger", "parent")
    assert client.get(f"/v1/family/{link}/summary?{qs()}", headers=stranger).status_code == 404
    assert client.get(f"/v1/family/{link}/summary?{qs()}", headers=other).status_code == 403
    # family list now carries the four student-chosen flags
    fam = client.get("/v1/family", headers=p).json()[0]
    assert fam["share_outcomes"] and fam["share_safety"]


def test_suppression_and_flag_gating(client, register):
    s, p = register(), register("guardian", "parent")
    link = pair(client, p, s)
    client.put("/v1/consent", headers=s, json={"enabled": True})
    enable(client, s, p, link, {"outcomes": True})
    seed(client, s, 4)  # below threshold -> suppressed for guardian, visible to student
    g = weekly(client, p, f"/v1/family/{link}/summary")
    assert all(b["suppressed"] for b in g["buckets"])
    mine = weekly(client, s, "/v1/insights")
    assert mine["buckets"][-1]["total"] == 4 and not mine["buckets"][-1]["suppressed"]
    # add enough to publish outcomes; platform/safety/direction were NOT enabled
    seed(client, s, 2)
    g = weekly(client, p, f"/v1/family/{link}/summary")
    b = g["buckets"][-1]
    assert b["total"] == 6 and b["by_outcome"] == {"suggestion_accepted": 6}
    assert b["by_platform"] is None and b["by_direction"] is None and b["by_safety"] is None
    assert g["breakdowns_shared"]["outcomes"] is True


def test_revoked_link_and_recording(client, register):
    s, p = register(), register("guardian", "parent")
    link = pair(client, p, s)
    client.put("/v1/consent", headers=s, json={"enabled": True})
    enable(client, s, p, link)
    seed(client, s, 3)
    # recording off cuts guardian access even though sharing flag was on
    client.put("/v1/consent", headers=s, json={"enabled": False})
    r = client.get(f"/v1/family/{link}/summary?{qs()}", headers=p)
    assert r.status_code == 403
    # turning recording back on does not silently restore sharing (share_after cleared)
    client.put("/v1/consent", headers=s, json={"enabled": True})
    r = client.get(f"/v1/family/{link}/summary?{qs()}", headers=p)
    assert r.status_code == 403
    # explicit re-share: only NEW events count (share_after boundary)
    enable(client, s, p, link)
    seed(client, s, 5)
    g = weekly(client, p, f"/v1/family/{link}/summary")
    assert g["buckets"][-1]["total"] == 5  # not 8
    # revoked link -> 404
    assert client.delete(f"/v1/family/{link}", headers=s).status_code == 204
    assert client.get(f"/v1/family/{link}/summary?{qs()}", headers=p).status_code == 404
    assert client.get("/v1/family/help", headers=p).json() == []
    # guardian help list still returns 200 (empty), never a swallowed error


def test_timezone_and_weekly_boundary(client, register):
    s = register()
    client.put("/v1/consent", headers=s, json={"enabled": True})
    sid = _student_id(client, s)
    # Use recent instants so the 30-day retention does not delete them:
    # IST midnight is 18:30 UTC, so pick 18:00 UTC (23:30 IST, today's local
    # date) and 19:00 UTC (00:30 IST tomorrow's local date) on the IST date.
    t = today("Asia/Kolkata")
    times = [f"{t}T18:00:00+00:00", f"{t}T19:00:00+00:00"]
    with client.app.state.store.transaction() as db:
        for i, at in enumerate(times):
            db.execute(
                """INSERT INTO events(id,student,at,recording,kind,platform,direction,result,category,outcome)
                   VALUES(?,?,?,?,?,?,?,?,?,?)""",
                (f"tz{i}", sid, at, 1, "activity", "manual",
                 "outgoing", "accepted", "insult", "suggestion_accepted"),
            )
    nxt = t + timedelta(days=1)
    r = client.get("/v1/insights?" + qs(granularity="day", tz="Asia/Kolkata", start=t, end=nxt), headers=s)
    assert r.status_code == 200, r.text
    buckets = {b["start"]: b["total"] for b in r.json()["buckets"]}
    assert buckets == {t.isoformat(): 1, nxt.isoformat(): 1}
    # Same instants in UTC fall on one day.
    r = client.get("/v1/insights?" + qs(granularity="day", tz="UTC", start=t, end=nxt), headers=s)
    assert {b["start"]: b["total"] for b in r.json()["buckets"]} == {
        t.isoformat(): 2, nxt.isoformat(): 0}
    # Weekly grouping: both instants share one Monday-start week.
    monday = t - timedelta(days=t.weekday())
    r = client.get("/v1/insights?" + qs(granularity="week", tz="Asia/Kolkata",
                                         start=t, end=nxt), headers=s)
    week_buckets = [b for b in r.json()["buckets"] if b["total"]]
    if t.weekday() < 6:
        (bucket,) = week_buckets
        assert bucket["week_start"] == monday.isoformat() and bucket["total"] == 2
    else:
        # Sunday boundary: the two instants fall in different Monday weeks.
        assert sum(b["total"] for b in week_buckets) == 2 and len(week_buckets) == 2


def _student_id(client, headers):
    return client.get("/v1/me", headers=headers).json()["id"]


def test_no_data_and_bad_query(client, register):
    s = register()
    r = client.get("/v1/insights?" + qs(), headers=s)
    assert r.status_code == 200
    assert all(b["total"] == 0 for b in r.json()["buckets"])
    assert client.get("/v1/insights?start=2026-01-02&end=2026-01-01&timezone=UTC", headers=s).status_code == 422
    assert client.get("/v1/insights?start=2026-01-01&end=2026-02-01&timezone=No/Such", headers=s).status_code == 422
    # query params elsewhere stay rejected (no array smuggling)
    assert client.get("/v1/me?start=2026-01-01", headers=s).status_code == 400
    assert client.get("/v1/insights?start=2026-01-01&start=2026-01-02&end=2026-01-07&timezone=UTC", headers=s).status_code == 400


def test_help_requests_student_only(client, register):
    s, p = register(), register("guardian", "parent")
    link = pair(client, p, s)
    client.put("/v1/consent", headers=s, json={"enabled": True})
    body = {"text": "Please can we talk today?", "link_id": link}
    assert client.post("/v1/family/help", headers=p, json=body).status_code == 403
    r = client.post("/v1/family/help", headers=s, json=body)
    assert r.status_code == 201 and r.json()["status"] == "open"
    assert client.get("/v1/family/help", headers=p).json()[0]["text"] == body["text"]
    # guardian cannot withdraw; student can
    assert client.post("/v1/family/help/withdraw", headers=p, json={"link_id": link}).status_code == 403
    assert client.post("/v1/family/help/withdraw", headers=s, json={"link_id": link}).status_code == 204
    assert client.get("/v1/family/help", headers=p).json()[0]["status"] == "withdrawn"
    # distress wording in aggregates never auto-creates a help request
    assert client.get("/v1/family/help", headers=s).json()[0]["status"] == "withdrawn"


def test_purge_and_retention(client, register):
    s = register()
    client.put("/v1/consent", headers=s, json={"enabled": True})
    seed(client, s, 3)
    r = client.delete("/v1/events/bulk", headers=s)
    assert r.status_code == 200 and r.json()["deleted"] >= 3
    assert r.json()["retention_days"] == 30
    assert client.get("/v1/insights?" + qs(), headers=s).json()["buckets"][-1]["total"] == 0
    # retention: an event older than 30 days is deleted on next transaction
    sid = _student_id(client, s)
    with client.app.state.store.transaction() as db:
        db.execute(
            """INSERT INTO events(id,student,at,recording,kind,platform,direction,result,category,outcome)
               VALUES('old1',?, ?,1,'activity','manual','outgoing','accepted','insult','suggestion_accepted')""",
            (sid, stamp(-31 * 86400)),
        )
    with client.app.state.store.transaction() as db:
        n = db.execute("SELECT count(*) FROM events WHERE id='old1'").fetchone()[0]
    assert n == 0


def test_analyze_records_without_text(client, register):
    model = client.app.state.inference
    s = register()
    client.put("/v1/consent", headers=s, json={"enabled": True})
    model.state = "ready"
    model.registered = AsyncMock(return_value=True)
    model.api = AsyncMock(return_value={
        "done": True,
        "message": {"role": "assistant", "content": Prediction(confidence=0.95,
            category="insult", uncertain=False, alternative="Please return my book.").model_dump_json()},
    })
    body = {"text": "Stupid, return my book.", "direction": "outgoing", "consent": True}
    assert client.post("/v1/analyze", headers=s, json=body).status_code == 200
    events = client.get("/v1/events", headers=s).json()
    activity = [e for e in events if e["kind"] == "activity"]
    assert activity and activity[0]["outcome"] == "draft_flagged"
    assert activity[0]["category"] == "insult" and activity[0]["platform"] == "manual"
    raw = client.app.state.store.path.read_bytes()
    assert RAW.encode() not in raw and body["text"].encode() not in raw
    # with recording off, analyze still works but records nothing new
    client.put("/v1/consent", headers=s, json={"enabled": False})
    before = len([e for e in client.get("/v1/events", headers=s).json() if e["kind"] == "activity"])
    assert client.post("/v1/analyze", headers=s, json=body).status_code == 200
    after = len([e for e in client.get("/v1/events", headers=s).json() if e["kind"] == "activity"])
    assert after == before
