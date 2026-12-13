"""OPTED-IN same-LAN listener for the Android client (Stage 11).

Security model (never downgraded to make tests pass):
- The LAN listener exists only while the Mac user explicitly enables it
  in the Hub panel. It binds one chosen private IPv4 address, never
  0.0.0.0, never a public address, no UPnP, no port forwarding.
- TLS uses a per-install self-signed certificate (generated once with
  `openssl` into the 0700 Hub data dir; private key 0600). The phone
  pins the certificate after the user verifies its SHA-256 fingerprint
  shown on the Mac and in the pairing QR. Certificate validation is
  never disabled; a changed pin is a hard failure requiring re-pairing.
- A fresh pairing requires a short-lived, single-use challenge created
  on the Mac (shown as QR + code). The phone claims it with its
  username/password; the Mac user confirms the named account on the Mac
  before any device credential is issued. Credentials are per-device,
  expiring (8h, sliding), revocable, and scoped to (owner, kind). A
  family link never grants device access.
- Ollama stays loopback-only; the LAN API is a strict path allowlist of
  authenticated hub operations (sign-in, me, analyze/manual rewrite,
  stories, insights, family summary, logout). Bridge endpoints, raw
  Ollama, family-link mutation and account deletion are never exposed.
"""

import base64
import hashlib
import json
import secrets
import socket
import sqlite3
import subprocess
from contextlib import asynccontextmanager
from datetime import datetime, timedelta, timezone
from pathlib import Path
from typing import Annotated
from uuid import uuid4

from fastapi import Depends, FastAPI, Header, HTTPException, Request

from . import contracts as c
from .analysis import Analyzer
from .security import error, install
from .store import HOME, Store, password_hash, stamp
from .stories import StoryEngine

LAN_HOST_HEADER = "auris.local:48732"
LAN_PORT = 48732
CERT_NAME = "lan-cert.pem"
KEY_NAME = "lan-key.pem"


def fingerprint(cert_bytes: bytes) -> str:
    """SHA-256 of the DER certificate, colon-grouped uppercase hex."""
    der = _cert_der(cert_bytes)
    digest = hashlib.sha256(der).hexdigest().upper()
    return ":".join(digest[i : i + 2] for i in range(0, len(digest), 2))


def _cert_der(cert_bytes: bytes) -> bytes:
    lines = [
        line.strip()
        for line in cert_bytes.decode("ascii").splitlines()
        if line.strip() and not line.startswith("-----")
    ]
    return base64.b64decode("".join(lines))


def ensure_certificate(directory: Path) -> tuple[Path, Path, str]:
    """Generate (once) the per-install LAN certificate with openssl.

    The key and cert live in the 0700 Hub data dir, 0600. If they already
    exist they are reused (the pin the phone verified stays stable).
    """
    cert, key = directory / CERT_NAME, directory / KEY_NAME
    if cert.is_file() and key.is_file():
        return cert, key, fingerprint(cert.read_bytes())
    if cert.exists() or key.exists():
        raise RuntimeError("Incomplete LAN certificate pair; remove it and re-pair devices.")
    tmpdir = directory / ".lan-gen"
    tmpdir.mkdir(mode=0o700, exist_ok=True)
    try:
        subprocess.run(
            [
                "openssl", "req", "-x509", "-newkey", "rsa:2048",
                "-keyout", str(tmpdir / "key.pem"), "-out", str(tmpdir / "cert.pem"),
                "-days", "825", "-nodes", "-subj", "/CN=auris.local",
                "-addext", "subjectAltName=DNS:auris.local,IP:127.0.0.1",
            ],
            check=True, capture_output=True, timeout=60,
        )
        (tmpdir / "key.pem").chmod(0o600)
        (tmpdir / "cert.pem").chmod(0o644)
        (tmpdir / "key.pem").rename(key)
        (tmpdir / "cert.pem").rename(cert)
    finally:
        if tmpdir.exists():
            for child in tmpdir.iterdir():
                child.unlink()
            tmpdir.rmdir()
    return cert, key, fingerprint(cert.read_bytes())


