-- ALABQRI final eight-section taxonomy alignment.
-- Preview-first: this changes taxonomy labels/order only. It does not alter articles,
-- article classifications, specialty assignments, content types, or audit records.
-- Apply only after a read-only schema/data preflight and explicit approval.
--
-- Existing section IDs are preserved. The new third section uses seerah-history.
-- Existing article.category values remain valid; the new section adds one category value.

-- Move existing sort values out of the target range before assigning the final order.
UPDATE library_sections
SET sort_order = -sort_order
WHERE id IN (
  'quran',
  'hadith',
  'dhikr-balance',
  'islamic-psychology-development',
  'complementary-health',
  'research-studies',
  'knowledge-thought'
);

-- Make a rerun safe if the new section was created by a prior partial/manual step.
UPDATE library_sections SET sort_order = -1003
WHERE id = 'seerah-history';

INSERT INTO library_sections (id, name, sort_order, active)
VALUES ('seerah-history', 'السيرة والتاريخ الإسلامي', 3, 1)
ON CONFLICT(id) DO UPDATE SET
  name = excluded.name,
  sort_order = excluded.sort_order,
  active = 1;

UPDATE library_sections SET name = 'القرآن الكريم وعلومه', sort_order = 1 WHERE id = 'quran';
UPDATE library_sections SET name = 'الحديث الشريف وعلومه', sort_order = 2 WHERE id = 'hadith';
UPDATE library_sections SET name = 'علم النفس الإسلامي والتنمية البشرية', sort_order = 4
WHERE id = 'islamic-psychology-development';
UPDATE library_sections SET name = 'الطب التكميلي', sort_order = 5
WHERE id = 'complementary-health';
UPDATE library_sections SET name = '📿الذكر والإتزان الإيماني', sort_order = 6
WHERE id = 'dhikr-balance';
UPDATE library_sections SET name = 'البحث العلمي', sort_order = 7
WHERE id = 'research-studies';
UPDATE library_sections SET name = 'موضوعات معرفية', sort_order = 8
WHERE id = 'knowledge-thought';
