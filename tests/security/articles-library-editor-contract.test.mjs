import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const source = await readFile(
  new URL("../../assets/articles-library.js", import.meta.url),
  "utf8"
);

function section(start, end) {
  const from = source.indexOf(start);
  assert.notEqual(from, -1, `لم يُعثر على بداية المقطع: ${start}`);
  const to = source.indexOf(end, from + start.length);
  assert.notEqual(to, -1, `لم يُعثر على نهاية المقطع: ${end}`);
  return source.slice(from, to);
}

const saveHandler = section(
  'editForm.addEventListener("submit"',
  'const draftButton = el("button"'
);

const restoreHandler = section(
  'draftsRestoreButton.addEventListener("click"',
  'draftsDeleteButton.addEventListener("click"'
);

test("1) إنشاء مقال جديد: النشر الفوري يرسل publishImmediately=true", () => {
  assert.match(saveHandler, /if\s*\(creatingArticle\)/);
  assert.match(saveHandler, /operation:\s*"create"/);
  assert.match(saveHandler, /createArticle\.publishImmediately\s*=\s*true/);
  assert.match(saveHandler, /delete\s+createArticle\.publishImmediately/);
});

test("2) إنشاء مقال جديد: الموعد المجدول لا يفعّل النشر الفوري", () => {
  assert.match(saveHandler, /if\s*\(article\.scheduledAt\)/);
  assert.match(saveHandler, /delete\s+createArticle\.publishImmediately/);
  assert.match(
    saveHandler,
    /operations\s*=\s*\[\{\s*operation:\s*"create",\s*article:\s*createArticle\s*\}\]/
  );
});

test("3) تحديث مقال: patch يقتصر على الحقول المتغيرة ويرسل شروط النسخة الأصلية", () => {
  assert.match(saveHandler, /const snapshot = editingSnapshot/);
  assert.match(saveHandler, /!snapshot\.updated_at/);
  assert.match(saveHandler, /expectedTitle:\s*snapshot\.title/);
  assert.match(saveHandler, /expectedUpdatedAt:\s*snapshot\.updated_at/);
  assert.match(
    saveHandler,
    /if\s*\(article\[key\]\s*!==\s*\(snapshot\[key\]\s*\?\?\s*""\)\)\s*patch\[key\]\s*=/
  );
  assert.match(saveHandler, /operation:\s*"update"[\s\S]*?patch/);
  assert.match(saveHandler, /if\s*\(!Object\.keys\(patch\)\.length\)/);
});