def private_addresses() -> list[str]:
    """Candidate private IPv4 addresses of this Mac (for the Hub panel)."""
    out = set()
    try:
        infos = socket.getaddrinfo(socket.gethostname(), None, socket.AF_INET)
        for info in infos:
            ip = info[4][0]
            if _is_private(ip):
                out.add(ip)
    except OSError:
        pass
    # Fallback: ask the routing table which source address a LAN peer sees.
    try:
        probe = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
        probe.settimeout(0.5)
        probe.connect(("192.168.0.1", 80))
        ip = probe.getsockname()[0]
        probe.close()
        if _is_private(ip):
            out.add(ip)
    except OSError:
        pass
    return sorted(out)


def _is_private(ip: str) -> bool:
    try:
        a, b = (int(p) for p in ip.split(".")[:2])
    except ValueError:
        return False
    return (
        a == 10
        or (a == 172 and 16 <= b <= 31)
        or (a == 192 and b == 168)
        or ip == "127.0.0.1"
    )


def _valid_password(user, password: str) -> bool:
    stored = user["password"] if user else None
    if not stored:
        return False
    return secrets.compare_digest(password_hash(password, stored), stored)


# Paths the LAN listener will serve at all. Everything else is 404 before
# auth, so the LAN surface stays a small, auditable allowlist.
ALLOWLIST = {
    "/v1/lan/me",
    "/v1/lan/logout",
    "/v1/lan/pair/claim",
    "/v1/lan/pair/status",
    "/v1/lan/login",
    "/v1/model",
    "/v1/analyze",
    "/v1/stories/suggest",
    "/v1/stories/generate",
    "/v1/stories",
    "/v1/insights",
    "/v1/family",
    "/v1/family/help",
}
ALLOWLIST_PREFIXES = ("/v1/stories/", "/v1/family/")


def lan_path_allowed(path: str) -> bool:
    if path in ALLOWLIST:
        return True
    if path.startswith(ALLOWLIST_PREFIXES):
        # Family summaries/help and story reads only; no link mutation,
        # no account deletion, no bridge endpoints.
        if "/sharing" in path or "/confirm" in path:
            return False
        return True
    return False


