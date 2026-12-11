-- Rollback for 0008_library_ten_sections_extension.sql.
-- Run only on Preview after confirming no classification/specialty references
-- either new section. DELETE is intentionally constrained by FK RESTRICT.
-- Existing article/category/classification records are not modified.

PRAGMA foreign_keys = ON;

DELETE FROM library_sections WHERE id = 'aqeedah-fiqh';
DELETE FROM library_sections WHERE id = 'family-education';

-- Restore the approved eight-section ordering and labels from migration 0007.
UPDATE library_sections SET sort_order = -100001 WHERE id = 'quran';
UPDATE library_sections SET sort_order = -100002 WHERE id = 'hadith';
UPDATE library_sections SET sort_order = -100003 WHERE id = 'seerah-history';
UPDATE library_sections SET sort_order = -100004 WHERE id = 'dhikr-balance';
UPDATE library_sections SET sort_order = -100005 WHERE id = 'islamic-psychology-development';
UPDATE library_sections SET sort_order = -100006 WHERE id = 'complementary-health';
UPDATE library_sections SET sort_order = -100007 WHERE id = 'research-studies';
UPDATE library_sections SET sort_order = -100008 WHERE id = 'knowledge-thought';

UPDATE library_sections SET name = '📖 القرآن الكريم وعلومه', sort_order = 1 WHERE id = 'quran';
UPDATE library_sections SET name = '📜 الحديث الشريف وعلومه', sort_order = 2 WHERE id = 'hadith';
UPDATE library_sections SET name = '📜 السيرة والتاريخ الإسلامي', sort_order = 3 WHERE id = 'seerah-history';
UPDATE library_sections SET name = '📿 الذكر والاتزان الإيماني', sort_order = 4 WHERE id = 'dhikr-balance';
UPDATE library_sections SET name = '🧠 علم النفس الإسلامي والتنمية البشرية', sort_order = 5 WHERE id = 'islamic-psychology-development';
UPDATE library_sections SET name = '🌱 الطب التكميلي والتوعية الصحية', sort_order = 6 WHERE id = 'complementary-health';
UPDATE library_sections SET name = '🔬 الأبحاث والدراسات', sort_order = 7 WHERE id = 'research-studies';
UPDATE library_sections SET name = '📚 المعرفة والفكر', sort_order = 8 WHERE id = 'knowledge-thought';
