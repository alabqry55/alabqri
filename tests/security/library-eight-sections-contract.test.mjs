import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const read = path => readFile(new URL("../../" + path, import.meta.url), "utf8");

test("0007 migration establishes the approved eight section IDs, labels, and order", async () => {
  const sql = await read("migrations/0007_library_eight_sections_alignment.sql");
  const expected = [
    ["quran", "1", "📖 القرآن الكريم وعلومه"],
    ["hadith", "2", "📜 الحديث الشريف وعلومه"],
    ["seerah-history", "3", "📜 السيرة والتاريخ الإسلامي"],
    ["dhikr-balance", "4", "📿 الذكر والإتزان الإيماني"],
    ["islamic-psychology-development", "5", "🧠 علم النفس الإسلامي والتنمية البشرية"],
    ["complementary-health", "6", "🌱 الطب التكميلي والتوعية الصحية"],
    ["research-studies", "7", "🔬 الأبحاث والدراسات"],
    ["knowledge-thought", "8", "📚 المعرفة والفكر"]
  ];
  for (const [id, order, label] of expected) {
    assert.match(sql, new RegExp("name = '" + label.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "', sort_order = " + order + "\\s+WHERE id = '" + id + "'"));
  }
  assert.match(sql, /WHEN 'seerah-history' THEN -1000003/);
  assert.doesNotMatch(sql, /sort_order\s*=\s*-sort_order/i);
  assert.match(sql, /ON CONFLICT\(id\) DO UPDATE/);
});

test("0007 migration does not rewrite articles, classifications, specialties, or audit history", async () => {
  const sql = await read("migrations/0007_library_eight_sections_alignment.sql");
  assert.doesNotMatch(sql, /\b(?:INSERT\s+INTO|UPDATE|DELETE\s+FROM)\s+articles\b/i);
  assert.doesNotMatch(sql, /\b(?:INSERT\s+INTO|UPDATE|DELETE\s+FROM)\s+library_article_classification\b/i);
  assert.doesNotMatch(sql, /\b(?:INSERT\s+INTO|UPDATE|DELETE\s+FROM)\s+library_specialties\b/i);
  assert.doesNotMatch(sql, /\b(?:INSERT\s+INTO|UPDATE|DELETE\s+FROM)\s+article_admin_audit\b/i);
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

test("library fallback and both editor entry points use the exact approved eight-section order", async () => {
  const ui = await read("assets/articles-library.js");
  const html = await read("index.html");
  const ids = [
    'id:"quran"',
    'id:"hadith"',
    'id:"seerah-history"',
    'id:"dhikr-balance"',
    'id:"islamic-psychology-development"',
    'id:"complementary-health"',
    'id:"research-studies"',
    'id:"knowledge-thought"'
  ];
  const positions = ids.map(id => ui.indexOf(id));
  assert.ok(positions.every(position => position >= 0), "all eight section definitions must exist");
  assert.deepEqual(positions, [...positions].sort((a, b) => a - b), "fallback section order must be canonical");
  assert.match(ui, /id:"seerah-history",title:"السيرة والتاريخ الإسلامي",icon:"📜"/);
  assert.match(ui, /replace\(\/\^\\s\*\\d\{1,2\}\\s\+\//);
  assert.ok(ui.includes('el("strong","",section.title)'), "public section buttons must render the canonical title without a number");
  const selector = html.slice(
    html.indexOf('<select id="abq-admin-category-input"'),
    html.indexOf("</select>", html.indexOf('<select id="abq-admin-category-input"')) + 9
  );
  const labels = [
    "📖 القرآن الكريم وعلومه", "📜 الحديث الشريف وعلومه", "📜 السيرة والتاريخ الإسلامي",
    "📿 الذكر والإتزان الإيماني", "🧠 علم النفس الإسلامي والتنمية البشرية",
    "🌱 الطب التكميلي والتوعية الصحية", "🔬 الأبحاث والدراسات", "📚 المعرفة والفكر"
  ];
  const labelPositions = labels.map(label => selector.indexOf(label));
  assert.ok(labelPositions.every(position => position >= 0), "legacy editor must show all eight exact labels");
  assert.deepEqual(labelPositions, [...labelPositions].sort((a, b) => a - b), "legacy editor order must be canonical");
  for (const legacyValue of ['value="الأذكار والاتزان"', 'value="التنمية البشرية"', 'value="الطب التكميلي"', 'value="البحث العلمي"', 'value="موضوعات معرفية"']) {
    assert.ok(selector.includes(legacyValue), "legacy category value must remain: " + legacyValue);
  }
});


test("read-only reconciliation postflight reports taxonomy and publisher integrity failures", async () => {
  const sql = await read("scripts/database/postflight-preview-reconciliation.sql");
  for (const marker of [
    "PUBLISHER_FOREIGN_KEY_ERRORS",
    "ORPHAN_OPERATION_TARGETS",
    "SECTION_CONTRACT_ERRORS",
    "UNEXPECTED_SECTION_ROWS",
    "DUPLICATE_SECTION_SORT_ORDERS",
    "MISSING_PUBLISHER_OBJECTS",
    "SPECIALTY_SECTION_ERRORS",
    "CLASSIFICATION_REFERENCE_ERRORS",
    "PRAGMA foreign_key_check"
  ]) {
    assert.ok(sql.includes(marker), "postflight must report: " + marker);
  }
  assert.match(sql, /'seerah-history', '📜 السيرة والتاريخ الإسلامي', 3/);
  assert.match(sql, /'dhikr-balance', '📿 الذكر والإتزان الإيماني', 4/);
  assert.doesNotMatch(sql, /^\s*(?:INSERT\s+INTO|UPDATE|DELETE\s+FROM|CREATE\s+|DROP\s+|ALTER\s+)/im,
    "postflight must remain read-only");
});
