-- Guarded rollback for 0010.
-- Restores the exact 0009 section assignment and review marker for article 37.
-- No article content or publication metadata is modified.

PRAGMA foreign_keys = ON;

UPDATE library_article_classification
SET primary_section_id = 'islamic-psychology-development',
    editorial_note = 'taxonomy-map-0009: initial section assignment from legacy category/title; pending editorial verification'
WHERE article_id = 'alabqri-article-37'
  AND primary_section_id = 'knowledge-thought'
  AND content_type_id = 'article'
  AND editorial_status = 'pending_review'
  AND editorial_note = 'taxonomy-review-0010: article 37 moved to knowledge-thought after content review; remains pending editorial approval';
