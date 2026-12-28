import { readOwnerSession } from "../../../../_lib/admin-auth.js";
import { getTigrisObject, isTigrisConfigured } from "../../../../_lib/tigris-storage.js";
import { buildContentDisposition } from "../../../../_lib/content-disposition.js";

const json = (data, status = 200) => new Response(JSON.stringify(data), {
  status,
  headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", "x-content-type-options": "nosniff" }
});

export async function onRequest({ request, env, params }) {
  if (request.method !== "GET" && request.method !== "HEAD") return json({ error: "Method not allowed." }, 405);
  if (!env.DB || !isTigrisConfigured(env)) return json({ error: "Book file storage is not configured." }, 503);
  const id = String(params?.id || "");
  if (!/^[A-Za-z0-9_-]{1,80}$/.test(id)) return json({ error: "Invalid book ID." }, 400);
  const kind = new URL(request.url).searchParams.get("kind") || "pdf";
  if (kind !== "pdf" && kind !== "cover") return json({ error: "Invalid file kind." }, 400);
  try {
    const owner = await readOwnerSession(request, env);
    const book = await env.DB.prepare(
      "SELECT id,title,status,access_level,rights_status FROM library_books WHERE id=?1"
    ).bind(id).first();
    if (!book) return json({ error: "Book not found." }, 404);
    const isPublic = book.status === "published" && book.access_level === "public" &&
      (book.rights_status === "authorized" || book.rights_status === "public_domain");
    if (!isPublic && owner?.login !== "alabqry55") return json({ error: "Not found." }, 404);
    const file = await env.DB.prepare(
      "SELECT storage_key,mime_type,original_filename FROM library_book_files WHERE book_id=?1 AND kind=?2"
    ).bind(id, kind).first();
    if (!file) return json({ error: "File not found." }, 404);
    const object = await getTigrisObject(env,file.storage_key);
    if (!object) return json({ error: "Stored file not found." }, 404);
    const headers = new Headers();
    headers.set("Content-Type", file.mime_type);
    headers.set("X-Content-Type-Options", "nosniff");
    headers.set("Cache-Control", isPublic ? "public, max-age=300" : "private, no-store");
    headers.set("Content-Length", String(object.size));
    const filename = file.original_filename || (kind === "pdf" ? "book.pdf" : "cover");
    const download = new URL(request.url).searchParams.get("download") === "1";
    headers.set("Content-Disposition", buildContentDisposition(filename, kind === "pdf" && download ? "attachment" : "inline"));
    if (object.httpEtag) headers.set("ETag", object.httpEtag);
    return new Response(request.method === "HEAD" ? null : object.body, { status: 200, headers });
  } catch (error) {
    console.error("[library-book-file] read failed", error);
    return json({ error: "Unable to read book file." }, 500);
  }
}
