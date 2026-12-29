/**
 * ALABQRI HTML request accounting.
 * Every successful HTML GET is one visit, including repeat opens and bots.
 * Browser identity is tracked separately for the live-presence indicator.
 *
 * D1 writes run in the Pages waitUntil lifecycle when available. A bounded
 * retry sequence improves resilience to transient D1 failures while keeping
 * the HTML response independent of accounting latency.
 */
const RETRY_DELAYS_MS = [0, 250, 1000, 3000];

export async function onRequest(context) {
  const response = await context.next();
  const request = context.request;
  const url = new URL(request.url);
  const contentType = response.headers.get("content-type") || "";

  if (
    request.method !== "GET" ||
    response.status < 200 ||
    response.status >= 300 ||
    !contentType.toLowerCase().includes("text/html")
  ) {
    return response;
  }

  const db = context.env.DB;
  if (!db) {
    console.error("[visitor-counter] D1 binding is unavailable; refusing to serve an uncounted HTML response");
    return accountingUnavailableResponse();
  }

  const visitDate = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Africa/Cairo",
    year: "numeric",
    month: "2-digit",
    day: "2-digit"
  }).format(new Date());

  const cookieHeader = request.headers.get("Cookie") || "";
  const isBot = /bot|crawler|spider|slurp|preview|fetcher|monitor|headless/i.test(
    request.headers.get("User-Agent") || ""
  );

  // Preserve the same ID across every retry. D1's primary key and
  // ON CONFLICT clause make a repeated delivery idempotent.
  const requestId = request.headers.get("cf-ray") || crypto.randomUUID();
  const cookieId = readCookie(cookieHeader, "abq_vid");
  const browserId = isBot
    ? `bot:${requestId}`
    : (cookieId || crypto.randomUUID());

  const pageview = { requestId, visitDate, path: url.pathname, isBot, browserId };

  try {
    // Persist before returning a successful HTML response. waitUntil is not
    // durable, so background accounting could silently lose a visit when the
    // isolate is terminated. Retries retain the same requestId for idempotency.
    await persistPageviewWithRetry(db, pageview);
  } catch (error) {
    console.error("[visitor-counter] D1 pageview persistence exhausted retries", {
      requestId,
      path: url.pathname,
      attempts: RETRY_DELAYS_MS.length,
      error: error instanceof Error ? error.message : String(error)
    });
    return accountingUnavailableResponse();
  }

  let output = response;
  if (!isBot && !cookieId) {
    const headers = new Headers(response.headers);
    headers.append(
      "Set-Cookie",
      `abq_vid=${encodeURIComponent(browserId)}; Path=/; Max-Age=31536000; SameSite=Lax; Secure; HttpOnly`
    );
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

async function persistPageviewWithRetry(db, pageview) {
  let lastError;

  for (let attempt = 0; attempt < RETRY_DELAYS_MS.length; attempt += 1) {
    const delay = RETRY_DELAYS_MS[attempt];
    if (delay > 0) await sleep(delay);

    // Rebuild prepared statements for every attempt. Keep the pageview,
    // browser registry, and daily-unique writes in one D1 batch.
    const statements = [
      db.prepare(`INSERT INTO visitor_pageviews (request_id, visit_date, path, is_bot)
        VALUES (?1, ?2, ?3, ?4) ON CONFLICT(request_id) DO NOTHING`)
        .bind(pageview.requestId, pageview.visitDate, pageview.path, pageview.isBot ? 1 : 0),
      db.prepare(`INSERT INTO visitor_browser_registry (browser_id)
        VALUES (?1) ON CONFLICT(browser_id) DO UPDATE SET last_seen = CURRENT_TIMESTAMP`)
        .bind(pageview.browserId)
    ];

    if (!pageview.isBot) {
      statements.push(
        db.prepare(`INSERT INTO visitor_daily_unique (browser_id, visit_date)
          VALUES (?1, ?2) ON CONFLICT(browser_id, visit_date) DO NOTHING`)
          .bind(pageview.browserId, pageview.visitDate)
      );
    }

    try {
      await db.batch(statements);
      return;
    } catch (error) {
      lastError = error;
    }
  }

  throw lastError || new Error("D1 pageview persistence failed without an error");
}

function sleep(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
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

function accountingUnavailableResponse() {
  return new Response("Visitor accounting is temporarily unavailable. Please retry.", {
    status: 503,
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "no-store",
      "Retry-After": "1"
    }
  });
}
