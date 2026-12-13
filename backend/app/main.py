import secrets
import sqlite3
from collections import Counter
from contextlib import asynccontextmanager
from datetime import datetime, timedelta, timezone
from pathlib import Path
from typing import Annotated
from uuid import uuid4
from zoneinfo import ZoneInfo, ZoneInfoNotFoundError

from fastapi import Depends, FastAPI, Header, HTTPException, Request
from fastapi.exceptions import RequestValidationError
from pydantic import UUID4

from . import contracts as c
from .analysis import Analyzer
from .security import error, install
from .store import HOME, Store, password_hash, stamp
from .stories import StoryEngine, suggest as story_suggest


def transaction(request: Request):
    with request.app.state.store.transaction() as db:
        yield db


DB = Annotated[sqlite3.Connection, Depends(transaction, scope="function")]


def audience(request):
    return request.headers.get("origin", "local-client")


def token_digest(request):
    value = request.headers.get("authorization", "")
    if not value.startswith("Bearer ") or len(value) != 50:
        raise HTTPException(401, "Sign in again.")
    return request.app.state.store.digest("session", value[7:])


def current(request: Request, db: DB):
    user = db.execute(
        """SELECT users.* FROM users JOIN sessions ON owner=users.id
                       WHERE digest=? AND audience=? AND expires>?""",
        (token_digest(request), audience(request), stamp()),
    ).fetchone()
    if not user:
        raise HTTPException(401, "Session expired or revoked. Sign in again.")
    return user


User = Annotated[sqlite3.Row, Depends(current)]


def require(role):
    def authorize(user: User):
        if user["role"] != role:
            raise HTTPException(403, "Account lacks permission.")
        return user

    return authorize


Student = Annotated[sqlite3.Row, Depends(require("student"))]
Parent = Annotated[sqlite3.Row, Depends(require("parent"))]


def profile(row):
    return c.Profile(**{k: row[k] for k in c.Profile.model_fields})


def issue(request, db, user):
    token = secrets.token_urlsafe(32)
    expires = stamp(8 * 3600)
    db.execute(
        "INSERT INTO sessions VALUES (?,?,?,?)",
        (
            request.app.state.store.digest("session", token),
            user["id"],
            audience(request),
            expires,
        ),
    )
    return c.Session(profile=profile(user), token=token, expires=expires)


def valid_password(user, body):
    stored = user["password"] if user else None
    actual = password_hash(body.password.get_secret_value(), stored)
    return user and secrets.compare_digest(actual, stored)


def membership(db, user, link_id):
    row = db.execute(
        """SELECT * FROM links WHERE id=? AND (student=? OR parent=?)""",
        (link_id, user["id"], user["id"]),
    ).fetchone()
    if not row or row[user["role"]] != user["id"]:
        raise HTTPException(404, "Family link unavailable.")
    return row


def append(
    db,
    user,
    kind,
    platform=None,
    direction=None,
    result=None,
    change=None,
    retry=None,
    category=None,
    outcome=None,
):
    if outcome and not result:
        result = c.OUTCOME_RESULT.get(outcome)
    if kind == "activity" and outcome is None and result:
        outcome = c.RESULT_OUTCOME.get(result)
    event = c.Event(
        id=str(uuid4()),
        at=stamp(),
        recording=user["recording"],
        kind=kind,
        platform=platform,
        direction=direction,
        result=result,
        change=change,
        category=category,
        outcome=outcome,
    )
    db.execute(
        """INSERT INTO events(id,student,at,recording,kind,platform,direction,result,change,retry_digest,category,outcome)
                  VALUES (?,?,?,?,?,?,?,?,?,?,?,?)""",
        (
            event.id,
            user["id"],
            event.at.isoformat(),
            event.recording,
            kind,
            platform,
            direction,
            result,
            change,
            retry,
            category,
            outcome,
        ),
    )
    return event


SUPPRESS_MIN = 5
RETENTION_DAYS = 30
DENOMINATOR = (
    "Recorded activity events only (consented checks and recorded choices), "
    "not all messages, people, or time spent. Safe checks that were not flagged "
    "are not counted as flagged drafts."
)
RETENTION_NOTE = (
    "Event records are kept for 30 days, then deleted. Aggregates are calculated "
    "from those retained records only, so periods older than 30 days will show no data."
)
GUARDIAN_SAFETY = ("insult", "exclusion", "harassment", "threat")


