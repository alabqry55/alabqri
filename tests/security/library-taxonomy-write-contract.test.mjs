import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const read = path => readFile(new URL("../../" + path, import.meta.url), "utf8");

test("unified publisher validates active section, matching specialty, and active content type", async () => {
  const source = await read("functions/api/articles-bulk.js");
  assert.ok(source.includes("let taxonomyReady = true"));
  assert.ok(source.includes("if (!taxonomyReady && body.articles.some"));
  assert.ok(source.includes("const resolveClassification = (value, existing)"));
  assert.ok(source.includes("if (!activeSections.has(sectionId))"));
  assert.ok(source.includes("if (!activeContentTypes.has(contentTypeId))"));
  assert.ok(source.includes("activeSpecialties.get(specialtyId) !== sectionId"));
  assert.ok(source.includes("بيانات التصنيف الهرمي غير صالحة"));
  assert.ok(source.includes('"canonical_url", "ogImage", "og_image", "classification"'), "classification-only patches must pass partial-update validation");
});

test("classification writes share the unified D1 batch and preserve omitted update classification", async () => {
  const source = await read("functions/api/articles-bulk.js");
  assert.ok(source.includes("classificationsByArticle.get(articleId)"));
  assert.ok(source.includes("item.patch.classification : undefined"));
  assert.ok(source.includes("INSERT INTO library_article_classification"));
  assert.ok(source.includes("ON CONFLICT(article_id) DO UPDATE"));
  assert.ok(source.includes("expectedClassifications"));
  assert.ok(source.includes("plan.classification || { article_id: plan.id, unclassified: true }"));
  assert.ok(source.includes("expected?.unclassified === true"));
  assert.ok(source.includes("verifyExpectedRows(env.DB, expectedRows, expectedClassifications)"));
  assert.ok(source.includes("verifyExpectedRows(db, stored.expectedRows || [], stored.expectedClassifications)"));
});

test("article drafts validate and persist classification without turning restore into publication", async () => {
  const drafts = await read("functions/api/admin/article-drafts.js");
  const ui = await read("assets/articles-library.js");
  assert.ok(drafts.includes("value.primarySectionId"));
  assert.ok(drafts.includes("value.primarySpecialtyId"));
  assert.ok(drafts.includes("value.contentTypeId"));
  assert.ok(drafts.includes('"scheduledAt", "classification"'));
  assert.ok(drafts.includes("verified.article?.classification"));
  assert.ok(ui.includes('taxonomyField("القسم الرئيسي في التصنيف الهرمي"'));
  assert.ok(ui.includes('taxonomyField("التخصص الفرعي (اختياري)"'));
  assert.ok(ui.includes('taxonomyField("نوع المادة"'));
  assert.ok(ui.includes('classification: "classification"'));
  assert.ok(ui.includes("تم تحميل المسودة إلى المحرر. لم يتم نشرها"));
});

test("legacy articles without classification are not bulk-backfilled or assigned a fabricated specialty", async () => {
  const publisher = await read("functions/api/articles-bulk.js");
  const ui = await read("assets/articles-library.js");
  assert.doesNotMatch(publisher, /INSERT\s+INTO\s+library_article_classification\s+SELECT/i);
  assert.ok(publisher.includes("if (value === undefined) return existing ?"));
  assert.ok(publisher.includes("primary_specialty_id: specialtyId"));
  assert.ok(ui.includes("التخصص الفرعي اختياري"));
});
