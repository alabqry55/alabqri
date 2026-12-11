-- ALABQRI ten-section taxonomy extension.
-- Preview-first. Apply only after a fresh backup and schema/data preflight.
-- Preserves all existing section IDs and article/category/classification rows.
-- Does not insert, update, or delete articles or classification records.
-- Requires the approved eight-section alignment (migration 0007) to have run.
-- Preflight must confirm the two new IDs/names are not used by unrelated rows
-- and that temporary sort values below are unused.

PRAGMA foreign_keys = ON;

-- Stage the known section rows to avoid UNIQUE(sort_order) collisions while
-- inserting/reordering the two new sections.
UPDATE library_sections
SET sort_order = CASE id
  WHEN 'quran' THEN -100001
  WHEN 'hadith' THEN -100002
  WHEN 'seerah-history' THEN -100003
  WHEN 'aqeedah-fiqh' THEN -100004
  WHEN 'dhikr-balance' THEN -100005
  WHEN 'islamic-psychology-development' THEN -100006
  WHEN 'complementary-health' THEN -100007
  WHEN 'family-education' THEN -100008
  WHEN 'research-studies' THEN -100009
  WHEN 'knowledge-thought' THEN -100010
  ELSE sort_order
END
WHERE id IN (
  'quran', 'hadith', 'seerah-history', 'aqeedah-fiqh',
  'dhikr-balance', 'islamic-psychology-development',
  'complementary-health', 'family-education',
  'research-studies', 'knowledge-thought'
);

INSERT INTO library_sections (id, name, sort_order, active)
VALUES
  ('aqeedah-fiqh', 'العقيدة والفقه والعلوم الشرعية', -100004, 1),
  ('family-education', 'الأسرة والتربية والعلاقات الإنسانية', -100008, 1)
ON CONFLICT(id) DO UPDATE SET
  name = excluded.name,
  sort_order = excluded.sort_order,
  active = 1;

UPDATE library_sections SET name = 'القرآن الكريم وعلومه', sort_order = 1, active = 1 WHERE id = 'quran';
UPDATE library_sections SET name = 'الحديث الشريف وعلومه', sort_order = 2, active = 1 WHERE id = 'hadith';
UPDATE library_sections SET name = 'السيرة والتاريخ الإسلامي', sort_order = 3, active = 1 WHERE id = 'seerah-history';
UPDATE library_sections SET name = 'العقيدة والفقه والعلوم الشرعية', sort_order = 4, active = 1 WHERE id = 'aqeedah-fiqh';
UPDATE library_sections SET name = 'الذكر والإتزان الإيماني', sort_order = 5, active = 1 WHERE id = 'dhikr-balance';
UPDATE library_sections SET name = 'علم النفس الإسلامي والتنمية البشرية', sort_order = 6, active = 1 WHERE id = 'islamic-psychology-development';
UPDATE library_sections SET name = 'الطب التكميلي والتوعية الصحية', sort_order = 7, active = 1 WHERE id = 'complementary-health';
UPDATE library_sections SET name = 'الأسرة والتربية والعلاقات الإنسانية', sort_order = 8, active = 1 WHERE id = 'family-education';
UPDATE library_sections SET name = 'الأبحاث والدراسات', sort_order = 9, active = 1 WHERE id = 'research-studies';
UPDATE library_sections SET name = 'المعرفة والفكر والثقافة', sort_order = 10, active = 1 WHERE id = 'knowledge-thought';
