-- Invalidate old challenges and credentials whose plaintext could remain
-- in v8 pairing rows. Keep accounts and other user data intact.
PRAGMA secure_delete=ON;
UPDATE lan_devices SET revoked_at=CURRENT_TIMESTAMP WHERE revoked_at IS NULL;
DROP TABLE lan_pairings;
CREATE TABLE lan_pairings (
 challenge_id TEXT PRIMARY KEY,
 owner TEXT NOT NULL UNIQUE REFERENCES users ON DELETE CASCADE,
 digest TEXT NOT NULL UNIQUE,
 username TEXT NOT NULL DEFAULT '',
 role TEXT NOT NULL DEFAULT '',
 expires TEXT NOT NULL,
 confirmed_at TEXT,
 used_at TEXT,
 created_at TEXT NOT NULL
);
