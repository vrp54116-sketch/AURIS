CREATE TABLE bridges (
 id TEXT PRIMARY KEY,
 student TEXT NOT NULL REFERENCES users ON DELETE CASCADE,
 locator TEXT UNIQUE,
 expires TEXT,
 nonce TEXT,
 confirmed INTEGER NOT NULL DEFAULT 0,
 seq INTEGER NOT NULL DEFAULT 0,
 seen TEXT, version TEXT, paused INTEGER, discord INTEGER
);
CREATE INDEX devices ON bridges(student);
