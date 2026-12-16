import { readOwnerSession } from "../../_lib/admin-auth.js";

const OWNER_LOGIN = "alabqry55";
const json = (data, status = 200) => new Response(JSON.stringify(data), {
  status,
  headers: {
    "content-type": "application/json; charset=utf-8",
    "cache-control": "no-store",
    "x-content-type-options": "nosniff",
    "referrer-policy": "no-referrer"
  }
});
const validId = value => typeof value === "string" && /^[A-Za-z0-9_-]{1,80}$/.test(value);
const bounded = (value, max) => typeof value === "string" && value.length <= max;
const validSchedule = value => {
  if (value == null || value === "") return true;
  return typeof value === "string" && value.length <= 40 &&
    /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d{1,3})?)?(?:Z|[+-]\d{2}:?\d{2})$/.test(value) &&
    Number.isFinite(Date.parse(value)) && Date.parse(value) > Date.now();
};

async function audit(db, actor, articleId, action, fromState, toState, note) {
  await db.prepare(
    "INSERT INTO article_workflow_events(article_id,actor,action,from_state,to_state,note) VALUES(?1,?2,?3,?4,?5,?6)"
  ).bind(articleId, actor, action, fromState || null, toState || null, note).run();
  await db.prepare(
    "INSERT INTO article_admin_audit(actor,action,article_id,details) VALUES(?1,?2,?3,?4)"
  ).bind(actor, "workflow:" + action, articleId, JSON.stringify({ from: fromState || null, to: toState || null, note })).run();
}

async function preflight(db) {
  await db.prepare("SELECT id FROM articles LIMIT 0").all();
  await db.prepare("SELECT article_id,primary_section_id,primary_specialty_id,content_type_id,editorial_status FROM library_article_classification LIMIT 0").all();
  await db.prepare("SELECT id,name,active FROM library_sections LIMIT 0").all();
  await db.prepare("SELECT id,name,active,primary_section_id FROM library_specialties LIMIT 0").all();
  await db.prepare("SELECT id,name,active FROM library_content_types LIMIT 0").all();
  await db.prepare("SELECT article_id,state,requires_scientific_review,version FROM article_workflow LIMIT 0").all();
  await db.prepare("SELECT article_id,actor,action FROM article_workflow_events LIMIT 0").all();
  await db.prepare("SELECT actor,action,article_id,details FROM article_admin_audit LIMIT 0").all();
}

async function classify(db, actor, body) {
  const { articleId, sectionId, specialtyId = null, contentTypeId, requiresScientificReview = false, note = "" } = body;
  if (!validId(articleId) || !validId(sectionId) || !validId(contentTypeId) ||
      (specialtyId !== null && !validId(specialtyId)) ||
      typeof requiresScientificReview !== "boolean" || !bounded(note, 2000)) {
    return json({ error: "بيانات التصنيف غير صالحة." }, 400);
  }
  const article = await db.prepare("SELECT id,scheduled_at FROM articles WHERE id=?1").bind(articleId).first();
  if (!article) return json({ error: "المقال غير موجود." }, 404);
  const section = await db.prepare("SELECT id FROM library_sections WHERE id=?1 AND active=1").bind(sectionId).first();
  const type = await db.prepare("SELECT id FROM library_content_types WHERE id=?1 AND active=1").bind(contentTypeId).first();
  if (!section || !type) return json({ error: "القسم أو نوع المحتوى غير موجود أو غير نشط." }, 400);
  if (specialtyId) {
    const specialty = await db.prepare("SELECT id FROM library_specialties WHERE id=?1 AND active=1 AND primary_section_id=?2")
      .bind(specialtyId, sectionId).first();
    if (!specialty) return json({ error: "التخصص غير نشط أو لا يتبع القسم المختار." }, 400);
  }
  const current = await db.prepare("SELECT state FROM article_workflow WHERE article_id=?1").bind(articleId).first();
  if (current && !["draft", "pending_editorial_review", "needs_editorial_revision"].includes(current.state)) {
    return json({ error: "لا يمكن تعديل التصنيف بعد بدء المراجعة العلمية أو الاعتماد أو النشر؛ أعد المقال إلى المسودة أولًا." }, 409);
  }
  await db.batch([
    db.prepare(`INSERT INTO library_article_classification
      (article_id,primary_section_id,primary_specialty_id,content_type_id,editorial_status,editorial_note)
      VALUES(?1,?2,?3,?4,'pending_review',?5)
      ON CONFLICT(article_id) DO UPDATE SET
        primary_section_id=excluded.primary_section_id,
        primary_specialty_id=excluded.primary_specialty_id,
        content_type_id=excluded.content_type_id,
        editorial_status='pending_review',
        editorial_note=excluded.editorial_note,
        updated_at=CURRENT_TIMESTAMP`).bind(articleId, sectionId, specialtyId, contentTypeId, note),
    db.prepare(`INSERT INTO article_workflow(article_id,state,requires_scientific_review,note,scheduled_at)
      VALUES(?1,'pending_editorial_review',?2,?3,?4)
      ON CONFLICT(article_id) DO UPDATE SET
        state='pending_editorial_review',
        scheduled_at=excluded.scheduled_at,
        requires_scientific_review=excluded.requires_scientific_review,
        note=excluded.note,
        version=article_workflow.version+1,
        updated_at=CURRENT_TIMESTAMP`).bind(articleId, requiresScientificReview ? 1 : 0, note, article.scheduled_at || null)
  ]);
  await audit(db, actor, articleId, "classify", current?.state, "pending_editorial_review", note);
  return json({ ok: true, articleId, state: "pending_editorial_review" });
}

