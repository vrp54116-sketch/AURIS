CREATE TABLE users (
 id TEXT PRIMARY KEY, username TEXT UNIQUE NOT NULL, password TEXT NOT NULL,
 role TEXT NOT NULL CHECK(role IN ('student','parent')), grade TEXT,
 accepted_at TEXT NOT NULL, recording INTEGER NOT NULL DEFAULT 0,
 attempts INTEGER NOT NULL DEFAULT 0, reset_at TEXT
);
CREATE TABLE sessions (
 digest TEXT PRIMARY KEY, owner TEXT NOT NULL REFERENCES users ON DELETE CASCADE,
 audience TEXT NOT NULL, expires TEXT NOT NULL
);
CREATE TABLE invites (
 digest TEXT PRIMARY KEY, parent TEXT UNIQUE NOT NULL REFERENCES users ON DELETE CASCADE,
 expires TEXT NOT NULL
);
CREATE TABLE links (
 id TEXT PRIMARY KEY, parent TEXT NOT NULL REFERENCES users ON DELETE CASCADE,
 student TEXT NOT NULL REFERENCES users ON DELETE CASCADE,
 parent_ok INTEGER NOT NULL DEFAULT 0, student_ok INTEGER NOT NULL DEFAULT 0,
 expires TEXT, share_after INTEGER, UNIQUE(parent,student)
);
CREATE TABLE events (
 seq INTEGER PRIMARY KEY AUTOINCREMENT, id TEXT UNIQUE NOT NULL,
 student TEXT NOT NULL REFERENCES users ON DELETE CASCADE,
 at TEXT NOT NULL, recording INTEGER NOT NULL,
 kind TEXT NOT NULL CHECK(kind IN ('activity','connection','consent')),
 platform TEXT, direction TEXT, result TEXT, change TEXT
);
CREATE INDEX timeline ON events(student,seq);
CREATE TRIGGER immutable BEFORE UPDATE ON events
 BEGIN SELECT RAISE(ABORT,'immutable event'); END;
