-- ALABQRI visitor counter cutover.
-- Preserve the verified 4,655 historical opening balance exactly once.
-- From cutover onward, every successful HTML GET pageview is one visit,
-- including repeat opens, bots, crawlers, and automated requests.
CREATE TABLE IF NOT EXISTS visitor_counter_state (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  opening_total INTEGER NOT NULL CHECK (opening_total = 4655),
  new_pageviews INTEGER NOT NULL DEFAULT 0 CHECK (new_pageviews >= 0),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
INSERT OR IGNORE INTO visitor_counter_state (id, opening_total, new_pageviews)
VALUES (1, 4655, 0);

CREATE TABLE IF NOT EXISTS visitor_browser_registry (
  browser_id TEXT PRIMARY KEY,
  first_seen TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  last_seen TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- Supporting analytics only. This table is not used for total or today's visits.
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
CREATE INDEX IF NOT EXISTS idx_visitor_browser_registry_last_seen ON visitor_browser_registry(last_seen);

-- Carry forward historical browser identities for continuity of live-presence
-- identity only. These rows do not increment the opening balance.
INSERT OR IGNORE INTO visitor_browser_registry (browser_id, first_seen, last_seen)
SELECT session_id, first_seen, last_seen
FROM visitor_sessions
WHERE session_id IS NOT NULL AND session_id <> '';

-- Preserve available historical non-bot daily unique identities as analytics.
INSERT OR IGNORE INTO visitor_daily_unique (browser_id, visit_date)
SELECT session_id, last_visit_date
FROM visitor_sessions
WHERE session_id IS NOT NULL AND session_id <> ''
  AND last_visit_date IS NOT NULL AND last_visit_date <> '';

-- Each newly inserted pageview increments the post-cutover visit count once.
-- request_id is unique, so retries of the same edge request cannot double count.
CREATE TRIGGER IF NOT EXISTS visitor_pageviews_count_insert
AFTER INSERT ON visitor_pageviews
BEGIN
  UPDATE visitor_counter_state
  SET new_pageviews = new_pageviews + 1
  WHERE id = 1;
END;
