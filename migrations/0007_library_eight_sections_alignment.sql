-- ALABQRI intermediate eight-section foundation for the approved ten-section taxonomy.
-- Preview-first: labels/order only; does not rewrite articles, classifications,
-- specialties, content types, or audit history.
-- Preserve existing IDs and legacy article.category values.
-- Apply only after a fresh schema/data preflight and explicit approval.

-- Deterministic staging values avoid sign-flipping on repeated execution.
-- The preflight must confirm these temporary values do not collide with unrelated rows.
UPDATE library_sections
SET sort_order = CASE id
  WHEN 'quran' THEN -1000001
  WHEN 'hadith' THEN -1000002
  WHEN 'dhikr-balance' THEN -1000004
  WHEN 'islamic-psychology-development' THEN -1000005
  WHEN 'complementary-health' THEN -1000006
  WHEN 'research-studies' THEN -1000007
  WHEN 'knowledge-thought' THEN -1000008
  WHEN 'seerah-history' THEN -1000003
  ELSE sort_order
END
WHERE id IN (
  'quran', 'hadith', 'seerah-history', 'dhikr-balance',
  'islamic-psychology-development', 'complementary-health',
  'research-studies', 'knowledge-thought'
);

INSERT INTO library_sections (id, name, sort_order, active)
VALUES ('seerah-history', '📜 السيرة والتاريخ الإسلامي', -1000003, 1)
ON CONFLICT(id) DO UPDATE SET
  name = excluded.name,
  sort_order = excluded.sort_order,
  active = 1;

UPDATE library_sections SET name = '📖 القرآن الكريم وعلومه', sort_order = 1 WHERE id = 'quran';
UPDATE library_sections SET name = '📜 الحديث الشريف وعلومه', sort_order = 2 WHERE id = 'hadith';
UPDATE library_sections SET name = '📜 السيرة والتاريخ الإسلامي', sort_order = 3 WHERE id = 'seerah-history';
UPDATE library_sections SET name = '📿 الذكر والاتزان الإيماني', sort_order = 4 WHERE id = 'dhikr-balance';
UPDATE library_sections SET name = '🧠 علم النفس الإسلامي والتنمية البشرية', sort_order = 5
WHERE id = 'islamic-psychology-development';
UPDATE library_sections SET name = '🌱 الطب التكميلي والتوعية الصحية', sort_order = 6
WHERE id = 'complementary-health';
UPDATE library_sections SET name = '🔬 الأبحاث والدراسات', sort_order = 7 WHERE id = 'research-studies';
UPDATE library_sections SET name = '📚 المعرفة والفكر', sort_order = 8 WHERE id = 'knowledge-thought';
