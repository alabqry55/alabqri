/**
 * ALABQRI HTML request accounting.
 * Counts successful HTML page responses (including crawler requests) as
 * pageviews, while cumulative visitors count distinct first-party browser IDs.
 * All D1 writes for one HTML request are committed in one atomic batch.
 */
export async function onRequest(context) {
  const response = await context.next();
  const request = context.request;
  const url = new URL(request.url);
  const contentType = response.headers.get("content-type") || "";

  if (request.method !== "GET" || response.status < 200 || response.status >= 300 ||
      !contentType.toLowerCase().includes("text/html")) {
    return response;
  }

  const db = context.env.DB;
  if (!db) return response;

  const now = new Date();
  const visitDate = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Africa/Cairo", year: "numeric", month: "2-digit", day: "2-digit"
  }).format(now);
  const cookieHeader = request.headers.get("Cookie") || "";
  const browserId = readCookie(cookieHeader, "abq_vid") || crypto.randomUUID();
  const isBot = /bot|crawler|spider|slurp|preview|fetcher|monitor|headless/i.test(
    request.headers.get("User-Agent") || ""
  );
  const requestId = request.headers.get("cf-ray") || crypto.randomUUID();
  const statements = [
    db.prepare(`INSERT INTO visitor_pageviews (request_id, visit_date, path, is_bot)
      VALUES (?1, ?2, ?3, ?4) ON CONFLICT(request_id) DO NOTHING`)
      .bind(requestId, visitDate, url.pathname, isBot ? 1 : 0)
  ];

  if (!isBot) {
    statements.push(
      db.prepare(`INSERT INTO visitor_browser_registry (browser_id)
        VALUES (?1) ON CONFLICT(browser_id) DO UPDATE SET last_seen = CURRENT_TIMESTAMP`)
        .bind(browserId),
      db.prepare(`INSERT INTO visitor_daily_unique (browser_id, visit_date)
        VALUES (?1, ?2) ON CONFLICT(browser_id, visit_date) DO NOTHING`)
        .bind(browserId, visitDate)
    );
  }

  try {
    await db.batch(statements);
  } catch {
    // Fail open: the website remains available if accounting storage is down.
  }

  if (isBot || readCookie(cookieHeader, "abq_vid")) return response;
  const headers = new Headers(response.headers);
  headers.append("Set-Cookie",
    `abq_vid=${encodeURIComponent(browserId)}; Path=/; Max-Age=31536000; SameSite=Lax; Secure; HttpOnly`);
  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers
  });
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
