-- ALABQRI books and references library foundation.
-- Preview-first. Apply only after backup and schema preflight; never auto-run on production.
PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS library_book_categories (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL UNIQUE,
  sort_order INTEGER NOT NULL UNIQUE,
  active INTEGER NOT NULL DEFAULT 1 CHECK (active IN (0,1))
);

INSERT OR IGNORE INTO library_book_categories (id,name,sort_order,active) VALUES
 ('quran-sciences','كتب القرآن الكريم وعلومه',1,1),
 ('hadith','كتب الحديث الشريف',2,1),
 ('seerah-history','السيرة والتاريخ الإسلامي',3,1),
 ('islamic-psychology','علم النفس الإسلامي',4,1),
 ('human-development','التنمية البشرية والتدريب',5,1),
 ('complementary-medicine','الطب التكميلي',6,1),
 ('dhikr-balance','الذكر والاتزان الإيماني',7,1),
 ('research-studies','الأبحاث والدراسات',8,1),
 ('knowledge-culture','الفكر والمعرفة والثقافة',9,1),
 ('academic-references','الرسائل والمراجع الأكاديمية',10,1),
 ('training-materials','الأدلة والحقائب التدريبية',11,1);

CREATE TABLE IF NOT EXISTS library_books (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL CHECK (length(title) BETWEEN 1 AND 240),
  author TEXT NOT NULL DEFAULT '' CHECK (length(author) <= 180),
  publisher TEXT NOT NULL DEFAULT '' CHECK (length(publisher) <= 180),
  description TEXT NOT NULL DEFAULT '' CHECK (length(description) <= 5000),
  category_id TEXT NOT NULL REFERENCES library_book_categories(id),
  publication_year INTEGER CHECK (publication_year IS NULL OR publication_year BETWEEN 1000 AND 2200),
  page_count INTEGER CHECK (page_count IS NULL OR page_count BETWEEN 1 AND 100000),
  language TEXT NOT NULL DEFAULT 'ar' CHECK (length(language) <= 20),
  access_level TEXT NOT NULL DEFAULT 'public' CHECK (access_level IN ('public','member','private')),
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','published','archived')),
  rights_status TEXT NOT NULL DEFAULT 'unknown' CHECK (rights_status IN ('authorized','public_domain','permission_pending','unknown')),
  rights_note TEXT NOT NULL DEFAULT '' CHECK (length(rights_note) <= 2000),
  created_by TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_library_books_public
  ON library_books(status,access_level,category_id,updated_at DESC);
CREATE INDEX IF NOT EXISTS idx_library_books_category
  ON library_books(category_id,sort_order_placeholder);

CREATE TABLE IF NOT EXISTS library_book_files (
  id TEXT PRIMARY KEY,
  book_id TEXT NOT NULL REFERENCES library_books(id) ON DELETE CASCADE,
  kind TEXT NOT NULL CHECK (kind IN ('pdf','cover')),
  r2_key TEXT NOT NULL UNIQUE,
  mime_type TEXT NOT NULL,
  size_bytes INTEGER NOT NULL CHECK (size_bytes > 0),
  sha256 TEXT NOT NULL,
  original_filename TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE(book_id,kind)
);
CREATE INDEX IF NOT EXISTS idx_library_book_files_book ON library_book_files(book_id,kind);

CREATE TABLE IF NOT EXISTS library_book_audit (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  actor TEXT NOT NULL,
  action TEXT NOT NULL,
  book_id TEXT NOT NULL,
  details TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_library_book_audit_book ON library_book_audit(book_id,created_at DESC);
