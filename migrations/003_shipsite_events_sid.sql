-- 002 used CREATE TABLE IF NOT EXISTS, which silently skips when an earlier
-- setup already made shipsite_events without the sid column — the events
-- INSERT then fails (503 storage_unavailable). Add the column explicitly.
ALTER TABLE shipsite_events ADD COLUMN sid TEXT;
