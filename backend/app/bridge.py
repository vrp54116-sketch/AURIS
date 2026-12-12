"""Student-managed Chrome installations. Signed presence and one-shot checks."""

import hashlib
import hmac
import secrets
import time

from fastapi import HTTPException, Request
from pydantic import BaseModel, ConfigDict, Field

from .store import stamp
from .contracts import Check


class Device(BaseModel):
    model_config = ConfigDict(extra="forbid", strict=True)
    id: str = Field(pattern=r"^[0-9a-f]{32}$")


class Claim(BaseModel):
    model_config = ConfigDict(extra="forbid", strict=True)
    locator: str = Field(pattern=r"^[0-9a-f]{64}$")
    nonce: str = Field(pattern=r"^[0-9a-f]{32}$")
    proof: str = Field(pattern=r"^[0-9a-f]{64}$")


class Draft(Device):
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


def sign(key, message):
    return hmac.digest(key.encode(), message.encode(), "sha256").hex()


def code(request, device):
    return request.app.state.store.digest("chrome-code", device)[:20]


def token(request, row):
    return sign(code(request, row["id"]), f"device:{row['id']}:{row['nonce']}")


def routes(app, DB, Student):
    @app.post("/v1/bridge/code")
    def begin(request: Request, db: DB, user: Student):
        device = secrets.token_hex(16)
        value = code(request, device)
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
                stamp(120),
            ),
        )
        return {"code": value, "id": device}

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
        return [
            dict(
                id=r["id"],
                version=r["version"],
                seen=r["seen"],
                discord=r["discord"] == 1,
                match=sign(token(request, r), "compare")[:8]
                if r["nonce"] and not r["confirmed"]
                else None,
                state=(
                    "pending"
                    if not r["confirmed"]
                    else "unknown"
                    if not r["seen"] or not stamp(-150) < r["seen"] <= stamp()
                    else "paused"
                    if r["paused"]
                    else "connected"
                ),
            )
            for r in rows
        ]

    @app.post("/v1/bridge/confirm")
    def confirm(body: Device, db: DB, user: Student):
        if not db.execute(
            """UPDATE bridges SET confirmed=1,expires=NULL
                            WHERE id=? AND student=? AND nonce IS NOT NULL AND expires>?""",
            (body.id, user["id"], stamp()),
        ).rowcount:
            raise HTTPException(403, "Pairing unavailable.")
        return {"confirmed": True}

    @app.post("/v1/bridge/revoke")
    def revoke(body: Device, db: DB, user: Student):
        if not db.execute(
            "DELETE FROM bridges WHERE id=? AND student=?", (body.id, user["id"])
        ).rowcount:
            raise HTTPException(404, "Device unavailable.")
        return {"revoked": True}

    @app.post("/v1/bridge/beat")
    def beat(body: Beat, request: Request, db: DB):
        row = db.execute(
            "SELECT * FROM bridges WHERE id=? AND nonce IS NOT NULL AND (confirmed OR expires>?)",
            (body.id, stamp()),
        ).fetchone()
        message = f"beat:{body.sent}:{body.seq}:{body.version}:{int(body.paused)}:{int(body.discord)}"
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
        state = "pending"
        if row["confirmed"]:
            state = "paused" if body.paused else "connected"
            db.execute(
                "UPDATE bridges SET seen=?,version=?,paused=?,discord=? WHERE id=?",
                (stamp(), body.version, body.paused, body.discord, body.id),
            )
        db.execute("UPDATE bridges SET seq=? WHERE id=?", (body.seq, body.id))
        return {
            "state": state,
            "ack": sign(token(request, row), f"ack:{body.proof}:{state}"),
        }

    @app.post("/v1/bridge/check")
    async def check(body: Draft, request: Request):
        # Bind one check to a recent authenticated presence. Keep no text or
        # text-derived proof in SQLite. Never hold the write lock over inference.
        store = request.app.state.store

        def active(db):
            return db.execute(
                """SELECT * FROM bridges WHERE id=? AND confirmed=1 AND paused=0
                   AND seen>?""",
                (body.id, stamp(-30)),
            ).fetchone()

        draft = body.check
        message = f"check:{body.seq}:{draft.direction}:{draft.text.get_secret_value()}"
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
                return not active(db)

        result = await request.app.state.inference.run(draft, body.id, cancelled)
        if await cancelled():
            raise HTTPException(403, "Check unavailable.")
        payload = result.model_dump_json()
        return {"payload": payload, "ack": sign(key, f"result:{body.proof}:{payload}")}
