-- ALABQRI D1 PREVIEW AUDIT — READ ONLY
-- Target only: alabqri-db-preview-test
-- Every statement below is SELECT or PRAGMA. No INSERT/UPDATE/DELETE/DDL.
-- Each count is a standalone SELECT; no compound SELECT is used.
-- Run with wrangler.d1-preview.jsonc and inspect every result set.

SELECT 'DATABASE_AUDIT_MARKER' AS section, 'alabqri-db-preview-test' AS expected_database;

SELECT 'TABLES_AND_TRIGGERS' AS section, type, name, tbl_name, sql
FROM sqlite_master
WHERE type IN ('table','index','trigger')
  AND (
    name LIKE 'library_%'
    OR name LIKE 'article_%'
    OR name = 'd1_migrations'
    OR name LIKE 'idx_library_%'
    OR name LIKE 'trg_library_%'
    OR name LIKE 'trg_article_%'
  )
ORDER BY type, name;

SELECT 'MIGRATION_HISTORY' AS section, id, name, applied_at
FROM d1_migrations
ORDER BY id;

PRAGMA table_info(articles);
PRAGMA table_info(library_sections);
PRAGMA table_info(library_specialties);
PRAGMA table_info(library_content_types);
PRAGMA table_info(library_article_classification);
PRAGMA table_info(article_admin_audit);
PRAGMA table_info(article_publish_operations);
PRAGMA table_info(article_publish_update_targets);

SELECT 'ROW_COUNT' AS section, 'articles' AS table_name, COUNT(*) AS row_count FROM articles;
SELECT 'ROW_COUNT' AS section, 'article_admin_audit' AS table_name, COUNT(*) AS row_count FROM article_admin_audit;
SELECT 'ROW_COUNT' AS section, 'library_sections' AS table_name, COUNT(*) AS row_count FROM library_sections;
SELECT 'ROW_COUNT' AS section, 'library_specialties' AS table_name, COUNT(*) AS row_count FROM library_specialties;
SELECT 'ROW_COUNT' AS section, 'library_content_types' AS table_name, COUNT(*) AS row_count FROM library_content_types;
SELECT 'ROW_COUNT' AS section, 'library_article_classification' AS table_name, COUNT(*) AS row_count FROM library_article_classification;

SELECT 'SECTIONS' AS section, id, name, sort_order, active
FROM library_sections
ORDER BY sort_order, id;

SELECT 'SPECIALTIES' AS section, id, name, sort_order, active, primary_section_id
FROM library_specialties
ORDER BY sort_order, id;

SELECT 'CONTENT_TYPES' AS section, id, name, sort_order, active
FROM library_content_types
ORDER BY sort_order, id;

SELECT 'CLASSIFICATIONS' AS section, article_id, primary_section_id, primary_specialty_id,
       content_type_id, editorial_status, editorial_note, created_at, updated_at
FROM library_article_classification
ORDER BY article_id;

SELECT 'MIGRATION_0004_FINGERPRINT' AS section, article_id, primary_section_id,
       primary_specialty_id, content_type_id
FROM library_article_classification
WHERE article_id IN ('article-mw21bjes-dly783','article-mw211mhx-yg6u9s')
ORDER BY article_id;

PRAGMA foreign_key_check;
