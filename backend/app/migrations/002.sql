ALTER TABLE events ADD COLUMN retry_digest TEXT;
CREATE UNIQUE INDEX event_retries ON events(student,retry_digest);
