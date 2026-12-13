"""Student-managed Chrome installations. Signed presence, settings sync, and one-shot checks."""

import ctypes
import hashlib
import hmac
import plistlib
import secrets
import sys
import time
from pathlib import Path
from uuid import uuid4

from fastapi import HTTPException, Request
from pydantic import BaseModel, ConfigDict, Field, StrictBool, model_validator

from .contracts import Check
from .store import stamp

BRIDGE_VERSION = "2.0.0"
EXTENSION_ID = "njoigpbnempdikkbjkghnpmoegpffkcp"


class Device(BaseModel):
    model_config = ConfigDict(extra="forbid", strict=True)
    id: str = Field(pattern=r"^[0-9a-f]{32}$")


class Claim(BaseModel):
    model_config = ConfigDict(extra="forbid", strict=True)
    locator: str = Field(pattern=r"^[0-9a-f]{64}$")
    nonce: str = Field(pattern=r"^[0-9a-f]{32}$")
    proof: str = Field(pattern=r"^[0-9a-f]{64}$")


class Scoped(Device):
    site: str = Field(default="chat_lab", pattern=r"^(chat_lab|whatsapp|discord|instagram)$")

    def scoped(self, message):
        if self.site == "chat_lab":
            return message
        return f"web:{self.site}:{message}"


class Draft(Scoped):
    seq: int = Field(gt=0, le=2**53 - 1)
    proof: str = Field(pattern=r"^[0-9a-f]{64}$")
    check: Check


class Beat(Device):
    sent: int
    seq: int = Field(gt=0, le=2**53 - 1)
    paused: bool
    discord: bool
    version: str = Field(pattern=r"^[0-9]{1,5}(\.[0-9]{1,5}){1,3}$")
    proof: str = Field(pattern=r"^[0-9a-f]{64}$")
    lab_granted: StrictBool | None = None


class BridgeEvent(Scoped):
    seq: int = Field(gt=0, le=2**53 - 1)
    model_config = ConfigDict(extra="forbid", strict=True)
    id: str = Field(pattern=r"^[0-9a-f]{32}$")
    outcome: str = Field(pattern=r"^(draft_flagged|suggestion_accepted|suggestion_dismissed|confirmed_sent|unknown)$")
    direction: str = Field(pattern=r"^(incoming|outgoing)$")
    category: str = Field(pattern=r"^(safe|insult|exclusion|harassment|threat|distress|uncertain)$")
    proof: str = Field(pattern=r"^[0-9a-f]{64}$")


class BridgeSettings(BaseModel):
    model_config = ConfigDict(extra="forbid", strict=True)
    desired_paused: StrictBool | None = None
    desired_lab: StrictBool | None = None

    @model_validator(mode="after")
    def require_field(self):
        if self.desired_paused is None and self.desired_lab is None:
            raise ValueError("At least one setting must be provided")
        return self


def sign(key, message):
    return hmac.digest(key.encode(), message.encode(), "sha256").hex()


def code(request, device):
    return request.app.state.store.digest("chrome-code", device)[:20]


def token(request, row):
    return sign(code(request, row["id"]), f"device:{row['id']}:{row['nonce']}")


def record_history(db, student_id: str, device_id: str | None, event_type: str, detail: str):
    db.execute(
        """INSERT INTO bridge_history(id,student,device_id,at,event_type,detail)
           VALUES(?,?,?,?,?,?)""",
        (str(uuid4()), student_id, device_id, stamp(), event_type, detail),
    )


