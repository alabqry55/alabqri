import { readOwnerSession } from "../_lib/admin-auth.js";
import { onRequest as bulkRequest } from "./articles-bulk.js";

const json = (data, status = 200) => new Response(JSON.stringify(data), {
  status,
  headers: {
    "content-type": "application/json; charset=utf-8",
    "cache-control": "no-store",
    "x-content-type-options": "nosniff"
  }
});

export async function onRequest(context) {
  const { request, env } = context;
  if (request.method !== "POST") return bulkRequest(context);

  if (!await readOwnerSession(request, env)) return json({ error: "Unauthorized." }, 401);
  const origin = request.headers.get("Origin");
  if (!origin || origin !== new URL(request.url).origin) return json({ error: "Cross-origin request rejected." }, 403);
  if (!(request.headers.get("Content-Type") || "").toLowerCase().startsWith("application/json")) {
    return json({ error: "Content-Type must be application/json." }, 415);
  }
  const length = Number(request.headers.get("Content-Length") || 0);
  if (length > 850000) return json({ error: "حجم دفعة النشر يتجاوز الحد المسموح." }, 413);

  let body;
  try {
    const raw = await request.clone().text();
    if (new TextEncoder().encode(raw).byteLength > 850000) return json({ error: "حجم دفعة النشر يتجاوز الحد المسموح." }, 413);
    body = JSON.parse(raw);
  } catch (_) {
    return json({ error: "Invalid JSON body." }, 400);
  }

  if (!body || body.action !== "bulk" || !Array.isArray(body.articles) ||
      body.articles.length < 1 || body.articles.length > 30 ||
      body.articles.some(item => item?.operation !== "create")) {
    return json({
      error: "هذه القناة مخصصة لعمليات CREATE فقط، من مقال واحد إلى 30 مقالًا."
    }, 400);
  }

  return bulkRequest(context);
}
