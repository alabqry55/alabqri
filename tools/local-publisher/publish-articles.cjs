#!/usr/bin/env node
/**
 * ALABQRI unified local publisher.
 * Node.js 22+. Uses a dedicated browser owner session; never reads or exports cookies.
 * Default mode is read-only dry-run. Writes require --execute and an interactive confirmation.
 */
const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");
const readline = require("node:readline/promises");
const { stdin, stdout } = require("node:process");

const PREVIEW_ORIGIN = "https://feat-alabqri-unified-publisher-20261201.alabqri.pages.dev";
const PRODUCTION_ORIGIN = "https://alabqri.pages.dev";
const ORIGIN = process.env.ALABQRI_PUBLISH_ORIGIN || PREVIEW_ORIGIN;
const CDP_ENDPOINT = process.env.ALABQRI_CDP_ENDPOINT || "http://127.0.0.1:9222/json/list";
const args = new Set(process.argv.slice(3));
const execute = args.has("--execute");
const allowProduction = args.has("--allow-production");
const CATEGORIES = new Set([
  "القرآن الكريم وعلومه", "الحديث الشريف وعلومه", "التنمية البشرية",
  "الطب التكميلي", "الأذكار والاتزان", "البحث العلمي", "موضوعات معرفية"
]);

function normalizeTitle(value) {
  return String(value || "").toLocaleLowerCase("ar")
    .replace(/\p{Extended_Pictographic}/gu, "").replace(/[#*_~]/g, "")
    .replace(/[إأآ]/g, "ا").replace(/ى/g, "ي")
    .replace(/[\u064B-\u065F\u0670ـ]/g, "")
    .replace(/[\s:：،؛,.!?؟]+/g, " ").trim();
}

function validate(payload) {
  if (!payload || payload.action !== "bulk" || !Array.isArray(payload.articles)) {
    throw new Error('يجب أن يحتوي الملف على action="bulk" وarticles=[...]');
  }
  if (payload.articles.length < 1 || payload.articles.length > 30) {
    throw new Error("يسمح من مقال واحد إلى 30 عملية في الدفعة.");
  }
  const ids = new Set();
  payload.articles.forEach((item, index) => {
    if (!item || !["create", "update"].includes(item.operation)) {
      throw new Error("العملية رقم " + (index + 1) + " يجب أن تكون create أو update.");
    }
    const id = item.operation === "create" ? String(item.article?.id || "") : String(item.id || "");
    if (!/^[A-Za-z0-9_-]{1,80}$/.test(id)) throw new Error("معرّف غير صالح في العملية " + (index + 1) + ".");
    if (ids.has(id)) throw new Error("تكرر المعرّف داخل الدفعة: " + id);
    ids.add(id);

    if (item.operation === "create") {
      const article = item.article;
      if (!article || typeof article.title !== "string" || !article.title.trim() || article.title.length > 240) {
        throw new Error("عنوان الإنشاء غير صالح: " + id);
      }
      if (!CATEGORIES.has(article.category)) throw new Error("تصنيف غير معتمد: " + article.title);
      if (typeof article.date !== "string" || !article.date.trim() || article.date.length > 80) throw new Error("تاريخ غير صالح: " + article.title);
      if (typeof article.excerpt !== "string" || article.excerpt.length > 2000) throw new Error("ملخص غير صالح: " + article.title);
      if (typeof article.content !== "string" || !article.content.trim() || article.content.length > 200000) throw new Error("محتوى غير صالح: " + article.title);
      if (article.publishImmediately !== true) {
        const schedule = String(article.scheduledAt || "");
        if (!schedule || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d{1,3})?)?(?:Z|[+-]\d{2}:?\d{2})$/.test(schedule) ||
            !Number.isFinite(Date.parse(schedule)) || Date.parse(schedule) <= Date.now()) {
          throw new Error("موعد النشر يجب أن يكون مستقبليًا وصالحًا: " + article.title);
        }
      } else if (article.scheduledAt) {
        throw new Error("المقال الفوري لا يحتاج موعدًا مجدولًا: " + article.title);
      }
    } else {
      if (typeof item.expectedTitle !== "string" || !item.expectedTitle.trim() ||
          typeof item.expectedUpdatedAt !== "string" || !item.expectedUpdatedAt.trim()) {
        throw new Error("التحديث يحتاج expectedTitle وexpectedUpdatedAt لحماية النسخة الحالية: " + id);
      }
      if (!item.patch || typeof item.patch !== "object" || Array.isArray(item.patch)) {
        throw new Error("التحديث يحتاج patch يحتوي على الحقول المطلوب تعديلها: " + id);
      }
    }
  });
}

function requestIdentity(payload) {
  const payloadHash = crypto.createHash("sha256").update(JSON.stringify(payload.articles), "utf8").digest("hex");
  const requestId = String(payload.requestId || ("bulk_" + payloadHash.slice(0, 32)));
  if (!/^[A-Za-z0-9_-]{16,120}$/.test(requestId)) throw new Error("requestId غير صالح.");
  return { requestId, payloadHash };
}

