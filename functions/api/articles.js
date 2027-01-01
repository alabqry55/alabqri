import { scheduledArticles } from "../_lib/articles-schedule-2026.js";
import { readOwnerSession } from "../_lib/admin-auth.js";
/** Cloudflare Pages Function: D1-backed articles library. */
const CATEGORIES = new Set(["القرآن الكريم وعلومه","الحديث الشريف وعلومه","السيرة والتاريخ الإسلامي","العقيدة والفقه والعلوم الشرعية","التنمية البشرية","الطب التكميلي","الأذكار والاتزان","الأسرة والتربية والعلاقات الإنسانية","البحث العلمي","موضوعات معرفية"]);
const json = (data, status = 200) => new Response(JSON.stringify(data), {status, headers:{"content-type":"application/json; charset=utf-8","cache-control":"no-store","x-content-type-options":"nosniff"}});
const validId = id => typeof id === "string" && /^[A-Za-z0-9_-]{1,80}$/.test(id);

const canonicalAzkarArticle = {
  id: "azkar-balance",
  title: "🌿 أثر الأذكار في الاتزان النفسي",
  category: "الأذكار والاتزان",
  date: "15 سبتمبر 2026",
  excerpt: "قراءة معرفية في صلة المداومة على الذكر بالانتباه والسكينة وتنظيم الاستجابة للضغوط، ضمن الإطار الإيماني، مع التمييز بين المعنى الروحي والفرضيات العلمية.",
  content: `🌿 أثر الأذكار في الاتزان النفسي

مقدمة
يمثّل الذكر في حياة المسلم ممارسة إيمانية ذات معنى، وقد يساعد الانتظام فيه بعض الأشخاص على استعادة الانتباه، وتذكّر القيم التي يستندون إليها، والتعامل مع الضغوط بقدر أكبر من الوعي والطمأنينة. ويمكن وصف هذا الدور — على سبيل التقريب لا بوصفه مصطلحًا تشخيصيًا — بأنه «ارتكاز إدراكي» (Cognitive Anchoring): أي إعادة توجيه الانتباه إلى معنى ثابت ومقصود بدل الانجراف المستمر وراء الأفكار المقلقة.

أولًا: الحدّ من الاجترار الفكري (Mental Rumination)
الاجترار هو الدوران المتكرر حول فكرة أو تجربة مزعجة دون الوصول إلى حل عملي. وقد تمنح المداومة على الذكر الشخص نقطة انتباه مقصودة يعود إليها عندما يلاحظ أنه عالق في دائرة التفكير. وتكرار الألفاظ مع استحضار معناها قد يساعد على تحويل الانتباه مؤقتًا من تكرار الفكرة إلى نشاط ذهني أكثر تنظيمًا، كما قد يدعم الإحلال الإدراكي؛ أي اختيار استجابة أكثر نفعًا بدل الاسترسال التلقائي مع كل خاطر.

ولا يعني ذلك أن الذكر يمحو الأفكار الصعبة أو يمنع عودتها، بل يمكن أن يكون وسيلة للتعامل معها برفق: ملاحظة الفكرة دون التسليم بأنها حقيقة مطلقة، ثم العودة إلى الحاضر واتخاذ خطوة عملية مناسبة عند الحاجة.

ثانيًا: تعزيز الشعور بالأمان وتنظيم الاستجابة للضغط
ترتبط الطمأنينة لدى المؤمن بمعنى التوكل والرجاء والاتصال بالله، وقد تساعد الممارسة الهادئة المنتظمة بعض الناس على تهدئة التوتر واستعادة الشعور بالثبات. ومن الناحية النفسية، يمكن للتركيز الهادئ وتكرار عبارة ذات معنى أن يدعما الاسترخاء وتنظيم الانتباه. أما الجهاز العصبي الودّي ونظير الودّي فيشاركان في تنظيم الاستجابة للضغط والراحة، لكن لا يصح الجزم بأن كل ذكر يفعّل مسارًا عصبيًا محددًا أو يخفض هرمون الكورتيزول لدى كل شخص؛ فالتأثيرات تختلف بحسب الفرد والسياق، وتحتاج الادعاءات الفسيولوجية المحددة إلى أدلة مباشرة.

الطمأنينة هنا ليست إنكارًا للمشكلة أو بديلًا عن طلب المساعدة، وإنما مورد معنوي يمكن أن يجتمع مع التفكير الواقعي، والتواصل الداعم، والعلاج المتخصص إذا استدعت الحالة ذلك.

ثالثًا: بناء إيقاع يومي أكثر استقرارًا
توزيع الأذكار على أوقات اليوم قد يهيئ محطات منتظمة للتوقف القصير واستعادة القصد. ويساعد الروتين الواضح بعض الأشخاص على تقليل التشتت وتذكّر الأولويات، كما يمكن أن يتيح مساحة لمراجعة المشاعر قبل الاستجابة لها. ومع الاستمرار، قد يصبح هذا التوقف فرصة للتدرّب على الثبات الانفعالي والمرونة النفسية؛ أي القدرة على التكيف مع التغير والعودة إلى السلوك المتزن بعد المواقف الصعبة.

ولا تُقاس جودة الممارسة بعدد الألفاظ وحده، بل بحضور القلب وفهم المعنى قدر المستطاع، وبما ينعكس على السلوك من رحمة ومسؤولية واتزان، من غير تحميل النفس ما لا تطيق أو تحويل العبادة إلى مصدر ضغط إضافي.

مسار السكينة: ثلاثة أبعاد متكاملة
• الإدراك والوعي: ملاحظة الخواطر والمشاعر، والتمييز بين الفكرة والواقع، وإعادة توجيه الانتباه إلى ما يمكن فعله الآن.
• الشعور بالأمان: استحضار معاني التوكل والرجاء، والاستفادة من لحظات الذكر لاستعادة الهدوء دون إنكار أسباب القلق.
• التكيف والقبول: التعامل مع ما لا يمكن تغييره بوعي، والعمل على ما يمكن تغييره بخطوات عملية، وطلب المساندة عند الحاجة.

خاتمة
يمكن النظر إلى الذكر بوصفه ممارسة إيمانية واعية تجمع بين المعنى الروحي والحضور الذهني. وقد يجد فيه الإنسان موردًا للسكينة وتنظيم الانتباه ومراجعة الاستجابة للمواقف، مع اختلاف التجربة من شخص إلى آخر. وهو لا يغني عن معالجة الأسباب الواقعية للضيق أو الاستعانة بالمختصين عند الحاجة، بل يمكن أن يتكامل معهما ضمن حياة متوازنة ومسؤولة.

تنبيه معرفي: ما ورد عن الاجترار والانتباه وتنظيم الاستجابة للضغط وصفٌ لاحتمالات نفسية عامة، وليس إثباتًا لآلية عصبية محددة أو علاجًا مضمونًا. ولا تُنسب نتائج مثل خفض الكورتيزول أو تنشيط مسار عصبي بعينه إلى الذكر على نحو قطعي دون دراسات مباشرة موثوقة.`
};

