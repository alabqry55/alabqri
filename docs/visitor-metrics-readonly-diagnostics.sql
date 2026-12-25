-- ALABQRI visitor metrics: read-only diagnostics
-- Run only against an explicitly selected isolated Preview/restore-test D1 database.
-- Every statement below is SELECT or PRAGMA; no writes, DDL, or migrations.

PRAGMA table_info(visitor_sessions);
PRAGMA table_info(visitors);
PRAGMA table_info(visitor_daily);

-- Base counts and time range.
SELECT
  COUNT(*) AS browser_ids_or_sessions,
  COUNT(DISTINCT session_id) AS distinct_ids,
  MIN(first_seen) AS first_seen_utc,
  MAX(last_seen) AS last_seen_utc,
  SUM(CASE WHEN first_seen = last_seen THEN 1 ELSE 0 END) AS first_equals_last_rows,
  SUM(CASE WHEN last_visit_date IS NULL OR TRIM(last_visit_date) = '' THEN 1 ELSE 0 END) AS missing_visit_date_rows
FROM visitor_sessions;

-- Legacy cumulative counter. Compare this with the session table; do not assume equality.
SELECT id, total, updated_at FROM visitors WHERE id = 1;

-- Daily aggregate coverage and total.
SELECT
  COUNT(*) AS daily_rows,
  MIN(visit_date) AS first_daily_date,
  MAX(visit_date) AS last_daily_date,
  SUM(unique_visitors) AS sum_of_daily_browser_ids
FROM visitor_daily;

-- Compare the date-level session table counts with visitor_daily.
WITH session_daily AS (
  SELECT last_visit_date AS visit_date, COUNT(DISTINCT session_id) AS session_ids
  FROM visitor_sessions
  WHERE last_visit_date IS NOT NULL AND TRIM(last_visit_date) <> ''
  GROUP BY last_visit_date
)
SELECT
  COALESCE(s.visit_date, d.visit_date) AS visit_date,
  COALESCE(s.session_ids, 0) AS session_ids_in_sessions,
  COALESCE(d.unique_visitors, 0) AS visitor_daily_count,
  COALESCE(s.session_ids, 0) - COALESCE(d.unique_visitors, 0) AS difference
FROM session_daily s
FULL OUTER JOIN visitor_daily d ON d.visit_date = s.visit_date
ORDER BY visit_date;

-- Identify whether current presence has ever been refreshed after creation.
SELECT
  COUNT(*) AS total_rows,
  SUM(CASE WHEN first_seen = last_seen THEN 1 ELSE 0 END) AS unchanged_timestamps,
  SUM(CASE WHEN first_seen <> last_seen THEN 1 ELSE 0 END) AS refreshed_timestamps
FROM visitor_sessions;

-- Monthly distribution by first observation, not human visitor counts.
SELECT substr(first_seen, 1, 7) AS month_utc, COUNT(*) AS browser_ids_first_seen
FROM visitor_sessions
GROUP BY substr(first_seen, 1, 7)
ORDER BY month_utc;
