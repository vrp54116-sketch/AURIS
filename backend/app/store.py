import hashlib
import hmac
import os
import secrets
import sqlite3
from contextlib import closing, contextmanager
from datetime import datetime, timedelta, timezone
from pathlib import Path

HOME = Path.home() / "Library/Application Support/AURIS/Hub"


def stamp(seconds=0):
    return (datetime.now(timezone.utc) + timedelta(seconds=seconds)).isoformat(
        timespec="microseconds"
    )


def password_hash(password, stored=None):
    salt = bytes.fromhex(stored.split("$")[-2]) if stored else secrets.token_bytes(16)
    key = hashlib.scrypt(
        password.encode(), salt=salt, n=2**17, r=8, p=1, maxmem=192 << 20, dklen=32
    )
    return f"scrypt$17$8$1${salt.hex()}${key.hex()}"


class Store:
    def __init__(self, directory):
        directory.mkdir(parents=True, exist_ok=True, mode=0o700)
        if directory.is_symlink() or directory.stat().st_uid != os.getuid():
            raise RuntimeError("Unsafe Hub directory")
        directory.chmod(0o700)
        self.directory = directory
        self.path = directory / "hub.sqlite3"
        secret = directory / "install.key"
        if not self.path.exists() and not secret.exists():
            with open(
                os.open(secret, os.O_CREAT | os.O_EXCL | os.O_WRONLY, 0o600), "wb"
            ) as f:
                f.write(secrets.token_bytes(32))
        if any(p.is_symlink() for p in (secret, self.path)):
            raise RuntimeError("Unsafe Hub files")
        self.key = secret.read_bytes()
        if len(self.key) != 32 or secret.stat().st_mode & 0o077:
            raise RuntimeError("Invalid Hub key or permissions")
        with closing(sqlite3.connect(self.path)) as db:
            self.path.chmod(0o600)
            version = db.execute("PRAGMA user_version").fetchone()[0]
            import sys as _sys

            if getattr(_sys, "frozen", False) and hasattr(_sys, "_MEIPASS"):
                mig_dir = Path(_sys._MEIPASS) / "app" / "migrations"  # type: ignore[attr-defined]
                if not mig_dir.is_dir():
                    mig_dir = Path(_sys._MEIPASS) / "migrations"  # type: ignore[attr-defined]
            else:
                mig_dir = Path(__file__).with_name("migrations")
            scripts = sorted(mig_dir.glob("[0-9]*.sql"))
            if not scripts or [int(s.stem) for s in scripts] != list(range(1, len(scripts) + 1)):
                raise RuntimeError("Missing migration")
            if version > len(scripts):
                raise RuntimeError("Hub schema newer than application")
            for index, script in enumerate(scripts, 1):
                if index > version:
                    if int(script.stem) != index:
                        raise RuntimeError("Missing migration")
                    db.executescript(
                        f"BEGIN IMMEDIATE;\n{script.read_text()}\n"
                        f"PRAGMA user_version={index}; COMMIT;"
                    )

    def digest(self, purpose, value):
        return hmac.digest(self.key, (purpose + ":" + value).encode(), "sha256").hex()

    @contextmanager
    def transaction(self):
        with closing(sqlite3.connect(self.path, check_same_thread=False)) as db, db:
            db.row_factory = sqlite3.Row
            db.execute("PRAGMA foreign_keys=ON")
            db.execute("PRAGMA secure_delete=ON")
            db.execute("BEGIN IMMEDIATE")
            now = stamp()
            for table in ("sessions", "links", "invites"):
                db.execute(f"DELETE FROM {table} WHERE expires<=?", (now,))
            # Retention (Stage 09): event-level records are kept 30 days.
            # Aggregates are computed from retained events only, so older
            # periods become empty as records age out. Documented in UI/docs.
            cutoff = stamp(-30 * 86400)
            db.execute("DELETE FROM events WHERE at<?", (cutoff,))
            db.execute("DELETE FROM help_requests WHERE created_at<?", (cutoff,))
            # Student-approved stories are kept until the student deletes them
            # or deletes the account/events; only the 30-day window above
            # applies to aggregate events and help requests.
            yield db
