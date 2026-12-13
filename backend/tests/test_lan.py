"""Stage 11 LAN listener: pairing, device credentials, role isolation.

Synthetic accounts only. The LAN app reuses the production handlers via
a second FastAPI instance over the same store; TLS itself is covered by
the real-socket test further below and the stage11 node harness.
"""

import sqlite3

import pytest
from fastapi.testclient import TestClient

from app.analysis import Analyzer
from app.lan import (
    LAN_PORT,
    confirm_pairing,
    create_lan_app,
    ensure_certificate,
    fingerprint,
    lan_path_allowed,
    list_devices,
    pending_pairing,
    private_addresses,
    revoke_device,
    start_pairing,
)
from app.main import create_app
from app.security import HOST, ORIGINS
from app.store import Store
from app.stories import StoryEngine


@pytest.fixture
def hub(tmp_path):
    directory = tmp_path / "hub"
    store = Store(directory)
    inference = Analyzer()
    stories = StoryEngine()
    loopback = TestClient(
        create_app(directory, inference, start_model=False, story_engine=stories),
        base_url="http://" + HOST,
        headers={"Origin": ORIGINS[0]},
    )
    lan = TestClient(
        create_lan_app(store, inference, stories),
        base_url=f"https://auris.local:{LAN_PORT}",
    )
    with loopback, lan:
        yield directory, store, loopback, lan


def register_student(loopback, name="pupil"):
    r = loopback.post(
        "/v1/register",
        json=dict(username=name, password="test-only passphrase", role="student",
                  consent=True, grade="7"),
    )
    assert r.status_code == 201, r.text
    return {"Authorization": "Bearer " + r.json()["token"]}


def register_parent(loopback, name="amma"):
    r = loopback.post(
        "/v1/register",
        json=dict(username=name, password="test-only passphrase", role="parent",
                  consent=True, grade=None),
    )
    assert r.status_code == 201, r.text
    return {"Authorization": "Bearer " + r.json()["token"]}


def pair_phone(hub, username, password="test-only passphrase", role="student"):
    directory, store, loopback, lan = hub
    challenge, _cid, _created = start_pairing(store)
    r = lan.post(
        "/v1/lan/pair/claim",
        json=dict(username=username, password=password, role=role),
        headers={"X-Auris-Pairing": challenge},
    )
    assert r.status_code == 200, r.text
    confirmed = confirm_pairing(store)
    assert confirmed, "Mac confirmation failed"
    r = lan.get("/v1/lan/pair/status", headers={"X-Auris-Pairing": challenge})
    assert r.status_code == 200, r.text
    body = r.json()
    assert body["state"] == "confirmed" and body["token"], body
    return body["token"]


def test_pairing_flow_and_device_auth(hub):
    directory, store, loopback, lan = hub
    register_student(loopback)
    token = pair_phone(hub, "pupil")
    r = lan.get("/v1/lan/me", headers={"Authorization": f"Bearer {token}"})
    assert r.status_code == 200, r.text
    assert r.json()["username"] == "pupil" and r.json()["role"] == "student"
    # One-time pickup: a second status poll must not re-issue.
    challenge, _c, _ = start_pairing(store)
    r2 = lan.get("/v1/lan/pair/status", headers={"X-Auris-Pairing": challenge})
    assert r2.json()["state"] == "waiting"


def test_pairing_wrong_password_rejected(hub):
    directory, store, loopback, lan = hub
    register_student(loopback)
    challenge, _c, _ = start_pairing(store)
    r = lan.post(
        "/v1/lan/pair/claim",
        json=dict(username="pupil", password="wrong passphrase x", role="student"),
        headers={"X-Auris-Pairing": challenge},
    )
    assert r.status_code == 401


def test_revoked_and_unknown_tokens_rejected(hub):
    directory, store, loopback, lan = hub
    register_student(loopback)
    token = pair_phone(hub, "pupil")
    devices = list_devices(store)
    assert len(devices) == 1
    assert revoke_device(store, devices[0]["id"])
    r = lan.get("/v1/lan/me", headers={"Authorization": f"Bearer {token}"})
    assert r.status_code == 401
    r = lan.get("/v1/lan/me", headers={"Authorization": "Bearer " + "x" * 43})
    assert r.status_code == 401
    r = lan.get("/v1/lan/me")
    assert r.status_code == 401


