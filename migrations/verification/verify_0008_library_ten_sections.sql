-- Read-only verification for the ten-section Preview rollout.
-- Run after migration 0008; returns evidence only and performs no writes.

SELECT id, name, sort_order, active
FROM library_sections
ORDER BY sort_order, id;

SELECT
  COUNT(*) AS active_section_count,
  COUNT(DISTINCT sort_order) AS distinct_active_orders,
  MIN(sort_order) AS min_sort_order,
  MAX(sort_order) AS max_sort_order
FROM library_sections
WHERE active = 1;

SELECT id, name, sort_order
FROM library_sections
WHERE id IN ('aqeedah-fiqh', 'family-education')
ORDER BY sort_order;

SELECT
  (SELECT COUNT(*) FROM articles) AS article_count,
  (SELECT COUNT(*) FROM library_article_classification) AS classification_count,
  (SELECT COUNT(*) FROM library_sections WHERE active = 1) AS active_sections;

SELECT a.id, a.title, a.category
FROM articles a
LEFT JOIN library_article_classification c ON c.article_id = a.id
WHERE c.article_id IS NULL
ORDER BY a.id;

PRAGMA foreign_key_check;
