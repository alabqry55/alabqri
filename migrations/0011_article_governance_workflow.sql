-- ALABQRI article governance workflow.
-- Additive and Preview-first. Never apply to Production without a separate approval.
-- Keeps the approved ten-section taxonomy and existing classification rows unchanged.
PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS article_workflow (
  article_id TEXT PRIMARY KEY,
  state TEXT NOT NULL DEFAULT 'pending_editorial_review'
    CHECK (state IN (
      'draft',
      'pending_editorial_review',
      'needs_editorial_revision',
      'pending_scientific_review',
      'needs_scientific_revision',
      'approved',
      'published',
      'withdrawn'
    )),
  requires_scientific_review INTEGER NOT NULL DEFAULT 0
    CHECK (requires_scientific_review IN (0,1)),
  editorial_reviewer TEXT,
  scientific_reviewer TEXT,
  approver TEXT,
  published_by TEXT,
  published_at TEXT,
  scheduled_at TEXT,
  note TEXT NOT NULL DEFAULT '',
  version INTEGER NOT NULL DEFAULT 1 CHECK (version > 0),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (article_id) REFERENCES articles(id) ON DELETE RESTRICT
);

CREATE TABLE IF NOT EXISTS article_workflow_events (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  article_id TEXT NOT NULL,
  actor TEXT NOT NULL,
  action TEXT NOT NULL,
  from_state TEXT,
  to_state TEXT,
  note TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (article_id) REFERENCES articles(id) ON DELETE RESTRICT
);

CREATE INDEX IF NOT EXISTS idx_article_workflow_state
  ON article_workflow(state, updated_at DESC);
CREATE INDEX IF NOT EXISTS idx_article_workflow_events_article
  ON article_workflow_events(article_id, created_at DESC);

-- Existing articles requiring editorial review enter the editorial queue.
-- Scientific-review items retain their distinct queue and mandatory-review flag.
-- Approved classifications retain their approved workflow state.
INSERT OR IGNORE INTO article_workflow(article_id, state, requires_scientific_review, note)
SELECT c.article_id, 'pending_editorial_review', 0,
       'workflow-0011: imported existing classification; awaiting editorial review'
FROM library_article_classification c
JOIN articles a ON a.id = c.article_id
WHERE c.editorial_status IN ('pending_review','needs_editorial_review');

INSERT OR IGNORE INTO article_workflow(article_id, state, requires_scientific_review, note)
SELECT c.article_id, 'pending_scientific_review', 1,
       'workflow-0011: imported existing classification; scientific review required'
FROM library_article_classification c
JOIN articles a ON a.id = c.article_id
WHERE c.editorial_status = 'needs_scientific_review';

INSERT OR IGNORE INTO article_workflow(article_id, state, requires_scientific_review, note)
SELECT c.article_id, 'approved', 0,
       'workflow-0011: preserved previously approved classification state'
FROM library_article_classification c
JOIN articles a ON a.id = c.article_id
WHERE c.editorial_status = 'approved';

-- Unclassified legacy articles remain private drafts until an editor assigns a
-- valid section and content type. This includes technical/test records.
INSERT OR IGNORE INTO article_workflow(article_id, state, requires_scientific_review, note)
SELECT a.id, 'draft', 0,
       'workflow-0011: no classification exists; hidden from public library pending owner classification'
FROM articles a
LEFT JOIN library_article_classification c ON c.article_id = a.id
WHERE c.article_id IS NULL;
