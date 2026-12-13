import sqlite3
from contextlib import closing

import pytest
from app.security import ORIGINS
from app.store import stamp
from conftest import connect, credentials

ACTIVITY = dict(
    kind="activity", platform="manual", direction="outgoing", result="accepted"
)


def test_identity(client, register, tmp_path):
    body = credentials()
    for extra in (
        dict(grade="7", consent=False),
        dict(consent=True),
        dict(grade="7", consent=True, role="parent"),
        dict(grade="7", consent=1),
    ):
        assert client.post("/v1/register", json=body | extra).status_code == 422
    s = register()
    assert client.get("/v1/me", headers=s | {"Origin": ORIGINS[1]}).status_code == 401
    assert (
        client.put(
            "/v1/grade", headers=s, json={"grade": "8", "role": "parent"}
        ).status_code
        == 422
    )
    assert client.put("/v1/grade", headers=s, json={"grade": "8"}).status_code == 200
    assert client.post("/v1/logout", headers=s, json={}).status_code == 204
    assert client.get("/v1/me", headers=s).status_code == 401
    for change in (dict(role="parent"), dict(password="incorrect password")):
        assert client.post("/v1/login", json=body | change).status_code == 401
    session = client.post("/v1/login", json=body).json()
    assert session["profile"]["grade"] == "8"
    auth = {"Authorization": "Bearer " + session["token"]}
    with connect(tmp_path / "private") as restarted:
        assert restarted.get("/v1/me", headers=auth).json() == session["profile"]
        with restarted.app.state.store.transaction() as db:
            db.execute("UPDATE sessions SET expires=?", (stamp(-1),))
        assert restarted.get("/v1/me", headers=auth).status_code == 401
    with connect(tmp_path / "other") as isolated:
        assert isolated.post("/v1/login", json=body).status_code == 401


def pair(client, p, s):
    code = client.post("/v1/invite", headers=p, json={}).json()
    claim = {"code": code["code"]}
    assert client.post("/v1/claim", headers=s, json=claim).status_code == 204
    assert client.post("/v1/claim", headers=s, json=claim).status_code == 400
    link = "/v1/family/" + client.get("/v1/family", headers=p).json()[0]["id"]
    for account in (s, p):
        assert client.get(link + "/summary", headers=p).status_code == 403
        assert (
            client.put(
                link + "/sharing", headers=s, json=dict(enabled=True)
            ).status_code
            == 409
        )
        assert (
            client.post(link + "/confirm", headers=account, json={}).status_code == 204
        )
    return link


