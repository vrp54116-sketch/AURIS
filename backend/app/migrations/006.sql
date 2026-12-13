ALTER TABLE events ADD COLUMN category TEXT CHECK(category IN ('safe','insult','exclusion','harassment','threat','distress','uncertain'));
ALTER TABLE events ADD COLUMN outcome TEXT CHECK(outcome IN ('draft_flagged','suggestion_accepted','suggestion_dismissed','confirmed_sent','unknown'));
UPDATE events SET outcome=CASE result WHEN 'accepted' THEN 'suggestion_accepted' WHEN 'dismissed' THEN 'suggestion_dismissed' WHEN 'unknown' THEN 'unknown' ELSE NULL END WHERE kind='activity';
ALTER TABLE links ADD COLUMN share_outcomes INTEGER NOT NULL DEFAULT 0;
ALTER TABLE links ADD COLUMN share_platform INTEGER NOT NULL DEFAULT 0;
ALTER TABLE links ADD COLUMN share_direction INTEGER NOT NULL DEFAULT 0;
ALTER TABLE links ADD COLUMN share_safety INTEGER NOT NULL DEFAULT 0;
ALTER TABLE bridges ADD COLUMN event_seq INTEGER NOT NULL DEFAULT 0;
CREATE TABLE help_requests (
 id TEXT PRIMARY KEY,
 student TEXT NOT NULL REFERENCES users ON DELETE CASCADE,
 link TEXT NOT NULL REFERENCES links ON DELETE CASCADE,
 text TEXT NOT NULL,
 created_at TEXT NOT NULL,
 status TEXT NOT NULL DEFAULT 'open' CHECK(status IN ('open','withdrawn'))
);
CREATE INDEX help_by_student ON help_requests(student, created_at);
