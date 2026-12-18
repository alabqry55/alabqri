import { readOwnerSession } from "../../../_lib/admin-auth.js";
import { deleteTigrisObject, isTigrisConfigured, putTigrisObject } from "../../../_lib/tigris-storage.js";

const OWNER = "alabqry55";
const MAX_PDF = 100 * 1024 * 1024;
const MAX_COVER = 5 * 1024 * 1024;
const MAX_LIBRARY_STORAGE = 4 * 1024 * 1024 * 1024;
const json = (data, status = 200) => new Response(JSON.stringify(data), {
  status,
  headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", "x-content-type-options": "nosniff", "referrer-policy": "no-referrer" }
});
const validId = value => /^[A-Za-z0-9_-]{1,80}$/.test(String(value || ""));
const cleanName = value => String(value || "file").replace(/[^\p{L}\p{N}._ -]/gu, "_").replace(/[\r\n]/g, "_").slice(0,120);

async function inspectFile(file, kind, options = {}) {
  if (!file || typeof file.arrayBuffer !== "function" || file.size < 1) throw new Error("EMPTY_FILE");
  const limit = kind === "pdf" ? MAX_PDF : MAX_COVER;
  if (file.size > limit && !(kind === "pdf" && options.allowLargePdf === true)) throw new Error("FILE_TOO_LARGE");
  const bytes = new Uint8Array(await file.arrayBuffer());
  const starts = (values) => values.every((value,index) => bytes[index] === value);
  let mime = "";
  if (kind === "pdf" && bytes.length >= 5 && new TextDecoder().decode(bytes.slice(0,5)) === "%PDF-") mime = "application/pdf";
  if (kind === "cover" && starts([0x89,0x50,0x4e,0x47,0x0d,0x0a,0x1a,0x0a])) mime = "image/png";
  if (kind === "cover" && starts([0xff,0xd8,0xff])) mime = "image/jpeg";
  if (kind === "cover" && bytes.length >= 12 && new TextDecoder().decode(bytes.slice(0,4)) === "RIFF" && new TextDecoder().decode(bytes.slice(8,12)) === "WEBP") mime = "image/webp";
  if (!mime) throw new Error("INVALID_FILE_TYPE");
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  const sha256 = Array.from(new Uint8Array(digest), value => value.toString(16).padStart(2,"0")).join("");
  return { bytes, mime, sha256 };
}