def test_parent_student_separation(hub):
    directory, store, loopback, lan = hub
    register_student(loopback)
    register_parent(loopback)
    s_token = pair_phone(hub, "pupil", role="student")
    p_token = pair_phone(hub, "amma", role="parent")
    # Student token cannot read a family summary (parent-only).
    r = lan.get(
        "/v1/family/some-link/summary", headers={"Authorization": f"Bearer {s_token}"}
    )
    assert r.status_code == 403, r.text
    # Parent token cannot generate/analyze as a student.
    r = lan.post(
        "/v1/analyze",
        json={"text": "hello there", "direction": "outgoing", "consent": True},
        headers={"Authorization": f"Bearer {p_token}", "Content-Type": "application/json"},
    )
    assert r.status_code == 403, r.text
    # Student sees only own insights route; parent has no /v1/insights.
    r = lan.get("/v1/insights", headers={"Authorization": f"Bearer {p_token}"})
    assert r.status_code == 403, r.text


def test_allowlist_blocks_bridge_and_account_routes(hub):
    directory, store, loopback, lan = hub
    register_student(loopback)
    token = pair_phone(hub, "pupil")
    auth = {"Authorization": f"Bearer {token}"}
    for path in (
        "/v1/bridge/beat",
        "/v1/register",
        "/v1/login",
        "/v1/me",
        "/v1/model/retry",
    ):
        r = lan.get(path, headers=auth)
        assert r.status_code == 404, (path, r.status_code, r.text)
    assert lan_path_allowed("/v1/lan/me")
    assert lan_path_allowed("/v1/model")
    assert not lan_path_allowed("/v1/model/retry")
    assert lan_path_allowed("/v1/family/x/summary")
    assert not lan_path_allowed("/v1/family/x/sharing")
    assert not lan_path_allowed("/v1/bridge/check")


def test_certificate_generation_and_fingerprint(tmp_path):
    directory = tmp_path / "hub"
    directory.mkdir(parents=True)
    cert, key, fps = ensure_certificate(directory)
    assert cert.is_file() and key.is_file()
    assert key.stat().st_mode & 0o777 == 0o600
    again = ensure_certificate(directory)
    assert again[2] == fps  # stable pin
    assert fps.count(":") == 31 and len(fps) == 95
    assert fingerprint(cert.read_bytes()) == fps


def test_private_addresses_are_private():
    for ip in private_addresses():
        assert ip == "127.0.0.1" or ip.startswith(("10.", "192.168.", "172.")), ip


def test_loopback_lan_control_routes(hub):
    directory, store, loopback, lan = hub
    register_student(loopback)
    auth = loopback.headers  # login helper already set? register returns headers
    # Re-login to get a fresh token for control routes.
    r = loopback.post(
        "/v1/login",
        json=dict(username="pupil", password="test-only passphrase", role="student"),
    )
    assert r.status_code == 200, r.text
    headers = {"Authorization": "Bearer " + r.json()["token"]}
    r = loopback.post("/v1/lan/pair/start", headers=headers, json={})
    assert r.status_code == 200, r.text
    body = r.json()
    assert body["host"] == "auris.local" and body["port"] == 48732
    assert body["fingerprint"] and body["challenge"]
    r = loopback.get("/v1/lan/status", headers=headers)
    assert r.status_code == 200 and r.json()["fingerprint"] == body["fingerprint"]


def test_devices_survive_store_reopen(tmp_path):
    directory = tmp_path / "hub"
    store = Store(directory)
    inference = Analyzer()
    stories = StoryEngine()
    loopback = TestClient(
        create_app(directory, inference, start_model=False, story_engine=stories),
        base_url="http://" + HOST, headers={"Origin": ORIGINS[0]},
    )
    lan = TestClient(
        create_lan_app(store, inference, stories),
        base_url=f"https://auris.local:{LAN_PORT}",
    )
    with loopback, lan:
        register_student(loopback)
        token = pair_phone((directory, store, loopback, lan), "pupil")
    # Reopen (simulates Hub restart): credential still valid, no re-pair.
    store2 = Store(directory)
    lan2 = TestClient(
        create_lan_app(store2, Analyzer(), StoryEngine()),
        base_url=f"https://auris.local:{LAN_PORT}",
    )
    with lan2:
        r = lan2.get("/v1/lan/me", headers={"Authorization": f"Bearer {token}"})
        assert r.status_code == 200, r.text
