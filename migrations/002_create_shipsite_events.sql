-- The visitor events record (owner ask O1: 接访客统计). The site's measurement kit
-- POSTs {name, path, props, sid} to /api/_site/events and the Worker inserts a row here.
CREATE TABLE IF NOT EXISTS shipsite_events (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  path TEXT,
  props TEXT,
  sid TEXT,
  occurred_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS shipsite_events_occurred_idx ON shipsite_events (occurred_at);
