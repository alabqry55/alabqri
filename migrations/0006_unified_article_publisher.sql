-- ALABQRI unified publisher: audit table, idempotency ledger and optimistic-update guard.
-- Apply only to an explicitly selected Preview database first. Never run automatically from an API request.
-- The articles table must already contain scheduled_at, tags_json, seo_title, seo_description,
-- seo_keywords, canonical_url and og_image. Check PRAGMA table_info(articles) before applying.

CREATE TABLE IF NOT EXISTS article_admin_audit (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  actor TEXT NOT NULL,
  action TEXT NOT NULL,
  article_id TEXT,
  details TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_article_admin_audit_created
  ON article_admin_audit(created_at DESC);

CREATE TABLE IF NOT EXISTS article_publish_operations (
  request_id TEXT PRIMARY KEY,
  payload_hash TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('committed', 'verified')),
  response_json TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  verified_at TEXT
);

CREATE INDEX IF NOT EXISTS idx_article_publish_operations_created
  ON article_publish_operations(created_at DESC);

CREATE TABLE IF NOT EXISTS article_publish_update_targets (
  operation_id TEXT NOT NULL,
  article_id TEXT NOT NULL,
  expected_updated_at TEXT NOT NULL,
  PRIMARY KEY (operation_id, article_id)
);

CREATE TRIGGER IF NOT EXISTS trg_article_publish_update_target_guard
BEFORE INSERT ON article_publish_update_targets
WHEN NOT EXISTS (
  SELECT 1
  FROM articles
  WHERE id = NEW.article_id
    AND updated_at = NEW.expected_updated_at
)
BEGIN
  SELECT RAISE(ABORT, 'ALABQRI_UPDATE_CONFLICT');
END;
