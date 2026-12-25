-- ALABQRI visitor counter cutover.
-- Preserve the 4,655 verified Production browser identities before counting new ones.
-- The verified 2026-12-19 Production backup and isolated restore have identical
-- SHA-256 hashes and exact visitor_sessions ID sets (4,655 valid unique IDs).
-- The opening balance is carried forward exactly once and is never added to
-- legacy visitors.total or reconstructed from Preview sessions.
CREATE TABLE IF NOT EXISTS visitor_counter_state (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  opening_total INTEGER NOT NULL CHECK (opening_total = 4655),
  new_unique_browsers INTEGER NOT NULL DEFAULT 0 CHECK (new_unique_browsers >= 0),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
INSERT OR IGNORE INTO visitor_counter_state (id, opening_total, new_unique_browsers)
VALUES (1, 4655, 0);

CREATE TABLE IF NOT EXISTS visitor_browser_registry (
  browser_id TEXT PRIMARY KEY,
  first_seen TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  last_seen TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS visitor_daily_unique (
  browser_id TEXT NOT NULL,
  visit_date TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (browser_id, visit_date)
);

CREATE TABLE IF NOT EXISTS visitor_pageviews (
  request_id TEXT PRIMARY KEY,
  visit_date TEXT NOT NULL,
  path TEXT NOT NULL,
  is_bot INTEGER NOT NULL CHECK (is_bot IN (0,1)),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_visitor_pageviews_date ON visitor_pageviews(visit_date);
CREATE INDEX IF NOT EXISTS idx_visitor_pageviews_bot_date ON visitor_pageviews(is_bot, visit_date);

-- Existing verified Production browser IDs must not be counted again after cutover.
-- This source is the existing Production visitor_sessions table, not Preview.
INSERT OR IGNORE INTO visitor_browser_registry (browser_id, first_seen, last_seen)
SELECT session_id, first_seen, last_seen
FROM visitor_sessions
WHERE session_id IS NOT NULL AND session_id <> '';

-- Preserve available last-visit identities in the daily-unique ledger.
INSERT OR IGNORE INTO visitor_daily_unique (browser_id, visit_date)
SELECT session_id, last_visit_date
FROM visitor_sessions
WHERE session_id IS NOT NULL AND session_id <> ''
  AND last_visit_date IS NOT NULL AND last_visit_date <> '';

CREATE TRIGGER IF NOT EXISTS visitor_browser_registry_count_insert
AFTER INSERT ON visitor_browser_registry
BEGIN
  UPDATE visitor_counter_state
  SET new_unique_browsers = new_unique_browsers + 1
  WHERE id = 1;
END;
