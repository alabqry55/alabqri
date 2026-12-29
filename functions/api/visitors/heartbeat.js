/**
 * Presence-only heartbeat endpoint.
 * It refreshes an existing browser identity but never creates a pageview.
 */
export async function onRequestPost({ request, env }) {
  if (!env.DB) return new Response(null, { status: 503 });
  const browserId = readCookie(request.headers.get("Cookie") || "", "abq_vid");
  if (!browserId) return new Response(null, { status: 204 });

  try {
    await env.DB.prepare(`UPDATE visitor_browser_registry
      SET last_seen = CURRENT_TIMESTAMP
      WHERE browser_id = ?1`).bind(browserId).run();
    return new Response(null, {
      status: 204,
      headers: { "cache-control": "no-store" }
    });
  } catch {
    return new Response(null, { status: 503 });
  }
}

function readCookie(header, name) {
  const prefix = name + "=";
  for (const part of header.split(";")) {
    const item = part.trim();
    if (item.startsWith(prefix)) {
      try { return decodeURIComponent(item.slice(prefix.length)); }
      catch { return null; }
    }
  }
  return null;
}
