import { readOwnerSession } from "../_lib/admin-auth.js";

const CATEGORIES = new Set([
  "القرآن الكريم وعلومه",
  "الحديث الشريف وعلومه",
  "التنمية البشرية",
  "الطب التكميلي",
  "الأذكار والاتزان",
  "البحث العلمي",
  "موضوعات معرفية",
  "السيرة والتاريخ الإسلامي"
]);
const RESERVED_ID = "azkar-balance";
const RESERVED_TITLE = normalizeTitle("🌿 أثر الأذكار في الاتزان النفسي");
const ENERGY_TAGS = [
  "الطاقة_الحيوية", "العلم_والشريعة", "الطب_التكميلي", "العقيدة_والفكر",
  "الصحة_النفسية", "التداوي_الشرعي", "العلوم_الزائفة", "الفلسفات_الشرقية"
];
const isEnergyRelatedArticle = article => {
  const text = normalizeTitle([article?.title, article?.excerpt, article?.content].filter(Boolean).join(" "));
  return ["الطاقة الحيوية", "الفلسفات الشرقية", "العلوم الزائفة", "الطاقة الكونية", "الريكي", "الشاكرات", "البرانا"]
    .some(term => text.includes(normalizeTitle(term)));
};
const MAX_ARTICLES = 30;
const MAX_BODY_BYTES = 850000;
const ARTICLE_COLUMNS = [
  "id", "title", "category", "date", "excerpt", "content", "scheduled_at",
  "tags_json", "seo_title", "seo_description", "seo_keywords", "canonical_url", "og_image"
];

