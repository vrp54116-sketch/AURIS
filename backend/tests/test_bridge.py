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
        version="0.1.0",
        proof=sign(key, f"beat:{sent}:{seq}:0.1.0:0:0"),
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
