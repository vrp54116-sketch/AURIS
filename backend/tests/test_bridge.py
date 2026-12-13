import hashlib
import secrets
import time

from app.bridge import sign
from app.security import EXTENSION
from app.store import stamp

worker = {"Origin": EXTENSION}
root = "/v1/bridge"


def claim(value):
    nonce = secrets.token_hex(16)
    return dict(
        locator=hashlib.sha256(value.encode()).hexdigest(),
        nonce=nonce,
        proof=sign(value, "claim:" + nonce),
    )


def beat(key, device, seq, offset=0):
    sent = int(time.time()) + offset
    return dict(
        id=device,
        sent=sent,
        seq=seq,
        paused=False,
        discord=False,
        version="2.0.0",
        proof=sign(key, f"beat:{sent}:{seq}:2.0.0:0:0"),
    )


def test_boundary(client, register):
    owner = register()
    parent = register("guardian", "parent")
    for headers in [
        parent,
        worker,
        {},
        {"Origin": "https://untrusted.invalid", **owner},
    ]:
        assert client.post(root + "/code", headers=headers, json={}).status_code in (
            401,
            403,
        )
    for origin in [
        "null",
        "https://discord.com",
        EXTENSION + "x",
        "http://127.0.0.1:5173",
    ]:
        for path in ("/claim", "/beat"):
            assert (
                client.post(
                    root + path, headers={"Origin": origin}, json={}
                ).status_code
                == 403
            )
    for path in [
        "/v1/login",
        "/v1/register",
        "/v1/analyze",
        "/v1/model/retry",
        root + "/confirm",
    ]:
        assert (
            client.post(path, headers={**worker, **owner}, json={}).status_code == 403
        )
    assert client.get(root, headers=worker).status_code == 403


def test_claim_limit(client):
    for _ in range(15):
        assert (
            client.post(
                root + "/claim", headers=worker, json=claim("invalid")
            ).status_code
            == 403
        )
    assert client.post(root + "/claim", headers=worker, json={}).status_code == 429


def test_pairing(client, register):
    owner = register()
    other = register("second")

    def post(path, data, headers=worker):
        return client.post(root + path, headers=headers, json=data)

    def state():
        return client.get(root, headers=owner).json()[0]

    old = post("/code", {}, owner).json()
    with client.app.state.store.transaction() as db:
        db.execute("UPDATE bridges SET expires=?", (stamp(-1),))
    assert post("/claim", claim(old["code"])).status_code == 403
    invitation = post("/code", {}, owner).json()
    device, code = invitation["id"], invitation["code"]
    target = {"id": device}
    assert post("/confirm", target, owner).status_code == 403
    body = claim(code)
    assert post("/claim", dict(body, proof="0" * 64)).status_code == 403
    assert post("/claim", body).json() == target
    assert post("/claim", body).status_code == 403
    key = sign(code, f"device:{device}:{body['nonce']}")
    assert state()["match"] == sign(key, "compare")[:8]
    assert post("/beat", beat(key, device, 1)).json()["state"] == "pending"
    assert state()["seen"] is None
    assert client.get(root, headers=other).json() == []
    assert post("/confirm", target, other).status_code == 403
    assert post("/confirm", target, owner).status_code == 200
    assert post("/confirm", target, owner).status_code == 403
    assert state()["state"] == "unknown"
    valid = beat(key, device, 2)
    assert post("/beat", dict(valid, text="forbidden")).status_code == 422
    assert post("/beat", dict(valid, discord=True)).status_code == 403
    assert post("/beat", beat("fake", device, 2)).status_code == 403
    assert post("/beat", beat(key, device, 2, -60)).status_code == 409
    assert post("/beat", valid).json()["ack"] == sign(
        key, "ack:" + valid["proof"] + ":connected"
    )
    assert post("/beat", valid).status_code == 403
    assert state()["state"] == "connected"
    with client.app.state.store.transaction() as db:
        db.execute("UPDATE bridges SET seen=?", (stamp(-151),))
    assert state()["state"] == "unknown"
    assert post("/revoke", target, other).status_code == 404
    assert post("/revoke", target, owner).status_code == 200
    assert post("/beat", beat(key, device, 3)).status_code == 403


