-- ALABQRI editorial correction for article 37.
-- Preview-first. Reclassifies only the subject section; preserves content,
-- legacy category, specialty, content type, publication fields and review state.
-- Expected precondition: migration 0009 marker and original section are present.
-- A zero-row UPDATE is a safe no-op; verify the exact target row before proceeding.

PRAGMA foreign_keys = ON;

UPDATE library_article_classification
SET primary_section_id = 'knowledge-thought',
    editorial_note = 'taxonomy-review-0010: article 37 moved to knowledge-thought after content review; remains pending editorial approval'
WHERE article_id = 'alabqri-article-37'
  AND primary_section_id = 'islamic-psychology-development'
  AND content_type_id = 'article'
  AND editorial_status = 'pending_review'
  AND editorial_note = 'taxonomy-map-0009: initial section assignment from legacy category/title; pending editorial verification';
