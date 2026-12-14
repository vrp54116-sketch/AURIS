import sqlite3
from contextlib import closing

import pytest

from app.store import Store


def test_upgrade_and_rollback(tmp_path):
    folder = tmp_path / "hub"
    initial = Store(folder)
    with closing(sqlite3.connect(initial.path)) as db:
        db.execute("DROP TABLE IF EXISTS bridges")
        db.execute("DROP TABLE IF EXISTS bridge_history")
        db.execute("DROP TABLE IF EXISTS help_requests")
        db.execute("DROP INDEX event_retries")
        db.execute("ALTER TABLE events DROP COLUMN retry_digest")
        db.execute("ALTER TABLE events DROP COLUMN category")
        db.execute("ALTER TABLE events DROP COLUMN outcome")
        db.execute("ALTER TABLE users DROP COLUMN reader_font_size")
        db.execute("ALTER TABLE links DROP COLUMN share_outcomes")
        db.execute("ALTER TABLE links DROP COLUMN share_platform")
        db.execute("ALTER TABLE links DROP COLUMN share_direction")
        db.execute("ALTER TABLE links DROP COLUMN share_safety")
        db.execute("ALTER TABLE links DROP COLUMN share_lessons")
        db.execute("DROP TABLE IF EXISTS stories")
        db.execute("DROP TABLE IF EXISTS lan_devices")
        db.execute("DROP TABLE IF EXISTS lan_pairings")
        db.execute("PRAGMA user_version=1")
        db.execute("""INSERT INTO users(id,username,password,role,accepted_at)
                    VALUES ('fixture','fixture','unusable','parent','2026-12-12T00:00:00Z')""")
        db.commit()
    upgraded = Store(folder)
    assert upgraded.key == initial.key
    assert (folder / "install.key").stat().st_mode & 0o777 == 0o600
    assert folder.stat().st_mode & 0o777 == 0o700
    with pytest.raises(RuntimeError), upgraded.transaction() as db:
        db.execute("DELETE FROM users")
        raise RuntimeError("simulated interruption")
    with upgraded.transaction() as db:
        assert db.execute("PRAGMA user_version").fetchone()[0] == 10
        assert db.execute("SELECT username FROM users").fetchone()[0] == "fixture"
        db.execute("SELECT retry_digest FROM events")
        db.execute("PRAGMA user_version=999")
    with pytest.raises(RuntimeError, match="newer"):
        Store(folder)