def test_transient_check(client, register):
    owner = register()
    invitation = client.post(root + "/code", headers=owner, json={}).json()
    device, code = invitation["id"], invitation["code"]
    auth = claim(code)
    key = sign(code, f"device:{device}:{auth['nonce']}")
    client.post(root + "/claim", headers=worker, json=auth)
    text = "synthetic-private-marker"
    check = dict(direction="incoming", consent=True, text=text)
    data = dict(
        id=device, seq=1, check=check, proof=sign(key, f"check:1:incoming:{text}")
    )

    def send(body, headers=worker):
        response = client.post(root + "/check", headers=headers, json=body)
        assert text not in response.text
        return response.status_code

    assert send(data) == 403
    client.post(root + "/confirm", headers=owner, json={"id": device})
    assert send(data) == 403
    client.post(root + "/beat", headers=worker, json=beat(key, device, 1))
    assert send(data) == 403  # no desired site or browser grant yet
    with client.app.state.store.transaction() as db:
        db.execute("UPDATE bridges SET desired_lab=1, granted_lab=1, desired_paused=0")
    assert send(data, owner) == 403
    assert send(dict(data, check=dict(check, consent=False))) == 422
    assert send(dict(data, check=dict(check, direction="outgoing"))) == 403
    assert send(dict(data, check=dict(check, text="changed"))) == 403
    assert send(data) == 503  # fixture deliberately has no model
    assert send(data) == 403  # one-shot even after failure
    with client.app.state.store.transaction() as db:
        assert text not in "\n".join(db.iterdump())
        db.execute("UPDATE bridges SET paused=1, seq=2")
    fresh = dict(data, seq=2, proof=sign(key, f"check:2:incoming:{text}"))
    assert send(fresh) == 403
    client.post(root + "/revoke", headers=owner, json={"id": device})
    assert send(fresh) == 403