export async function onRequest({ request, env }) {
  if (request.method !== "GET" && request.method !== "POST") return json({ error: "Method not allowed." }, 405);
  const owner = await readOwnerSession(request, env);
  if (!owner || owner.login !== OWNER) return json({ error: "Unauthorized." }, 401);
  if (!env.DB || !isTigrisConfigured(env)) return json({ error: "يلزم إعداد D1 ومفاتيح Tigris واسم الحاوية في بيئة Pages Preview." }, 503);

  if (request.method === "GET") {
    try {
      const result = await env.DB.prepare(
        "SELECT b.*,c.name AS category_name,(SELECT kind FROM library_book_files f WHERE f.book_id=b.id AND f.kind='pdf') AS pdf_file,(SELECT kind FROM library_book_files f WHERE f.book_id=b.id AND f.kind='cover') AS cover_file " +
        "FROM library_books b JOIN library_book_categories c ON c.id=b.category_id ORDER BY b.updated_at DESC"
      ).all();
      return json({ ok: true, books: result.results || [] });
    } catch (error) {
      return json({ error: "مخطط منظومة الكتب غير مطبق في هذه البيئة بعد." }, 503);
    }
  }

  const origin = request.headers.get("Origin");
  if (!origin || origin !== new URL(request.url).origin) return json({ error: "Cross-origin request rejected." }, 403);
  if (!(request.headers.get("Content-Type") || "").toLowerCase().startsWith("multipart/form-data")) {
    return json({ error: "Content-Type must be multipart/form-data." }, 415);
  }
  let form;
  try { form = await request.formData(); } catch { return json({ error: "Invalid multipart form." }, 400); }
  const action = String(form.get("action") || "save");
  const id = String(form.get("id") || crypto.randomUUID());
  if (!validId(id)) return json({ error: "Invalid book ID." }, 400);

  try {
    if (action === "archive") {
      const existing = await env.DB.prepare("SELECT id FROM library_books WHERE id=?1").bind(id).first();
      if (!existing) return json({ error: "Book not found." }, 404);
      await env.DB.batch([
        env.DB.prepare("UPDATE library_books SET status='archived',updated_at=CURRENT_TIMESTAMP WHERE id=?1").bind(id),
        env.DB.prepare("INSERT INTO library_book_audit(actor,action,book_id,details) VALUES(?1,'archive',?2,'Archived by owner')").bind(OWNER,id)
      ]);
      return json({ ok: true, id, archived: true });
    }
    if (action !== "save") return json({ error: "Unsupported action." }, 400);

    const title = String(form.get("title") || "").trim();
    const categoryId = String(form.get("category_id") || "");
    const author = String(form.get("author") || "").trim();
    const publisher = String(form.get("publisher") || "").trim();
    const description = String(form.get("description") || "").trim();
    const rightsStatus = String(form.get("rights_status") || "unknown");
    const rightsNote = String(form.get("rights_note") || "").trim();
    const accessLevel = String(form.get("access_level") || "public");
    const status = String(form.get("status") || "draft");
    const publicationYearRaw = String(form.get("publication_year") || "");
    const pageCountRaw = String(form.get("page_count") || "");
    const publicationYear = publicationYearRaw ? Number(publicationYearRaw) : null;
    const pageCount = pageCountRaw ? Number(pageCountRaw) : null;
    const language = String(form.get("language") || "ar").slice(0,20);
    const largeFileException = String(form.get("large_file_exception") || "") === "yes";
    const largeFileExceptionReason = String(form.get("large_file_exception_reason") || "").trim();
    if (largeFileExceptionReason.length > 1000) return json({ error: "سبب الاستثناء يجب ألا يتجاوز 1000 حرف." }, 400);
    if (!title || title.length > 240 || author.length > 180 || publisher.length > 180 || description.length > 5000 || rightsNote.length > 2000) return json({ error: "بيانات الكتاب غير مكتملة أو تجاوزت الحدود." }, 400);
    if (!["authorized","public_domain","permission_pending","unknown"].includes(rightsStatus)) return json({ error: "Invalid rights status." }, 400);
    if (!["public","member","private"].includes(accessLevel) || !["draft","published"].includes(status)) return json({ error: "Invalid access or publication status." }, 400);
    if (status === "published" && !["authorized","public_domain"].includes(rightsStatus)) return json({ error: "لا يمكن نشر كتاب قبل توثيق الإذن أو الملكية العامة." }, 400);
    if (publicationYear !== null && (!Number.isInteger(publicationYear) || publicationYear < 1000 || publicationYear > 2200)) return json({ error: "Invalid publication year." }, 400);
    if (pageCount !== null && (!Number.isInteger(pageCount) || pageCount < 1 || pageCount > 100000)) return json({ error: "Invalid page count." }, 400);
    const category = await env.DB.prepare("SELECT id FROM library_book_categories WHERE id=?1 AND active=1").bind(categoryId).first();
    if (!category) return json({ error: "Invalid book category." }, 400);
    const existing = await env.DB.prepare("SELECT id FROM library_books WHERE id=?1").bind(id).first();
    const pdf = form.get("pdf");
    const cover = form.get("cover");
    const uploads = [];
    for (const [kind,file] of [["pdf",pdf],["cover",cover]]) {
      if (file && typeof file.arrayBuffer === "function" && file.size > 0) {
        if (kind === "pdf" && file.size > MAX_PDF && (!largeFileException || !largeFileExceptionReason)) throw new Error("PDF_EXCEPTION_REQUIRED");
        const checked = await inspectFile(file,kind,{allowLargePdf: largeFileException && Boolean(largeFileExceptionReason)});
        const key = "books/" + id + "/" + kind + "/" + crypto.randomUUID();
        uploads.push({kind,key,file,checked});
      }
    }
    if (!existing && !uploads.some(item => item.kind === "pdf")) return json({ error: "يجب إرفاق ملف PDF عند إنشاء الكتاب." }, 400);
    let currentFiles = { results: [] };
    if (uploads.length) {
      const usage = await env.DB.prepare("SELECT COALESCE(SUM(size_bytes),0) AS total_bytes FROM library_book_files").first();
      currentFiles = await env.DB.prepare("SELECT kind,size_bytes,storage_key FROM library_book_files WHERE book_id=?1").bind(id).all();
      const currentBookBytes = (currentFiles.results || []).reduce((sum,row) => sum + Number(row.size_bytes || 0),0);
      const replacing = new Set(uploads.map(item => item.kind));
      const retainedBytes = (currentFiles.results || []).filter(row => !replacing.has(row.kind)).reduce((sum,row) => sum + Number(row.size_bytes || 0),0);
      const incomingBytes = uploads.reduce((sum,item) => sum + item.file.size,0);
      const projectedBytes = Number(usage?.total_bytes || 0) - currentBookBytes + retainedBytes + incomingBytes;
      if (projectedBytes > MAX_LIBRARY_STORAGE) return json({ error: "تم بلوغ حد التخزين الوقائي للمكتبة (4 GiB) للحفاظ على الخطة المجانية." }, 413);
    }
    const exceptionUsed = uploads.some(item => item.kind === "pdf" && item.file.size > MAX_PDF);
    if (largeFileException && (!exceptionUsed || !largeFileExceptionReason)) return json({ error: "لا يُسجل الاستثناء إلا لملف PDF يتجاوز 100 MB مع ذكر السبب." }, 400);
    const oldStatus = status === "published" ? "published" : "draft";
    const statements = [
      env.DB.prepare(
        "INSERT INTO library_books(id,title,author,publisher,description,category_id,publication_year,page_count,language,access_level,status,rights_status,rights_note,created_by,updated_at) " +
        "VALUES(?1,?2,?3,?4,?5,?6,?7,?8,?9,?10,?11,?12,?13,?14,CURRENT_TIMESTAMP) " +
        "ON CONFLICT(id) DO UPDATE SET title=excluded.title,author=excluded.author,publisher=excluded.publisher,description=excluded.description,category_id=excluded.category_id,publication_year=excluded.publication_year,page_count=excluded.page_count,language=excluded.language,access_level=excluded.access_level,status=excluded.status,rights_status=excluded.rights_status,rights_note=excluded.rights_note,updated_at=CURRENT_TIMESTAMP"
      ).bind(id,title,author,publisher,description,categoryId,publicationYear,pageCount,language,accessLevel,oldStatus,rightsStatus,rightsNote,OWNER),
      env.DB.prepare("INSERT INTO library_book_audit(actor,action,book_id,details) VALUES(?1,?2,?3,?4)").bind(OWNER,existing ? "update" : "create",id,"status="+oldStatus+"; rights="+rightsStatus+"; access="+accessLevel+(uploads.length ? "; files="+uploads.map(item=>item.kind+":"+item.file.size+"B:sha256="+item.checked.sha256).join(",") : "")+(exceptionUsed ? "; large_pdf_exception=approved; reason="+largeFileExceptionReason : ""))
    ];
    try {
    for (const upload of uploads) {
      await putTigrisObject(env,upload.key,upload.checked.bytes,{contentType:upload.checked.mime,cacheControl:"private, no-store"});
      statements.push(env.DB.prepare(
        "INSERT INTO library_book_files(id,book_id,kind,storage_key,mime_type,size_bytes,sha256,original_filename) VALUES(?1,?2,?3,?4,?5,?6,?7,?8) " +
        "ON CONFLICT(book_id,kind) DO UPDATE SET id=excluded.id,storage_key=excluded.storage_key,mime_type=excluded.mime_type,size_bytes=excluded.size_bytes,sha256=excluded.sha256,original_filename=excluded.original_filename,created_at=CURRENT_TIMESTAMP"
      ).bind(crypto.randomUUID(),id,upload.kind,upload.key,upload.checked.mime,upload.file.size,upload.checked.sha256,cleanName(upload.file.name)));
    }
      await env.DB.batch(statements);
      const replacedKinds = new Set(uploads.map(item => item.kind));
      const obsoleteKeys = (currentFiles.results || []).filter(row => replacedKinds.has(row.kind) && row.storage_key).map(row => row.storage_key);
      const cleanup = await Promise.allSettled(obsoleteKeys.map(key => deleteTigrisObject(env,key)));
      for (const result of cleanup) if (result.status === "rejected") console.error("[admin-library-books] obsolete object cleanup failed", result.reason);
    } catch (error) {
      await Promise.all(uploads.map(upload => deleteTigrisObject(env,upload.key).catch(() => null)));
      throw error;
    }
    return json({ ok: true, id, created: !existing, updated: Boolean(existing), uploaded: uploads.map(item => item.kind), verified: true });
  } catch (error) {
    if (error?.message === "PDF_EXCEPTION_REQUIRED") return json({ error: "حجم الكتاب يتجاوز 100 MB. فعّل الاستثناء الإداري وسجّل سببه قبل الرفع." }, 413);
    if (error?.message === "FILE_TOO_LARGE") return json({ error: "تجاوز الملف الحد المسموح: PDF 100 MB دون استثناء، والغلاف 5 MB." }, 413);
    if (error?.message === "INVALID_FILE_TYPE") return json({ error: "نوع الملف أو محتواه غير صالح. PDF للكتاب وPNG/JPEG/WebP للغلاف." }, 415);
    if (error?.message === "EMPTY_FILE") return json({ error: "الملف المرفق فارغ." }, 400);
    console.error("[admin-library-books] save failed", error);
    return json({ error: "تعذر حفظ الكتاب؛ لم يتم إعلان نجاح العملية." }, 500);
  }
}
