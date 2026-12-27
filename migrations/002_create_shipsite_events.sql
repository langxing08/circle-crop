-- Anonymous, aggregate usage events (backend contract: POST /api/_site/events).
-- Aggregate measurement mode: no sid, no attempt_id and no checkout
-- reference is ever stored — each row is an anonymous count of one event.
CREATE TABLE IF NOT EXISTS shipsite_events (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  path TEXT,
  props TEXT,
  occurred_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_shipsite_events_occurred_at
  ON shipsite_events (occurred_at);
