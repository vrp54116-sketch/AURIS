import secrets
import sqlite3
from contextlib import asynccontextmanager
from pathlib import Path
from typing import Annotated
from uuid import uuid4

from fastapi import Depends, FastAPI, Header, HTTPException, Request
from fastapi.exceptions import RequestValidationError
from pydantic import UUID4

from . import contracts as c
from .analysis import Analyzer
from .security import error, install
from .store import HOME, Store, password_hash, stamp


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
    db, user, kind, platform=None, direction=None, result=None, change=None, retry=None
):
    event = c.Event(
        id=str(uuid4()),
        at=stamp(),
        recording=user["recording"],
        kind=kind,
        platform=platform,
        direction=direction,
        result=result,
        change=change,
    )
    db.execute(
        """INSERT INTO events(id,student,at,recording,kind,platform,direction,result,change,retry_digest)
                  VALUES (?,?,?,?,?,?,?,?,?,?)""",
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
        ),
    )
    return event


def create_app(
    directory: Path = HOME,
    inference: Analyzer | None = None,
    *,
    start_model=True,
    chrome_detector=None,
):
    @asynccontextmanager
    async def lifespan(app):
        app.state.store = Store(directory)
        model = app.state.inference = inference or Analyzer()
        if start_model:
            model.retry()
        try:
            yield
        finally:
            await model.close()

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
        student_id(request)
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
    def sharing(link_id: str, body: c.Consent, db: DB, user: Student):
        link = membership(db, user, link_id)
        if link["expires"] or (body.enabled and not user["recording"]):
            raise HTTPException(
                409, "Confirm both accounts and enable activity recording first."
            )
        cutoff = None
        if body.enabled:
            cutoff = db.execute("SELECT coalesce(max(seq),0) FROM events").fetchone()[0]
        if body.enabled != (link["share_after"] is not None):
            db.execute("UPDATE links SET share_after=? WHERE id=?", (cutoff, link_id))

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
                """SELECT id,at,recording,kind,platform,direction,result,change
                                FROM events WHERE student=? AND retry_digest=?""",
                (user["id"], retry),
            ).fetchone()
            if prior:
                if any(prior[k] != v for k, v in body.model_dump().items()):
                    raise HTTPException(
                        409, "This key already identifies a different event."
                    )
                return c.Event(**dict(prior))
        return append(db, user, retry=retry, **body.model_dump())

    @app.get("/v1/events")
    def records(db: DB, user: Student) -> list[c.Event]:
        rows = db.execute(
            """SELECT id,at,recording,kind,platform,direction,result,change
                             FROM events WHERE student=? ORDER BY seq DESC LIMIT 100""",
            (user["id"],),
        )
        return [c.Event(**dict(r)) for r in rows]

    @app.get("/v1/family/{link_id}/summary")
    def summary(link_id: str, db: DB, user: Parent) -> list[c.Week]:
        link = membership(db, user, link_id)
        if link["expires"] or link["share_after"] is None:
            raise HTTPException(403, "Sharing is off.")
        rows = db.execute(
            """SELECT date(at,'-6 days','weekday 1') AS start, count(*) AS total
                             FROM events JOIN users ON student=users.id
                             WHERE student=? AND users.role='student' AND users.recording
                             AND events.recording AND kind='activity' AND seq>?
                             GROUP BY start HAVING count(*)>=5 ORDER BY start DESC""",
            (link["student"], link["share_after"]),
        )
        return [c.Week(**dict(r)) for r in rows]

    return app


app = create_app()
