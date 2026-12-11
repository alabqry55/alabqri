-- Read-only verification for the article 37 editorial correction.
SELECT
  a.id,
  a.title,
  a.category AS legacy_category,
  c.primary_section_id,
  s.name AS primary_section_name,
  c.primary_specialty_id,
  c.content_type_id,
  c.editorial_status,
  c.editorial_note
FROM articles a
LEFT JOIN library_article_classification c ON c.article_id = a.id
LEFT JOIN library_sections s ON s.id = c.primary_section_id
WHERE a.id = 'alabqri-article-37';

SELECT
  COUNT(*) AS target_article_count,
  SUM(CASE WHEN c.primary_section_id = 'knowledge-thought' THEN 1 ELSE 0 END) AS correctly_reclassified,
  SUM(CASE WHEN c.editorial_status = 'pending_review' THEN 1 ELSE 0 END) AS still_pending_review
FROM articles a
JOIN library_article_classification c ON c.article_id = a.id
WHERE a.id = 'alabqri-article-37';

PRAGMA foreign_key_check;