def protection_status(db, student_id):
    from .bridge import BRIDGE_VERSION

    rows = db.execute(
        "SELECT * FROM bridges WHERE student=? AND confirmed=1", (student_id,)
    ).fetchall()
    seen_values = [r["seen"] for r in rows if r["seen"]]
    last_seen = max(seen_values) if seen_values else None
    fresh = [r for r in rows if r["seen"] and stamp(-150) < r["seen"] <= stamp()]
    version = None
    if rows:
        confirmed_recent = sorted(rows, key=lambda r: r["seen"] or "", reverse=True)
        version = confirmed_recent[0]["version"]
    if not rows or not seen_values:
        state = "never_seen" if not rows else "unknown"
    elif any(r["version"] and r["version"] != BRIDGE_VERSION for r in fresh):
        state = "incompatible"
    elif any(
        not r["paused"] and not r["desired_paused"] and r["desired_lab"]
        and r["granted_lab"] and r["version"] == BRIDGE_VERSION
        for r in fresh
    ):
        state = "active"
    elif fresh:
        state = "paused"
    else:
        state = "unknown"
    change_row = db.execute(
        """SELECT at,event_type FROM bridge_history WHERE student=?
           ORDER BY seq DESC LIMIT 1""",
        (student_id,),
    ).fetchone()
    labels = {
        "paired": "Paired",
        "paused": "Paused",
        "active": "Became active",
        "disconnected": "Disconnected",
        "incompatible": "Incompatible version seen",
        "permission_granted": "Site access granted in browser",
        "permission_removed": "Site access removed in browser",
        "consent_changed": "Activity recording changed",
        "desired_changed": "App preference changed",
    }
    return c.Protection(
        state=state,
        last_seen=last_seen,
        last_change_type=labels.get(change_row["event_type"]) if change_row else None,
        last_change_at=change_row["at"] if change_row else None,
        version=version,
        note=(
            "Based on the last heartbeat from the paired browser. A closed, "
            "paused or sleeping browser looks the same as a stopped connection "
            "does not tell us why, and says nothing about activity inside the browser."
        ),
    )


def build_summary(db, student_id, query, *, share_after, suppressed, flags, include_protection):
    try:
        tz = ZoneInfo(query.timezone)
    except (ZoneInfoNotFoundError, ValueError):
        raise HTTPException(422, "Check the date range and timezone.") from None
    start_dt = datetime.combine(query.start, datetime.min.time(), tzinfo=tz)
    end_dt = datetime.combine(query.end + timedelta(days=1), datetime.min.time(), tzinfo=tz)
    sql = """SELECT at,platform,direction,result,category,outcome FROM events
             WHERE student=? AND recording AND kind='activity'
               AND at>=? AND at<?"""
    params = [student_id, start_dt.astimezone(timezone.utc).isoformat(), end_dt.astimezone(timezone.utc).isoformat()]
    if share_after is not None:
        sql += " AND seq>?"
        params.append(share_after)
    rows = db.execute(sql, params).fetchall()

    partitions = []
    if query.granularity == "day":
        cur = query.start
        while cur <= query.end:
            partitions.append((cur, cur, None))
            cur += timedelta(days=1)
    else:
        cur = query.start
        while cur <= query.end:
            monday = cur - timedelta(days=cur.weekday())
            pend = min(monday + timedelta(days=6), query.end)
            partitions.append((cur, pend, monday))
            cur = pend + timedelta(days=1)

    buckets_rows = [(p, []) for p in partitions]
    for r in rows:
        try:
            local_date = datetime.fromisoformat(r["at"]).astimezone(tz).date()
        except ValueError:
            continue
        for (p, lst) in buckets_rows:
            if p[0] <= local_date <= p[1]:
                lst.append(r)
                break

    buckets = []
    for (bstart, bend, monday), lst in buckets_rows:
        total = len(lst)
        bucket_suppressed = bool(suppressed and total < SUPPRESS_MIN)
        if bucket_suppressed:
            buckets.append(
                c.Bucket(
                    start=bstart.isoformat(),
                    end=bend.isoformat(),
                    week_start=monday.isoformat() if monday else None,
                    total=None,
                    suppressed=True,
                )
            )
            continue

        def breakdown(values, allowed=None):
            counts = Counter(values)
            out = {}
            for key in sorted(counts):
                if allowed is not None and key not in allowed:
                    continue
                # Complementary suppression: cells below the threshold are
                # hidden AND never shown indirectly. Hiding a small cell
                # while also publishing the exact total would expose it by
                # subtraction, so a guarded bucket shows NO breakdown at all
                # unless every published cell clears the threshold.
                if suppressed and counts[key] < SUPPRESS_MIN:
                    return None
                out[key] = counts[key]
            return out or None

        by_outcome = by_platform = by_direction = by_safety = None
        if flags.get("outcomes"):
            vals = [
                r["outcome"] or c.RESULT_OUTCOME.get(r["result"], "unknown") for r in lst
            ]
            by_outcome = breakdown(vals)
        if flags.get("platform"):
            by_platform = breakdown([r["platform"] for r in lst if r["platform"]])
        if flags.get("direction"):
            by_direction = breakdown([r["direction"] for r in lst if r["direction"]])
        if flags.get("safety"):
            allowed = GUARDIAN_SAFETY if suppressed else None
            by_safety = breakdown(
                [r["category"] for r in lst if r["category"]], allowed=allowed
            )
        buckets.append(
            c.Bucket(
                start=bstart.isoformat(),
                end=bend.isoformat(),
                week_start=monday.isoformat() if monday else None,
                total=total,
                suppressed=False,
                by_outcome=by_outcome,
                by_platform=by_platform,
                by_direction=by_direction,
                by_safety=by_safety,
            )
        )
    return c.SummaryResponse(
        granularity=query.granularity,
        timezone=query.timezone,
        start=query.start.isoformat(),
        end=query.end.isoformat(),
        sharing=share_after is not None or not suppressed,
        suppressed=suppressed,
        suppression_threshold=SUPPRESS_MIN,
        breakdowns_shared=dict(flags),
        denominator=DENOMINATOR,
        retention=RETENTION_NOTE,
        buckets=buckets,
        protection=protection_status(db, student_id) if include_protection else None,
    )


