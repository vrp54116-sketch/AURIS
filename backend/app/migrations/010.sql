ALTER TABLE users ADD COLUMN reader_font_size INTEGER NOT NULL DEFAULT 18;
CREATE TABLE stories_v2 (
 id TEXT PRIMARY KEY,
 student TEXT NOT NULL REFERENCES users ON DELETE CASCADE,
 title TEXT NOT NULL,
 theme TEXT NOT NULL CHECK(theme IN (
  'managing frustration',
  'friendship and trust',
  'handling disagreements',
  'understanding different perspectives',
  'social exclusion',
  'digital responsibility',
  'respectful communication',
  'online peer pressure',
  'respectful disagreement',
  'empathy',
  'healthy boundaries',
  'handling teasing',
  'asking for help',
  'checking before forwarding',
  'joining a group',
  'speaking up kindly',
  'making amends',
  'including others'
 )),
 language TEXT NOT NULL DEFAULT 'en' CHECK(language IN ('en','hi')),
 introduction TEXT NOT NULL,
 scenes TEXT NOT NULL,
 reflection TEXT NOT NULL,
 next_step TEXT NOT NULL,
 chapter INTEGER NOT NULL DEFAULT 0,
 choices TEXT NOT NULL DEFAULT '[]',
 completed INTEGER NOT NULL DEFAULT 0,
 approved_at TEXT NOT NULL,
 updated_at TEXT NOT NULL,
 story_data TEXT,
 active_path TEXT NOT NULL DEFAULT '[]',
 reading_pct INTEGER NOT NULL DEFAULT 0
);
INSERT INTO stories_v2(id,student,title,theme,language,introduction,scenes,reflection,next_step,chapter,choices,completed,approved_at,updated_at)
 SELECT id,student,title,theme,language,introduction,scenes,reflection,next_step,chapter,choices,completed,approved_at,updated_at FROM stories;
DROP TABLE stories;
ALTER TABLE stories_v2 RENAME TO stories;
CREATE INDEX stories_by_student ON stories(student, approved_at DESC);