def test_family_privacy(client, register, caplog):
    s, p = register(), register("guardian", "parent")
    other, stranger = register("another"), register("unknown", "parent")
    assert client.post("/v1/invite", headers=s, json={}).status_code == 403
    assert client.post("/v1/events", headers=s, json=ACTIVITY).status_code == 403
    assert (
        client.put("/v1/consent", headers=s, json=dict(enabled=True)).status_code == 200
    )
    assert client.post("/v1/events", headers=s, json=ACTIVITY).status_code == 201
    link = pair(client, p, s)
    for account in (other, stranger):
        assert client.get("/v1/family", headers=account).json() == []
        assert client.delete(link, headers=account).status_code == 404
        assert (
            client.post(link + "/confirm", headers=account, json={}).status_code == 404
        )
    assert client.get(link + "/summary", headers=s).status_code == 403
    assert (
        client.put(
            link + "/sharing", headers=other, json=dict(enabled=True)
        ).status_code
        == 404
    )
    assert (
        client.put(link + "/sharing", headers=p, json=dict(enabled=True)).status_code
        == 403
    )
    assert (
        client.put(link + "/sharing", headers=s, json=dict(enabled=True)).status_code
        == 204
    )
    assert client.get("/v1/events", headers=p).status_code == 403
    assert client.get("/v1/events", headers=other).json() == []
    assert client.get(link + "/summary", headers=stranger).status_code == 404
    raw = "private chat marker"
    for k in ("message", "recipient", "url", "platform", "student", "id", "distress"):
        r = client.post("/v1/events", headers=s, json=ACTIVITY | {k: raw})
        assert r.status_code == 422 and raw not in r.text
    client.post(
        "/v1/events",
        headers=s,
        json=dict(kind="connection", platform="chat_lab", change="paused"),
    )
    for _ in range(5):
        summary = client.get(link + "/summary", headers=p).json()
        assert all(b["suppressed"] or b["total"] == 0 for b in summary["buckets"])
        assert client.post("/v1/events", headers=s, json=ACTIVITY).status_code == 201
    summary = client.get(link + "/summary", headers=p).json()
    (week,) = [b for b in summary["buckets"] if b["total"]]
    assert week["total"] == 5 and not week["suppressed"]
    assert len(client.get("/v1/events", headers=s).json()) == 8
    store = client.app.state.store
    with pytest.raises(sqlite3.IntegrityError), store.transaction() as db:
        db.execute("UPDATE events SET result='unknown'")
    for value in (raw, credentials()["password"], s["Authorization"][7:]):
        assert (
            value not in caplog.text and value.encode() not in store.path.read_bytes()
        )
    for enabled in (False, True):
        client.put("/v1/consent", headers=s, json=dict(enabled=enabled))
        assert client.get(link + "/summary", headers=p).status_code == 403
    assert client.delete(link, headers=s).status_code == 204
    assert client.get(link + "/summary", headers=p).status_code == 404
    pair(client, p, s)
    assert (
        client.request(
            "DELETE", "/v1/me", headers=s, json=dict(password=credentials()["password"])
        ).status_code
        == 204
    )
    assert client.get("/v1/me", headers=s).status_code == 401
    assert client.get("/v1/family", headers=p).json() == []
    with closing(sqlite3.connect(store.path)) as db:
        assert db.execute("SELECT count(*) FROM events").fetchone()[0] == 0
        assert db.execute("PRAGMA foreign_key_check").fetchall() == []


def test_codes(client, register):
    s, p = register(), register("guardian", "parent")
    code = client.post("/v1/invite", headers=p, json={}).json()["code"]
    with client.app.state.store.transaction() as db:
        db.execute("UPDATE invites SET expires=?", (stamp(-1),))
    for status in (400, 400, 400, 400, 400, 429):
        assert (
            client.post("/v1/claim", headers=s, json=dict(code=code)).status_code
            == status
        )


def test_retries_and_consent(client, register):
    from uuid import uuid4

    s = register()
    key = s | {"Idempotency-Key": str(uuid4())}
    client.put("/v1/consent", headers=s, json={"enabled": True})
    first = client.post("/v1/events", headers=key, json=ACTIVITY)
    assert first.status_code == 201
    assert client.post("/v1/events", headers=key, json=ACTIVITY).json() == first.json()
    assert (
        client.post(
            "/v1/events", headers=key, json=ACTIVITY | {"result": "unknown"}
        ).status_code
        == 409
    )
    client.put("/v1/consent", headers=s, json={"enabled": False})
    assert client.post("/v1/events", headers=key, json=ACTIVITY).status_code == 403
    assert [r["kind"] for r in client.get("/v1/events", headers=s).json()] == [
        "consent",
        "activity",
        "consent",
    ]


def test_parent_revoke_and_delete(client, register):
    student, parent = register(), register("guardian", "parent")
    link = pair(client, parent, student)
    assert client.delete(link, headers=parent).status_code == 204
    assert client.get("/v1/family", headers=student).json() == []
    link = pair(client, parent, student)
    assert (
        client.request(
            "DELETE", "/v1/me", headers=parent, json={"password": "incorrect password"}
        ).status_code
        == 403
    )
    assert (
        client.request(
            "DELETE",
            "/v1/me",
            headers=parent,
            json={"password": credentials()["password"]},
        ).status_code
        == 204
    )
    assert client.get("/v1/family", headers=student).json() == []
    assert client.get(link + "/summary", headers=parent).status_code == 401
    assert client.get("/v1/me", headers=student).status_code == 200
