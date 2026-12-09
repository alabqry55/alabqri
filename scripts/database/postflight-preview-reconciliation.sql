-- ALABQRI reconciliation postflight — READ ONLY.
-- Intended for the isolated restore-test database first.
-- Do not infer execution permission for Preview or Production from this script.

SELECT 'MIGRATION_LEDGER_SCHEMA' AS section, * FROM pragma_table_info('d1_migrations');
SELECT 'MIGRATION_LEDGER_ROWS' AS section, * FROM d1_migrations;

SELECT 'PUBLISHER_OBJECTS' AS section, type, name, tbl_name, sql
FROM sqlite_master
WHERE name IN (
  'article_admin_audit',
  'idx_article_admin_audit_created',
  'article_publish_operations',
  'idx_article_publish_operations_created',
  'article_publish_update_targets',
  'trg_article_publish_update_target_guard'
)
ORDER BY type, name;

-- Must show operation_id -> article_publish_operations.request_id.
SELECT 'UPDATE_TARGET_FOREIGN_KEYS' AS section, *
FROM pragma_foreign_key_list('article_publish_update_targets');

-- Must return no rows: every retained target must reference a real operation.
SELECT 'ORPHAN_OPERATION_TARGETS' AS section, t.operation_id, t.article_id
FROM article_publish_update_targets t
LEFT JOIN article_publish_operations o ON o.request_id = t.operation_id
WHERE o.request_id IS NULL;

-- Inspect trigger SQL; verify it guards both operation existence and article version.
SELECT 'UPDATE_TARGET_GUARD_SQL' AS section, sql
FROM sqlite_master
WHERE type = 'trigger'
  AND name = 'trg_article_publish_update_target_guard';

SELECT 'SECTIONS' AS section, id, name, sort_order, active
FROM library_sections
ORDER BY sort_order, id;

SELECT 'COUNTS' AS section, 'articles' AS table_name, COUNT(*) AS row_count FROM articles
UNION ALL SELECT 'COUNTS', 'classifications', COUNT(*) FROM library_article_classification
UNION ALL SELECT 'COUNTS', 'specialties', COUNT(*) FROM library_specialties
UNION ALL SELECT 'COUNTS', 'content_types', COUNT(*) FROM library_content_types
UNION ALL SELECT 'COUNTS', 'audit', COUNT(*) FROM article_admin_audit;

SELECT 'MISSING_PUBLISHER_OBJECTS' AS section, expected.name
FROM (
  SELECT 'article_publish_operations' AS name
  UNION ALL SELECT 'idx_article_publish_operations_created'
  UNION ALL SELECT 'article_publish_update_targets'
  UNION ALL SELECT 'trg_article_publish_update_target_guard'
) expected
LEFT JOIN sqlite_master actual ON actual.name = expected.name
WHERE actual.name IS NULL;

SELECT 'SECTION_ORDER_ERRORS' AS section, id, name, sort_order
FROM library_sections
WHERE (id = 'quran' AND sort_order <> 1)
   OR (id = 'hadith' AND sort_order <> 2)
   OR (id = 'seerah-history' AND sort_order <> 3)
   OR (id = 'dhikr-balance' AND sort_order <> 4)
   OR (id = 'islamic-psychology-development' AND sort_order <> 5)
   OR (id = 'complementary-health' AND sort_order <> 6)
   OR (id = 'research-studies' AND sort_order <> 7)
   OR (id = 'knowledge-thought' AND sort_order <> 8);

SELECT 'SPECIALTY_SECTION_ERRORS' AS section, s.id, s.name, s.primary_section_id
FROM library_specialties s
LEFT JOIN library_sections sec ON sec.id = s.primary_section_id
WHERE s.primary_section_id IS NULL OR sec.id IS NULL;

SELECT 'CLASSIFICATION_REFERENCE_ERRORS' AS section, c.article_id
FROM library_article_classification c
LEFT JOIN library_sections s ON s.id = c.primary_section_id
LEFT JOIN library_specialties sp ON sp.id = c.primary_specialty_id
LEFT JOIN library_content_types ct ON ct.id = c.content_type_id
WHERE s.id IS NULL
   OR (c.primary_specialty_id IS NOT NULL AND sp.id IS NULL)
   OR ct.id IS NULL;

PRAGMA foreign_key_check;
