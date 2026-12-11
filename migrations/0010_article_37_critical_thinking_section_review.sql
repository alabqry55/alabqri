-- Editorial correction for article 37; remains pending review.
PRAGMA foreign_keys = ON;
UPDATE library_article_classification SET primary_section_id='knowledge-thought',
 editorial_note='taxonomy-review-0010: article 37 moved to knowledge-thought after content review; remains pending editorial approval'
WHERE article_id='alabqri-article-37'
 AND primary_section_id='islamic-psychology-development'
 AND content_type_id='article' AND editorial_status='pending_review'
 AND editorial_note='taxonomy-map-0009: initial section assignment from legacy category/title; pending editorial verification';
