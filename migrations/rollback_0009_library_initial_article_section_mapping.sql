-- Guarded rollback for 0009_library_initial_article_section_mapping.sql.
-- Deletes only the exact rows inserted by migration 0009 (marker + known IDs).
-- Does not alter existing classification records or article content.

PRAGMA foreign_keys = ON;

DELETE FROM library_article_classification
WHERE editorial_note = 'taxonomy-map-0009: initial section assignment from legacy category/title; pending editorial verification'
  AND article_id IN (
    'alabqri-article-25','alabqri-article-26','alabqri-article-27','alabqri-article-28',
    'alabqri-article-29','alabqri-article-30','alabqri-article-31',
    'alabqri-article-32','alabqri-article-33','alabqri-article-34',
    'alabqri-article-35','alabqri-article-36','alabqri-article-37','alabqri-article-38',
    'alabqri-article-39',
    'alabqri-article-40','alabqri-article-41','alabqri-article-42','alabqri-article-43','alabqri-article-44',
    'alabqri-article-45','alabqri-article-46','alabqri-article-47',
    'alabqri-article-48','alabqri-article-49','alabqri-article-50'
  );