def test_environment_sync_incompatible_and_history(client, register, tmp_path):
    from fastapi.testclient import TestClient
    from app.main import create_app

    owner = register()
    parent = register("guardian2", "parent")

    # Boundary: parent and extension worker cannot query student environment or history.
    assert client.get(root + "/environment", headers=parent).status_code == 403
    assert client.get(root + "/environment", headers=worker).status_code == 403
    assert client.get(root + "/history", headers=parent).status_code == 403
    assert client.get(root + "/history", headers=worker).status_code == 403

    env = client.get(root + "/environment", headers=owner)
    assert env.status_code == 200
    payload = env.json()
    assert payload["bridge_version"] == "2.0.0"
    assert payload["mobile_chrome"]["status"] == "unavailable"
    assert payload["other_browsers"][0]["status"] == "untested"
    assert payload["chrome"]["status"] in ("detected", "not_found", "error", "unsupported_os")

    # Test missing Chrome and detection failure via injected chrome_detector.
    missing_app = create_app(
        tmp_path / "missing_chrome",
        start_model=False,
        chrome_detector=lambda: {
            "status": "not_found",
            "browser_name": "Google Chrome",
            "version": None,
            "app_path": None,
            "method": "LaunchServices (com.google.Chrome)",
            "reason": "Google Chrome was not found.",
        },
    )
    with TestClient(missing_app, base_url="http://127.0.0.1:48731") as mc:
        h = mc.post(
            "/v1/register",
            headers={"Origin": "http://127.0.0.1:5173"},
            json={
                "username": "missing_u",
                "password": "fixture-password-123",
                "role": "student",
                "grade": "7",
                "consent": True,
            },
        ).json()
        resp = mc.get(
            root + "/environment",
            headers={"Origin": "http://127.0.0.1:5173", "Authorization": "Bearer " + h["token"]},
        )
        assert resp.status_code == 200
        assert resp.json()["chrome"]["status"] == "not_found"

    # Pair device and exercise settings sync, lab_granted proof, incompatible version, and history.
    inv = client.post(root + "/code", headers=owner, json={}).json()
    device, code = inv["id"], inv["code"]
    auth = claim(code)
    key = sign(code, f"device:{device}:{auth['nonce']}")
    client.post(root + "/claim", headers=worker, json=auth)
    client.post(root + "/confirm", headers=owner, json={"id": device})

    def signed_beat(seq, paused=False, version="2.0.0", lab_granted=False):
        sent = int(time.time())
        proof = sign(key, f"beat:{sent}:{seq}:{version}:{int(paused)}:0:{int(lab_granted)}")
        return {
            "id": device,
            "sent": sent,
            "seq": seq,
            "paused": paused,
            "discord": False,
            "version": version,
            "lab_granted": lab_granted,
            "proof": proof,
        }

    # Forged lab_granted mismatch must be rejected.
    bad = signed_beat(1, paused=False, lab_granted=True)
    bad["lab_granted"] = False
    assert client.post(root + "/beat", headers=worker, json=bad).status_code == 403

    # Update desired settings in app (other student / parent / worker rejected).
    other = register("otherstudent")
    assert client.put(
        f"{root}/{device}/settings", headers=other, json={"desired_lab": True}
    ).status_code == 404
    assert client.put(
        f"{root}/{device}/settings", headers=parent, json={"desired_lab": True}
    ).status_code == 403
    assert client.put(
        f"{root}/{device}/settings", headers=worker, json={"desired_lab": True}
    ).status_code == 403

    upd = client.put(
        f"{root}/{device}/settings",
        headers=owner,
        json={"desired_paused": False, "desired_lab": True},
    )
    assert upd.status_code == 200
    assert upd.json() == {"id": device, "desired_paused": False, "desired_lab": True}

    # Beat receives signed sync without auto-granting browser permission.
    b1_req = signed_beat(1, paused=True, lab_granted=False)
    b1 = client.post(root + "/beat", headers=worker, json=b1_req)
    assert b1.status_code == 200
    sync = b1.json()["sync"]
    assert sync["desired_paused"] is False
    assert sync["desired_lab"] is True
    assert sync["sync_rev"] == 1
    assert sync["sig"] == sign(key, f"sync:{b1_req['proof']}:0:1:0:1")

    dev_row = client.get(root, headers=owner).json()[0]
    assert dev_row["desired_lab"] is True
    assert dev_row["granted_lab"] is False

    # User gesture in extension grants lab access -> beat reports lab_granted=True.
    b2 = client.post(root + "/beat", headers=worker, json=signed_beat(2, paused=False, lab_granted=True))
    assert b2.status_code == 200
    assert client.get(root, headers=owner).json()[0]["granted_lab"] is True

    # Incompatible version triggers incompatible state and disables check endpoint.
    b3 = client.post(root + "/beat", headers=worker, json=signed_beat(3, paused=False, version="0.2.0", lab_granted=True))
    assert b3.status_code == 200
    assert b3.json()["state"] == "incompatible"
    assert b3.json()["expected_version"] == "2.0.0"
    dev_incompat = client.get(root, headers=owner).json()[0]
    assert dev_incompat["state"] == "incompatible"
    assert dev_incompat["granted_lab"] is False

    check_body = {
        "id": device,
        "seq": 3,
        "check": {"direction": "outgoing", "consent": True, "text": "hello"},
        "proof": sign(key, "check:3:outgoing:hello"),
    }
    assert client.post(root + "/check", headers=worker, json=check_body).status_code == 403

    # Toggle consent & disconnect -> verify change history + guardian_visibility.
    assert client.put("/v1/consent", headers=owner, json={"enabled": True}).status_code == 200
    assert client.post(root + "/revoke", headers=owner, json={"id": device}).status_code == 200

    hist = client.get(root + "/history", headers=owner).json()
    events = [item["event_type"] for item in hist["history"]]
    for expected_type in (
        "code_created",
        "paired",
        "desired_changed",
        "permission_granted",
        "incompatible",
        "consent_changed",
        "disconnected",
    ):
        assert expected_type in events
    assert hist["guardian_visibility"]["linked_count"] == 0
    assert hist["guardian_visibility"]["recording"] is True