async function connect() {
  if (typeof WebSocket !== "function") throw new Error("يلزم Node.js 22 أو أحدث.");
  const response = await fetch(CDP_ENDPOINT, { signal: AbortSignal.timeout(5000) });
  if (!response.ok) throw new Error("تعذر الوصول إلى متصفح النشر المحلي على المنفذ 9222.");
  const targets = await response.json();
  const target = targets.find(item =>
    item.type === "page" && item.url && new URL(item.url).origin === ORIGIN && item.webSocketDebuggerUrl
  );
  if (!target) throw new Error("افتح عنوان Preview المحدد في نافذة المتصفح المخصصة أولًا: " + ORIGIN);

  const ws = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error("انتهت مهلة الاتصال بالمتصفح.")), 8000);
    ws.addEventListener("open", () => { clearTimeout(timer); resolve(); }, { once: true });
    ws.addEventListener("error", () => { clearTimeout(timer); reject(new Error("تعذر الاتصال بالمتصفح.")); }, { once: true });
  });
  let sequence = 0;
  const pending = new Map();
  ws.addEventListener("message", event => {
    let message;
    try { message = JSON.parse(event.data); } catch { return; }
    if (!message.id || !pending.has(message.id)) return;
    const item = pending.get(message.id);
    pending.delete(message.id);
    if (message.error) item.reject(new Error(message.error.message || "فشل أمر المتصفح."));
    else item.resolve(message.result);
  });
  const send = (method, params = {}) => new Promise((resolve, reject) => {
    const id = ++sequence;
    pending.set(id, { resolve, reject });
    ws.send(JSON.stringify({ id, method, params }));
  });
  const evaluate = async expression => {
    const result = await send("Runtime.evaluate", {
      expression, awaitPromise: true, returnByValue: true, userGesture: true
    });
    if (result.exceptionDetails) throw new Error(result.exceptionDetails.text || "فشل تنفيذ الطلب داخل الصفحة.");
    return result.result && result.result.value;
  };
  return { ws, evaluate };
}

function encodedExpression(body, endpoint) {
  const base64 = Buffer.from(JSON.stringify(body), "utf8").toString("base64");
  return '(async()=>{const b=Uint8Array.from(atob("' + base64 + '"),c=>c.charCodeAt(0));const body=new TextDecoder().decode(b);const r=await fetch("' +
    endpoint + '",{method:"POST",credentials:"same-origin",cache:"no-store",headers:{"Content-Type":"application/json"},body});const d=await r.json().catch(()=>({error:"استجابة غير مفهومة"}));return {status:r.status,data:d}})()';
}

