import test from "node:test";
import assert from "node:assert/strict";
import { readFile, readdir } from "node:fs/promises";

const read = path => readFile(new URL("../../" + path, import.meta.url), "utf8");

test("destructive taxonomy rollback is archived outside the active migrations directory", async () => {
  const migrations = await readdir(new URL("../../migrations/", import.meta.url));
  assert.ok(
    !migrations.includes("rollback_0002_library_taxonomy_foundation.sql"),
    "rollback SQL must never be discovered as an active migration"
  );

  const archived = await read("docs/database/archived-rollbacks/rollback_0002_library_taxonomy_foundation.sql");
  assert.match(archived, /DROP TABLE IF EXISTS library_article_classification/);
  assert.match(archived, /DROP TABLE IF EXISTS library_content_types/);
  assert.match(archived, /DROP TABLE IF EXISTS library_specialties/);
  assert.match(archived, /DROP TABLE IF EXISTS library_sections/);
});

test("migration safety document records the archived rollback location and prohibits blind apply", async () => {
  const doc = await read("docs/database/ALABQRI_D1_MIGRATION_SAFETY.md");
  assert.ok(doc.includes("archived-rollbacks/rollback_0002_library_taxonomy_foundation.sql"));
  assert.match(doc, /لا تستخدم `wrangler d1 migrations apply`/);
});
