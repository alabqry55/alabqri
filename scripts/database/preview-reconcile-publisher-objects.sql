-- ALABQRI isolated restore-test / Preview proposal: publisher object repair.
-- Do not run on Production. The first execution target is the disposable
-- alabqri-preview-restore-test database only, after the runbook preflight passes.
-- Creates missing publisher objects only; does not modify article or audit rows.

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
  PRIMARY KEY (operation_id, article_id),
  FOREIGN KEY (operation_id)
    REFERENCES article_publish_operations(request_id)
);

CREATE TRIGGER IF NOT EXISTS trg_article_publish_update_target_guard
BEFORE INSERT ON article_publish_update_targets
WHEN NOT EXISTS (
  SELECT 1
  FROM article_publish_operations
  WHERE request_id = NEW.operation_id
)
OR NOT EXISTS (
  SELECT 1
  FROM articles
  WHERE id = NEW.article_id
    AND updated_at = NEW.expected_updated_at
)
BEGIN
  SELECT RAISE(ABORT, 'ALABQRI_UPDATE_CONFLICT');
END;
