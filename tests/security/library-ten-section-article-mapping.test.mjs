import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const mapSql = await readFile(new URL("../../migrations/0009_library_initial_article_section_mapping.sql", import.meta.url), "utf8");
const rollbackSql = await readFile(new URL("../../migrations/rollback_0009_library_initial_article_section_mapping.sql", import.meta.url), "utf8");
const verifySql = await readFile(new URL("../../migrations/verification/verify_0009_initial_article_mapping.sql", import.meta.url), "utf8");

test("initial map covers the 26 article IDs from 25 through 50", () => {
  for (let n = 25; n <= 50; n++) assert.ok(mapSql.includes("alabqri-article-" + n));
  assert.ok(mapSql.includes("'family-education'"));
  assert.ok(mapSql.includes("'pending_review'"));
});

test("initial map excludes the integration test record and preserves article rows", () => {
  assert.equal(mapSql.includes("chatgpt-integration-test-20261119"), false);
  assert.equal(/\b(UPDATE|DELETE\s+FROM)\s+articles\b/i.test(mapSql), false);
  assert.equal(/\b(UPDATE|DELETE\s+FROM)\s+library_article_classification\b/i.test(mapSql), false);
});

test("rollback is limited to records carrying the migration marker", () => {
  assert.ok(rollbackSql.includes("taxonomy-map-0009"));
  assert.ok(rollbackSql.includes("DELETE FROM library_article_classification"));
  assert.equal(/\b(UPDATE|DELETE\s+FROM)\s+articles\b/i.test(rollbackSql), false);
});

test("postflight checks unclassified articles and foreign keys", () => {
  assert.ok(verifySql.includes("LEFT JOIN library_article_classification"));
  assert.ok(verifySql.includes("PRAGMA foreign_key_check"));
});