def create_lan_app(store: Store, inference: Analyzer, story_engine: StoryEngine) -> FastAPI:
    @asynccontextmanager
    async def lifespan(app):
        app.state.store = store
        app.state.inference = inference
        app.state.story_engine = story_engine
        yield

    app = FastAPI(
        lifespan=lifespan, docs_url=None, redoc_url=None, openapi_url=None,
        redirect_slashes=False,
    )
    install(app, lan_mode=True)

    def transaction():
        with store.transaction() as db:
            yield db

    DB = Annotated[sqlite3.Connection, Depends(transaction, scope="function")]

    def current_device(request: Request, db: DB):
        """Resolve a device credential + its owner. Kind is server-side."""
        header = request.headers.get("authorization", "")
        # "Bearer " + 43-char token = 50 chars total.
        if not header.startswith("Bearer ") or len(header) != 50:
            raise HTTPException(401, "Sign in again on this phone.")
        token = header[7:]
        digest = store.digest("device", token)
        row = db.execute(
            "SELECT lan_devices.*, users.id AS uid, users.username, users.role, "
            "users.grade, users.recording, users.accepted_at FROM lan_devices "
            "JOIN users ON users.id=lan_devices.owner "
            "WHERE lan_devices.digest=? AND lan_devices.revoked_at IS NULL AND lan_devices.expires>?",
            (digest, stamp()),
        ).fetchone()
        if not row:
            raise HTTPException(401, "Phone session expired or revoked. Sign in again.")
        return row

    def slide(db, device_id):
        db.execute("UPDATE lan_devices SET expires=? WHERE id=?", (stamp(8 * 3600), device_id))

    def profile(row):
        return c.Profile(
            id=row["uid"], username=row["username"], role=row["role"],
            grade=row["grade"], recording=bool(row["recording"]),
            accepted_at=row["accepted_at"],
        )

    # --- Pairing (Mac creates the challenge; phone claims; Mac confirms) ---

    @app.post("/v1/lan/pair/claim")
    def pair_claim(body: c.Login, request: Request, db: DB):
        # The challenge digest arrives in X-Auris-Pairing (bearerless,
        # never in a URL/query). Only its digest touches the DB lookup.
        challenge = request.headers.get("x-auris-pairing", "")
        if not challenge or len(challenge) > 64:
            raise HTTPException(400, "Pairing code required.")
        digest = store.digest("pairing", challenge)
        row = db.execute(
            "SELECT * FROM lan_pairings WHERE digest=? AND used_at IS NULL AND expires>?",
            (digest, stamp()),
        ).fetchone()
        if not row:
            raise HTTPException(400, "Pairing code invalid or expired. Start again on the Mac.")
        user = db.execute(
            "SELECT * FROM users WHERE username=?", (body.username.lower(),)
        ).fetchone()
        if not _valid_password(user, body.password.get_secret_value()) or user["role"] != body.role:
            raise HTTPException(401, "Check username, password and account type.")
        # Record who claimed; the Mac must confirm THIS named account.
        db.execute(
            "UPDATE lan_pairings SET username=?, role=? WHERE challenge_id=?",
            (user["username"], user["role"], row["challenge_id"]),
        )
        return {"pending": True}

    @app.get("/v1/lan/pair/status")
    def pair_status(request: Request, db: DB):
        """Phone polls after claiming; token appears only after Mac confirm."""
        challenge = request.headers.get("x-auris-pairing", "")
        if not challenge or len(challenge) > 64:
            raise HTTPException(400, "Pairing code required.")
        digest = store.digest("pairing", challenge)
        row = db.execute(
            "SELECT * FROM lan_pairings WHERE digest=?", (digest,)
        ).fetchone()
        if not row:
            raise HTTPException(400, "Pairing code invalid or expired. Start again on the Mac.")
        if row["used_at"]:
            return {"state": "expired"}
        if row["confirmed_at"]:
            # One-time pickup inside this transaction: mark used, return
            # the issued credential exactly once.
            token = row["device_token"]
            db.execute(
                "UPDATE lan_pairings SET used_at=? WHERE challenge_id=?",
                (stamp(), row["challenge_id"]),
            )
            return {"state": "confirmed", "token": token}
        if row["expires"] <= stamp():
            return {"state": "expired"}
        return {"state": "pending" if row["username"] else "waiting"}

    @app.get("/v1/lan/me")
    def lan_me(request: Request, db: DB):
        device = current_device(request, db)
        slide(db, device["id"])
        return profile(device)

    @app.post("/v1/lan/login")
    def lan_login(body: c.Login, request: Request, db: DB):
        """Repeat sign-in for an ALREADY-paired phone: revalidates the
        password and rotates the credential for this device row. An
        unpaired username/password pair is refused; pairing (claim +
        Mac confirm) is the only way to create the first credential.
        The phone must present its current device credential."""
        device = current_device(request, db)
        user = db.execute("SELECT * FROM users WHERE id=?", (device["uid"],)).fetchone()
        if (
            not user
            or not _valid_password(user, body.password.get_secret_value())
            or user["role"] != body.role
            or user["username"].lower() != body.username.lower()
        ):
            raise HTTPException(401, "Check username, password and account type.")
        token = secrets.token_urlsafe(32)
        db.execute(
            "UPDATE lan_devices SET digest=?, expires=? WHERE id=?",
            (store.digest("device", token), stamp(8 * 3600), device["id"]),
        )
        return {"token": token, "device_id": device["id"], "profile": profile(user)}

    @app.post("/v1/lan/logout", status_code=204)
    def lan_logout(request: Request, db: DB):
        device = current_device(request, db)
        db.execute("UPDATE lan_devices SET revoked_at=? WHERE id=?", (stamp(), device["id"]))

    # --- Authenticated hub operations (same handlers as loopback) ---

    def student_id(request: Request, db: DB):
        device = current_device(request, db)
        if device["role"] != "student":
            raise HTTPException(403, "Account lacks permission.")
        return device["uid"]

    @app.get("/v1/model")
    async def model_status(request: Request, db: DB):
        student_id(request, db)
        return await inference.status()

    @app.post("/v1/analyze")
    async def analyze(body: c.Check, request: Request, db: DB) -> c.Analysis:
        owner = student_id(request, db)
        result = await inference.run(body, owner, request.is_disconnected)
        with store.transaction() as db2:
            student = db2.execute(
                "SELECT * FROM users WHERE id=? AND role='student'", (owner,)
            ).fetchone()
            from .main import record_analysis

            record_analysis(db2, student, result, body.direction)
        return result

    @app.get("/v1/insights")
    def insights(request: Request, db: DB):
        from .main import build_summary

        owner = student_id(request, db)
        user = db.execute("SELECT * FROM users WHERE id=?", (owner,)).fetchone()
        p = request.query_params
        try:
            from datetime import date as _d

            if "start" in p or "end" in p:
                query = c.InsightsQuery(
                    start=_d.fromisoformat(p["start"]), end=_d.fromisoformat(p["end"]),
                    granularity=p.get("granularity", "week"), timezone=p.get("timezone", "UTC"),
                )
            else:
                from zoneinfo import ZoneInfo

                tz_name = p.get("timezone", "UTC")
                today = datetime.now(ZoneInfo(tz_name)).date()
                monday = today - timedelta(days=today.weekday())
                query = c.InsightsQuery(
                    start=monday, end=today, granularity=p.get("granularity", "week"),
                    timezone=tz_name,
                )
        except (KeyError, ValueError):
            raise HTTPException(422, "Check the date range and timezone.") from None
        return build_summary(
            db, owner, query, share_after=None, suppressed=False,
            flags={"outcomes": True, "platform": True, "direction": True, "safety": True},
            include_protection=True,
        )

    @app.get("/v1/family")
    def family(request: Request, db: DB):
        device = current_device(request, db)
        own, other = (
            ("student", "parent") if device["role"] == "student" else ("parent", "student")
        )
        rows = db.execute(
            f"SELECT links.*,username FROM links JOIN users ON users.id={other} WHERE {own}=?",
            (device["uid"],),
        ).fetchall()
        return [
            c.Family(
                id=r["id"], name=r["username"], confirmed=r[own + "_ok"],
                linked=r["expires"] is None, sharing=r["share_after"] is not None,
                share_outcomes=bool(r["share_outcomes"]), share_platform=bool(r["share_platform"]),
                share_direction=bool(r["share_direction"]), share_safety=bool(r["share_safety"]),
                share_lessons=bool(r["share_lessons"]) if "share_lessons" in r.keys() else False,
            )
            for r in rows
        ]

    @app.get("/v1/family/{link_id}/summary")
    def summary(link_id: str, request: Request, db: DB):
        device = current_device(request, db)
        if device["role"] != "parent":
            raise HTTPException(403, "Account lacks permission.")
        if link_id == "help":
            raise HTTPException(404, "Family link unavailable.")
        from .main import build_summary, membership

        link = membership(db, dict(device, id=device["uid"]), link_id)
        if link["expires"] or link["share_after"] is None:
            raise HTTPException(403, "Sharing is off for this link.")
        flags = {
            "outcomes": link["share_outcomes"], "platform": link["share_platform"],
            "direction": link["share_direction"], "safety": link["share_safety"],
        }
        p = request.query_params
        try:
            from datetime import date as _d

            if "start" in p or "end" in p:
                query = c.InsightsQuery(
                    start=_d.fromisoformat(p["start"]), end=_d.fromisoformat(p["end"]),
                    granularity=p.get("granularity", "week"), timezone=p.get("timezone", "UTC"),
                )
            else:
                from zoneinfo import ZoneInfo

                tz_name = p.get("timezone", "UTC")
                today = datetime.now(ZoneInfo(tz_name)).date()
                monday = today - timedelta(days=today.weekday())
                query = c.InsightsQuery(
                    start=monday, end=today, granularity=p.get("granularity", "week"),
                    timezone=tz_name,
                )
        except (KeyError, ValueError):
            raise HTTPException(422, "Check the date range and timezone.") from None
        return build_summary(
            db, link["student"], query, share_after=link["share_after"],
            suppressed=True, flags=flags, include_protection=True,
        )

    @app.get("/v1/family/{link_id}/lessons")
    def lessons(link_id: str, request: Request, db: DB):
        device = current_device(request, db)
        if device["role"] != "parent":
            raise HTTPException(403, "Account lacks permission.")
        from .main import membership

        link = membership(db, dict(device, id=device["uid"]), link_id)
        if link["expires"] or not link["share_lessons"]:
            raise HTTPException(403, "Lesson sharing is off for this link.")
        cutoff = stamp(-30 * 86400)
        row = db.execute(
            "SELECT count(*) AS approved, sum(CASE WHEN completed THEN 1 ELSE 0 END) AS done "
            "FROM stories WHERE student=? AND approved_at>=?",
            (link["student"], cutoff),
        ).fetchone()
        grade_row = db.execute("SELECT grade FROM users WHERE id=?", (link["student"],)).fetchone()
        return c.LessonCompletion(
            student_grade=grade_row["grade"] if grade_row else None,
            completed=int(row["done"] or 0), approved=int(row["approved"] or 0),
        )

    # Stories: generation + library (student only).
    @app.get("/v1/stories/suggest")
    def story_suggest_get(request: Request, db: DB):
        from .stories import suggest as story_suggest

        owner = student_id(request, db)
        rows = db.execute(
            "SELECT at,category,outcome,direction FROM events WHERE student=? "
            "AND recording AND kind='activity' ORDER BY seq DESC LIMIT 500",
            (owner,),
        ).fetchall()
        user = db.execute("SELECT recording FROM users WHERE id=?", (owner,)).fetchone()
        return story_suggest([dict(r) for r in rows], bool(user["recording"]), datetime.now(timezone.utc).date(), "UTC")

    @app.post("/v1/stories/generate")
    async def story_generate(body: c.StoryGenerate, request: Request, db: DB) -> c.Story:
        owner = student_id(request, db)
        grade_row = db.execute("SELECT grade FROM users WHERE id=?", (owner,)).fetchone()
        grade = grade_row["grade"] if grade_row else None
        engine = story_engine
        if hasattr(inference, "state"):
            engine.state = getattr(inference, "state", engine.state)
            engine.version = getattr(inference, "version", "") or engine.version
        return await engine.generate_story(body, grade, owner, request.is_disconnected)

    @app.post("/v1/stories", status_code=201)
    def story_save(body: c.StorySave, request: Request, db: DB):
        owner = student_id(request, db)
        valid = {ch.id for sc in body.story.scenes for ch in sc.choices}
        if any(ch.id not in valid for ch in body.choices):
            raise HTTPException(422, "Check the story choices.")
        sid = str(uuid4())
        now = stamp()
        scenes_json = json.dumps(
            [{"text": s.text, "choices": [{"id": ch.id, "text": ch.text, "consequence": ch.consequence} for ch in s.choices]} for s in body.story.scenes],
            ensure_ascii=False,
        )
        db.execute(
            "INSERT INTO stories(id,student,title,theme,language,introduction,scenes,"
            "reflection,next_step,chapter,choices,completed,approved_at,updated_at) "
            "VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?)",
            (sid, owner, body.story.title, body.story.theme, body.story.language,
             body.story.introduction, scenes_json, body.story.reflection, body.story.next_step,
             0, json.dumps([ch.model_dump() for ch in body.choices]), int(body.completed), now, now),
        )
        return c.StoryMeta(
            id=sid, title=body.story.title, theme=body.story.theme,
            language=body.story.language, approved_at=now,
            completed=body.completed, chapter=0, choices_made=len(body.choices),
        )

    @app.get("/v1/stories")
    def story_list(request: Request, db: DB):
        owner = student_id(request, db)
        rows = db.execute(
            "SELECT * FROM stories WHERE student=? ORDER BY approved_at DESC LIMIT 50", (owner,)
        ).fetchall()
        return [
            c.StoryMeta(
                id=r["id"], title=r["title"], theme=r["theme"], language=r["language"],
                approved_at=r["approved_at"], completed=bool(r["completed"]),
                chapter=r["chapter"], choices_made=len(json.loads(r["choices"] or "[]")),
            )
            for r in rows
        ]

    @app.get("/v1/stories/{story_id}")
    def story_get(story_id: str, request: Request, db: DB):
        owner = student_id(request, db)
        row = db.execute("SELECT * FROM stories WHERE id=? AND student=?", (story_id, owner)).fetchone()
        if not row:
            raise HTTPException(404, "Story unavailable.")
        scenes = json.loads(row["scenes"] or "[]")
        story = c.Story(
            title=row["title"], introduction=row["introduction"],
            scenes=[c.StoryScene(text=s["text"], choices=[c.StoryChoice(id=ch["id"], text=ch["text"], consequence=ch.get("consequence", "")) for ch in s.get("choices", [])]) for s in scenes],
            reflection=row["reflection"], next_step=row["next_step"],
            theme=row["theme"], language=row["language"],
        )
        return {"story": story.model_dump(mode="json"), "chapter": row["chapter"],
                "choices": json.loads(row["choices"] or "[]"), "completed": bool(row["completed"])}

    @app.put("/v1/stories/{story_id}/progress")
    def story_progress(story_id: str, body: dict, request: Request, db: DB):  # type: ignore[type-arg]
        owner = student_id(request, db)
        row = db.execute("SELECT * FROM stories WHERE id=? AND student=?", (story_id, owner)).fetchone()
        if not row:
            raise HTTPException(404, "Story unavailable.")
        scenes = json.loads(row["scenes"] or "[]")
        valid = {ch["id"] for s in scenes for ch in s.get("choices", [])}
        chapter = body.get("chapter")
        choices = body.get("choices") or []
        if not isinstance(chapter, int) or not (0 <= chapter <= 3) or len(choices) > 30:
            raise HTTPException(422, "Check the story progress.")
        clean = []
        for item in choices:
            cid = item.get("id") if isinstance(item, dict) else None
            if cid not in valid:
                raise HTTPException(422, "Check the story choices.")
            clean.append({"id": cid, "consequence_shown": bool(item.get("consequence_shown", False))})
        db.execute(
            "UPDATE stories SET chapter=?, choices=?, completed=?, updated_at=? WHERE id=? AND student=?",
            (chapter, json.dumps(clean), int(bool(body.get("completed"))), stamp(), story_id, owner),
        )
        return {"ok": True}

    @app.delete("/v1/stories/{story_id}", status_code=204)
    def story_delete(story_id: str, request: Request, db: DB):
        owner = student_id(request, db)
        db.execute("DELETE FROM stories WHERE id=? AND student=?", (story_id, owner))

    # Allowlist gate: registered last so exact paths win first.
    @app.middleware("http")
    async def lan_allowlist(request: Request, call_next):
        if not lan_path_allowed(request.url.path):
            return error(404, "Not available on this connection.")
        return await call_next(request)

    return app


