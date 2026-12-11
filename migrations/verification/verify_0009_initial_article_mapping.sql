-- Read-only postflight for the initial 26-article section mapping.
SELECT primary_section_id, editorial_status, COUNT(*) AS article_count
FROM library_article_classification
GROUP BY primary_section_id, editorial_status
ORDER BY primary_section_id, editorial_status;

SELECT a.id, a.title, a.category
FROM articles a
LEFT JOIN library_article_classification c ON c.article_id = a.id
WHERE c.article_id IS NULL
ORDER BY a.id;

SELECT COUNT(*) AS article_count FROM articles;
SELECT COUNT(*) AS classified_article_count FROM library_article_classification;
PRAGMA foreign_key_check;
