import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const ui = await readFile(new URL("../../assets/articles-library.js", import.meta.url), "utf8");

test("library UI reads taxonomy independently and keeps legacy rendering as fallback", () => {
  assert.ok(ui.includes('fetch("/api/library/taxonomy"'));
  assert.ok(ui.includes('candidate?.available === true'));
  assert.ok(ui.includes("legacySectionDefinitions"));
  assert.ok(ui.includes("retain the legacy-compatible renderer"));
  assert.ok(ui.includes("const librarySections = taxonomy"));
  assert.ok(ui.includes(": legacySectionDefinitions;"));
});

test("library UI exposes section, specialty, and content-type filters", () => {
  assert.ok(ui.includes('setAttribute("aria-label","تصفية حسب التخصص")'));
  assert.ok(ui.includes('setAttribute("aria-label","تصفية حسب نوع المادة")'));
  assert.ok(ui.includes("selectedSectionId"));
  assert.ok(ui.includes("selectedSpecialtyId"));
  assert.ok(ui.includes("selectedContentTypeId"));
  assert.ok(ui.includes("String(item.primary_section_id) === selectedSectionId"));
});

test("library admin editor reads the stored editorial status without reducing it to a boolean", () => {
  assert.ok(ui.includes("primary_section_id"));
  assert.ok(ui.includes("primary_specialty_id"));
  assert.ok(ui.includes("content_type_id"));
  assert.ok(ui.includes("article.editorial_status"));
  assert.ok(ui.includes('value:"needs_editorial_review"'));
  assert.ok(ui.includes('value:"needs_scientific_review"'));
});

test("section display normalization does not mutate the stored taxonomy value", () => {
  assert.ok(ui.includes('.replace(/^\\s*03\\s+/, "")'));
  assert.ok(ui.includes("String(section.name || legacy.title || section.id)"));
  assert.ok(ui.includes("section.name"));
  assert.ok(ui.includes('.replace(/^📿\\s*/, "")'), "the third section icon must not be repeated in its display title");
  assert.ok(ui.includes('.replace(/📿/g, "").trim()'), "all duplicate prayer-bead glyphs must be removed from the display title");
});

test("unclassified legacy articles remain mapped through their original category", () => {
  assert.ok(ui.includes("legacySectionByCategory"));
  assert.ok(ui.includes('String(article.category || "")'));
  assert.ok(ui.includes("return legacySectionByCategory.get"));
});


test("admin visual entry keeps owner-only GitHub sign-in behind a clear activation panel", () => {
  assert.ok(ui.includes('el("section", "abq-admin-login")'));
  assert.ok(ui.includes("تفعيل أدوات الإدارة"));
  assert.ok(ui.includes("المتابعة باستخدام GitHub"));
  assert.ok(ui.includes('window.location.assign("/api/admin/github/login")'));
  assert.ok(ui.includes('session.owner !== "alabqry55"'));
});

test("article editor presents the ten approved sections and grouped article fields", () => {
  assert.ok(ui.includes('el("button", "abq-admin-button abq-admin-button-primary", "إضافة مقال أو بحث")'));
  assert.ok(ui.includes('librarySections.forEach((section, index) =>'));
  assert.ok(ui.includes('number + " " + section.icon + " " + section.title'));
  for (const title of [
    "القرآن الكريم وعلومه",
    "الحديث الشريف وعلومه",
    "السيرة والتاريخ الإسلامي",
    "العقيدة والفقه والعلوم الشرعية",
    "الذكر والإتزان الإيماني",
    "علم النفس الإسلامي والتنمية البشرية",
    "الطب التكميلي والتوعية الصحية",
    "الأسرة والتربية والعلاقات الإنسانية",
    "الأبحاث والدراسات",
    "المعرفة والفكر والثقافة"
  ]) assert.ok(ui.includes(title), "missing approved section: " + title);
  assert.ok(ui.includes("أولًا: البيانات الأساسية"));
  assert.ok(ui.includes("ثانيًا: بيانات النشر"));
  assert.ok(ui.includes("ثالثًا: محتوى المادة"));
  assert.ok(ui.includes("رابعًا: الوسوم وبيانات SEO"));
  assert.ok(ui.includes('id:"dhikr-balance",title:"الذكر والإتزان الإيماني",icon:"📿"'));
});


test("category filter preserves the all-sections option and displays all ten icon labels", () => {
  assert.ok(ui.includes('el("option","","جميع الأقسام")'), "the all-sections option must remain available");
  assert.ok(ui.includes('section.icon + " " + section.title'), "filter labels must include the section icon");
  for (const [icon,title] of [
    ["📖","القرآن الكريم وعلومه"],
    ["📜","الحديث الشريف وعلومه"],
    ["📜","السيرة والتاريخ الإسلامي"],
    ["🕌","العقيدة والفقه والعلوم الشرعية"],
    ["📿","الذكر والإتزان الإيماني"],
    ["🧠","علم النفس الإسلامي والتنمية البشرية"],
    ["🌱","الطب التكميلي والتوعية الصحية"],
    ["👨‍👩‍👧‍👦","الأسرة والتربية والعلاقات الإنسانية"],
    ["🔬","الأبحاث والدراسات"],
    ["📚","المعرفة والفكر والثقافة"]
  ]) {
    assert.ok(ui.includes('icon:"' + icon + '",description:') && ui.includes('title:"' + title + '"'),
      "missing icon/title mapping: " + icon + " " + title);
  }
});

test("article editor gives structured guidance and fallback keeps the owner sign-in path clear", () => {
  assert.ok(ui.includes("abq-editor-intro"));
  assert.ok(ui.includes("abq-editor-section-help"));
  assert.ok(ui.includes('el("section", "abq-articles-status")'));
  assert.ok(ui.includes("تعذر عرض مكتبة المقالات:"));
  assert.ok(ui.includes("إعادة محاولة تحميل المقالات"));
  assert.ok(ui.includes("هذه مشكلة في تحميل المحتوى العام"));
  assert.equal(ui.includes("abq-library-fallback-title"), false);
});


test("article editor models all review states and explicit taxonomy actions", () => {
  for (const value of ["pending_review","needs_editorial_review","needs_scientific_review","needs_sharia_review","duplicate_or_title_review","approved"]) {
    assert.ok(ui.includes('value:"' + value + '"'), "missing editorial status: " + value);
  }
  for (const value of ['value:"set"','value:"keep"','value:"clear"']) {
    assert.ok(ui.includes(value), "missing explicit classification action: " + value);
  }
  assert.equal(ui.includes("scientificClassification"), false, "unsupported scientific classification field must not be sent");
  assert.ok(ui.includes("if (!libraryTaxonomy)"), "save must be blocked when taxonomy is unavailable");
});