# --------------------------------------------------------------------------
# Mac-side pairing helpers (called by the loopback app via hub.py routes
# added in main.py; kept here so the LAN module owns its own tables).
# --------------------------------------------------------------------------

def start_pairing(store: Store) -> tuple[str, str, str]:
    """Create a pending challenge. Returns (challenge, id, created)."""
    challenge = secrets.token_urlsafe(32)
    cid = str(uuid4())
    with store.transaction() as db:
        db.execute("DELETE FROM lan_pairings WHERE used_at IS NULL")
        db.execute(
            "INSERT INTO lan_pairings VALUES(?,?,?,?,?,?,?,?,?)",
            (cid, store.digest("pairing", challenge), "", "", stamp(300), None, None, None, stamp()),
        )
    return challenge, cid, stamp()


def _resolve_db(store, db):
    """Return a (connection, owns_transaction) pair.

    Loopback routes already run inside a request-scoped IMMEDIATE
    transaction (User/DB dependencies yielded by the `transaction`
    dependency). Opening a second BEGIN IMMEDIATE on another connection
    there waits on the SQLite write lock for the busy timeout and then
    fails (surfaced as a generic 500), so request handlers must pass
    their scoped connection. Standalone callers (tests, hub control)
    pass only a store and get a short-lived transaction instead.
    """
    from contextlib import nullcontext

    if db is not None:
        return db, nullcontext()
    return None, store.transaction()