test("4) تحديث مقال مجدول: يحافظ على الموعد ما لم يطلب المستخدم تغييره", () => {
  assert.match(saveHandler, /const oldSchedule = snapshot\.scheduled_at \|\| null/);
  assert.match(saveHandler, /const oldScheduleTime = oldSchedule \? new Date\(oldSchedule\)\.getTime\(\) : null/);
  assert.match(saveHandler, /const newScheduleTime = article\.scheduledAt \? new Date\(article\.scheduledAt\)\.getTime\(\) : null/);
  assert.match(saveHandler, /oldScheduleTime !== newScheduleTime/);
  assert.match(saveHandler, /patch\.scheduledAt = article\.scheduledAt/);
  assert.match(saveHandler, /else if\s*\(oldSchedule\)\s*\{\s*patch\.publishImmediately = true/);
});

test("5) استعادة المسودة: تميّز بين مقال منشور ومسودة مقال جديد", () => {
  assert.match(restoreHandler, /const currentArticle\s*=\s*articles\.find/);
  assert.match(restoreHandler, /Array\.isArray\(record\.changedFields\)/);
  assert.match(restoreHandler, /for\s*\(const field of record\.changedFields\)/);
  assert.match(restoreHandler, /articleToRestore\[target\]\s*=\s*field === "scheduledAt"/);
  assert.match(restoreHandler, /Legacy drafts have no change manifest/);
  assert.match(restoreHandler, /if\s*\(value\)\s*articleToRestore\[target\]\s*=\s*value/);
  assert.match(restoreHandler, /startEditing\(articleToRestore,\s*currentArticle\s*\|\|\s*articleToRestore\)/);
  assert.doesNotMatch(restoreHandler, /fetch\s*\(/);
  assert.match(restoreHandler, /creatingArticle\s*=\s*!currentArticle/);
  assert.match(restoreHandler, /if\s*\(!currentArticle\)\s*editingSnapshot\s*=\s*null/);
});

test("6) غموض نتيجة الحفظ: يستعلم عن الحالة دون إعادة إرسال عملية الكتابة", () => {
  assert.match(saveHandler, /requestId/);
  assert.match(saveHandler, /payloadHash/);
  assert.match(saveHandler, /action:\s*"status"/);
  assert.match(saveHandler, /if\s*\(.*ambiguous/);
  assert.match(saveHandler, /\/api\/articles-bulk/);

  const bulkEndpointCalls = saveHandler.match(/fetch\(\s*["'`]\/api\/articles-bulk["'`]/g) || [];
  assert.equal(
    bulkEndpointCalls.length,
    2,
    "المتوقع استدعاءان فقط: كتابة واحدة واستعلام حالة، دون إعادة إرسال الكتابة"
  );
});

test("7) انتهاء جلسة المالك: يحافظ على رسالة 401 ولا يحولها إلى نتيجة غامضة", () => {
  assert.match(
    saveHandler,
    /if\s*\(writeResponse\.status === 401\)\s*\{\s*adminAuthenticated = false;\s*throw new Error\("انتهت جلسة المالك\. سجّل الدخول مجددًا بحساب GitHub alabqry55\."\);\s*\}/
  );

  const innerCatchStart = saveHandler.indexOf("if (knownClientRejection)");
  const sessionRethrow = saveHandler.indexOf(
    'String(error.message).includes("انتهت جلسة المالك")'
  );

  assert.notEqual(innerCatchStart, -1, "يجب وجود معالجة رفض الخادم.");
  assert.notEqual(sessionRethrow, -1, "يجب الحفاظ على خطأ انتهاء الجلسة.");
  assert.ok(
    sessionRethrow > innerCatchStart,
    "يجب أن يصل خطأ 401 إلى شرط الحفاظ على رسالة انتهاء الجلسة."
  );

  assert.match(
    saveHandler,
    /if\s*\(error instanceof Error && !ambiguous[\s\S]*?String\(error\.message\)\.includes\("انتهت جلسة المالك"\)\)\s*\{\s*throw error;/
  );

  const bulkEndpointCalls = saveHandler.match(/fetch\(\s*["'`]\/api\/articles-bulk["'`]/g) || [];
  assert.equal(bulkEndpointCalls.length, 2,
    "يجب ألا يضاف أي استدعاء كتابة جديد؛ الموجود كتابة واحدة واستعلام حالة واحد.");
});



const draftSaveHandler = section(
  'draftButton.addEventListener("click"',
  '// All article-list search controls have been removed.'
);

test("8) حفظ المسودة: يسجل الحقول المتغيرة مقارنة بلقطة المقال المنشور", () => {
  assert.match(draftSaveHandler, /if\s*\(!creatingArticle && editingSnapshot\)/);
  assert.match(draftSaveHandler, /draft\.changedFields\s*=\s*Object\.keys\(current\)\.filter/);
  assert.match(draftSaveHandler, /Date\.parse\(original\[field\]\)/);
  assert.match(draftSaveHandler, /tags:\s*editForm\.elements\.tags\.value\.trim\(\)/);
});

test("9) استعادة القيم الفارغة المقصودة في حقول SEO والرابط", () => {
  assert.match(source, /editForm\.elements\.seoTitle\.value\s*=\s*article\.seo_title\s*\?\?\s*article\.title\s*\?\?\s*""/);
  assert.match(source, /editForm\.elements\.seoDescription\.value\s*=\s*article\.seo_description\s*\?\?\s*article\.excerpt\s*\?\?\s*""/);
  assert.match(source, /editForm\.elements\.canonicalUrl\.value\s*=\s*article\.canonical_url\s*\?\?\s*permalinkForArticle\(article\)/);
});