def test_choice_replay_and_permission(client, register):
    owner = register()
    client.put("/v1/consent", headers=owner, json={"enabled": True})
    invitation = client.post(root + "/code", headers=owner, json={}).json()
    device, code = invitation["id"], invitation["code"]
    auth = claim(code)
    key = sign(code, f"device:{device}:{auth['nonce']}")
    client.post(root + "/claim", headers=worker, json=auth)
    client.post(root + "/confirm", headers=owner, json={"id": device})
    client.post(root + "/beat", headers=worker, json=beat(key, device, 1))
    choice = dict(id=device, seq=1, direction="outgoing", category="insult",
                  outcome="suggestion_dismissed",
                  proof=sign(key, "event:1:suggestion_dismissed:outgoing:insult"))

    def submit():
        return client.post(root + "/event", headers=worker, json=choice).status_code

    with client.app.state.store.transaction() as db:
        db.execute("UPDATE bridges SET checked_seq=1, desired_lab=1, desired_paused=0")
    assert submit() == 403
    with client.app.state.store.transaction() as db:
        db.execute("UPDATE bridges SET granted_lab=1")
    assert submit() == 200
    assert submit() == 403


def test_web_scope_without_lab(client, register):
    from unittest.mock import AsyncMock
    from app.contracts import Analysis

    owner = register()
    invitation = client.post(root + "/code", headers=owner, json={}).json()
    device, code = invitation["id"], invitation["code"]
    auth = claim(code)
    key = sign(code, f"device:{device}:{auth['nonce']}")
    client.post(root + "/claim", headers=worker, json=auth)
    client.post(root + "/confirm", headers=owner, json={"id": device})
    with client.app.state.store.transaction() as db:
        db.execute("UPDATE bridges SET desired_paused=0")
        db.execute("UPDATE users SET recording=1")
    client.app.state.inference.run = AsyncMock(return_value=Analysis(
        category="insult", uncertain=False, direction="outgoing", confidence=0.97,
        explanation="test", alternative="Please return my notes.", action="consider_edit",
    ))
    text = "Return my notes, loser!"
    for seq, site in enumerate(("whatsapp", "discord", "instagram"), 1):
        heartbeat = beat(key, device, seq)
        reply = client.post(root + "/beat", headers=worker, json=heartbeat).json()
        assert reply["web"] == sign(key, "web:" + heartbeat["proof"])
        data = dict(id=device, seq=seq, site=site,
                    check=dict(direction="outgoing", consent=True, text=text),
                    proof=sign(key, f"web:{site}:check:{seq}:outgoing:{text}"))

        def submit(body):
            return client.post(root + "/check", headers=worker, json=body).status_code

        assert submit(dict(data, site="chat_lab")) == 403
        assert submit(dict(data, site="gmail")) == 422
        assert submit(dict(data, check=dict(data["check"], direction="incoming"),
                           proof=sign(key, f"web:{site}:check:{seq}:incoming:{text}"))) == 403
        assert submit(data) == 200
        assert submit(data) == 403
        choice = dict(id=device, seq=seq, site=site, direction="outgoing", category="insult",
                      outcome="suggestion_accepted",
                      proof=sign(key, f"web:{site}:event:{seq}:suggestion_accepted:outgoing:insult"))
        assert client.post(root + "/event", headers=worker, json=choice).json()["recorded"]
        with client.app.state.store.transaction() as db:
            assert text not in "\n".join(db.iterdump())
            assert db.execute("SELECT COUNT(*) FROM events WHERE platform=?", (site,)).fetchone()[0] == 2