def create_app(
    directory: Path = HOME,
    inference: Analyzer | None = None,
    *,
    start_model=True,
    chrome_detector=None,
    story_engine=None,
):
    @asynccontextmanager
    async def lifespan(app):
        app.state.store = Store(directory)
        model = app.state.inference = inference or Analyzer()
        app.state.story_engine = story_engine or StoryEngine()
        # Share readiness state with the analyzer runtime when possible.
        if isinstance(app.state.story_engine, StoryEngine) and hasattr(model, "state"):
            app.state.story_engine.state = model.state  # type: ignore[attr-defined]
            app.state.story_engine.version = getattr(model, "version", "")  # type: ignore[attr-defined]
        if start_model:
            model.retry()
        try:
            yield
        finally:
            await model.close()
            try:
                await app.state.story_engine.close()
            except Exception:  # noqa: BLE001
                pass

    app = FastAPI(
        lifespan=lifespan,
        docs_url=None,
        redoc_url=None,
        openapi_url=None,
        redirect_slashes=False,
    )
    install(app)
    from .bridge import record_history, routes

    routes(app, DB, Student, chrome_detector=chrome_detector)

    @app.exception_handler(RequestValidationError)
    async def invalid(request, exc):
        return error(422, "Check the required fields and formats.")

    @app.get("/health")
    @app.get("/v1/health")
    def health() -> c.Health:
        return c.Health()

    @app.get("/v1/runtime")
    def runtime(request: Request):
        from contextlib import closing
        import sqlite3

        store = request.app.state.store
        try:
            with closing(sqlite3.connect(store.path.as_uri() + "?mode=ro", uri=True, timeout=0.5)) as db:
                db.execute("SELECT 1 FROM users LIMIT 1").fetchone()
                schema = db.execute("PRAGMA user_version").fetchone()[0]
        except sqlite3.Error:
            return error(503, "Hub database unavailable.")
        model = request.app.state.inference
        return {"service": "auris-backend", "database": "ready", "schema": schema,
                "model": getattr(model, "state", "unknown")}

    def student_id(request: Request):
        # Release SQLite's write lock before waiting for local inference.
        with request.app.state.store.transaction() as db:
            return require("student")(current(request, db))["id"]

    @app.get("/v1/model")
    async def status(request: Request, owner: str = Depends(student_id)):
        return await request.app.state.inference.status()

    @app.post("/v1/model/retry")
    async def retry(request: Request, owner: str = Depends(student_id)):
        model = request.app.state.inference
        model.retry()
        return await model.status()

    @app.post("/v1/analyze")
    async def analyze(
        body: c.Check, request: Request, owner: str = Depends(student_id)
    ) -> c.Analysis:
        result = await request.app.state.inference.run(
            body, owner, request.is_disconnected
        )
        # Record a consented aggregate event (no text) only when the
        # student has activity recording on. Never inside inference.
        with request.app.state.store.transaction() as db:
            student = require("student")(current(request, db))
            record_analysis(db, student, result, body.direction)
        return result

    @app.post("/v1/register", status_code=201)
    def register(body: c.Registration, request: Request, db: DB) -> c.Session:
        uid = str(uuid4())
        try:
            db.execute(
                """INSERT INTO users(id,username,password,role,grade,accepted_at)
                          VALUES(?,?,?,?,?,?)""",
                (
                    uid,
                    body.username.lower(),
                    password_hash(body.password.get_secret_value()),
                    body.role,
                    body.grade,
                    stamp(),
                ),
            )
        except sqlite3.IntegrityError:
            raise HTTPException(409, "Username unavailable.") from None
        return issue(
            request, db, db.execute("SELECT * FROM users WHERE id=?", (uid,)).fetchone()
        )

    @app.post("/v1/login")
    def login(body: c.Login, request: Request, db: DB) -> c.Session:
        row = db.execute(
            "SELECT * FROM users WHERE username=?", (body.username.lower(),)
        ).fetchone()
        if not valid_password(row, body) or row["role"] != body.role:
            raise HTTPException(401, "Check username, password and account type.")
        return issue(request, db, row)

    @app.get("/v1/me")
    def me(user: User) -> c.Profile:
        return profile(user)

    @app.post("/v1/logout", status_code=204)
    def logout(request: Request, db: DB, user: User):
        db.execute("DELETE FROM sessions WHERE digest=?", (token_digest(request),))

    @app.delete("/v1/me", status_code=204)
    def delete(body: c.Password, db: DB, user: User):
        if not valid_password(user, body):
            raise HTTPException(403, "Check your password.")
        db.execute("DELETE FROM users WHERE id=?", (user["id"],))

    @app.put("/v1/grade")
    def grade(body: c.Reading, db: DB, user: Student) -> c.Profile:
        db.execute("UPDATE users SET grade=? WHERE id=?", (body.grade, user["id"]))
        return profile(user).model_copy(update={"grade": body.grade})

    @app.put("/v1/consent")
    def consent(body: c.Consent, db: DB, user: Student) -> c.Profile:
        if body.enabled != bool(user["recording"]):
            db.execute(
                "UPDATE users SET recording=? WHERE id=?", (body.enabled, user["id"])
            )
            if not body.enabled:
                db.execute(
                    "UPDATE links SET share_after=NULL WHERE student=?", (user["id"],)
                )
            append(db, dict(user, recording=body.enabled), "consent")
            record_history(
                db,
                user["id"],
                None,
                "consent_changed",
                "Activity recording enabled"
                if body.enabled
                else "Activity recording turned off (family sharing stopped)",
            )
        return profile(user).model_copy(update={"recording": body.enabled})

    @app.post("/v1/invite")
    def invite(request: Request, db: DB, user: Parent) -> c.Invitation:
        code = secrets.token_hex(6).upper()
        expires = stamp(600)
        db.execute(
            "INSERT OR REPLACE INTO invites VALUES(?,?,?)",
            (request.app.state.store.digest("invite", code), user["id"], expires),
        )
        return c.Invitation(code=code, expires=expires)

    @app.post("/v1/claim", status_code=204)
    def claim(body: c.Code, request: Request, db: DB, user: Student):
        count = user["attempts"] if (user["reset_at"] or "") > stamp() else 0
        if count >= 5:
            raise HTTPException(429, "Wait ten minutes before trying another code.")
        digest = request.app.state.store.digest("invite", body.code)
        row = db.execute(
            "SELECT parent FROM invites WHERE digest=?", (digest,)
        ).fetchone()
        if not row:
            db.execute(
                "UPDATE users SET attempts=?, reset_at=? WHERE id=?",
                (count + 1, stamp(600), user["id"]),
            )
            # Return normally to commit the failed attempt.
            return error(400, "Invalid or expired invitation.")
        try:
            db.execute(
                "INSERT INTO links(id,parent,student,expires) VALUES(?,?,?,?)",
                (str(uuid4()), row["parent"], user["id"], stamp(600)),
            )
        except sqlite3.IntegrityError:
            raise HTTPException(
                409, "Already linked or waiting for confirmation."
            ) from None
        db.execute("DELETE FROM invites WHERE digest=?", (digest,))

    @app.get("/v1/family")
    def family(db: DB, user: User) -> list[c.Family]:
        own, other = (
            ("student", "parent")
            if user["role"] == "student"
            else ("parent", "student")
        )
        rows = db.execute(
            f"""SELECT links.*,username FROM links JOIN users ON users.id={other}
                              WHERE {own}=?""",
            (user["id"],),
        )
        return [
            c.Family(
                id=r["id"],
                name=r["username"],
                confirmed=r[own + "_ok"],
                linked=r["expires"] is None,
                expires=r["expires"],
                sharing=r["share_after"] is not None,
                share_outcomes=bool(r["share_outcomes"]),
                share_platform=bool(r["share_platform"]),
                share_direction=bool(r["share_direction"]),
                share_safety=bool(r["share_safety"]),
                share_lessons=bool(r["share_lessons"]) if "share_lessons" in r.keys() else False,
            )
            for r in rows
        ]

    @app.post("/v1/family/{link_id}/confirm", status_code=204)
    def confirm(link_id: str, db: DB, user: User):
        membership(db, user, link_id)
        column = "student_ok" if user["role"] == "student" else "parent_ok"
        db.execute(f"UPDATE links SET {column}=1 WHERE id=?", (link_id,))
        db.execute(
            "UPDATE links SET expires=NULL WHERE id=? AND student_ok AND parent_ok",
            (link_id,),
        )

    @app.delete("/v1/family/{link_id}", status_code=204)
    def revoke(link_id: str, db: DB, user: User):
        membership(db, user, link_id)
        db.execute("DELETE FROM links WHERE id=?", (link_id,))

    @app.put("/v1/family/{link_id}/sharing", status_code=204)
    def sharing(link_id: str, body: c.Sharing, db: DB, user: Student):
        link = membership(db, user, link_id)
        if link["expires"] or (body.enabled and not user["recording"]):
            raise HTTPException(
                409, "Confirm both accounts and enable activity recording first."
            )
        flags = {
            "outcomes": link["share_outcomes"],
            "platform": link["share_platform"],
            "direction": link["share_direction"],
            "safety": link["share_safety"],
            "lessons": link["share_lessons"],
        }
        for key in ("outcomes", "platform", "direction", "safety", "lessons"):
            value = getattr(body, key)
            if value is not None:
                flags[key] = int(value)
        # Breakdown granularity is chosen by the student only. Turning a
        # breakdown off takes effect at once; nothing can widen a bucket
        # that suppression already hides.
        cutoff = link["share_after"]
        if body.enabled and link["share_after"] is None:
            cutoff = db.execute("SELECT coalesce(max(seq),0) FROM events").fetchone()[0]
        if not body.enabled:
            cutoff = None
            flags = {key: 0 for key in flags}
        db.execute(
            """UPDATE links SET share_after=?, share_outcomes=?, share_platform=?,
               share_direction=?, share_safety=?, share_lessons=? WHERE id=?""",
            (
                cutoff,
                flags["outcomes"],
                flags["platform"],
                flags["direction"],
                flags["safety"],
                flags["lessons"],
                link_id,
            ),
        )

    @app.post("/v1/events", status_code=201)
    def record(
        body: c.Activity | c.Connection,
        db: DB,
        user: Student,
        request: Request,
        idempotency_key: Annotated[UUID4 | None, Header()] = None,
    ) -> c.Event:
        if not user["recording"]:
            raise HTTPException(403, "Recording is off.")
        retry = None
        if idempotency_key:
            retry = request.app.state.store.digest(
                "retry", user["id"] + str(idempotency_key)
            )
            prior = db.execute(
                """SELECT id,at,recording,kind,platform,direction,result,change,category,outcome
                                FROM events WHERE student=? AND retry_digest=?""",
                (user["id"], retry),
            ).fetchone()
            if prior:
                prior_event = c.Event(**dict(prior))
                if any(
                    prior_event.model_dump()[k] != v
                    for k, v in body.model_dump().items()
                ):
                    raise HTTPException(
                        409, "This key already identifies a different event."
                    )
                return prior_event
        return append(db, user, retry=retry, **body.model_dump())

    @app.get("/v1/events")
    def records(db: DB, user: Student) -> list[c.Event]:
        rows = db.execute(
            """SELECT id,at,recording,kind,platform,direction,result,change,category,outcome
                             FROM events WHERE student=? ORDER BY seq DESC LIMIT 100""",
            (user["id"],),
        )
        return [c.Event(**dict(r)) for r in rows]

    # --- Stage 09: student Insights / guardian Family Space -----------------
    # The student summary never suppresses (it is the student's own data);
    # the guardian summary is share_after-scoped, suppressed below 5, and
    # restricted to the breakdown flags the student enabled on that link.

    def parse_query(request: Request):
        p = request.query_params
        try:
            from datetime import date as _d, timedelta as _td

            if "start" in p or "end" in p:
                return c.InsightsQuery(
                    start=_d.fromisoformat(p["start"]),
                    end=_d.fromisoformat(p["end"]),
                    granularity=p.get("granularity", "week"),
                    timezone=p.get("timezone", "UTC"),
                )
            # Bare summary URL (legacy callers): current Monday-start week.
            from zoneinfo import ZoneInfo as _ZI

            tz_name = p.get("timezone", "UTC")
            today_local = __import__("datetime").datetime.now(_ZI(tz_name)).date()
            monday = today_local - _td(days=today_local.weekday())
            return c.InsightsQuery(
                start=monday,
                end=today_local,
                granularity=p.get("granularity", "week"),
                timezone=tz_name,
            )
        except (KeyError, ValueError):
            raise HTTPException(422, "Check the date range and timezone.") from None

    @app.get("/v1/insights")
    def insights(request: Request, db: DB, user: Student) -> c.SummaryResponse:
        return build_summary(
            db,
            user["id"],
            parse_query(request),
            share_after=None,
            suppressed=False,
            flags={"outcomes": True, "platform": True, "direction": True, "safety": True},
            include_protection=True,
        )

    def guardian_query(db, user, link_id, query):
        link = membership(db, user, link_id)
        if link["expires"] or link["share_after"] is None:
            raise HTTPException(403, "Sharing is off for this link.")
        flags = {
            "outcomes": link["share_outcomes"],
            "platform": link["share_platform"],
            "direction": link["share_direction"],
            "safety": link["share_safety"],
        }
        return build_summary(
            db,
            link["student"],
            query,
            share_after=link["share_after"],
            suppressed=True,
            flags=flags,
            include_protection=True,
        )

    @app.get("/v1/family/{link_id}/summary")
    def summary(link_id: str, request: Request, db: DB, user: Parent) -> c.SummaryResponse:
        if link_id == "help":
            raise HTTPException(404, "Family link unavailable.")
        return guardian_query(db, user, link_id, parse_query(request))

    # Student-initiated help requests: the ONLY channel from student to a
    # linked guardian. Nothing is posted automatically; the student writes
    # and sends the text, can withdraw it, and the record is deleted after
    # 30 days (see store retention). Distress categories never auto-post.

    @app.post("/v1/family/help", status_code=201)
    def create_help(body: c.HelpCreate, db: DB, user: Student) -> c.HelpRequest:
        link = membership(db, user, body.link_id)
        if link["expires"] or not user["recording"]:
            raise HTTPException(403, "Link the accounts and enable recording first.")
        hid = str(uuid4())
        at = stamp()
        db.execute(
            "INSERT INTO help_requests(id,student,link,text,created_at) VALUES(?,?,?,?,?)",
            (hid, user["id"], body.link_id, body.text.strip(), at),
        )
        return c.HelpRequest(
            id=hid, link_id=body.link_id, text=body.text.strip(), at=at, status="open"
        )

    @app.get("/v1/family/help")
    def list_help(db: DB, user: User) -> list[c.HelpRequest]:
        col = "student" if user["role"] == "student" else "parent"
        rows = db.execute(
            f"""SELECT help_requests.id AS id, help_requests.link AS link_id,
                       help_requests.text AS text, help_requests.created_at AS at,
                       help_requests.status AS status
                FROM help_requests JOIN links ON links.id=help_requests.link
                WHERE links.{col}=? ORDER BY help_requests.created_at DESC""",
            (user["id"],),
        ).fetchall()
        return [c.HelpRequest(**dict(r)) for r in rows]

    @app.post("/v1/family/help/withdraw", status_code=204)
    def withdraw_help(body: c.HelpWithdraw, db: DB, user: Student):
        link = membership(db, user, body.link_id)
        db.execute(
            "UPDATE help_requests SET status='withdrawn' WHERE student=? AND link=?",
            (user["id"], link["id"]),
        )

    # Manual purge / account-level deletion of retained event records.
    # Deletes the student's own event rows (activity, connection, consent);
    # help requests are deleted immediately as well. Returns the count.

    @app.delete("/v1/events/bulk")
    def purge_events(db: DB, user: Student) -> c.EventDeletion:
        deleted = db.execute(
            "DELETE FROM events WHERE student=?", (user["id"],)
        ).rowcount
        db.execute("DELETE FROM help_requests WHERE student=?", (user["id"],))
        db.execute("DELETE FROM stories WHERE student=?", (user["id"],))
        return c.EventDeletion(deleted=deleted, retention_days=RETENTION_DAYS)

    # --- Stage 10: Stories (student-only; generation input is theme only) --

    @app.get("/v1/stories/suggest")
    def story_suggest_get(request: Request, db: DB, user: Student) -> c.StorySuggest:
        rows = db.execute(
            """SELECT at,category,outcome,direction FROM events
               WHERE student=? AND recording AND kind='activity' ORDER BY seq DESC LIMIT 500""",
            (user["id"],),
        ).fetchall()
        tz_name = "UTC"
        try:
            from zoneinfo import ZoneInfo as _ZI

            today_local = datetime.now(_ZI(tz_name)).date()
        except Exception:  # noqa: BLE001
            today_local = datetime.now(timezone.utc).date()
        return story_suggest([dict(r) for r in rows], bool(user["recording"]), today_local, tz_name)

    @app.post("/v1/stories/generate")
    async def story_generate(body: c.StoryGenerate, request: Request, owner: str = Depends(student_id)) -> c.Story:
        import time as _t

        started = _t.monotonic()
        with request.app.state.store.transaction() as db:
            row = db.execute("SELECT grade FROM users WHERE id=?", (owner,)).fetchone()
            grade = row["grade"] if row else None
        engine = request.app.state.story_engine
        # Mirror analyzer readiness (both runtimes talk to the same Ollama):
        # ready if either runtime reports ready; never downgrade a ready engine.
        infl = request.app.state.inference
        if hasattr(infl, "state"):
            if getattr(infl, "state", "") == "ready" or engine.state == "ready":
                engine.state = "ready"
            else:
                engine.state = getattr(infl, "state", engine.state)
            engine.version = getattr(infl, "version", engine.version) or engine.version
        story = await engine.generate_story(body, grade, owner, request.is_disconnected)
        student_id(request)  # Recheck revocation after long inference.
        request.state.story_ms = int((_t.monotonic() - started) * 1000)
        return story

    def _story_row(db, rid: str, student_id: str):
        row = db.execute("SELECT * FROM stories WHERE id=? AND student=?", (rid, student_id)).fetchone()
        if not row:
            raise HTTPException(404, "Story unavailable.")
        return row

    def _story_out(row):
        import json as _j

        scenes = _j.loads(row["scenes"] or "[]")
        story = c.Story(title=row["title"], introduction=row["introduction"],
                        scenes=[c.StoryScene(text=s["text"],
                                               choices=[c.StoryChoice(id=ch["id"], text=ch["text"],
                                                                     consequence=ch.get("consequence", ""))
                                                          for ch in s.get("choices", [])])
                                for s in scenes],
                        reflection=row["reflection"], next_step=row["next_step"],
                        theme=row["theme"], language=row["language"])
        choices = _j.loads(row["choices"] or "[]")
        return story, choices

    @app.post("/v1/stories", status_code=201)
    def story_save(body: c.StorySave, db: DB, user: Student) -> c.StoryMeta:
        import json as _j

        valid_ids = {ch.id for sc in body.story.scenes for ch in sc.choices}
        for ch in body.choices:
            if ch.id not in valid_ids:
                raise HTTPException(422, "Check the story choices.")
        sid = str(uuid4())
        now = stamp()
        scenes_json = _j.dumps([{"text": s.text, "choices": [{"id": ch.id, "text": ch.text, "consequence": ch.consequence} for ch in s.choices]} for s in body.story.scenes], ensure_ascii=False)
        db.execute(
            """INSERT INTO stories(id,student,title,theme,language,introduction,scenes,reflection,next_step,chapter,choices,completed,approved_at,updated_at)
               VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?)""",
            (sid, user["id"], body.story.title, body.story.theme, body.story.language,
             body.story.introduction, scenes_json, body.story.reflection, body.story.next_step,
             0, _j.dumps([ch.model_dump() for ch in body.choices]), int(body.completed), now, now),
        )
        return c.StoryMeta(id=sid, title=body.story.title, theme=body.story.theme,
                           language=body.story.language, approved_at=now,
                           completed=body.completed, chapter=0, choices_made=len(body.choices))

    @app.get("/v1/stories")
    def story_list(db: DB, user: Student) -> list[c.StoryMeta]:
        rows = db.execute("SELECT * FROM stories WHERE student=? ORDER BY approved_at DESC LIMIT 50", (user["id"],)).fetchall()
        import json as _j

        out = []
        for r in rows:
            out.append(c.StoryMeta(id=r["id"], title=r["title"], theme=r["theme"],
                                   language=r["language"], approved_at=r["approved_at"],
                                   completed=bool(r["completed"]), chapter=r["chapter"],
                                   choices_made=len(_j.loads(r["choices"] or "[]"))))
        return out

    @app.get("/v1/stories/{story_id}")
    def story_get(story_id: str, db: DB, user: Student):
        row = _story_row(db, story_id, user["id"])
        story, choices = _story_out(row)
        return {"story": story.model_dump(mode="json"), "chapter": row["chapter"],
                "choices": choices, "completed": bool(row["completed"])}

    @app.put("/v1/stories/{story_id}/progress")
    def story_progress(story_id: str, body: dict, db: DB, user: Student):  # type: ignore[type-arg]
        row = _story_row(db, story_id, user["id"])
        story, _ = _story_out(row)
        valid = {ch.id for sc in story.scenes for ch in sc.choices}
        chapter = body.get("chapter")
        choices = body.get("choices") or []
        completed = bool(body.get("completed", False))
        if not isinstance(chapter, int) or not (0 <= chapter <= 3):
            raise HTTPException(422, "Check the story progress.")
        if not isinstance(choices, list) or len(choices) > 30:
            raise HTTPException(422, "Check the story choices.")
        clean = []
        for item in choices:
            cid = item.get("id") if isinstance(item, dict) else None
            if cid not in valid:
                raise HTTPException(422, "Check the story choices.")
            clean.append({"id": cid, "consequence_shown": bool(item.get("consequence_shown", False))})
        import json as _j

        db.execute("UPDATE stories SET chapter=?, choices=?, completed=?, updated_at=? WHERE id=?",
                   (chapter, _j.dumps(clean), int(completed), stamp(), story_id))
        return {"ok": True}

    @app.delete("/v1/stories/{story_id}", status_code=204)
    def story_delete(story_id: str, db: DB, user: Student):
        row = _story_row(db, story_id, user["id"])
        db.execute("DELETE FROM stories WHERE id=?", (story_id,))

    @app.get("/v1/family/{link_id}/lessons")
    def lessons(link_id: str, db: DB, user: Parent) -> c.LessonCompletion:
        link = membership(db, user, link_id)
        if link["expires"] or not link["share_lessons"]:
            raise HTTPException(403, "Lesson sharing is off for this link.")
        cutoff = stamp(-30 * 86400)
        row = db.execute(
            """SELECT count(*) AS approved,
                      sum(CASE WHEN completed THEN 1 ELSE 0 END) AS done
               FROM stories WHERE student=? AND approved_at>=?""",
            (link["student"], cutoff),
        ).fetchone()
        grade_row = db.execute("SELECT grade FROM users WHERE id=?", (link["student"],)).fetchone()
        return c.LessonCompletion(
            student_grade=grade_row["grade"] if grade_row else None,
            completed=int(row["done"] or 0), approved=int(row["approved"] or 0))

    # --- Stage 11: loopback control for the opted-in LAN listener --------
    # These routes exist only on the loopback app (the LAN app does not
    # register them and its allowlist rejects them). Starting/stopping
    # the LAN listener itself is owned by the Tauri shell via hub.py
    # environment flags; the pairing/device routes below operate on the
    # shared store so the Mac UI can drive pairing without a second app.

    @app.get("/v1/lan/status")
    def lan_status(request: Request, user: User):
        from .lan import fingerprint, private_addresses

        store = request.app.state.store
        cert_pem = store.path.parent / "lan-cert.pem"
        fps = fingerprint(cert_pem.read_bytes()) if cert_pem.is_file() else None
        return {
            "enabled": bool(getattr(request.app.state, "lan_enabled", False)),
            "host": "auris.local",
            "port": 48732,
            "fingerprint": fps,
            "addresses": private_addresses(),
            "note": "Same trusted network only. The Mac must be running.",
        }

    @app.post("/v1/lan/pair/start")
    def lan_pair_start(request: Request, user: User, db: DB):
        from .lan import ensure_certificate, start_pairing

        store = request.app.state.store
        _cert, _key, fps = ensure_certificate(store.path.parent)
        challenge = start_pairing(store, db, user["id"])
        return {
            "challenge": challenge,
            "fingerprint": fps,
            "host": "auris.local",
            "port": 48732,
            "expires_in_seconds": 300,
        }

    @app.get("/v1/lan/pair/pending")
    def lan_pair_pending(user: User, db: DB):
        from .lan import pending_pairing

        row = pending_pairing(db, user["id"])
        if not row:
            return {"pending": None}
        return {
            "pending": {
                "username": row.get("username") or None,
                "role": row.get("role") or None,
                "expires": row.get("expires"),
                "confirmed": bool(row.get("confirmed_at")),
            }
        }

    @app.post("/v1/lan/pair/confirm", status_code=204)
    def lan_pair_confirm(user: User, db: DB):
        from .lan import confirm_pairing

        result = confirm_pairing(db, user["id"])
        if not result:
            raise HTTPException(409, "No phone is waiting to pair, or it expired.")
        return None

    @app.get("/v1/lan/devices")
    def lan_devices(request: Request, user: User, db: DB):
        from .lan import list_devices

        return list_devices(db, user["id"])

    @app.delete("/v1/lan/devices/{device_id}", status_code=204)
    def lan_device_revoke(device_id: str, request: Request, user: User, db: DB):
        from .lan import revoke_device

        if not revoke_device(db, user["id"], device_id):
            raise HTTPException(404, "Device unavailable.")

    return app


def record_analysis(db, user, result, direction):
    """Server-side consented-event recording for a completed check.

    Called only after a successful analysis. Recording is off by
    default; when off nothing is written. The event carries ONLY the
    allowlisted platform, direction, outcome and safety category —
    never the checked text.
    """
    user_row = db.execute(
        "SELECT recording FROM users WHERE id=?", (user["id"],)
    ).fetchone()
    if not user_row or not user_row["recording"]:
        return
    unsafe = result.category not in ("safe", "uncertain")
    if direction == "incoming":
        outcome = "unknown" if unsafe else "unknown"
    elif unsafe:
        outcome = "draft_flagged"
    else:
        outcome = "unknown"
    append(
        db,
        dict(user, recording=user_row["recording"]),
        "activity",
        platform="manual",
        direction=direction,
        category=result.category,
        outcome=outcome,
    )

app = create_app()
