-- Read-only verification for migration 0011_article_governance_workflow.sql.
-- Run only after applying 0011 on the isolated Preview database, after 0002-0010.
-- These checks do not alter article content, the approved ten-section taxonomy,
-- existing classification rows, or publication metadata.

SELECT 'workflow_table' AS check_name,
       CASE WHEN COUNT(*)=1 THEN 'ok' ELSE 'missing' END AS result
FROM sqlite_master
WHERE type='table' AND name='article_workflow';

SELECT 'workflow_event_table' AS check_name,
       CASE WHEN COUNT(*)=1 THEN 'ok' ELSE 'missing' END AS result
FROM sqlite_master
WHERE type='table' AND name='article_workflow_events';

SELECT 'articles_without_workflow' AS check_name, COUNT(*) AS violations
FROM articles a
LEFT JOIN article_workflow w ON w.article_id=a.id
WHERE w.article_id IS NULL;

SELECT 'workflow_without_article' AS check_name, COUNT(*) AS violations
FROM article_workflow w
LEFT JOIN articles a ON a.id=w.article_id
WHERE a.id IS NULL;

SELECT 'classified_articles_without_workflow' AS check_name, COUNT(*) AS violations
FROM library_article_classification c
LEFT JOIN article_workflow w ON w.article_id=c.article_id
WHERE w.article_id IS NULL;

SELECT 'unclassified_articles_not_draft' AS check_name, COUNT(*) AS violations
FROM articles a
LEFT JOIN library_article_classification c ON c.article_id=a.id
JOIN article_workflow w ON w.article_id=a.id
WHERE c.article_id IS NULL AND w.state <> 'draft';

SELECT 'approved_classification_state_mismatch' AS check_name, COUNT(*) AS violations
FROM library_article_classification c
JOIN article_workflow w ON w.article_id=c.article_id
WHERE c.editorial_status='approved' AND w.state <> 'approved';

SELECT 'approved_workflow_classification_mismatch' AS check_name, COUNT(*) AS violations
FROM article_workflow w
LEFT JOIN library_article_classification c ON c.article_id=w.article_id
WHERE w.state='approved'
  AND (c.article_id IS NULL OR c.editorial_status <> 'approved');

SELECT 'scientific_review_mapping_mismatch' AS check_name, COUNT(*) AS violations
FROM library_article_classification c
JOIN article_workflow w ON w.article_id=c.article_id
WHERE c.editorial_status='needs_scientific_review'
  AND (w.state <> 'pending_scientific_review' OR w.requires_scientific_review <> 1);

SELECT 'editorial_review_mapping_mismatch' AS check_name, COUNT(*) AS violations
FROM library_article_classification c
JOIN article_workflow w ON w.article_id=c.article_id
WHERE c.editorial_status IN ('pending_review','needs_editorial_review')
  AND (w.state <> 'pending_editorial_review' OR w.requires_scientific_review <> 0);

SELECT 'active_section_count' AS check_name,
       COUNT(*) AS actual,
       10 AS expected,
       CASE WHEN COUNT(*)=10 THEN 'ok' ELSE 'mismatch' END AS result
FROM library_sections
WHERE active=1;

SELECT 'classification_rows' AS check_name, COUNT(*) AS total
FROM library_article_classification;

SELECT 'workflow_rows' AS check_name, COUNT(*) AS total
FROM article_workflow;

SELECT 'workflow_event_rows' AS check_name, COUNT(*) AS total
FROM article_workflow_events;

PRAGMA foreign_key_check;
PRAGMA quick_check;
