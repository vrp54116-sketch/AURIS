ALTER TABLE links ADD COLUMN share_lessons INTEGER NOT NULL DEFAULT 0;
CREATE TABLE stories (
 id TEXT PRIMARY KEY,
 student TEXT NOT NULL REFERENCES users ON DELETE CASCADE,
 title TEXT NOT NULL,
 theme TEXT NOT NULL CHECK(theme IN ('respectful disagreement','empathy','healthy boundaries','handling teasing','asking for help','checking before forwarding','joining a group','speaking up kindly','making amends','including others')),
 language TEXT NOT NULL DEFAULT 'en' CHECK(language IN ('en','hi')),
 introduction TEXT NOT NULL,
 scenes TEXT NOT NULL,
 reflection TEXT NOT NULL,
 next_step TEXT NOT NULL,
 chapter INTEGER NOT NULL DEFAULT 0,
 choices TEXT NOT NULL DEFAULT '[]',
 completed INTEGER NOT NULL DEFAULT 0,
 approved_at TEXT NOT NULL,
 updated_at TEXT NOT NULL
);
CREATE INDEX stories_by_student ON stories(student, approved_at DESC);