const canonicalArticles = [canonicalAzkarArticle];
const ENERGY_TAGS = ["#الطاقة_الحيوية","#العلم_والشريعة","#الطب_التكميلي","#العقيدة_والفكر","#الصحة_النفسية","#التداوي_الشرعي","#العلوم_الزائفة","#الفلسفات_الشرقية"];
const isEnergyRelatedArticle = article => {
  const text = normalizeTitle([article?.title,article?.excerpt,article?.content].filter(Boolean).join(" "));
  return ["الطاقة الحيوية","الفلسفات الشرقية","العلوم الزائفة","الطاقة الكونية","الريكي","الشاكرات","البرانا"].some(term => text.includes(normalizeTitle(term)));
};
const normalizeTags = value => {
  const source = Array.isArray(value) ? value : String(value || "").split(/[،,\n]+|(?=#)/);
  return [...new Set(source.map(tag => String(tag || "").trim().replace(/^#+/,"").replace(/\s+/g,"_"))
    .filter(tag => tag && tag.length <= 80))].slice(0,20);
};
const articleMetadata = article => {
  let storedTags = [];
  try { storedTags = article?.tags_json ? JSON.parse(article.tags_json) : article?.tags || []; } catch (_) {}
  const tags = normalizeTags(storedTags);
  const finalTags = isEnergyRelatedArticle(article) ? [...new Set([...ENERGY_TAGS.map(tag => tag.slice(1)),...tags])] : tags;
  return {
    tags: finalTags.map(tag => "#" + tag),
    seo_title: String(article?.seo_title || article?.title || "").slice(0,240),
    seo_description: String(article?.seo_description || article?.excerpt || "").slice(0,500),
    seo_keywords: String(article?.seo_keywords || finalTags.join(", ")).slice(0,1000),
    canonical_url: String(article?.canonical_url || "").slice(0,500),
    og_image: String(article?.og_image || "").slice(0,1000)
  };
};
const metadataForSave = article => {
  const providedTags = normalizeTags(article?.tags);
  const tags = isEnergyRelatedArticle(article) ? [...new Set([...ENERGY_TAGS.map(tag => tag.slice(1)),...providedTags])] : providedTags;
  const seoTitle = String(article?.seoTitle || article?.seo_title || article?.title || "").trim().slice(0,240);
  const seoDescription = String(article?.seoDescription || article?.seo_description || article?.excerpt || "").trim().slice(0,500);
  const seoKeywords = String(article?.seoKeywords || article?.seo_keywords || tags.join(", ")).trim().slice(0,1000);
  const canonicalUrl = String(article?.canonicalUrl || article?.canonical_url || "").trim().slice(0,500);
  const ogImage = String(article?.ogImage || article?.og_image || "").trim().slice(0,1000);
  if (canonicalUrl && !/^https:\/\//i.test(canonicalUrl)) throw new Error("رابط canonical يجب أن يبدأ بـ https://");
  if (ogImage && !/^https:\/\//i.test(ogImage)) throw new Error("رابط صورة المشاركة يجب أن يبدأ بـ https://");
  return {tags,seoTitle,seoDescription,seoKeywords,canonicalUrl,ogImage};
};
const normalizeTitle = value => String(value || "").toLocaleLowerCase("ar")
  .replace(/\p{Extended_Pictographic}/gu, "").replace(/[#*_~]/g, "")
  .replace(/[إأآ]/g, "ا").replace(/ى/g, "ي").replace(/[\u064B-\u065F\u0670ـ]/g, "")
  .replace(/[\s:：،؛,.!?؟]+/g, " ").trim();
const isHijamaArticle = article => {
  const title = normalizeTitle(article?.title);
  return title.includes(normalizeTitle("الحجامة")) && title.includes(normalizeTitle("الطب النبوي"));
};
const sameArticle = (article, canonical) =>
  String(article?.id || "") === canonical.id ||
  normalizeTitle(article?.title) === normalizeTitle(canonical.title) ||
  (canonical.id === canonicalAzkarArticle.id &&
    normalizeTitle(article?.title).includes("اثر الاذكار في الاتزان النفسي"));

async function ensureTable(db) {
  await db.prepare(`CREATE TABLE IF NOT EXISTS articles (
    id TEXT PRIMARY KEY, title TEXT NOT NULL, category TEXT NOT NULL,
    date TEXT NOT NULL, excerpt TEXT NOT NULL DEFAULT '', content TEXT NOT NULL,
    scheduled_at TEXT,
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
  )`).run();
}
async function ensureAuditTable(db) {
  await db.prepare(`CREATE TABLE IF NOT EXISTS article_admin_audit (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    actor TEXT NOT NULL,
    action TEXT NOT NULL,
    article_id TEXT,
    details TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
  )`).run();
  await db.prepare("CREATE INDEX IF NOT EXISTS idx_article_admin_audit_created ON article_admin_audit(created_at DESC)").run();
}
async function ensureScheduleColumn(db) {
  try {
    await db.prepare("ALTER TABLE articles ADD COLUMN scheduled_at TEXT").run();
  } catch (error) {
    if (!/duplicate column name/i.test(String(error?.message || error))) throw error;
  }
}
async function ensureArticleMetadataColumns(db) {
  const columns = [["tags_json","TEXT NOT NULL DEFAULT '[]'"],["seo_title","TEXT"],["seo_description","TEXT"],["seo_keywords","TEXT"],["canonical_url","TEXT"],["og_image","TEXT"]];
  for (const [name,definition] of columns) {
    try { await db.prepare("ALTER TABLE articles ADD COLUMN " + name + " " + definition).run(); }
    catch (error) { if (!/duplicate column name/i.test(String(error?.message || error))) throw error; }
  }
  const tagsJson = JSON.stringify(ENERGY_TAGS.map(tag => tag.slice(1)));
  await db.prepare("UPDATE articles SET tags_json=CASE WHEN tags_json IS NULL OR tags_json='[]' OR tags_json='' THEN ?1 ELSE tags_json END,seo_title=COALESCE(NULLIF(seo_title,''),title),seo_description=COALESCE(NULLIF(seo_description,''),excerpt),seo_keywords=COALESCE(NULLIF(seo_keywords,''),?2) WHERE (title LIKE '%الطاقة الحيوية%' OR excerpt LIKE '%الطاقة الحيوية%' OR content LIKE '%الطاقة الحيوية%' OR title LIKE '%الفلسفات الشرقية%' OR content LIKE '%الفلسفات الشرقية%' OR title LIKE '%العلوم الزائفة%' OR content LIKE '%العلوم الزائفة%' OR title LIKE '%الريكي%' OR content LIKE '%الريكي%' OR title LIKE '%الشاكرات%' OR content LIKE '%الشاكرات%' OR title LIKE '%البرانا%' OR content LIKE '%البرانا%' OR title LIKE '%الطاقة الكونية%' OR content LIKE '%الطاقة الكونية%')").bind(tagsJson,ENERGY_TAGS.join(", ")).run();
}

export async function onRequest({request, env}) {
  const ownerSession = await readOwnerSession(request, env);
  const isAdmin = Boolean(ownerSession);
  // Reject every write before touching the database unless the owner session is valid.
  if (request.method !== "GET" && request.method !== "POST") return json({error:"Method not allowed."},405);
  if (request.method === "POST" && !isAdmin) return json({error:"Unauthorized."},401);
  if (request.method === "POST") {
    const origin = request.headers.get("Origin");
    if (!origin || origin !== new URL(request.url).origin) return json({error:"Cross-origin request rejected."},403);
    if (!(request.headers.get("Content-Type")||"").toLowerCase().startsWith("application/json")) return json({error:"Content-Type must be application/json."},415);
  }
  // Read-only fallback keeps the canonical article visible in preview environments
  // where the D1 binding is not attached. Writes still require a configured database.
  if (!env.DB) {
    if (request.method === "GET") return json({articles:[canonicalAzkarArticle], fallback:true});
    return json({error:"D1 binding DB is not configured."},500);
  }
  try {
    // GET requests are strictly read-only: no DDL, migrations, audit writes, or row deletion.
    // Prepare the schema only when an authenticated owner submits a write.
    if (request.method === "POST") {
      await ensureTable(env.DB);
      await ensureAuditTable(env.DB);
      await ensureScheduleColumn(env.DB);
      await ensureArticleMetadataColumns(env.DB);
    }
    if (request.method === "GET") {
      let allResults = [];
      let hasScheduleColumn = true;
      try {
        const response = await env.DB.prepare("SELECT id,title,category,date,excerpt,content,scheduled_at,tags_json,seo_title,seo_description,seo_keywords,canonical_url,og_image,created_at,updated_at FROM articles ORDER BY updated_at DESC, created_at DESC").all();
        allResults = response.results || [];
      } catch (error) {
        if (!/no such column:/i.test(String(error?.message || error))) throw error;
        try {
          const legacy = await env.DB.prepare("SELECT id,title,category,date,excerpt,content,scheduled_at,created_at,updated_at FROM articles ORDER BY updated_at DESC, created_at DESC").all();
          allResults = legacy.results || [];
        } catch (legacyError) {
          if (!/no such column: scheduled_at/i.test(String(legacyError?.message || legacyError))) throw legacyError;
          hasScheduleColumn = false;
          const oldest = await env.DB.prepare("SELECT id,title,category,date,excerpt,content,created_at,updated_at FROM articles ORDER BY updated_at DESC, created_at DESC").all();
          allResults = oldest.results || [];
        }
      }
      const taxonomyTableCheck = await env.DB.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name='library_article_classification'").all();
      if ((taxonomyTableCheck.results || []).length) {
        const classificationRows = await env.DB.prepare("SELECT article_id,primary_section_id,primary_specialty_id,content_type_id,editorial_status FROM library_article_classification").all();
        const classificationById = new Map((classificationRows.results || []).map(row => [String(row.article_id),row]));
        allResults = allResults.map(article => {
          const classification = classificationById.get(String(article.id));
          return classification ? {...article,primary_section_id:classification.primary_section_id,primary_specialty_id:classification.primary_specialty_id,content_type_id:classification.content_type_id,editorial_status:classification.editorial_status} : article;
        });
      }
      // Filter public output only after retaining the full row set for canonical matching.
      // Otherwise a future-dated canonical article could accidentally reappear via fallback.
      const now = Date.now();
      const results = isAdmin || !hasScheduleColumn ? allResults : allResults.filter(article => {
        if (!article.scheduled_at) return true;
        const timestamp = Date.parse(article.scheduled_at);
        return Number.isFinite(timestamp) && timestamp <= now;
      });
      let articles = [...results].filter(article => !String(article.id || "").toLocaleLowerCase("en").includes("hijama") && !isHijamaArticle(article))
        .map(article => ({...article,...articleMetadata(article)}));
      for (const canonical of canonicalArticles) {
        const allMatches = allResults.filter(article => sameArticle(article, canonical));
        const visibleMatches = articles.filter(article => sameArticle(article, canonical));
        // A canonical record that exists but is scheduled for the future must remain hidden.
        if (!visibleMatches.length && allMatches.length) continue;
        if (!visibleMatches.length) {
          articles.push(canonical);
          continue;
        }
        const selected = visibleMatches.find(article => String(article.id || "") === canonical.id) || visibleMatches[0];
        const alreadyCanonical = String(selected.id || "") === canonical.id;
        const normalized = {
          ...selected,
          id: canonical.id,
          title: alreadyCanonical ? selected.title : canonical.title,
          date: String(selected.date || "").trim() ? selected.date : canonical.date,
          excerpt: alreadyCanonical ? selected.excerpt : canonical.excerpt,
          content: alreadyCanonical ? selected.content : canonical.content
        };
        articles = articles.filter(article => !sameArticle(article, canonical));
        articles.push(normalized);
      }
      // Final guard against legacy duplicates: keep the newest record for each normalized title and ID.
      const seenIds = new Set();
      const seenTitles = new Set();
      articles = articles.filter(article => {
        const id = String(article.id || "");
        const title = normalizeTitle(article.title);
        if (!id || seenIds.has(id) || !title || seenTitles.has(title)) return false;
        seenIds.add(id);
        seenTitles.add(title);
        return true;
      });
      return json({articles, admin:isAdmin});
    }
    // All POST actions are owner-authorized above by a signed, HttpOnly GitHub OAuth session.
    const body = await request.json().catch(()=>null);
    if (!body || typeof body !== "object") return json({error:"Invalid JSON body."},400);
    if (body.action === "save") {
      const a = body.article;
      if (!a || !validId(String(a.id||"")) || typeof a.title !== "string" || !a.title.trim() || a.title.length>240 || typeof a.content !== "string" || !a.content.trim() || a.content.length>200000 || !CATEGORIES.has(a.category) || typeof a.excerpt !== "string" || a.excerpt.length>2000 || typeof a.date !== "string" || a.date.length>80) return json({error:"Invalid article fields."},400);
      let metadata;
      try { metadata = metadataForSave(a); } catch (error) { return json({error:error.message},400); }
      const scheduledAt = a.scheduledAt == null || a.scheduledAt === "" ? null : String(a.scheduledAt);
      if (scheduledAt !== null && (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d{1,3})?)?(?:Z|[+-]\d{2}:?\d{2})$/.test(scheduledAt) || Number.isNaN(Date.parse(scheduledAt)))) {
        return json({error:"Invalid scheduled publication date."},400);
      }
      const {results:existingRows=[]} = await env.DB.prepare("SELECT id,title FROM articles WHERE id <> ?1").bind(String(a.id)).all();
      const normalizedNewTitle = normalizeTitle(a.title);
      const duplicate = existingRows.find(row => normalizeTitle(row.title) === normalizedNewTitle);
      if (duplicate) return json({error:"يوجد مقال آخر بالعنوان نفسه. عدّل المقال الموجود بدل إنشاء نسخة مكررة.", duplicateId:duplicate.id},409);
      const canonicalDuplicate = canonicalArticles.find(item => item.id !== String(a.id) && normalizeTitle(item.title) === normalizedNewTitle);
      if (canonicalDuplicate) return json({error:"العنوان موجود بالفعل ضمن المقالات المرجعية؛ راجع المقال الحالي بدل تكراره.", duplicateId:canonicalDuplicate.id},409);
      const taxonomyTables = await env.DB.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name IN ('library_sections','library_specialties','library_content_types','library_article_classification')").all();
      const taxonomyNames = new Set((taxonomyTables.results || []).map(row => String(row.name)));
      const taxonomyReady = ["library_sections","library_specialties","library_content_types","library_article_classification"].every(name => taxonomyNames.has(name));
      if (!taxonomyReady) return json({error:"تعذر تحميل بنية التصنيفات أو أنها غير مثبتة؛ أُوقف الحفظ دون تغيير المقال."},503);
      const classificationAction = String(a.classificationAction || "set");
      if (!["set","keep","clear"].includes(classificationAction)) return json({error:"إجراء التصنيف غير صالح."},400);
      const sectionId = String(a.sectionId || "").trim();
      const specialtyId = String(a.subSpecialty || "").trim();
      const contentTypeId = String(a.contentType || "").trim();
      const editorialStatus = String(a.editorialStatus || "pending_review");
      const allowedEditorialStatuses = new Set(["pending_review","needs_editorial_review","needs_scientific_review","needs_sharia_review","duplicate_or_title_review","approved"]);
      if (!allowedEditorialStatuses.has(editorialStatus)) return json({error:"حالة المراجعة المحددة غير معتمدة."},400);
      if (classificationAction === "set") {
        if (!sectionId || !contentTypeId) return json({error:"اختر القسم المعتمد ونوع المحتوى، أو اختر الاحتفاظ بالتصنيف الحالي أو إزالته صراحة."},400);
        const section = await env.DB.prepare("SELECT id FROM library_sections WHERE id=?1 AND active=1").bind(sectionId).first();
        const type = await env.DB.prepare("SELECT id FROM library_content_types WHERE id=?1 AND active=1").bind(contentTypeId).first();
        if (!section || !type) return json({error:"القسم أو نوع المحتوى غير موجود أو غير نشط."},400);
        if (specialtyId) {
          const specialty = await env.DB.prepare("SELECT id FROM library_specialties WHERE id=?1 AND primary_section_id=?2 AND active=1").bind(specialtyId,sectionId).first();
          if (!specialty) return json({error:"التخصص المختار لا يتبع القسم المحدد أو غير نشط."},400);
        }
      }
      const existingClassification = await env.DB.prepare("SELECT article_id,primary_section_id,primary_specialty_id,content_type_id,editorial_status FROM library_article_classification WHERE article_id=?1").bind(String(a.id)).first();
      await env.DB.batch([
        env.DB.prepare(`INSERT INTO articles(id,title,category,date,excerpt,content,scheduled_at,tags_json,seo_title,seo_description,seo_keywords,canonical_url,og_image,updated_at)
          VALUES(?1,?2,?3,?4,?5,?6,?7,?8,?9,?10,?11,?12,?13,CURRENT_TIMESTAMP)
          ON CONFLICT(id) DO UPDATE SET title=excluded.title,category=excluded.category,date=excluded.date,excerpt=excluded.excerpt,content=excluded.content,scheduled_at=excluded.scheduled_at,tags_json=excluded.tags_json,seo_title=excluded.seo_title,seo_description=excluded.seo_description,seo_keywords=excluded.seo_keywords,canonical_url=excluded.canonical_url,og_image=excluded.og_image,updated_at=CURRENT_TIMESTAMP`)
          .bind(String(a.id),a.title.trim(),a.category,a.date,a.excerpt,a.content,scheduledAt,JSON.stringify(metadata.tags),metadata.seoTitle,metadata.seoDescription,metadata.seoKeywords,metadata.canonicalUrl,metadata.ogImage),
        ...(classificationAction === "set" ? [env.DB.prepare(`INSERT INTO library_article_classification(article_id,primary_section_id,primary_specialty_id,content_type_id,editorial_status,updated_at)
          VALUES(?1,?2,?3,?4,?5,CURRENT_TIMESTAMP)
          ON CONFLICT(article_id) DO UPDATE SET primary_section_id=excluded.primary_section_id,primary_specialty_id=excluded.primary_specialty_id,content_type_id=excluded.content_type_id,editorial_status=excluded.editorial_status,updated_at=CURRENT_TIMESTAMP`)
          .bind(String(a.id),sectionId,specialtyId||null,contentTypeId,editorialStatus)] : classificationAction === "clear" ? [env.DB.prepare("DELETE FROM library_article_classification WHERE article_id=?1").bind(String(a.id))] : []),
        env.DB.prepare("INSERT INTO article_admin_audit(actor,action,article_id,details) VALUES(?1,?2,?3,?4)")
          .bind(ownerSession.login,scheduledAt ? "schedule_or_update" : "publish_or_update",String(a.id),String(scheduledAt || "published").slice(0,500))
      ]);
      const saved = await env.DB.prepare("SELECT id,title,category,date,excerpt,content,scheduled_at,tags_json,seo_title,seo_description,seo_keywords,canonical_url,og_image FROM articles WHERE id=?1").bind(String(a.id)).first();
      if (!saved || saved.title !== a.title.trim() || saved.category !== a.category || saved.date !== a.date || saved.excerpt !== a.excerpt || saved.content !== a.content || (saved.scheduled_at || null) !== scheduledAt || saved.tags_json !== JSON.stringify(metadata.tags) || saved.seo_title !== metadata.seoTitle || saved.seo_description !== metadata.seoDescription || saved.seo_keywords !== metadata.seoKeywords || (saved.canonical_url || "") !== metadata.canonicalUrl || (saved.og_image || "") !== metadata.ogImage) {
        return json({error:"Article save could not be verified in D1."},503);
      }
      const savedClassification = await env.DB.prepare("SELECT article_id,primary_section_id,primary_specialty_id,content_type_id,editorial_status FROM library_article_classification WHERE article_id=?1").bind(String(a.id)).first();
      const classificationVerified = classificationAction === "set"
        ? Boolean(savedClassification && savedClassification.article_id === String(a.id) && savedClassification.primary_section_id === sectionId && (savedClassification.primary_specialty_id || "") === specialtyId && savedClassification.content_type_id === contentTypeId && savedClassification.editorial_status === editorialStatus)
        : classificationAction === "clear" ? !savedClassification : JSON.stringify(savedClassification || null) === JSON.stringify(existingClassification || null);
      if (!classificationVerified) return json({error:"تم حفظ بيانات المقال لكن تعذر التحقق من سجل التصنيف؛ راجع السجل قبل إعادة المحاولة."},503);
      return json({ok:true,id:a.id,scheduledAt,verified:true,classificationVerified:true});
    }
    if (body.action === "saveMany" || body.action === "seedSchedule") {
      const incoming = body.action === "seedSchedule" ? scheduledArticles : body.articles;
      if (!Array.isArray(incoming) || incoming.length < 1 || incoming.length > 30) {
        return json({error:"يجب إرسال من مقال إلى 30 مقالًا في الدفعة الواحدة."},400);
      }
      const activeIncoming = incoming;
      const ids = new Set();
      const titles = new Set();
      for (let index = 0; index < activeIncoming.length; index++) {
        const a = activeIncoming[index];
        if (!a || !validId(String(a.id||"")) || typeof a.title !== "string" || !a.title.trim() ||
            a.title.length > 240 || typeof a.content !== "string" || !a.content.trim() ||
            a.content.length > 200000 || !CATEGORIES.has(a.category) ||
            typeof a.excerpt !== "string" || a.excerpt.length > 2000 ||
            typeof a.date !== "string" || a.date.length > 80) {
          return json({error:"توجد بيانات غير صالحة في دفعة المقالات؛ لم يُحفظ أي مقال."},400);
        }
        const publishImmediately = a.publishImmediately === true;
        // Permanent policy: every article in a bulk batch may publish immediately.
        // Immediate articles must not carry a scheduledAt value.
        const schedule = String(a.scheduledAt || "");
        if (publishImmediately) {
          if (schedule) return json({error:"المقال الفوري لا يحتاج موعدًا مجدولًا؛ لم يُحفظ أي مقال."},400);
        } else if (!schedule || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d{1,3})?)?(?:Z|[+-]\d{2}:?\d{2})$/.test(schedule) || !Number.isFinite(Date.parse(schedule)) || Date.parse(schedule) <= Date.now()) {
          return json({error:"كل مقال غير فوري في الدفعة يحتاج موعد نشر مستقبليًا صالحًا؛ لم يُحفظ أي مقال."},400);
        }
        const titleKey = normalizeTitle(a.title);
        if (ids.has(String(a.id)) || titles.has(titleKey) || canonicalArticles.some(c => normalizeTitle(c.title) === titleKey)) {
          return json({error:"توجد هوية أو عناوين مكررة داخل الدفعة أو بين المقالات المرجعية؛ لم يُحفظ أي مقال."},409);
        }
        ids.add(String(a.id));
        titles.add(titleKey);
      }
      const {results:existingRows=[]} = await env.DB.prepare("SELECT id,title FROM articles").all();
      for (const a of activeIncoming) {
        const conflict = existingRows.find(row => String(row.id) === String(a.id) || normalizeTitle(row.title) === normalizeTitle(a.title));
        if (conflict) return json({error:"يوجد مقال محفوظ مسبقًا يتعارض مع «" + a.title + "». لم يُحفظ أي مقال من الدفعة؛ راجع المقالات الحالية أولًا.",duplicateId:conflict.id},409);
      }
      const statements = activeIncoming.map(a => {
        const metadata = metadataForSave(a);
        return env.DB.prepare("INSERT INTO articles(id,title,category,date,excerpt,content,scheduled_at,tags_json,seo_title,seo_description,seo_keywords,canonical_url,og_image,updated_at) VALUES(?1,?2,?3,?4,?5,?6,?7,?8,?9,?10,?11,?12,?13,CURRENT_TIMESTAMP)")
          .bind(String(a.id),a.title.trim(),a.category,a.date,a.excerpt,a.content,a.publishImmediately === true ? null : String(a.scheduledAt),JSON.stringify(metadata.tags),metadata.seoTitle,metadata.seoDescription,metadata.seoKeywords,metadata.canonicalUrl,metadata.ogImage);
      });
      const auditStatements = activeIncoming.map(a => env.DB.prepare(
        "INSERT INTO article_admin_audit(actor,action,article_id,details) VALUES(?1,?2,?3,?4)"
      ).bind(ownerSession.login,a.publishImmediately === true ? "publish" : "schedule",String(a.id),String(a.scheduledAt || "immediate").slice(0,500)));
      await env.DB.batch([...statements,...auditStatements]);
      const verification = await Promise.all(activeIncoming.map(a => env.DB.prepare("SELECT id,title,scheduled_at,content,tags_json,seo_title,seo_description,seo_keywords,canonical_url,og_image FROM articles WHERE id=?1").bind(String(a.id)).first()));
      if (verification.some((row,i) => {
        const metadata = metadataForSave(activeIncoming[i]);
        return !row || row.title !== activeIncoming[i].title.trim() || row.content !== activeIncoming[i].content ||
          (row.scheduled_at || null) !== (activeIncoming[i].publishImmediately === true ? null : activeIncoming[i].scheduledAt) ||
          row.tags_json !== JSON.stringify(metadata.tags) || row.seo_title !== metadata.seoTitle ||
          row.seo_description !== metadata.seoDescription || row.seo_keywords !== metadata.seoKeywords ||
          (row.canonical_url || "") !== metadata.canonicalUrl || (row.og_image || "") !== metadata.ogImage;
      })) {
        return json({error:"لم يتم تأكيد حفظ جميع المقالات الاثني عشر في قاعدة البيانات."},503);
      }
      return json({
        ok:true,
        saved:activeIncoming.length,
        skipped:0,
        skippedRetired:[],
        ids:activeIncoming.map(a=>a.id),
        immediatePublished:activeIncoming[0]?.publishImmediately === true ? activeIncoming[0].id : null,
        immediatePublishedIds:activeIncoming.filter(a=>a.publishImmediately === true).map(a=>a.id),
        verified:true
      });
    }
    if (body.action === "delete") {
      if (!validId(String(body.id||""))) return json({error:"Invalid article id."},400);
      const targetArticle = await env.DB.prepare("SELECT id,title FROM articles WHERE id=?1").bind(String(body.id)).first();
      await env.DB.batch([
        env.DB.prepare("DELETE FROM articles WHERE id=?1").bind(String(body.id)),
        env.DB.prepare("INSERT INTO article_admin_audit(actor,action,article_id,details) VALUES(?1,?2,?3,?4)")
          .bind(ownerSession.login,"permanent_delete",String(body.id),String(targetArticle?.title || "not_found").slice(0,500))
      ]);
      return json({ok:true,id:body.id});
    }
    return json({error:"Unsupported action."},400);
  } catch (error) {
    const requestId = crypto.randomUUID();
    console.error("[articles-api] request failed", requestId, error);
    return json({error:"تعذر تنفيذ طلب المقالات في قاعدة البيانات. راجع سجل Cloudflare باستخدام رقم التتبع.",requestId},500);
  }
}
