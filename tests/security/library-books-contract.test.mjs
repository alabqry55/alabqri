import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { Script } from "node:vm";

const migration = await readFile(new URL("../../migrations/0011_library_books_foundation.sql", import.meta.url), "utf8");
const publicApi = await readFile(new URL("../../functions/api/library/books.js", import.meta.url), "utf8");
const fileApi = await readFile(new URL("../../functions/api/library/books/[id]/file.js", import.meta.url), "utf8");
const adminApi = await readFile(new URL("../../functions/api/admin/library/books.js", import.meta.url), "utf8");
const booksUi = await readFile(new URL("../../assets/books-library.js", import.meta.url), "utf8");

test("books interface parses and uses the separate public and owner APIs", () => {
  assert.doesNotThrow(() => new Script(booksUi));
  assert.ok(booksUi.includes("/api/library/books"));
  assert.ok(booksUi.includes("/api/admin/library/books"));
  assert.ok(booksUi.includes("الكتب والمراجع"));
});

test("books use dedicated tables and do not alter the articles table", () => {
  for (const table of ["library_book_categories","library_books","library_book_files","library_book_audit"]) {
    assert.ok(migration.includes("CREATE TABLE IF NOT EXISTS " + table));
  }
  assert.doesNotMatch(migration, /ALTER\s+TABLE\s+articles|UPDATE\s+articles|DELETE\s+FROM\s+articles/i);
});

test("migration indexes only existing columns and is additive", () => {
  assert.doesNotMatch(migration, /sort_order_placeholder|ALTER\\s+TABLE\\s+articles/i);
  assert.ok(migration.includes("ON library_books(category_id,updated_at DESC)"));
});

test("book taxonomy includes the approved eleven reference groups", () => {
  for (const id of ["quran-sciences","hadith","seerah-history","islamic-psychology","human-development","complementary-medicine","dhikr-balance","research-studies","knowledge-culture","academic-references","training-materials"]) {
    assert.ok(migration.includes("'" + id + "'"));
  }
});

test("public listing exposes only published public books with cleared rights", () => {
  assert.ok(publicApi.includes("b.status='published' AND b.access_level='public'"));
  assert.ok(publicApi.includes("b.rights_status IN ('authorized','public_domain')"));
});

test("book file route hides restricted files and serves R2 objects without exposing keys", () => {
  assert.ok(fileApi.includes("readOwnerSession"));
  assert.ok(fileApi.includes("env.BOOK_FILES.get(file.r2_key)"));
  assert.ok(fileApi.includes('if (!isPublic && owner?.login !== "alabqry55")'));
  assert.equal(fileApi.includes("r2_key:"), false);
});

test("admin book writes require owner OAuth, same-origin multipart, and validated file signatures", () => {
  assert.ok(adminApi.includes("readOwnerSession"));
  assert.ok(adminApi.includes("owner.login !== OWNER"));
  assert.ok(adminApi.includes("Cross-origin request rejected"));
  assert.ok(adminApi.includes('new TextDecoder().decode(bytes.slice(0,5)) === "%PDF-"'));
  assert.ok(adminApi.includes("crypto.subtle.digest"));
  assert.ok(adminApi.includes("MAX_PDF = 25 * 1024 * 1024"));
  assert.ok(adminApi.includes("لا يمكن نشر كتاب قبل توثيق الإذن أو الملكية العامة"));
});
