import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const migration = await readFile(new URL("../../migrations/0010_article_37_critical_thinking_section_review.sql", import.meta.url), "utf8");
const rollback = await readFile(new URL("../../migrations/rollback_0010_article_37_critical_thinking_section_review.sql", import.meta.url), "utf8");
const verify = await readFile(new URL("../../migrations/verification/verify_0010_article_37_critical_thinking_section_review.sql", import.meta.url), "utf8");

test("article 37 moves only from psychology-development to knowledge-thought", () => {
  assert.ok(migration.includes("'alabqri-article-37'"));
  assert.ok(migration.includes("'islamic-psychology-development'"));
  assert.ok(migration.includes("'knowledge-thought'"));
  assert.ok(migration.includes("editorial_status = 'pending_review'"));
  assert.ok(migration.includes("taxonomy-map-0009"));
  assert.ok(migration.includes("taxonomy-review-0010"));
});

test("migration does not change article content or publication fields", () => {
  assert.equal(/\b(INSERT\s+INTO|UPDATE|DELETE\s+FROM)\s+articles\b/i.test(migration), false);
  for (const forbidden of ["title =", "content =", "excerpt =", "category =", "published_at =", "status ="]) {
    assert.equal(migration.includes(forbidden), false, "unexpected article field mutation: " + forbidden);
  }
  assert.ok(migration.includes("AND article_id = 'alabqri-article-37'"));
});

test("rollback restores the exact previous section and 0009 marker", () => {
  assert.ok(rollback.includes("primary_section_id = 'islamic-psychology-development'"));
  assert.ok(rollback.includes("taxonomy-map-0009"));
  assert.ok(rollback.includes("taxonomy-review-0010"));
  assert.ok(rollback.includes("AND article_id = 'alabqri-article-37'"));
  assert.equal(/\b(UPDATE|DELETE\s+FROM)\s+articles\b/i.test(rollback), false);
});

test("verification is read-only and checks pending review and foreign keys", () => {
  assert.ok(verify.includes("knowledge-thought"));
  assert.ok(verify.includes("pending_review"));
  assert.ok(verify.includes("PRAGMA foreign_key_check"));
  assert.equal(/\b(INSERT\s+INTO|UPDATE|DELETE\s+FROM)\s+/i.test(verify), false);
});
