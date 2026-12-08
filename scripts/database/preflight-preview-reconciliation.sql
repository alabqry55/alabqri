-- ALABQRI Preview reconciliation preflight — READ ONLY
-- Target: alabqri-db-preview-test only.
-- Run with: npx wrangler d1 execute alabqri-db-preview-test --remote --config wrangler.d1-preview.jsonc --file=scripts/database/preflight-preview-reconciliation.sql
-- No DDL/DML. Do not use migrations apply as part of this preflight.

SELECT 'EXPECTED_DATABASE' AS section, 'alabqri-db-preview-test' AS database_name;

-- Inspect the migration ledger schema first; avoid assuming Wrangler-version-specific column names.
PRAGMA table_info(d1_migrations);
SELECT 'MIGRATION_LEDGER_ROWS' AS section, * FROM d1_migrations;

-- Exact presence of the unified publisher objects.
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

PRAGMA table_info(article_admin_audit);
PRAGMA table_info(article_publish_operations);
PRAGMA table_info(article_publish_update_targets);

-- Required article columns and current section schema/indexes.
PRAGMA table_info(articles);
PRAGMA table_info(library_sections);
PRAGMA table_info(library_article_classification);
SELECT 'SECTION_INDEXES' AS section, name, sql
FROM sqlite_master
WHERE type = 'index' AND tbl_name = 'library_sections'
ORDER BY name;

-- Confirm no unrelated rows occupy the deterministic staging range used by 0007.
SELECT 'STAGING_RANGE_COLLISIONS' AS section, id, name, sort_order
FROM library_sections
WHERE sort_order BETWEEN -1000008 AND -1000001
ORDER BY sort_order, id;

-- Current eight-section catalog; missing seerah-history is expected in the last known state.
SELECT 'SECTIONS' AS section, id, name, sort_order, active
FROM library_sections
ORDER BY sort_order, id;

-- Preserve the full live content-type catalog; do not replace it with old seed values.
SELECT 'CONTENT_TYPES' AS section, id, name, sort_order, active
FROM library_content_types
ORDER BY sort_order, id;

-- Exact 0004 target fingerprint: inspect, do not modify.
SELECT '0004_TARGET_ROWS' AS section, article_id, primary_section_id,
       primary_specialty_id, content_type_id, editorial_status, updated_at
FROM library_article_classification
WHERE article_id IN ('article-mw21bjes-dly783','article-mw211mhx-yg6u9s')
ORDER BY article_id;

-- Detect specialty/section mismatches without changing nullable specialty assignments.
SELECT 'CLASSIFICATION_HIERARCHY_MISMATCH' AS section,
       c.article_id, c.primary_section_id, c.primary_specialty_id,
       s.primary_section_id AS specialty_owner_section
FROM library_article_classification c
JOIN library_specialties s ON s.id = c.primary_specialty_id
WHERE c.primary_specialty_id IS NOT NULL
  AND c.primary_section_id <> s.primary_section_id
ORDER BY c.article_id;

-- Inspect the article text metadata before any editorial reclassification decision.
SELECT 'SEERAH_CANDIDATE_ARTICLE' AS section, id, title, category, excerpt, updated_at
FROM articles
WHERE id = 'article-mvqim3r7-5675m0';

-- Counts and referential integrity.
SELECT 'COUNTS' AS section, 'articles' AS table_name, COUNT(*) AS row_count FROM articles;
SELECT 'COUNTS' AS section, 'audit' AS table_name, COUNT(*) AS row_count FROM article_admin_audit;
SELECT 'COUNTS' AS section, 'sections' AS table_name, COUNT(*) AS row_count FROM library_sections;
SELECT 'COUNTS' AS section, 'specialties' AS table_name, COUNT(*) AS row_count FROM library_specialties;
SELECT 'COUNTS' AS section, 'content_types' AS table_name, COUNT(*) AS row_count FROM library_content_types;
SELECT 'COUNTS' AS section, 'classifications' AS table_name, COUNT(*) AS row_count FROM library_article_classification;
PRAGMA foreign_key_check;