def detect_desktop_chrome() -> dict:
    """Detect desktop Google Chrome on macOS via documented LaunchServices API only.

    Queries only com.google.Chrome without listing other installed applications or
    reading any user browser profile directories.
    """
    if sys.platform != "darwin":
        return {
            "status": "unsupported_os",
            "browser_name": "Google Chrome",
            "version": None,
            "app_path": None,
            "method": "OS check",
            "reason": "Desktop Chrome extension setup is verified for macOS desktop only.",
        }
    try:
        cf = ctypes.CDLL("/System/Library/Frameworks/CoreFoundation.framework/CoreFoundation")
        cs = ctypes.CDLL("/System/Library/Frameworks/CoreServices.framework/CoreServices")

        cf.CFStringCreateWithCString.argtypes = [ctypes.c_void_p, ctypes.c_char_p, ctypes.c_uint32]
        cf.CFStringCreateWithCString.restype = ctypes.c_void_p
        cf.CFRelease.argtypes = [ctypes.c_void_p]
        cf.CFArrayGetCount.argtypes = [ctypes.c_void_p]
        cf.CFArrayGetCount.restype = ctypes.c_long
        cf.CFArrayGetValueAtIndex.argtypes = [ctypes.c_void_p, ctypes.c_long]
        cf.CFArrayGetValueAtIndex.restype = ctypes.c_void_p
        cf.CFURLCopyFileSystemPath.argtypes = [ctypes.c_void_p, ctypes.c_long]
        cf.CFURLCopyFileSystemPath.restype = ctypes.c_void_p
        cf.CFStringGetCString.argtypes = [
            ctypes.c_void_p,
            ctypes.c_char_p,
            ctypes.c_long,
            ctypes.c_uint32,
        ]
        cf.CFStringGetCString.restype = ctypes.c_bool
        cs.LSCopyApplicationURLsForBundleIdentifier.argtypes = [
            ctypes.c_void_p,
            ctypes.POINTER(ctypes.c_void_p),
        ]
        cs.LSCopyApplicationURLsForBundleIdentifier.restype = ctypes.c_void_p

        k_utf8 = 0x08000100
        k_posix = 0
        bid = cf.CFStringCreateWithCString(None, b"com.google.Chrome", k_utf8)
        if not bid:
            raise RuntimeError("CFString allocation failed")
        err = ctypes.c_void_p()
        urls = cs.LSCopyApplicationURLsForBundleIdentifier(bid, ctypes.byref(err))
        cf.CFRelease(bid)
        if not urls:
            if err.value:
                cf.CFRelease(err.value)
            return {
                "status": "not_found",
                "browser_name": "Google Chrome",
                "version": None,
                "app_path": None,
                "method": "LaunchServices (com.google.Chrome)",
                "reason": "Google Chrome was not reported by macOS LaunchServices.",
            }
        try:
            if cf.CFArrayGetCount(urls) < 1:
                return {
                    "status": "not_found",
                    "browser_name": "Google Chrome",
                    "version": None,
                    "app_path": None,
                    "method": "LaunchServices (com.google.Chrome)",
                    "reason": "Google Chrome was not found.",
                }
            url = cf.CFArrayGetValueAtIndex(urls, 0)
            pstr = cf.CFURLCopyFileSystemPath(url, k_posix)
            if not pstr:
                raise RuntimeError("Path conversion failed")
            try:
                buf = ctypes.create_string_buffer(4096)
                if not cf.CFStringGetCString(pstr, buf, 4096, k_utf8):
                    raise RuntimeError("Path decoding failed")
                app_path = Path(buf.value.decode("utf-8"))
            finally:
                cf.CFRelease(pstr)
        finally:
            cf.CFRelease(urls)

        version = None
        plist_path = app_path / "Contents" / "Info.plist"
        if plist_path.is_file():
            with plist_path.open("rb") as f:
                pl = plistlib.load(f)
            raw_ver = pl.get("CFBundleShortVersionString")
            if isinstance(raw_ver, str):
                version = raw_ver
        return {
            "status": "detected",
            "browser_name": "Google Chrome",
            "version": version,
            "app_path": str(app_path),
            "method": "LaunchServices (com.google.Chrome)",
            "reason": "Desktop Google Chrome detected via macOS LaunchServices.",
        }
    except Exception:
        return {
            "status": "error",
            "browser_name": "Google Chrome",
            "version": None,
            "app_path": None,
            "method": "LaunchServices (com.google.Chrome)",
            "reason": "Could not verify Google Chrome automatically. Select or confirm manually.",
        }


