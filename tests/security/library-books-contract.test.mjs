import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { Script } from "node:vm";
import { buildContentDisposition } from "../../functions/_lib/content-disposition.js";

const migration = await readFile(new URL("../../migrations/0012_library_books_foundation.sql", import.meta.url), "utf8");
const publicApi = await readFile(new URL("../../functions/api/library/books.js", import.meta.url), "utf8");
const fileApi = await readFile(new URL("../../functions/api/library/books/[id]/file.js", import.meta.url), "utf8");
const adminApi = await readFile(new URL("../../functions/api/admin/library/books.js", import.meta.url), "utf8");
const booksUi = await readFile(new URL("../../assets/books-library.js", import.meta.url), "utf8");
const articlesUi = await readFile(new URL("../../assets/articles-library.js", import.meta.url), "utf8");

test("books interface parses and uses the separate public and owner APIs", () => {
  assert.doesNotThrow(() => new Script(booksUi));
  assert.ok(booksUi.includes("/api/library/books"));
  assert.ok(booksUi.includes("/api/admin/library/books"));
  assert.ok(booksUi.includes("الكتب والمراجع"));
  assert.ok(articlesUi.includes("alabqri:articles-library-mounted"), "articles UI must announce its mount for the books module");
  assert.ok(booksUi.includes("addEventListener(\"alabqri:articles-library-mounted\""), "books UI must mount on the explicit articles-library event");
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

test("book file route hides restricted files and serves Tigris objects without exposing keys", () => {
  assert.ok(fileApi.includes("readOwnerSession"));
  assert.ok(fileApi.includes("getTigrisObject(env,file.storage_key)"));
  assert.ok(fileApi.includes('if (!isPublic && owner?.login !== "alabqry55")'));
  assert.equal(fileApi.includes("storage_key:"), false);
});

test("admin book writes require owner OAuth, same-origin multipart, and validated file signatures", () => {
  assert.ok(adminApi.includes("readOwnerSession"));
  assert.ok(adminApi.includes("owner.login !== OWNER"));
  assert.ok(adminApi.includes("Cross-origin request rejected"));
  assert.ok(adminApi.includes('new TextDecoder().decode(bytes.slice(0,5)) === "%PDF-"'));
  assert.ok(adminApi.includes("crypto.subtle.digest"));
  assert.ok(adminApi.includes("MAX_PDF = 100 * 1024 * 1024"));
  assert.ok(adminApi.includes("MAX_COVER = 5 * 1024 * 1024"));
  assert.ok(adminApi.includes("PDF_EXCEPTION_REQUIRED"));
  assert.ok(adminApi.includes("allowLargePdf: largeFileException"));
  assert.ok(!adminApi.includes("!largeFileExceptionReason"));
  assert.ok(adminApi.includes("optional_reason="));
  assert.ok(adminApi.includes("large_pdf_exception=approved"));
  assert.ok(adminApi.includes('reason="+largeFileExceptionReason'));
  assert.ok(adminApi.includes("large_pdf_exception=approved"));
  assert.ok(adminApi.includes("largeFileExceptionReason"));
  assert.ok(booksUi.includes("MAX_PDF_BYTES = 100 * 1024 * 1024"));
  assert.ok(booksUi.includes("MAX_COVER_BYTES = 5 * 1024 * 1024"));
  assert.ok(booksUi.includes("large_file_exception_reason"));
  assert.ok(booksUi.includes("سبب الاستثناء الإداري (اختياري)"));
  assert.ok(!booksUi.includes("exceptionReason.value.trim()"));
  assert.ok(adminApi.includes("لا يمكن نشر كتاب قبل توثيق الإذن أو الملكية العامة"));
});


test("book object storage uses Tigris S3-compatible adapter and never requires an R2 binding", async () => {
  const storage = await readFile(new URL("../../functions/_lib/tigris-storage.js", import.meta.url), "utf8");
  assert.doesNotMatch(storage, /from ["\x27]aws4fetch["\x27]/);
  assert.ok(storage.includes('const SERVICE = "s3"'));
  assert.ok(storage.includes('const REGION = "auto"'));
  assert.ok(storage.includes("TIGRIS_ACCESS_KEY_ID"));
  assert.ok(storage.includes("TIGRIS_SECRET_ACCESS_KEY"));
  assert.ok(storage.includes("TIGRIS_BUCKET"));
  assert.ok(storage.includes("https://"));
  assert.ok(storage.includes("AWS4-HMAC-SHA256"));
  assert.ok(storage.includes("crypto.subtle"));
  const packageJson = JSON.parse(await readFile(new URL("../../package.json", import.meta.url), "utf8"));
  assert.equal(packageJson.dependencies.aws4fetch, undefined); 
  assert.doesNotMatch(storage, /R2|BOOK_FILES/);
  assert.doesNotMatch(adminApi, /BOOK_FILES|env\.BOOK_FILES/);
  assert.doesNotMatch(fileApi, /BOOK_FILES|env\.BOOK_FILES/);
});


test("book uploads enforce a storage ceiling below the Tigris free-tier allowance", () => {
  assert.ok(adminApi.includes("MAX_LIBRARY_STORAGE = 4 * 1024 * 1024 * 1024"));
  assert.ok(adminApi.includes("projectedBytes > MAX_LIBRARY_STORAGE"));
  assert.ok(adminApi.includes("SELECT kind,size_bytes,storage_key FROM library_book_files WHERE book_id=?1"));
  assert.ok(adminApi.includes("obsolete object cleanup failed"));
  assert.ok(adminApi.includes("await env.DB.batch(statements);"));
  assert.ok(adminApi.includes("let currentFiles = { results: [] };"), "metadata-only edits must not reference an uninitialized upload query result");
});


test("book downloads encode Arabic filenames with RFC 5987 and sanitize header injection", () => {
  const header = buildContentDisposition("كتاب العبقري.pdf", "attachment");
  assert.ok(header.startsWith('attachment; filename="'));
  assert.ok(header.includes("filename*=UTF-8''"));
  assert.ok(header.includes("%D9%83%D8%AA%D8%A7%D8%A8"));
  assert.doesNotMatch(header.split("; ")[1], /[^\x20-\x7E]/);
  const injected = buildContentDisposition('book\r\nX-Evil: yes/ملف.pdf', "attachment");
  assert.doesNotMatch(injected, /[\r\n]/);
  assert.ok(injected.includes("filename*=UTF-8''"));
});