const TRANSITIONS = {
  pending_editorial_review: new Set(["needs_editorial_revision", "pending_scientific_review", "approved"]),
  needs_editorial_revision: new Set(["pending_editorial_review"]),
  pending_scientific_review: new Set(["needs_scientific_revision", "approved"]),
  needs_scientific_revision: new Set(["pending_scientific_review"]),
  approved: new Set(["pending_editorial_review", "withdrawn"]),
  published: new Set(["withdrawn"]),
  withdrawn: new Set(["pending_editorial_review"])
};

async function transition(db, actor, body) {
  const { articleId, toState, note = "", expectedVersion } = body;
  if (!validId(articleId) || typeof toState !== "string" || !bounded(note, 2000) ||
      !Number.isInteger(expectedVersion) || expectedVersion < 1) {
    return json({ error: "بيانات انتقال الحالة غير صالحة؛ يلزم expectedVersion." }, 400);
  }
  const current = await db.prepare("SELECT state,requires_scientific_review,version FROM article_workflow WHERE article_id=?1")
    .bind(articleId).first();
  if (!current) return json({ error: "لا توجد دورة مراجعة لهذا المقال؛ احفظ تصنيفه أولًا." }, 409);
  if (current.version !== expectedVersion) return json({ error: "تغيرت حالة المقال منذ فتحه؛ أعد تحميله قبل اتخاذ القرار." }, 409);
  if (!TRANSITIONS[current.state]?.has(toState)) return json({ error: "انتقال الحالة المطلوب غير مسموح." }, 409);
  if (toState === "approved" && current.requires_scientific_review && current.state !== "pending_scientific_review") {
    return json({ error: "هذا المقال يتطلب اجتياز المراجعة العلمية أولًا." }, 409);
  }
  if (toState === "approved" && current.requires_scientific_review && current.state === "pending_scientific_review") {
    // Approval after scientific review is recorded below; the transition itself is permitted.
  }
  const result = await db.prepare(
    "UPDATE article_workflow SET state=?1, version=version+1, note=?2, editorial_reviewer=CASE WHEN ?5='pending_editorial_review' THEN ?6 ELSE editorial_reviewer END, scientific_reviewer=CASE WHEN ?5='pending_scientific_review' THEN ?6 ELSE scientific_reviewer END, approver=CASE WHEN ?1='approved' THEN ?6 ELSE approver END, updated_at=CURRENT_TIMESTAMP WHERE article_id=?3 AND version=?4"
  ).bind(toState, note, articleId, expectedVersion, current.state, actor).run();
  if (!result.success || result.meta?.changes !== 1) return json({ error: "تعذر حفظ القرار بسبب تعارض متزامن." }, 409);
  const currentClassificationStatus = toState === "approved" ? "approved" :
    toState === "needs_scientific_revision" ? "needs_scientific_review" :
    toState === "needs_editorial_revision" ? "needs_editorial_review" : "pending_review";
  await db.prepare("UPDATE library_article_classification SET editorial_status=?1,editorial_note=?2,updated_at=CURRENT_TIMESTAMP WHERE article_id=?3")
    .bind(currentClassificationStatus, note, articleId).run();
  await audit(db, actor, articleId, "transition", current.state, toState, note);
  return json({ ok: true, articleId, fromState: current.state, state: toState, version: expectedVersion + 1 });
}

