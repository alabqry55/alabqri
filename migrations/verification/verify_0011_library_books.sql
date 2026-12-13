-- Read-only verification for migration 0011_library_books_foundation.sql.
SELECT 'categories' AS check_name, COUNT(*) AS actual, 11 AS expected
FROM library_book_categories
UNION ALL
SELECT 'books', COUNT(*), NULL FROM library_books
UNION ALL
SELECT 'book_files', COUNT(*), NULL FROM library_book_files
UNION ALL
SELECT 'audit_rows', COUNT(*), NULL FROM library_book_audit;

SELECT b.id,b.title
FROM library_books b
LEFT JOIN library_book_categories c ON c.id=b.category_id
WHERE c.id IS NULL;

SELECT book_id,kind,COUNT(*) AS duplicate_count
FROM library_book_files
GROUP BY book_id,kind
HAVING COUNT(*) > 1;

PRAGMA foreign_key_check;
PRAGMA quick_check;