def routes(app, DB, Student, chrome_detector=None):
    detector = chrome_detector or detect_desktop_chrome

    @app.get("/v1/bridge/environment")
    def environment(user: Student):
        chrome = detector()
        return {
            "os": sys.platform,
            "bridge_version": BRIDGE_VERSION,
            "extension_id": EXTENSION_ID,
            "chrome": chrome,
            "other_browsers": [
                {
                    "name": "Safari, Firefox, Edge, Arc, Brave",
                    "status": "untested",
                    "reason": "Untested and unavailable. Only desktop Google Chrome MV3 is supported.",
                }
            ],
            "mobile_chrome": {
                "status": "unavailable",
                "reason": "Extension cannot be installed on mobile Chrome (Android or iOS).",
            },
        }

    @app.get("/v1/bridge/history")
    def history(db: DB, user: Student):
        rows = db.execute(
            """SELECT id,device_id,at,event_type,detail
               FROM bridge_history WHERE student=? ORDER BY seq DESC LIMIT 50""",
            (user["id"],),
        ).fetchall()
        links = db.execute(
            "SELECT expires,share_after FROM links WHERE student=?",
            (user["id"],),
        ).fetchall()
        linked_count = sum(1 for link in links if link["expires"] is None)
        sharing_count = sum(
            1 for link in links if link["expires"] is None and link["share_after"] is not None
        )
        return {
            "history": [dict(r) for r in rows],
            "guardian_visibility": {
                "linked_count": linked_count,
                "sharing_count": sharing_count,
                "recording": bool(user["recording"]),
                "shared_fields": (
                    [
                        "Aggregate counts by day/week (only buckets with 5 or more events) "
                        "chosen by the student per link: outcomes, platform category, "
                        "direction and safety category"
                    ]
                    if user["recording"] and sharing_count > 0
                    else []
                ),
                "never_shared": [
                    "Message text or rewrite drafts",
                    "Recipient identities or usernames",
                    "Visited websites, URLs, or browsing history",
                    "Screenshots or browser activity when disconnected/paused",
                ],
            },
        }

    @app.post("/v1/bridge/code")
    def begin(request: Request, db: DB, user: Student):
        device = secrets.token_hex(16)
        value = code(request, device)
        expires = stamp(120)
        db.execute(
            "DELETE FROM bridges WHERE expires<=? OR (student=? AND confirmed=0)",
            (stamp(), user["id"]),
        )
        db.execute(
            "INSERT INTO bridges(id,student,locator,expires) VALUES(?,?,?,?)",
            (
                device,
                user["id"],
                hashlib.sha256(value.encode()).hexdigest(),
                expires,
            ),
        )
        record_history(
            db,
            user["id"],
            device,
            "code_created",
            f"Pairing code created for Chrome · {device[-6:]}",
        )
        return {"code": value, "id": device, "expires": expires}

    @app.post("/v1/bridge/claim")
    def claim(body: Claim, request: Request, db: DB):
        row = db.execute(
            "SELECT * FROM bridges WHERE locator=? AND expires>?",
            (body.locator, stamp()),
        ).fetchone()
        if not row or not secrets.compare_digest(
            body.proof, sign(code(request, row["id"]), "claim:" + body.nonce)
        ):
            raise HTTPException(403, "Invalid or expired code.")
        db.execute(
            "UPDATE bridges SET locator=NULL,nonce=? WHERE id=?",
            (body.nonce, row["id"]),
        )
        return {"id": row["id"]}

    @app.get("/v1/bridge")
    def devices(request: Request, db: DB, user: Student):
        rows = db.execute(
            "SELECT * FROM bridges WHERE student=? AND (confirmed OR expires>?)",
            (user["id"], stamp()),
        )
        recording = bool(user["recording"])
        out = []
        for r in rows:
            incompatible = bool(r["version"]) and r["version"] != BRIDGE_VERSION
            state = (
                "pending"
                if not r["confirmed"]
                else "incompatible"
                if incompatible
                else "unknown"
                if not r["seen"] or not stamp(-150) < r["seen"] <= stamp()
                else "paused"
                if r["paused"]
                else "connected"
            )
            out.append(
                dict(
                    id=r["id"],
                    version=r["version"],
                    expected_version=BRIDGE_VERSION,
                    seen=r["seen"],
                    discord=r["discord"] == 1,
                    paired=bool(r["confirmed"]),
                    desired_paused=bool(r["desired_paused"]),
                    desired_lab=bool(r["desired_lab"]),
                    granted_lab=bool(r["granted_lab"]),
                    recording=recording,
                    match=sign(token(request, r), "compare")[:8]
                    if r["nonce"] and not r["confirmed"]
                    else None,
                    state=state,
                )
            )
        return out

    @app.post("/v1/bridge/confirm")
    def confirm(body: Device, db: DB, user: Student):
        if not db.execute(
            """UPDATE bridges SET confirmed=1,expires=NULL
                            WHERE id=? AND student=? AND nonce IS NOT NULL AND expires>?""",
            (body.id, user["id"], stamp()),
        ).rowcount:
            raise HTTPException(403, "Pairing unavailable.")
        record_history(
            db,
            user["id"],
            body.id,
            "paired",
            f"Pairing confirmed for Chrome · {body.id[-6:]} (starts paused)",
        )
        return {"confirmed": True}

    @app.put("/v1/bridge/{device_id}/settings")
    def update_settings(device_id: str, body: BridgeSettings, db: DB, user: Student):
        if len(device_id) != 32 or any(c not in "0123456789abcdef" for c in device_id):
            raise HTTPException(422, "Check device identifier.")
        row = db.execute(
            "SELECT * FROM bridges WHERE id=? AND student=? AND confirmed=1",
            (device_id, user["id"]),
        ).fetchone()
        if not row:
            raise HTTPException(404, "Device unavailable.")
        next_paused = (
            int(body.desired_paused)
            if body.desired_paused is not None
            else row["desired_paused"]
        )
        next_lab = (
            int(body.desired_lab)
            if body.desired_lab is not None
            else row["desired_lab"]
        )
        changes = []
        if next_paused != row["desired_paused"]:
            changes.append("desired paused" if next_paused else "desired active")
        if next_lab != row["desired_lab"]:
            changes.append("Chat Lab desired on" if next_lab else "Chat Lab desired off")
        if changes:
            db.execute(
                """UPDATE bridges
                   SET desired_paused=?, desired_lab=?, sync_rev=sync_rev+1
                   WHERE id=? AND student=?""",
                (next_paused, next_lab, device_id, user["id"]),
            )
            record_history(
                db,
                user["id"],
                device_id,
                "desired_changed",
                f"App preference updated ({', '.join(changes)}) for Chrome · {device_id[-6:]}",
            )
        return {
            "id": device_id,
            "desired_paused": bool(next_paused),
            "desired_lab": bool(next_lab),
        }

    @app.post("/v1/bridge/revoke")
    def revoke(body: Device, db: DB, user: Student):
        row = db.execute(
            "SELECT confirmed FROM bridges WHERE id=? AND student=?",
            (body.id, user["id"]),
        ).fetchone()
        if not row:
            raise HTTPException(404, "Device unavailable.")
        db.execute("DELETE FROM bridges WHERE id=? AND student=?", (body.id, user["id"]))
        record_history(
            db,
            user["id"],
            body.id,
            "disconnected",
            (
                f"Disconnected Chrome · {body.id[-6:]}"
                if row["confirmed"]
                else f"Cancelled pairing for Chrome · {body.id[-6:]}"
            ),
        )
        return {"revoked": True}

    @app.post("/v1/bridge/readiness")
    async def readiness(request: Request):
        status = await request.app.state.inference.status()
        return {"model": status["state"]}

    @app.post("/v1/bridge/beat")
    def beat(body: Beat, request: Request, db: DB):
        row = db.execute(
            """SELECT bridges.*, users.recording AS user_recording
               FROM bridges JOIN users ON bridges.student=users.id
               WHERE bridges.id=? AND bridges.nonce IS NOT NULL
                 AND (bridges.confirmed OR bridges.expires>?)""",
            (body.id, stamp()),
        ).fetchone()
        if body.lab_granted is None:
            message = f"beat:{body.sent}:{body.seq}:{body.version}:{int(body.paused)}:{int(body.discord)}"
        else:
            message = f"beat:{body.sent}:{body.seq}:{body.version}:{int(body.paused)}:{int(body.discord)}:{int(body.lab_granted)}"
        if abs(time.time() - body.sent) > 15:
            raise HTTPException(409, "Stale heartbeat.")
        if (
            not row
            or body.seq <= row["seq"]
            or not secrets.compare_digest(
                body.proof, sign(token(request, row), message)
            )
        ):
            raise HTTPException(403, "Device unavailable.")

        device_key = token(request, row)
        incompatible = body.version != BRIDGE_VERSION
        if incompatible and row["confirmed"]:
            if row["version"] != body.version:
                record_history(
                    db,
                    row["student"],
                    body.id,
                    "incompatible",
                    f"Incompatible bridge version {body.version} (expected {BRIDGE_VERSION}) on Chrome · {body.id[-6:]}",
                )
            db.execute(
                "UPDATE bridges SET seen=?,version=?,paused=1,granted_lab=0,seq=? WHERE id=?",
                (stamp(), body.version, body.seq, body.id),
            )
            return {
                "state": "incompatible",
                "expected_version": BRIDGE_VERSION,
                "ack": sign(device_key, f"ack:{body.proof}:incompatible"),
            }

        state = "pending"
        sync_payload = None
        if row["confirmed"]:
            state = "paused" if body.paused else "connected"
            granted_lab = int(bool(body.lab_granted)) if body.lab_granted is not None else row["granted_lab"]
            pending_sync = row["sync_rev"] > row["acked_sync_rev"]
            next_desired_paused = row["desired_paused"]
            if pending_sync:
                acked = row["sync_rev"]
            else:
                acked = row["acked_sync_rev"]
                if row["paused"] is not None and int(body.paused) != row["paused"]:
                    next_desired_paused = int(body.paused)

            if row["paused"] is None or int(body.paused) != row["paused"]:
                record_history(
                    db,
                    row["student"],
                    body.id,
                    "paused" if body.paused else "active",
                    f"Chrome · {body.id[-6:]} {'paused' if body.paused else 'active'}",
                )
            if granted_lab != row["granted_lab"]:
                record_history(
                    db,
                    row["student"],
                    body.id,
                    "permission_granted" if granted_lab else "permission_removed",
                    f"Chat Lab access {'granted in Chrome' if granted_lab else 'removed in Chrome'} on Chrome · {body.id[-6:]}",
                )

            db.execute(
                """UPDATE bridges
                   SET seen=?,version=?,paused=?,discord=?,granted_lab=?,desired_paused=?,acked_sync_rev=?,seq=?
                   WHERE id=?""",
                (
                    stamp(),
                    body.version,
                    body.paused,
                    body.discord,
                    granted_lab,
                    next_desired_paused,
                    acked,
                    body.seq,
                    body.id,
                ),
            )
            desired_paused_out = bool(next_desired_paused)
            desired_lab_out = bool(row["desired_lab"])
            recording_out = bool(row["user_recording"])
            sync_rev_out = row["sync_rev"]
            sync_payload = {
                "desired_paused": desired_paused_out,
                "desired_lab": desired_lab_out,
                "recording": recording_out,
                "sync_rev": sync_rev_out,
                "sig": sign(
                    device_key,
                    f"sync:{body.proof}:{int(desired_paused_out)}:{int(desired_lab_out)}:{int(recording_out)}:{sync_rev_out}",
                ),
            }
        else:
            db.execute("UPDATE bridges SET seq=? WHERE id=?", (body.seq, body.id))

        response = {
            "state": state,
            "ack": sign(device_key, f"ack:{body.proof}:{state}"),
        }
        if sync_payload is not None:
            response["sync"] = sync_payload
            response["web"] = sign(device_key, f"web:{body.proof}")
        return response

    @app.post("/v1/bridge/event")
    def bridge_event(body: "BridgeEvent", request: Request, db: DB):
        """Signed extension choice event (no text). Recorded only when the
        paired student has activity recording on; consent is checked here
        server-side at ingestion."""
        row = db.execute(
            """SELECT bridges.*, users.recording AS user_recording
               FROM bridges JOIN users ON bridges.student=users.id
               WHERE bridges.id=? AND bridges.confirmed=1 AND bridges.paused=0
                 AND (? OR (bridges.desired_lab=1 AND bridges.granted_lab=1)) AND bridges.desired_paused=0
                 AND bridges.version=? AND bridges.seen>?""",
            (body.id, body.site != "chat_lab", BRIDGE_VERSION, stamp(-30)),
        ).fetchone()
        if row is None:
            raise HTTPException(403, "Event unavailable.")
        key = token(request, row)
        outcome = body.outcome
        if body.site != "chat_lab" and (body.direction != "outgoing" or outcome not in (
            "suggestion_accepted", "suggestion_dismissed"
        )):
            raise HTTPException(403, "Event unavailable.")
        message = body.scoped(f"event:{body.seq}:{outcome}:{body.direction}:{body.category}")
        if not secrets.compare_digest(body.proof, sign(key, message)):
            raise HTTPException(403, "Event unavailable.")
        if not row["event_seq"] < body.seq <= row["checked_seq"]:
            raise HTTPException(403, "Choice already recorded or unavailable.")
        db.execute("UPDATE bridges SET event_seq=? WHERE id=?", (body.seq, body.id))
        if not row["user_recording"]:
            return {"recorded": False}
        from .contracts import OUTCOME_RESULT
        from .main import append as _append

        _append(
            db,
            dict(id=row["student"], recording=int(row["user_recording"])),
            "activity",
            platform=body.site,
            direction=body.direction,
            result=OUTCOME_RESULT[outcome],
            category=body.category,
            outcome=outcome,
        )
        return {"recorded": True}

    @app.post("/v1/bridge/check")
    async def check(body: Draft, request: Request):
        # Bind one check to a recent authenticated presence. Keep no text or
        # text-derived proof in SQLite. Never hold the write lock over inference.
        store = request.app.state.store

        def active(db):
            return db.execute(
                """SELECT * FROM bridges WHERE id=? AND confirmed=1 AND paused=0
                   AND (? OR (desired_lab=1 AND granted_lab=1)) AND desired_paused=0
                   AND version=? AND seen>?""",
                (body.id, body.site != "chat_lab", BRIDGE_VERSION, stamp(-30)),
            ).fetchone()

        draft = body.check
        if body.site != "chat_lab" and draft.direction != "outgoing":
            raise HTTPException(403, "Check unavailable.")
        message = body.scoped(f"check:{body.seq}:{draft.direction}:{draft.text.get_secret_value()}")
        with store.transaction() as db:
            row = active(db)
            if not row or not row["checked_seq"] < body.seq <= row["seq"]:
                raise HTTPException(403, "Check unavailable.")
            key = token(request, row)
            if not secrets.compare_digest(body.proof, sign(key, message)):
                raise HTTPException(403, "Check unavailable.")
            db.execute(
                "UPDATE bridges SET checked_seq=? WHERE id=?", (body.seq, body.id)
            )

        async def cancelled():
            if await request.is_disconnected():
                return True
            with store.transaction() as db:
                current = active(db)
                return not current or current["sync_rev"] != row["sync_rev"]

        result = await request.app.state.inference.run(draft, body.id, cancelled)
        if await cancelled():
            raise HTTPException(403, "Check unavailable.")
        # Stage 09: record a consented aggregate event (no text) server-side
        # when the paired student has activity recording on.
        try:
            from .main import append as _append

            with store.transaction() as db:
                u = db.execute(
                    "SELECT recording FROM users WHERE id=?", (row["student"],)
                ).fetchone()
                current = active(db)
                if (body.site == "chat_lab" or result.alternative) and current and current["sync_rev"] == row["sync_rev"] and u and u["recording"]:
                    unsafe = result.category not in ("safe", "uncertain")
                    _append(
                        db,
                        dict(id=row["student"], recording=int(u["recording"])),
                        "activity",
                        platform=body.site,
                        direction=draft.direction,
                        category=result.category,
                        outcome=(
                            "draft_flagged"
                            if unsafe and draft.direction == "outgoing"
                            else "unknown"
                        ),
                    )
        except Exception:  # noqa: BLE001 - recording must not fail the check
            pass
        payload = result.model_dump_json()
        return {"payload": payload, "ack": sign(key, f"result:{body.proof}:{payload}")}
