-- ALABQRI Preview feedback schema repair.
-- Restores the comments table required by functions/api/feedback.js.
-- Existing feedback_meta and feedback_ratings rows are intentionally untouched.
-- No synthetic comments or likes are inserted.
CREATE TABLE IF NOT EXISTS feedback (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL DEFAULT 'زائر',
  text TEXT NOT NULL,
  rating TEXT NOT NULL CHECK (rating IN ('excellent','good','average','suggestion')),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_feedback_created_at ON feedback(created_at DESC);
