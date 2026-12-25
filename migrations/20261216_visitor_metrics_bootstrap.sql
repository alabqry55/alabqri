-- ALABQRI visitor metrics bootstrap.
-- Apply ONLY to an isolated Preview/Integration D1 after backup and review.
-- The initial total is the number of retained browser IDs currently present;
-- it is a measurable lower bound, NOT a verified all-time human visitor count.
-- Do not substitute the legacy 2481 seed without independent provenance.
CREATE TABLE IF NOT EXISTS visitors (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  total INTEGER NOT NULL DEFAULT 0,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

INSERT OR IGNORE INTO visitors (id, total, updated_at)
SELECT 1, COUNT(*), CURRENT_TIMESTAMP
FROM visitor_sessions;
