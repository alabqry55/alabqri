-- ALABQRI Migration 0012
-- Correct the isolated test counter opening balance from 4655 to 4677.
-- Preserve all post-cutover pageviews and their accumulated count.
-- Apply to the isolated test database only after identity verification.

-- Fail closed unless the expected source state and trigger exist.
CREATE TABLE visitor_counter_0012_guard (
  ok INTEGER NOT NULL CHECK (ok = 1)
);

INSERT INTO visitor_counter_0012_guard (ok)
SELECT CASE
  WHEN
    (SELECT COUNT(*) FROM visitor_counter_state) = 1
    AND EXISTS (
      SELECT 1 FROM visitor_counter_state
      WHERE id = 1
        AND opening_total = 4655
        AND new_pageviews >= 0
    )
    AND EXISTS (
      SELECT 1 FROM sqlite_master
      WHERE type = 'trigger'
        AND name = 'visitor_pageviews_count_insert'
    )
    AND EXISTS (
      SELECT 1 FROM sqlite_master
      WHERE type = 'table'
        AND name = 'visitor_pageviews'
    )
  THEN 1
  ELSE 0
END;

-- Remove the dependent trigger while rebuilding the state table.
DROP TRIGGER visitor_pageviews_count_insert;

CREATE TABLE visitor_counter_state_new (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  opening_total INTEGER NOT NULL CHECK (opening_total = 4677),
  new_pageviews INTEGER NOT NULL DEFAULT 0 CHECK (new_pageviews >= 0),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

INSERT INTO visitor_counter_state_new
  (id, opening_total, new_pageviews, created_at)
SELECT
  id, 4677, new_pageviews, created_at
FROM visitor_counter_state
WHERE id = 1 AND opening_total = 4655;

-- Refuse to continue unless exactly one state row was preserved.
INSERT INTO visitor_counter_0012_guard (ok)
SELECT CASE
  WHEN (SELECT COUNT(*) FROM visitor_counter_state_new) = 1
  THEN 1
  ELSE 0
END;

DROP TABLE visitor_counter_state;

ALTER TABLE visitor_counter_state_new
RENAME TO visitor_counter_state;

-- Restore the original pageview counter trigger.
CREATE TRIGGER visitor_pageviews_count_insert
AFTER INSERT ON visitor_pageviews
BEGIN
  UPDATE visitor_counter_state
  SET new_pageviews = new_pageviews + 1
  WHERE id = 1;
END;

DROP TABLE visitor_counter_0012_guard;
