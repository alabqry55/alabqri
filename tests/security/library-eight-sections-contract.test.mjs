import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const read = path => readFile(new URL("../../" + path, import.meta.url), "utf8");

test("0007 migration establishes the final eight section IDs and sort order", async () => {
  const sql = await read("migrations/0007_library_eight_sections_alignment.sql");
  const expected = [
    ["quran", "1"],
    ["hadith", "2"],
    ["islamic-psychology-development", "4"],
    ["complementary-health", "5"],
    ["dhikr-balance", "6"],
    ["research-studies", "7"],
    ["knowledge-thought", "8"]
  ];
  for (const [id, order] of expected) {
    assert.match(sql, new RegExp("sort_order = " + order + "\\s+WHERE id = '" + id + "'"));
  }
  assert.match(sql, /'seerah-history', 'السيرة والتاريخ الإسلامي', 3, 1/);
  assert.match(sql, /'seerah-history', 'السيرة والتاريخ الإسلامي', 3, 1/);
  assert.match(sql, /name = '📿الذكر والإتزان الإيماني'/);
  assert.match(sql, /name = 'الطب التكميلي'/);
  assert.match(sql, /name = 'البحث العلمي'/);
  assert.match(sql, /name = 'موضوعات معرفية'/);
});

test("0007 migration does not rewrite articles, classifications, specialties, or audit history", async () => {
  const sql = await read("migrations/0007_library_eight_sections_alignment.sql");
  assert.doesNotMatch(sql, /\\b(?:INSERT\\s+INTO|UPDATE|DELETE\\s+FROM)\\s+articles\\b/i);
  assert.doesNotMatch(sql, /\\b(?:INSERT\\s+INTO|UPDATE|DELETE\\s+FROM)\\s+library_article_classification\\b/i);
  assert.doesNotMatch(sql, /\\b(?:INSERT\\s+INTO|UPDATE|DELETE\\s+FROM)\\s+library_specialties\\b/i);
  assert.doesNotMatch(sql, /\\b(?:INSERT\\s+INTO|UPDATE|DELETE\\s+FROM)\\s+article_admin_audit\\b/i);
});

test("all article write and draft validators accept Seerah without removing legacy category values", async () => {
  const paths = [
    "functions/api/articles-bulk.js",
    "functions/api/articles-publish.js",
    "functions/api/articles.js",
    "functions/api/admin/article-drafts.js"
  ];
  for (const path of paths) {
    const source = await read(path);
    assert.ok(source.includes('"السيرة والتاريخ الإسلامي"'), path + " must accept the Seerah category");
    for (const legacy of ["الأذكار والاتزان", "التنمية البشرية", "الطب التكميلي", "البحث العلمي", "موضوعات معرفية"]) {
      assert.ok(source.includes('"' + legacy + '"'), path + " must retain legacy category: " + legacy);
    }
  }
});

test("library fallback and both editor entry points use the approved eight-section order", async () => {
  const ui = await read("assets/articles-library.js");
  const html = await read("index.html");
  const ids = [
    'id:"quran"',
    'id:"hadith"',
    'id:"seerah-history"',
    'id:"islamic-psychology-development"',
    'id:"complementary-health"',
    'id:"dhikr-balance"',
    'id:"research-studies"',
    'id:"knowledge-thought"'
  ];
  const positions = ids.map(id => ui.indexOf(id));
  assert.ok(positions.every(position => position >= 0), "all eight section definitions must exist");
  assert.deepEqual(positions, [...positions].sort((a, b) => a - b), "fallback section order must be canonical");
  const selector = html.slice(
    html.indexOf('<select id="abq-admin-category-input"'),
    html.indexOf("</select>", html.indexOf('<select id="abq-admin-category-input"')) + 9
  );
  const labels = [
    "القرآن الكريم وعلومه", "الحديث الشريف وعلومه", "السيرة والتاريخ الإسلامي",
    "علم النفس الإسلامي والتنمية البشرية", "الطب التكميلي", "📿الذكر والإتزان الإيماني",
    "البحث العلمي", "موضوعات معرفية"
  ];
  const labelPositions = labels.map(label => selector.indexOf(label));
  assert.ok(labelPositions.every(position => position >= 0), "legacy editor must show all eight labels");
  assert.deepEqual(labelPositions, [...labelPositions].sort((a, b) => a - b), "legacy editor order must be canonical");
  assert.ok(selector.includes('value="الأذكار والاتزان"'), "legacy Dhikr category value must remain intact");
  assert.ok(selector.includes('value="التنمية البشرية"'), "legacy psychology category value must remain intact");
  assert.ok(selector.includes('value="الطب التكميلي"'), "legacy complementary-health category value must remain intact");
});
