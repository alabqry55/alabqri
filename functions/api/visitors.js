/**
 * ALABQRI visitor metrics API.
 * GET is read-only. POST records one browser heartbeat.
 * The browser identifier is pseudonymous and is not a person count.
 */
export async function onRequestGet({ env }) {
  if (!env.DB) return json({ error: "D1 binding DB is not configured." }, 500);
  try {
    const cairoDate = getCairoDate();
    const [row, daily, active] = await Promise.all([
      env.DB.prepare("SELECT total, updated_at FROM visitors WHERE id = 1").first(),
      env.DB.prepare("SELECT unique_visitors FROM visitor_daily WHERE visit_date = ?1").bind(cairoDate).first(),
      env.DB.prepare("SELECT COUNT(*) AS active_now FROM visitor_sessions WHERE last_seen >= datetime('now', '-5 minutes')").first()
    ]);
    return json({
      total: Number(row?.total || 0),
      today: Number(daily?.unique_visitors || 0),
      now: Number(active?.active_now || 0),
      updated_at: formatCairoTimestamp(row?.updated_at)
    }, 200);
  } catch {
    return json({ error: "Visitor counter database error." }, 500);
  }
}

export async function onRequestPost({ env, request }) {
  if (!env.DB) return json({ error: "D1 binding DB is not configured." }, 500);

  // Reject cross-origin browser writes. Same-origin fetch POST supplies Origin.
  const origin = request.headers.get("Origin");
  let requestOrigin;
  try { requestOrigin = new URL(request.url).origin; } catch { requestOrigin = ""; }
  if (!origin || origin !== requestOrigin) {
    return json({ error: "Cross-origin visitor updates are not allowed." }, 403);
  }

  try {
    const cookieHeader = request.headers.get("Cookie") || "";
    const storedId = readCookie(cookieHeader, "abq_vid");
    const sessionId = isValidId(storedId) ? storedId : crypto.randomUUID();
    const cairoDate = getCairoDate();

    // D1 batch is transactional. changes() in statement 2 observes the
    // INSERT OR IGNORE immediately before it, so totals increment only once
    // for a newly observed browser ID. Daily count is reconciled from the
    // current last_visit_date values on every heartbeat.
    await env.DB.batch([
      env.DB.prepare(`INSERT INTO visitor_sessions
        (session_id, first_seen, last_seen, last_visit_date)
        VALUES (?1, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP, ?2)
        ON CONFLICT(session_id) DO NOTHING`).bind(sessionId, cairoDate),
      env.DB.prepare(`INSERT INTO visitors (id, total, updated_at)
        SELECT 1, 1, CURRENT_TIMESTAMP WHERE changes() > 0
        ON CONFLICT(id) DO UPDATE SET
          total = total + 1,
          updated_at = CURRENT_TIMESTAMP`),
      env.DB.prepare(`UPDATE visitor_sessions
        SET last_seen = CURRENT_TIMESTAMP, last_visit_date = ?1
        WHERE session_id = ?2`).bind(cairoDate, sessionId),
      env.DB.prepare(`INSERT INTO visitor_daily (visit_date, unique_visitors)
        SELECT ?1, COUNT(*) FROM visitor_sessions WHERE last_visit_date = ?1
        ON CONFLICT(visit_date) DO UPDATE SET
          unique_visitors = excluded.unique_visitors`).bind(cairoDate),
      env.DB.prepare(`DELETE FROM visitor_sessions
        WHERE last_seen < datetime('now', '-400 days')`)
    ]);

    const [row, daily, active] = await Promise.all([
      env.DB.prepare("SELECT total, updated_at FROM visitors WHERE id = 1").first(),
      env.DB.prepare("SELECT unique_visitors FROM visitor_daily WHERE visit_date = ?1").bind(cairoDate).first(),
      env.DB.prepare("SELECT COUNT(*) AS active_now FROM visitor_sessions WHERE last_seen >= datetime('now', '-5 minutes')").first()
    ]);

    return new Response(JSON.stringify({
      total: Number(row?.total || 0),
      today: Number(daily?.unique_visitors || 0),
      now: Number(active?.active_now || 0),
      updated_at: formatCairoTimestamp(row?.updated_at)
    }), {
      status: 200,
      headers: {
        "content-type": "application/json; charset=UTF-8",
        "cache-control": "no-store, no-cache, must-revalidate",
        "set-cookie": `abq_vid=${encodeURIComponent(sessionId)}; Path=/; Max-Age=31536000; SameSite=Lax; Secure; HttpOnly`
      }
    });
  } catch {
    return json({ error: "Visitor counter database error." }, 500);
  }
}

function getCairoDate() {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Africa/Cairo",
    year: "numeric",
    month: "2-digit",
    day: "2-digit"
  }).format(new Date());
}

function isValidId(value) {
  return typeof value === "string" &&
    /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);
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

function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "content-type": "application/json; charset=UTF-8",
      "cache-control": "no-store, no-cache, must-revalidate"
    }
  });
}

function formatCairoTimestamp(value) {
  if (!value) return null;
  const utcValue = value.includes("T") ? value : value.replace(" ", "T");
  const date = new Date(/(?:Z|[+-]\\d{2}:?\\d{2})$/.test(utcValue) ? utcValue : utcValue + "Z");
  if (Number.isNaN(date.getTime())) return value;
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Africa/Cairo",
    year: "numeric", month: "2-digit", day: "2-digit",
    hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23"
  }).formatToParts(date);
  const part = (type) => parts.find((item) => item.type === type)?.value;
  return `${part("year")}-${part("month")}-${part("day")} ${part("hour")}:${part("minute")}:${part("second")}`;
}