async function main() {
  const file = process.argv[2];
  if (!file || process.argv.length < 3 || process.argv.slice(3).some(flag => !["--execute", "--allow-production"].includes(flag))) {
    throw new Error("الاستخدام: node tools/local-publisher/publish-articles.cjs <bulk.json> [--execute] [--allow-production]");
  }
  if (ORIGIN !== PREVIEW_ORIGIN && ORIGIN !== PRODUCTION_ORIGIN) {
    throw new Error("عنوان الوجهة غير موجود في قائمة الوجهات المسموح بها.");
  }
  if (ORIGIN === PRODUCTION_ORIGIN && (!allowProduction || !execute)) {
    throw new Error("تم منع Production افتراضيًا. يلزم --execute و--allow-production وموافقة تشغيل مستقلة.");
  }

  const fullPath = path.resolve(process.cwd(), file);
  const stat = fs.statSync(fullPath);
  if (!stat.isFile() || stat.size > 600000) throw new Error("ملف JSON غير صالح أو يتجاوز 600KB.");
  const payload = JSON.parse(fs.readFileSync(fullPath, "utf8"));
  validate(payload);
  const { requestId, payloadHash } = requestIdentity(payload);

  console.log("\nمنصة العبقري — الناشر الموحد");
  console.log("الوجهة: " + ORIGIN);
  console.log("الوضع: " + (execute ? "تنفيذ بعد التأكيد" : "فحص فقط — لا توجد كتابة"));
  console.log("رقم العملية: " + requestId);
  payload.articles.forEach((item, index) => {
    const title = item.operation === "create" ? item.article.title : (item.patch.title || item.expectedTitle);
    const fields = item.operation === "create" ? "إنشاء جديد" : "تحديث: " + Object.keys(item.patch).join("، ");
    console.log((index + 1) + ". [" + item.operation.toUpperCase() + "] " + title + " — " + fields);
  });

  const { ws, evaluate } = await connect();
  try {
    const inventory = await evaluate('(async()=>{const r=await fetch("/api/articles-inventory",{credentials:"same-origin",cache:"no-store"});const d=await r.json().catch(()=>null);return {status:r.status,data:d}})()');
    if (!inventory || inventory.status !== 200 || inventory.data?.ok !== true ||
        inventory.data?.readOnly !== true || !Array.isArray(inventory.data.articles)) {
      throw new Error("تعذر الحصول على الجرد الكامل للمالك. تأكد من جلسة المالك وتطبيق migration 0006 على قاعدة Preview.");
    }

    const status = await evaluate(encodedExpression({
      action: "status", requestId, payloadHash
    }, "/api/articles-bulk"));
    if (status?.status === 200 && status.data?.ok === true && status.data?.verified === true) {
      console.log("\nالعملية سبق تنفيذها والتحقق منها. لم يُرسل أي طلب كتابة جديد.");
      console.log(JSON.stringify(status.data, null, 2));
      return;
    }
    if (status?.status !== 200 || status.data?.found !== false) {
      throw new Error("تعذر حسم حالة رقم العملية. لم تُرسل أي كتابة جديدة؛ راجع النتيجة قبل المتابعة.");
    }

    const rows = inventory.data.articles;
    const byId = new Map(rows.map(row => [String(row.id), row]));
    const titles = new Map(rows.map(row => [normalizeTitle(row.title), row]));
    for (const item of payload.articles) {
      if (item.operation === "create") {
        const article = item.article;
        const conflict = byId.get(String(article.id)) || titles.get(normalizeTitle(article.title));
        if (conflict) throw new Error("CREATE تعارض مع سجل موجود: " + (conflict.title || conflict.id));
      } else {
        const current = byId.get(String(item.id));
        if (!current) throw new Error("UPDATE لا يجد المقال المستهدف: " + item.id);
        if (current.title !== item.expectedTitle || current.updated_at !== item.expectedUpdatedAt) {
          throw new Error("نسخة المقال تغيرت منذ إعداد ملف الدفعة: " + item.id + ". أعد الجرد ولا تستخدم نسخة قديمة.");
        }
      }
    }

    console.log("\nنجح الفحص المسبق. عدد سجلات D1: " + rows.length);
    if (!execute) {
      console.log("لم تحدث أي كتابة. لإجراء التنفيذ على Preview فقط أعد الأمر مع --execute.");
      return;
    }

    const rl = readline.createInterface({ input: stdin, output: stdout });
    let answer;
    try {
      const prompt = ORIGIN === PRODUCTION_ORIGIN
        ? '\nاكتب «نشر على الموقع الحي» حرفيًا لتأكيد Production: '
        : '\nاكتب «تنفيذ» حرفيًا لتأكيد عملية Preview: ';
      answer = await rl.question(prompt);
    } finally {
      rl.close();
    }
    const expected = ORIGIN === PRODUCTION_ORIGIN ? "نشر على الموقع الحي" : "تنفيذ";
    if (answer.trim() !== expected) throw new Error("أُلغيت العملية؛ لم يُرسل طلب الكتابة.");

    const requestBody = { action: "bulk", requestId, articles: payload.articles };
    const allCreate = payload.articles.every(item => item.operation === "create");
    const allUpdate = payload.articles.every(item => item.operation === "update");
    const writeEndpoint = allCreate ? "/api/articles-create" : (allUpdate ? "/api/articles-update" : "/api/articles-bulk");
    let result = await evaluate(encodedExpression(requestBody, writeEndpoint));
    if (result?.status !== 200 || result.data?.ok !== true || result.data?.verified !== true) {
      // One read-only recovery check only. Never resubmit an ambiguous write.
      const recovered = await evaluate(encodedExpression({ action: "status", requestId, payloadHash }, "/api/articles-bulk"));
      if (recovered?.status === 200 && recovered.data?.ok === true && recovered.data?.verified === true) {
        result = recovered;
      } else {
        throw new Error("النتيجة غير محسومة. لم تتم إعادة الإرسال؛ احتفظ برقم العملية وافحص حالتها: " + requestId);
      }
    }

    const after = await evaluate('(async()=>{const r=await fetch("/api/articles-inventory",{credentials:"same-origin",cache:"no-store"});const d=await r.json().catch(()=>null);return {status:r.status,data:d}})()');
    if (after?.status !== 200 || after.data?.verified !== true) {
      throw new Error("الخادم أكد العملية لكن تعذر إكمال قراءة التحقق النهائية. لا تعاود الإرسال.");
    }
    const finalById = new Map(after.data.articles.map(row => [String(row.id), row]));
    const missing = result.data.ids.filter(id => !finalById.has(String(id)));
    if (missing.length) throw new Error("فشل التحقق النهائي من بعض IDs: " + missing.join(", "));

    console.log("\nنتيجة العملية المؤكدة:");
    console.log(JSON.stringify(result.data, null, 2));
    console.log("عدد سجلات الجرد بعد التنفيذ: " + after.data.count);
  } finally {
    ws.close();
  }
}

main().catch(error => {
  console.error("\nأوقف الناشر العملية: " + (error.message || String(error)));
  process.exitCode = 1;
});
