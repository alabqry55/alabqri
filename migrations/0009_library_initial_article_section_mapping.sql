-- ALABQRI initial legacy-category classification for article records 25–50.
-- Preview-first; requires 0008 ten-section extension to have been applied.
-- Inserts classification rows only for the 26 known content records.
-- Does not alter article title/body/category/date/publication metadata.
-- Every inserted row remains pending_review pending editorial verification.
-- The integration-test record is intentionally excluded.
-- Preflight: confirm all IDs below exist and are currently unclassified.

PRAGMA foreign_keys = ON;

INSERT INTO library_article_classification
  (article_id, primary_section_id, primary_specialty_id, content_type_id,
   editorial_status, editorial_note)
SELECT
  a.id,
  CASE
    WHEN a.id IN ('alabqri-article-25','alabqri-article-26','alabqri-article-27','alabqri-article-28') THEN 'quran'
    WHEN a.id IN ('alabqri-article-29','alabqri-article-30','alabqri-article-31') THEN 'hadith'
    WHEN a.id IN ('alabqri-article-32','alabqri-article-33','alabqri-article-34') THEN 'dhikr-balance'
    WHEN a.id IN ('alabqri-article-35','alabqri-article-36','alabqri-article-37','alabqri-article-38') THEN 'islamic-psychology-development'
    WHEN a.id = 'alabqri-article-39' THEN 'family-education'
    WHEN a.id IN ('alabqri-article-40','alabqri-article-41','alabqri-article-42','alabqri-article-43','alabqri-article-44') THEN 'complementary-health'
    WHEN a.id IN ('alabqri-article-45','alabqri-article-46','alabqri-article-47') THEN 'research-studies'
    WHEN a.id IN ('alabqri-article-48','alabqri-article-49','alabqri-article-50') THEN 'knowledge-thought'
  END,
  NULL,
  'article',
  'pending_review',
  'taxonomy-map-0009: initial section assignment from legacy category/title; pending editorial verification'
FROM articles a
WHERE a.id IN (
  'alabqri-article-25','alabqri-article-26','alabqri-article-27','alabqri-article-28',
  'alabqri-article-29','alabqri-article-30','alabqri-article-31',
  'alabqri-article-32','alabqri-article-33','alabqri-article-34',
  'alabqri-article-35','alabqri-article-36','alabqri-article-37','alabqri-article-38',
  'alabqri-article-39',
  'alabqri-article-40','alabqri-article-41','alabqri-article-42','alabqri-article-43','alabqri-article-44',
  'alabqri-article-45','alabqri-article-46','alabqri-article-47',
  'alabqri-article-48','alabqri-article-49','alabqri-article-50'
)
AND NOT EXISTS (
  SELECT 1 FROM library_article_classification c WHERE c.article_id = a.id
)
ON CONFLICT(article_id) DO NOTHING;
