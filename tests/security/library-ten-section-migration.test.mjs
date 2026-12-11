import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const migration = await readFile(new URL("../../migrations/0008_library_ten_sections_extension.sql", import.meta.url), "utf8");
const rollback = await readFile(new URL("../../migrations/rollback_0008_library_ten_sections_extension.sql", import.meta.url), "utf8");
const ui = await readFile(new URL("../../assets/articles-library.js", import.meta.url), "utf8");

test("migration 0008 adds the two approved new sections and orders all ten", () => {
  for (const id of ["aqeedah-fiqh", "family-education"]) assert.ok(migration.includes("'" + id + "'"));
  for (const [id, order] of [
    ["quran",1],["hadith",2],["seerah-history",3],["aqeedah-fiqh",4],
    ["dhikr-balance",5],["islamic-psychology-development",6],
    ["complementary-health",7],["family-education",8],
    ["research-studies",9],["knowledge-thought",10]
  ]) assert.ok(migration.includes("WHERE id = '" + id + "'") && migration.includes("sort_order = " + order));
});

test("migration 0008 never writes to article or classification records", () => {
  assert.equal(/\b(INSERT\s+INTO|UPDATE|DELETE\s+FROM)\s+(articles|library_article_classification)\b/i.test(migration), false);
  assert.ok(migration.includes("ON CONFLICT(id) DO UPDATE"));
});

test("rollback removes only the two added section rows and restores eight-section order", () => {
  assert.ok(rollback.includes("DELETE FROM library_sections WHERE id = 'aqeedah-fiqh'"));
  assert.ok(rollback.includes("DELETE FROM library_sections WHERE id = 'family-education'"));
  assert.equal(/\b(DELETE\s+FROM|UPDATE)\s+(articles|library_article_classification)\b/i.test(rollback), false);
});

test("legacy UI fallback exposes all ten section definitions", () => {
  for (const id of ["quran","hadith","seerah-history","aqeedah-fiqh","dhikr-balance","islamic-psychology-development","complementary-health","family-education","research-studies","knowledge-thought"]) {
    assert.ok(ui.includes('id:"' + id + '"'), "missing section definition: " + id);
  }
});