async function publish(db, actor, body) {
  const { articleId, scheduledAt = null, expectedVersion } = body;
  if (!validId(articleId) || !validSchedule(scheduledAt) ||
      !Number.isInteger(expectedVersion) || expectedVersion < 1) {
    return json({ error: "بيانات النشر أو الجدولة غير صالحة." }, 400);
  }
  const current = await db.prepare("SELECT state,version FROM article_workflow WHERE article_id=?1").bind(articleId).first();
  if (!current || current.state !== "approved") return json({ error: "لا يمكن النشر قبل اكتمال الاعتماد." }, 409);
  if (current.version !== expectedVersion) return json({ error: "تغيرت حالة المقال؛ أعد تحميله." }, 409);
  const article = await db.prepare("SELECT id FROM articles WHERE id=?1").bind(articleId).first();
  if (!article) return json({ error: "المقال غير موجود." }, 404);
  const nextState = scheduledAt ? "approved" : "published";
  const batch = await db.batch([
    db.prepare("UPDATE article_workflow SET state=?1,scheduled_at=?2,published_by=?3,published_at=CASE WHEN ?1='published' THEN CURRENT_TIMESTAMP ELSE published_at END,version=version+1,updated_at=CURRENT_TIMESTAMP WHERE article_id=?4 AND version=?5 AND state='approved'")
      .bind(nextState, scheduledAt, actor, articleId, expectedVersion),
    db.prepare("UPDATE articles SET scheduled_at=?1,updated_at=CURRENT_TIMESTAMP WHERE id=?2 AND EXISTS (SELECT 1 FROM article_workflow w WHERE w.article_id=articles.id AND w.state=?3 AND w.version=?4)")
      .bind(scheduledAt, articleId, nextState, expectedVersion + 1)
  ]);
  if (batch[0]?.meta?.changes !== 1 || batch[1]?.meta?.changes !== 1) return json({ error: "تعارض أثناء النشر؛ أعد تحميل الحالة." }, 409);
  await audit(db, actor, articleId, scheduledAt ? "schedule" : "publish", "approved", nextState, "");
  return json({ ok: true, articleId, state: nextState, scheduledAt });
}

export async function onRequest({ request, env }) {
  if (request.method !== "GET" && request.method !== "POST") return json({ error: "Method not allowed." }, 405);
  const owner = await readOwnerSession(request, env);
  if (!owner || owner.login !== OWNER_LOGIN) return json({ error: "Unauthorized." }, 401);
  if (!env.DB) return json({ error: "D1 binding DB is not configured." }, 503);
  if (request.method === "GET") {
    try {
      await preflight(env.DB);
      const rows = await env.DB.prepare(`SELECT w.article_id,a.title,w.state,w.requires_scientific_review,
        w.editorial_reviewer,w.scientific_reviewer,w.approver,w.published_by,w.published_at,
        w.scheduled_at,w.note,w.version,w.updated_at,
        c.primary_section_id,c.primary_specialty_id,c.content_type_id,c.editorial_status
        FROM article_workflow w JOIN articles a ON a.id=w.article_id
        LEFT JOIN library_article_classification c ON c.article_id=w.article_id
        ORDER BY w.updated_at DESC,w.article_id ASC LIMIT 300`).all();
      return json({ ok: true, items: rows.results || [] });
    } catch (error) {
      const requestId = crypto.randomUUID();
      console.error("[article-workflow] read failed", requestId, error);
      return json({ error: "تعذر تحميل حالات المراجعة.", requestId }, 500);
    }
  }
  const origin = request.headers.get("Origin");
  if (!origin || origin !== new URL(request.url).origin) return json({ error: "Cross-origin request rejected." }, 403);
  if (!(request.headers.get("Content-Type") || "").toLowerCase().startsWith("application/json")) {
    return json({ error: "Content-Type must be application/json." }, 415);
  }
  try {
    await preflight(env.DB);
    const body = await request.json().catch(() => null);
    if (!body || typeof body !== "object" || Array.isArray(body)) return json({ error: "Invalid JSON body." }, 400);
    if (body.action === "classify") return await classify(env.DB, owner.login, body);
    if (body.action === "transition") return await transition(env.DB, owner.login, body);
    if (body.action === "publish") return await publish(env.DB, owner.login, body);
    return json({ error: "Unsupported workflow action." }, 400);
  } catch (error) {
    const requestId = crypto.randomUUID();
    console.error("[article-workflow] request failed", requestId, error);
    return json({ error: "تعذر تنفيذ عملية دورة المقال.", requestId }, 500);
  }
}
