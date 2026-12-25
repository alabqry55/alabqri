/**
 * ALABQRI HTML request accounting.
 * Every successful HTML GET is one visit, including repeat opens and bots.
 * Browser identity is tracked separately for the live-presence indicator.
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

  const visitDate = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Africa/Cairo", year: "numeric", month: "2-digit", day: "2-digit"
  }).format(new Date());
  const cookieHeader = request.headers.get("Cookie") || "";
  const isBot = /bot|crawler|spider|slurp|preview|fetcher|monitor|headless/i.test(
    request.headers.get("User-Agent") || ""
  );
  // Cloudflare Ray ID makes retries of the same edge request idempotent.
  // A new browser open receives a new Ray ID and therefore a new pageview.
  const requestId = request.headers.get("cf-ray") || crypto.randomUUID();
  const cookieId = readCookie(cookieHeader, "abq_vid");
  const browserId = isBot
    ? `bot:${requestId}`
    : (cookieId || crypto.randomUUID());

  const statements = [
    db.prepare(`INSERT INTO visitor_pageviews (request_id, visit_date, path, is_bot)
      VALUES (?1, ?2, ?3, ?4) ON CONFLICT(request_id) DO NOTHING`)
      .bind(requestId, visitDate, url.pathname, isBot ? 1 : 0),
    db.prepare(`INSERT INTO visitor_browser_registry (browser_id)
      VALUES (?1) ON CONFLICT(browser_id) DO UPDATE SET last_seen = CURRENT_TIMESTAMP`)
      .bind(browserId)
  ];

  // Keep a separate non-bot unique-browser statistic; it does not drive
  // the cumulative or daily visit counters.
  if (!isBot) {
    statements.push(
      db.prepare(`INSERT INTO visitor_daily_unique (browser_id, visit_date)
        VALUES (?1, ?2) ON CONFLICT(browser_id, visit_date) DO NOTHING`)
        .bind(browserId, visitDate)
    );
  }

  try {
    await db.batch(statements);
  } catch (error) {
    // Fail open: accounting storage failure must not take the website offline.
    // Emit a structured signal so dropped pageviews are observable in Workers logs.
    console.error("[visitor-counter] D1 pageview batch failed", {
      requestId,
      path: url.pathname,
      error: error instanceof Error ? error.message : String(error)
    });
  }

  let output = response;
  if (!isBot && !cookieId) {
    const headers = new Headers(response.headers);
    headers.append("Set-Cookie",
      `abq_vid=${encodeURIComponent(browserId)}; Path=/; Max-Age=31536000; SameSite=Lax; Secure; HttpOnly`);
    output = new Response(response.body, {
      status: response.status,
      statusText: response.statusText,
      headers
    });
  }

  if (isBot) return output;
  return new HTMLRewriter()
    .on("body", {
      element(element) {
        element.append('<script src="/assets/visitor-heartbeat.js?v=20261225-1" defer></script>', {
          html: true
        });
      }
    })
    .transform(output);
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