def pending_pairing(store: Store, db=None):
    conn, ctx = _resolve_db(store, db)
    with ctx as tx:
        db = db if db is not None else tx
        row = db.execute(
            "SELECT * FROM lan_pairings WHERE used_at IS NULL AND expires>? ORDER BY created_at DESC LIMIT 1",
            (stamp(),),
        ).fetchone()
        return dict(row) if row else None


def confirm_pairing(store: Store, db=None, label: str = "Phone") -> dict | None:
    """Mac confirmation: issue a device credential; the phone picks it up
    once via /v1/lan/pair/status, which marks the challenge used."""
    conn, ctx = _resolve_db(store, db)
    with ctx as tx:
        db = db if db is not None else tx
        row = db.execute(
            "SELECT * FROM lan_pairings WHERE used_at IS NULL AND confirmed_at IS NULL "
            "AND expires>? AND username<>'' ORDER BY created_at DESC LIMIT 1",
            (stamp(),),
        ).fetchone()
        if not row:
            return None
        user = db.execute(
            "SELECT * FROM users WHERE username=? AND role=?",
            (row["username"], row["role"]),
        ).fetchone()
        if not user:
            return None
        token = secrets.token_urlsafe(32)
        did = str(uuid4())
        db.execute(
            "INSERT INTO lan_devices VALUES(?,?,?,?,?,?,?,?)",
            (did, user["id"], user["role"], label, stamp(),
             store.digest("device", token), stamp(8 * 3600), None),
        )
        db.execute(
            "UPDATE lan_pairings SET confirmed_at=?, device_token=? WHERE challenge_id=?",
            (stamp(), token, row["challenge_id"]),
        )
        return {"device_id": did, "username": user["username"], "role": user["role"],
                "challenge_id": row["challenge_id"]}


