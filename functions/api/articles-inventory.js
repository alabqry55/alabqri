import { readOwnerSession } from "../_lib/admin-auth.js";

const json = (data, status = 200) => new Response(JSON.stringify(data), {
  status,
  headers: {
    "content-type": "application/json; charset=utf-8",
    "cache-control": "no-store",
    "x-content-type-options": "nosniff"
  }
});

export async function onRequest({ request, env }) {
  if (request.method !== "GET") return json({ error: "Method not allowed." }, 405);
  const owner = await readOwnerSession(request, env);
  if (!owner) return json({ error: "Unauthorized." }, 401);
  if (!env.DB) return json({ error: "D1 binding DB is not configured." }, 503);

  try {
    // Strictly read-only inventory: no DDL, migrations, writes, filtering, or synthetic rows.
    const { results = [] } = await env.DB.prepare(
      "SELECT id,title,category,date,excerpt,content,scheduled_at,tags_json,seo_title,seo_description,seo_keywords,canonical_url,og_image,created_at,updated_at FROM articles ORDER BY created_at ASC,id ASC"
    ).all();

    // Verify the auxiliary tables without changing them.
    await env.DB.prepare(
      "SELECT request_id,payload_hash,status,response_json,created_at,verified_at FROM article_publish_operations LIMIT 0"
    ).all();
    await env.DB.prepare(
      "SELECT operation_id,article_id,expected_updated_at FROM article_publish_update_targets LIMIT 0"
    ).all();

    return json({
      ok: true,
      verified: true,
      readOnly: true,
      count: results.length,
      articles: results
    });
  } catch (error) {
    const requestId = crypto.randomUUID();
    console.error("[articles-inventory] request failed", requestId, error);
    return json({
      error: "تعذر قراءة الجرد الكامل للمقالات. تأكد من تطبيق مخطط منظومة النشر الموحدة.",
      requestId
    }, 503);
  }
}
