import { onRequest as bulkRequest } from "./articles-bulk.js";

export async function onRequest(context) {
  const { request } = context;
  if (request.method !== "POST") return bulkRequest(context);

  let body;
  try { body = await request.clone().json(); }
  catch (_) {
    return new Response(JSON.stringify({ error: "Invalid JSON body." }), {
      status: 400,
      headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" }
    });
  }

  if (!body || body.action !== "bulk" || !Array.isArray(body.articles) ||
      body.articles.length < 1 || body.articles.length > 30 ||
      body.articles.some(item => item?.operation !== "create")) {
    return new Response(JSON.stringify({
      error: "هذه القناة مخصصة لعمليات CREATE فقط، من مقال واحد إلى 30 مقالًا."
    }), {
      status: 400,
      headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" }
    });
  }

  return bulkRequest(context);
}