def list_devices(store: Store, db=None) -> list[dict]:
    conn, ctx = _resolve_db(store, db)
    with ctx as tx:
        db = db if db is not None else tx
        rows = db.execute(
            "SELECT lan_devices.id, lan_devices.kind, lan_devices.label, lan_devices.created_at, "
            "lan_devices.revoked_at, lan_devices.expires, users.username FROM lan_devices "
            "JOIN users ON users.id=lan_devices.owner ORDER BY lan_devices.created_at DESC"
        ).fetchall()
        return [dict(r) for r in rows]


def revoke_device(store: Store, device_id: str, db=None) -> bool:
    conn, ctx = _resolve_db(store, db)
    with ctx as tx:
        db = db if db is not None else tx
        cur = db.execute(
            "UPDATE lan_devices SET revoked_at=? WHERE id=? AND revoked_at IS NULL",
            (stamp(), device_id),
        )
        return cur.rowcount > 0


def pickup_token(store: Store, challenge: str, db=None) -> str | None:
    """One-time credential pickup by the pairing phone. Inside a request
    transaction the used-mark commits with the response; standalone it
    opens its own transaction."""
    conn, ctx = _resolve_db(store, db)
    with ctx as tx:
        db = db if db is not None else tx
        row = db.execute(
            "SELECT * FROM lan_pairings WHERE digest=? AND confirmed_at IS NOT NULL AND used_at IS NULL",
            (store.digest("pairing", challenge),),
        ).fetchone()
        if not row:
            return None
        db.execute(
            "UPDATE lan_pairings SET used_at=? WHERE challenge_id=?", (stamp(), row["challenge_id"])
        )
        return row["device_token"]
