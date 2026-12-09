-- منصة العبقري — D1 schema
-- قاعدة D1: alabqri-db

CREATE TABLE IF NOT EXISTS visitors (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  total INTEGER NOT NULL DEFAULT 0,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
INSERT OR IGNORE INTO visitors (id,total) VALUES (1,2481);

CREATE TABLE IF NOT EXISTS visitor_sessions (
  session_id TEXT PRIMARY KEY,
  first_seen TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  last_seen TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  last_visit_date TEXT
);

CREATE TABLE IF NOT EXISTS visitor_daily (
  visit_date TEXT PRIMARY KEY,
  unique_visitors INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS feedback (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL DEFAULT 'زائر',
  text TEXT NOT NULL,
  rating TEXT NOT NULL CHECK (rating IN ('excellent','good','average','suggestion')),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_feedback_created_at ON feedback(created_at DESC);

CREATE TABLE IF NOT EXISTS feedback_meta (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  likes INTEGER NOT NULL DEFAULT 370
);
INSERT OR IGNORE INTO feedback_meta (id,likes) VALUES (1,370);

CREATE TABLE IF NOT EXISTS feedback_ratings (
  rating TEXT PRIMARY KEY CHECK (rating IN ('excellent','good','average','suggestion')),
  count INTEGER NOT NULL DEFAULT 0
);
INSERT OR IGNORE INTO feedback_ratings (rating,count) VALUES
  ('excellent',245),('good',63),('average',27),('suggestion',15);

-- المشتركين الفعليين بالمنصة — منفصلون عن عداد الزوار والتفاعل
CREATE TABLE IF NOT EXISTS subscribers (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  email TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL DEFAULT '',
  active INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_subscribers_active ON subscribers(active);

-- مكتبة المقالات والأبحاث — محتوى دائم مشترك بين الأجهزة
CREATE TABLE IF NOT EXISTS articles (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  category TEXT NOT NULL,
  date TEXT NOT NULL,
  excerpt TEXT NOT NULL DEFAULT '',
  content TEXT NOT NULL,
  scheduled_at TEXT,
  tags_json TEXT NOT NULL DEFAULT '[]',
  seo_title TEXT,
  seo_description TEXT,
  seo_keywords TEXT,
  canonical_url TEXT,
  og_image TEXT,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_articles_updated_at ON articles(updated_at DESC);

CREATE TABLE IF NOT EXISTS article_admin_audit (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  actor TEXT NOT NULL,
  action TEXT NOT NULL,
  article_id TEXT,
  details TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_article_admin_audit_created ON article_admin_audit(created_at DESC);

CREATE TABLE IF NOT EXISTS article_publish_operations (
  request_id TEXT PRIMARY KEY,
  payload_hash TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('committed', 'verified')),
  response_json TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  verified_at TEXT
);
CREATE INDEX IF NOT EXISTS idx_article_publish_operations_created ON article_publish_operations(created_at DESC);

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
  SELECT 1 FROM article_publish_operations
  WHERE request_id = NEW.operation_id
)
OR NOT EXISTS (
  SELECT 1 FROM articles
  WHERE id = NEW.article_id AND updated_at = NEW.expected_updated_at
)
BEGIN
  SELECT RAISE(ABORT, 'ALABQRI_UPDATE_CONFLICT');
END;
