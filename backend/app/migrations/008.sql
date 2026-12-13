CREATE TABLE lan_pairings (
 challenge_id TEXT PRIMARY KEY,
 digest TEXT NOT NULL,
 username TEXT NOT NULL DEFAULT '',
 role TEXT NOT NULL DEFAULT '',
 expires TEXT NOT NULL,
 confirmed_at TEXT,
 device_token TEXT,
 used_at TEXT,
 created_at TEXT NOT NULL
);
CREATE TABLE lan_devices (
 id TEXT PRIMARY KEY,
 owner TEXT NOT NULL REFERENCES users ON DELETE CASCADE,
 kind TEXT NOT NULL CHECK(kind IN ('student','parent')),
 label TEXT NOT NULL DEFAULT 'Phone',
 created_at TEXT NOT NULL,
 digest TEXT NOT NULL,
 expires TEXT NOT NULL,
 revoked_at TEXT
);
CREATE INDEX lan_devices_by_owner ON lan_devices(owner);