function normalizeTitle(value) {
  return String(value || "").toLocaleLowerCase("ar")
    .replace(/\p{Extended_Pictographic}/gu, "").replace(/[#*_~]/g, "")
    .replace(/[إأآ]/g, "ا").replace(/ى/g, "ي")
    .replace(/[\u064B-\u065F\u0670ـ]/g, "")
    .replace(/[\s:：،؛,.!?؟]+/g, " ").trim();
}

const json = (data, status = 200) => new Response(JSON.stringify(data), {
  status,
  headers: {
    "content-type": "application/json; charset=utf-8",
    "cache-control": "no-store",
    "x-content-type-options": "nosniff"
  }
});

function own(object, key) {
  return Object.prototype.hasOwnProperty.call(object, key);
}

function pick(object, names) {
  for (const name of names) if (own(object, name)) return { present: true, value: object[name] };
  return { present: false, value: undefined };
}

function normalizeTags(value) {
  const source = Array.isArray(value) ? value : String(value || "").split(/[،,\n]+|(?=#)/);
  return [...new Set(source.map(tag => String(tag || "").trim().replace(/^#+/, "").replace(/\s+/g, "_"))
    .filter(tag => tag && tag.length <= 80))].slice(0, 20);
}

function validSchedule(value) {
  const schedule = String(value || "");
  return /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d{1,3})?)?(?:Z|[+-]\d{2}:?\d{2})$/.test(schedule) &&
    Number.isFinite(Date.parse(schedule)) && Date.parse(schedule) > Date.now();
}

function validateCore(article, partial = false) {
  if (!article || typeof article !== "object" || Array.isArray(article)) throw new Error("بيانات المقال غير صالحة.");
  const required = ["title", "category", "date", "excerpt", "content"];
  if (!partial) {
    if (typeof article.title !== "string" || !article.title.trim() || article.title.length > 240 ||
        !CATEGORIES.has(article.category) ||
        typeof article.date !== "string" || !article.date.trim() || article.date.length > 80 ||
        typeof article.excerpt !== "string" || article.excerpt.length > 2000 ||
        typeof article.content !== "string" || !article.content.trim() || article.content.length > 200000) {
      throw new Error("عنوان المقال أو تصنيفه أو تاريخه أو ملخصه أو محتواه غير صالح.");
    }
    return;
  }
  const supplied = required.filter(key => own(article, key));
  if (!supplied.length && !["scheduledAt", "publishImmediately", "tags", "seoTitle", "seo_title",
      "seoDescription", "seo_description", "seoKeywords", "seo_keywords", "canonicalUrl",
      "canonical_url", "ogImage", "og_image", "classification"].some(key => own(article, key))) {
    throw new Error("لا توجد حقول محددة لتحديثها.");
  }
  if (own(article, "title") && (typeof article.title !== "string" || !article.title.trim() || article.title.length > 240)) {
    throw new Error("عنوان التحديث غير صالح.");
  }
  if (own(article, "category") && !CATEGORIES.has(article.category)) throw new Error("تصنيف التحديث غير معتمد.");
  if (own(article, "date") && (typeof article.date !== "string" || !article.date.trim() || article.date.length > 80)) {
    throw new Error("تاريخ التحديث غير صالح.");
  }
  if (own(article, "excerpt") && (typeof article.excerpt !== "string" || article.excerpt.length > 2000)) {
    throw new Error("ملخص التحديث غير صالح.");
  }
  if (own(article, "content") && (typeof article.content !== "string" || !article.content.trim() || article.content.length > 200000)) {
    throw new Error("محتوى التحديث غير صالح.");
  }
}

function validateUrl(value, label, max) {
  const text = String(value ?? "").trim().slice(0, max);
  if (text && !/^https:\/\//i.test(text)) throw new Error(label + " يجب أن يبدأ بـ https://");
  return text;
}

function createSnapshot(article) {
  validateCore(article, false);
  if (own(article, "publishImmediately") && typeof article.publishImmediately !== "boolean") {
    throw new Error("publishImmediately يجب أن تكون قيمة منطقية.");
  }
  const providedTags = normalizeTags(article.tags);
  const tags = isEnergyRelatedArticle(article)
    ? [...new Set([...ENERGY_TAGS, ...providedTags])]
    : providedTags;
  const seoTitle = String(article.seoTitle ?? article.seo_title ?? article.title).trim().slice(0, 240);
  const seoDescription = String(article.seoDescription ?? article.seo_description ?? article.excerpt).trim().slice(0, 500);
  const seoKeywords = String(article.seoKeywords ?? article.seo_keywords ?? tags.join(", ")).trim().slice(0, 1000);
  const canonicalUrl = validateUrl(article.canonicalUrl ?? article.canonical_url ?? "", "رابط canonical", 500);
  const ogImage = validateUrl(article.ogImage ?? article.og_image ?? "", "رابط صورة المشاركة", 1000);
  let scheduledAt = null;
  if (article.publishImmediately === true) {
    if (article.scheduledAt) throw new Error("المقال الفوري لا يحتاج موعدًا مجدولًا.");
  } else {
    if (!validSchedule(article.scheduledAt)) throw new Error("كل مقال غير فوري يحتاج موعد نشر مستقبليًا صالحًا.");
    scheduledAt = String(article.scheduledAt);
  }
  return {
    id: String(article.id),
    title: article.title.trim(),
    category: article.category,
    date: article.date,
    excerpt: article.excerpt,
    content: article.content,
    scheduled_at: scheduledAt,
    tags_json: JSON.stringify(tags),
    seo_title: seoTitle,
    seo_description: seoDescription,
    seo_keywords: seoKeywords,
    canonical_url: canonicalUrl,
    og_image: ogImage
  };
}

function updateSnapshot(current, patch) {
  validateCore(patch, true);
  if (own(patch, "publishImmediately") && typeof patch.publishImmediately !== "boolean") {
    throw new Error("publishImmediately في التحديث يجب أن تكون قيمة منطقية.");
  }
  const next = { ...current };
  for (const key of ["title", "category", "date", "excerpt", "content"]) {
    if (own(patch, key)) next[key] = key === "title" ? patch[key].trim() : patch[key];
  }

  const tags = pick(patch, ["tags"]);
  if (tags.present) {
    const providedTags = normalizeTags(tags.value);
    const finalTags = isEnergyRelatedArticle(next)
      ? [...new Set([...ENERGY_TAGS, ...providedTags])]
      : providedTags;
    next.tags_json = JSON.stringify(finalTags);
  }

  const seoTitle = pick(patch, ["seoTitle", "seo_title"]);
  if (seoTitle.present) next.seo_title = String(seoTitle.value ?? "").trim().slice(0, 240);
  const seoDescription = pick(patch, ["seoDescription", "seo_description"]);
  if (seoDescription.present) next.seo_description = String(seoDescription.value ?? "").trim().slice(0, 500);
  const seoKeywords = pick(patch, ["seoKeywords", "seo_keywords"]);
  if (seoKeywords.present) next.seo_keywords = String(seoKeywords.value ?? "").trim().slice(0, 1000);
  const canonical = pick(patch, ["canonicalUrl", "canonical_url"]);
  if (canonical.present) next.canonical_url = validateUrl(canonical.value, "رابط canonical", 500);
  const ogImage = pick(patch, ["ogImage", "og_image"]);
  if (ogImage.present) next.og_image = validateUrl(ogImage.value, "رابط صورة المشاركة", 1000);

  if (patch.publishImmediately === true) {
    if (own(patch, "scheduledAt") && patch.scheduledAt != null && patch.scheduledAt !== "") {
      throw new Error("التحديث الفوري لا يقبل موعدًا مجدولًا.");
    }
    next.scheduled_at = null;
  } else if (patch.publishImmediately === false) {
    if (!own(patch, "scheduledAt") || !validSchedule(patch.scheduledAt)) {
      throw new Error("حدد موعدًا مستقبليًا صالحًا عند اختيار النشر المجدول.");
    }
    next.scheduled_at = String(patch.scheduledAt);
  } else if (own(patch, "scheduledAt")) {
    if (patch.scheduledAt == null || patch.scheduledAt === "") {
      throw new Error("لا يجوز إلغاء الجدولة دون اختيار النشر الفوري صراحةً.");
    }
    if (validSchedule(patch.scheduledAt)) next.scheduled_at = String(patch.scheduledAt);
    else throw new Error("موعد النشر المحدد غير صالح أو ليس مستقبليًا.");
  }

  return next;
}

function sameSnapshot(actual, expected) {
  return ARTICLE_COLUMNS.every(column => (actual?.[column] ?? null) === (expected?.[column] ?? null));
}

async function digest(value) {
  const bytes = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return [...new Uint8Array(bytes)].map(byte => byte.toString(16).padStart(2, "0")).join("");
}

async function readOperation(db, requestId) {
  return db.prepare(
    "SELECT request_id,payload_hash,status,response_json FROM article_publish_operations WHERE request_id=?1"
  ).bind(requestId).first();
}

async function verifyExpectedRows(db, expectedRows, expectedClassifications = null) {
  if (
    !Array.isArray(expectedRows) ||
    expectedRows.length < 1 ||
    expectedRows.length > MAX_ARTICLES
  ) {
    return false;
  }

  const actualRows = await Promise.all(expectedRows.map(row =>
    db.prepare("SELECT id,title,category,date,excerpt,content,scheduled_at,tags_json,seo_title,seo_description,seo_keywords,canonical_url,og_image FROM articles WHERE id=?1")
      .bind(row.id).first()
  ));

  const articlesMatch = actualRows.every((row, index) => sameSnapshot(row, expectedRows[index]));
  if (!articlesMatch || !Array.isArray(expectedClassifications)) return articlesMatch;
  const actualClassifications = await Promise.all(expectedClassifications.map(item =>
    db.prepare("SELECT article_id,primary_section_id,primary_specialty_id,content_type_id FROM library_article_classification WHERE article_id=?1").bind(item.article_id).first()
  ));
  return actualClassifications.every((actual, index) => {
    const expected = expectedClassifications[index];
    if (expected?.unclassified === true) return actual === null;
    return Boolean(actual) && String(actual.primary_section_id) === String(expected.primary_section_id) &&
      (actual.primary_specialty_id ?? null) === (expected.primary_specialty_id ?? null) &&
      String(actual.content_type_id) === String(expected.content_type_id);
  });
}

async function recoverOperation(db, operation, payloadHash) {
  if (operation.payload_hash !== payloadHash) {
    return json({ error: "رقم العملية مستخدم مع محتوى مختلف؛ رُفضت إعادة التنفيذ.", requestId: operation.request_id }, 409);
  }
  if (operation.status === "verified") {
    const result = JSON.parse(operation.response_json);
    return json({ ...result, replayed: true });
  }
  const stored = JSON.parse(operation.response_json);
  const verified = await verifyExpectedRows(db, stored.expectedRows || [], stored.expectedClassifications);
  if (!verified) {
    return json({
      error: "العملية مسجلة لكن تعذر تأكيد جميع سجلاتها. لم تُعَد الكتابة؛ راجع الجرد قبل أي محاولة جديدة.",
      requestId: operation.request_id,
      verified: false
    }, 503);
  }
  await db.prepare(
    "UPDATE article_publish_operations SET status='verified',verified_at=CURRENT_TIMESTAMP,response_json=?1 WHERE request_id=?2 AND payload_hash=?3"
  ).bind(JSON.stringify(stored.publicResult), operation.request_id, payloadHash).run();
  return json({ ...stored.publicResult, replayed: true });
}

export async function onRequest({ request, env }) {
  if (request.method !== "POST") return json({ error: "Method not allowed." }, 405);
  const owner = await readOwnerSession(request, env);
  if (!owner) return json({ error: "Unauthorized." }, 401);
  const origin = request.headers.get("Origin");
  if (!origin || origin !== new URL(request.url).origin) return json({ error: "Cross-origin request rejected." }, 403);
  if (!(request.headers.get("Content-Type") || "").toLowerCase().startsWith("application/json")) {
    return json({ error: "Content-Type must be application/json." }, 415);
  }
  if (!env.DB) return json({ error: "D1 binding DB is not configured." }, 503);
  const length = Number(request.headers.get("Content-Length") || 0);
  if (length > MAX_BODY_BYTES) return json({ error: "حجم دفعة النشر يتجاوز الحد المسموح." }, 413);
  let operationRequestId = null;

  try {
    // Schema preflight is read-only. This endpoint never creates or alters database objects.
    await env.DB.prepare("SELECT id,title,category,date,excerpt,content,scheduled_at,tags_json,seo_title,seo_description,seo_keywords,canonical_url,og_image,updated_at FROM articles LIMIT 0").all();
    await env.DB.prepare("SELECT actor,action,article_id,details FROM article_admin_audit LIMIT 0").all();
    await env.DB.prepare("SELECT request_id,payload_hash,status,response_json FROM article_publish_operations LIMIT 0").all();
    await env.DB.prepare("SELECT operation_id,article_id,expected_updated_at FROM article_publish_update_targets LIMIT 0").all();
    let taxonomyReady = true;
    try {
      await env.DB.prepare("SELECT article_id,primary_section_id,primary_specialty_id,content_type_id FROM library_article_classification LIMIT 0").all();
      await env.DB.prepare("SELECT id,active FROM library_sections LIMIT 0").all();
      await env.DB.prepare("SELECT id,active,primary_section_id FROM library_specialties LIMIT 0").all();
      await env.DB.prepare("SELECT id,active FROM library_content_types LIMIT 0").all();
    } catch (_) {
      taxonomyReady = false;
    }

    const rawBody = await request.text();
    if (new TextEncoder().encode(rawBody).byteLength > MAX_BODY_BYTES) {
      return json({ error: "حجم دفعة النشر يتجاوز الحد المسموح." }, 413);
    }
    let body = null;
    try { body = JSON.parse(rawBody); } catch (_) {}
    if (!body || typeof body !== "object" || Array.isArray(body)) return json({ error: "Invalid JSON body." }, 400);
    const requestId = String(body.requestId || "");
    operationRequestId = requestId;
    if (!/^[A-Za-z0-9_-]{16,120}$/.test(requestId)) return json({ error: "requestId مطلوب ويجب أن يكون فريدًا وصالحًا." }, 400);

    if (body.action === "status") {
      const payloadHash = String(body.payloadHash || "");
      if (!/^[a-f0-9]{64}$/.test(payloadHash)) return json({ error: "payloadHash غير صالح." }, 400);
      const operation = await readOperation(env.DB, requestId);
      if (!operation) return json({ found: false, requestId });
      return recoverOperation(env.DB, operation, payloadHash);
    }

    if (body.action !== "bulk" || !Array.isArray(body.articles) ||
        body.articles.length < 1 || body.articles.length > MAX_ARTICLES) {
      return json({ error: "تقبل هذه القناة bulk من مقال واحد إلى 30 مقالًا." }, 400);
    }

    const payloadHash = await digest(JSON.stringify(body.articles));
    const prior = await readOperation(env.DB, requestId);
    if (prior) return recoverOperation(env.DB, prior, payloadHash);

    if (!taxonomyReady && body.articles.some(item =>
      (item?.operation === "create" && own(item.article || {}, "classification")) ||
      (item?.operation === "update" && own(item.patch || {}, "classification"))
    )) {
      return json({ error: "التصنيف الهرمي غير متاح في مخطط قاعدة البيانات الحالي؛ لم تُكتب أي بيانات. افحص migrations قبل المحاولة." }, 503);
    }

    const allRowsResult = await env.DB.prepare(
      "SELECT id,title,category,date,excerpt,content,scheduled_at,tags_json,seo_title,seo_description,seo_keywords,canonical_url,og_image,created_at,updated_at FROM articles"
    ).all();
    const allRows = allRowsResult.results || [];
    const byId = new Map(allRows.map(row => [String(row.id), row]));
    const [classificationResult, sectionResult, specialtyResult, contentTypeResult] = taxonomyReady ? await Promise.all([
      env.DB.prepare("SELECT article_id,primary_section_id,primary_specialty_id,content_type_id FROM library_article_classification").all(),
      env.DB.prepare("SELECT id,active FROM library_sections").all(),
      env.DB.prepare("SELECT id,active,primary_section_id FROM library_specialties").all(),
      env.DB.prepare("SELECT id,active FROM library_content_types").all()
    ]) : [{ results: [] }, { results: [] }, { results: [] }, { results: [] }];
    const classificationsByArticle = new Map((classificationResult.results || []).map(row => [String(row.article_id), row]));
    const activeSections = new Set((sectionResult.results || []).filter(row => Number(row.active) === 1).map(row => String(row.id)));
    const activeSpecialties = new Map((specialtyResult.results || []).filter(row => Number(row.active) === 1).map(row => [String(row.id), String(row.primary_section_id || "")]));
    const activeContentTypes = new Set((contentTypeResult.results || []).filter(row => Number(row.active) === 1).map(row => String(row.id)));
    const resolveClassification = (value, existing) => {
      if (value === undefined) return existing ? {
        article_id: String(existing.article_id),
        primary_section_id: String(existing.primary_section_id),
        primary_specialty_id: existing.primary_specialty_id == null ? null : String(existing.primary_specialty_id),
        content_type_id: String(existing.content_type_id)
      } : null;
      if (!value || typeof value !== "object" || Array.isArray(value)) throw new Error("بيانات التصنيف الهرمي غير صالحة؛ لا يمكن حذف التصنيف بإرسال قيمة فارغة.");
      const sectionId = String(value.primarySectionId || "");
      const specialtyId = value.primarySpecialtyId == null || value.primarySpecialtyId === "" ? null : String(value.primarySpecialtyId);
      const contentTypeId = String(value.contentTypeId || "");
      if (!activeSections.has(sectionId)) throw new Error("القسم الرئيسي المحدد غير موجود أو غير نشط.");
      if (!activeContentTypes.has(contentTypeId)) throw new Error("نوع المادة المحدد غير موجود أو غير نشط.");
      if (specialtyId && (!activeSpecialties.has(specialtyId) || activeSpecialties.get(specialtyId) !== sectionId)) throw new Error("التخصص المحدد غير نشط أو لا يتبع القسم الرئيسي المختار.");
      return { article_id: "", primary_section_id: sectionId, primary_specialty_id: specialtyId, content_type_id: contentTypeId };
    };
    const ids = new Set();
    const plannedTitles = new Map();
    const plans = [];

    for (const item of body.articles) {
      if (!item || typeof item !== "object" || Array.isArray(item) ||
          !["create", "update"].includes(item.operation)) {
        return json({ error: "كل عنصر يجب أن يحدد operation بقيمة create أو update." }, 400);
      }
      const articleId = item.operation === "create" ? String(item.article?.id || "") : String(item.id || "");
      if (!/^[A-Za-z0-9_-]{1,80}$/.test(articleId)) return json({ error: "معرّف مقال غير صالح." }, 400);
      if (ids.has(articleId)) return json({ error: "تكرر معرّف المقال داخل الدفعة: " + articleId }, 409);
      ids.add(articleId);

      if (item.operation === "create") {
        let expected;
        try { expected = createSnapshot(item.article); }
        catch (error) { return json({ error: error.message || "بيانات الإنشاء غير صالحة." }, 400); }
        if (expected.id !== articleId || articleId === RESERVED_ID ||
            normalizeTitle(expected.title) === RESERVED_TITLE) {
          return json({ error: "تعارض مع معرّف أو عنوان مرجعي محجوز." }, 409);
        }
        if (byId.has(articleId)) return json({ error: "معرّف الإنشاء موجود بالفعل: " + articleId }, 409);
        let classification;
        try { classification = resolveClassification(item.article.classification, null); }
        catch (error) { return json({ error: error.message }, 400); }
        if (classification) classification.article_id = articleId;
        plans.push({ operation: "create", id: articleId, expected, classification, current: null, publishedImmediately: item.article.publishImmediately === true });
      } else {
        const current = byId.get(articleId);
        if (!current) return json({ error: "لا يوجد مقال محفوظ بهذا المعرّف للتحديث: " + articleId }, 404);
        if (typeof item.expectedTitle !== "string" || item.expectedTitle !== current.title ||
            typeof item.expectedUpdatedAt !== "string" || item.expectedUpdatedAt !== current.updated_at) {
          return json({
            error: "تغيرت هوية المقال أو نسخته منذ إعداد الدفعة؛ أوقفنا التحديث لحماية التعديلات الأحدث.",
            id: articleId,
            currentTitle: current.title,
            currentUpdatedAt: current.updated_at
          }, 409);
        }
        let expected;
        try { expected = updateSnapshot(current, item.patch); }
        catch (error) { return json({ error: error.message || "بيانات التحديث غير صالحة." }, 400); }
        if (articleId === RESERVED_ID || normalizeTitle(expected.title) === RESERVED_TITLE) {
          return json({ error: "لا يمكن تعديل المقال المرجعي المحجوز من هذه القناة." }, 409);
        }
        let classification;
        try {
          const existingClassification = classificationsByArticle.get(articleId) || null;
          classification = resolveClassification(own(item.patch || {}, "classification") ? item.patch.classification : undefined, existingClassification);
        } catch (error) { return json({ error: error.message }, 400); }
        if (classification) classification.article_id = articleId;
        plans.push({
          operation: "update", id: articleId, expected, classification, current, expectedUpdatedAt: current.updated_at,
          publishedImmediately: item.patch.publishImmediately === true,
          scheduleChanged: own(item.patch, "scheduledAt") || own(item.patch, "publishImmediately")
        });
      }
    }

    // Resolve final-title conflicts across the full database and within this batch.
    const finalTitleById = new Map(allRows.map(row => [String(row.id), normalizeTitle(row.title)]));
    for (const plan of plans) finalTitleById.set(plan.id, normalizeTitle(plan.expected.title));
    for (const plan of plans) {
      const key = normalizeTitle(plan.expected.title);
      if (!key || key === RESERVED_TITLE) return json({ error: "عنوان مقال غير صالح أو محجوز." }, 409);
      for (const [otherId, otherKey] of finalTitleById) {
        if (otherId !== plan.id && otherKey === key) {
          return json({ error: "العنوان يتعارض مع مقال آخر محفوظ: " + plan.expected.title, duplicateId: otherId }, 409);
        }
      }
      if (plannedTitles.has(key)) return json({ error: "تكرر عنوان داخل الدفعة: " + plan.expected.title }, 409);
      plannedTitles.set(key, plan.id);
    }

    const publicResult = {
      ok: true,
      requestId,
      saved: plans.length,
      created: plans.filter(plan => plan.operation === "create").map(plan => plan.id),
      updated: plans.filter(plan => plan.operation === "update").map(plan => plan.id),
      ids: plans.map(plan => plan.id),
      immediatePublishedIds: plans.filter(plan => plan.publishedImmediately).map(plan => plan.id),
      verified: true
    };
    const expectedRows = plans.map(plan => plan.expected);
    const expectedClassifications = taxonomyReady
      ? plans.map(plan => plan.classification || { article_id: plan.id, unclassified: true })
      : null;
    const committedRecord = JSON.stringify({ publicResult, expectedRows, expectedClassifications });
    const timestamp = new Date().toISOString();
    const statements = [
      env.DB.prepare(
        "INSERT INTO article_publish_operations(request_id,payload_hash,status,response_json) VALUES(?1,?2,'committed',?3)"
      ).bind(requestId, payloadHash, committedRecord)
    ];

    const updatePlans = plans.filter(plan => plan.operation === "update");
    if (updatePlans.length) {
      const targetValues = updatePlans.flatMap(plan => [requestId, plan.id, plan.expectedUpdatedAt]);
      const targetPlaceholders = updatePlans.map((_, index) =>
        "(?" + (index * 3 + 1) + ",?" + (index * 3 + 2) + ",?" + (index * 3 + 3) + ")"
      ).join(",");
      statements.push(env.DB.prepare(
        "INSERT INTO article_publish_update_targets(operation_id,article_id,expected_updated_at) VALUES " + targetPlaceholders
      ).bind(...targetValues));
    }

    for (const plan of plans) {
      const row = plan.expected;
      if (plan.operation === "create") {
        statements.push(env.DB.prepare(
          "INSERT INTO articles(id,title,category,date,excerpt,content,scheduled_at,tags_json,seo_title,seo_description,seo_keywords,canonical_url,og_image,updated_at) VALUES(?1,?2,?3,?4,?5,?6,?7,?8,?9,?10,?11,?12,?13,?14)"
        ).bind(row.id,row.title,row.category,row.date,row.excerpt,row.content,row.scheduled_at,row.tags_json,row.seo_title,row.seo_description,row.seo_keywords,row.canonical_url,row.og_image,timestamp));
      } else {
        statements.push(env.DB.prepare(
          "UPDATE articles SET title=?1,category=?2,date=?3,excerpt=?4,content=?5,scheduled_at=?6,tags_json=?7,seo_title=?8,seo_description=?9,seo_keywords=?10,canonical_url=?11,og_image=?12,updated_at=?13 WHERE id=?14 AND updated_at=?15"
        ).bind(row.title,row.category,row.date,row.excerpt,row.content,row.scheduled_at,row.tags_json,row.seo_title,row.seo_description,row.seo_keywords,row.canonical_url,row.og_image,timestamp,row.id,plan.expectedUpdatedAt));
      }
      if (plan.classification) {
        statements.push(env.DB.prepare(
          "INSERT INTO library_article_classification(article_id,primary_section_id,primary_specialty_id,content_type_id) VALUES(?1,?2,?3,?4) ON CONFLICT(article_id) DO UPDATE SET primary_section_id=excluded.primary_section_id,primary_specialty_id=excluded.primary_specialty_id,content_type_id=excluded.content_type_id,updated_at=CURRENT_TIMESTAMP"
        ).bind(row.id,plan.classification.primary_section_id,plan.classification.primary_specialty_id,plan.classification.content_type_id));
      }
      statements.push(env.DB.prepare(
        "INSERT INTO article_admin_audit(actor,action,article_id,details) VALUES(?1,?2,?3,?4)"
      ).bind(owner.login,plan.operation === "create" ? (row.scheduled_at ? "bulk_create_schedule" : "bulk_create_publish") :
        (plan.publishedImmediately ? "bulk_update_publish" : (plan.scheduleChanged ? "bulk_update_schedule" : "bulk_update")),row.id,
        JSON.stringify({ requestId, operation: plan.operation, previousUpdatedAt: plan.current?.updated_at || null }).slice(0,500)));
    }

    if (updatePlans.length) {
      statements.push(env.DB.prepare(
        "DELETE FROM article_publish_update_targets WHERE operation_id=?1"
      ).bind(requestId));
    }

    try {
      await env.DB.batch(statements);
    } catch (error) {
      // A duplicate request racing with another identical request is recovered by its ledger entry.
      const raced = await readOperation(env.DB, requestId);
      if (raced) return recoverOperation(env.DB, raced, payloadHash);
      throw error;
    }

    const verified = await verifyExpectedRows(env.DB, expectedRows, expectedClassifications);
    if (!verified) {
      return json({
        error: "تم تسجيل العملية، لكن لم يكتمل التحقق من جميع السجلات. لا تعاود الإرسال؛ استخدم requestId نفسه للاستعلام عن النتيجة.",
        requestId,
        verified: false
      }, 503);
    }

    await env.DB.prepare(
      "UPDATE article_publish_operations SET status='verified',verified_at=CURRENT_TIMESTAMP,response_json=?1 WHERE request_id=?2 AND payload_hash=?3"
    ).bind(JSON.stringify(publicResult),requestId,payloadHash).run();

    return json(publicResult);
  } catch (error) {
    const requestId = operationRequestId || crypto.randomUUID();
    console.error("[articles-bulk] request failed", requestId, error);
    const message = String(error?.message || error);
    if (message.includes("ALABQRI_UPDATE_CONFLICT")) {
      return json({ error: "تغير أحد المقالات أثناء تجهيز الدفعة؛ أُلغيت المعاملة كاملة دون تطبيق تحديثات جزئية." }, 409);
    }
    return json({
      error: "تعذر تنفيذ عملية النشر الموحدة. راجع سجل Cloudflare باستخدام رقم التتبع.",
      requestId
    }, 500);
  }
}
