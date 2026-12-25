/**
 * Read-only visitor counter API.
 * Registration is performed atomically by the Pages HTML middleware.
 * The approved 4,677 opening balance is stored separately from new browsers.
 */
export async function onRequestGet({ env }) {
  if (!env.DB) return json({ error: "D1 binding DB is not configured." }, 500);
  try {
    const today = cairoDate();
    const [state, daily, active, pageviews, bots] = await Promise.all([
      env.DB.prepare("SELECT opening_total, new_unique_browsers FROM visitor_counter_state WHERE id = 1").first(),
      env.DB.prepare("SELECT COUNT(*) AS total FROM visitor_daily_unique WHERE visit_date = ?1").bind(today).first(),
      env.DB.prepare("SELECT COUNT(*) AS total FROM visitor_browser_registry WHERE last_seen >= datetime('now', '-5 minutes')").first(),
      env.DB.prepare("SELECT COUNT(*) AS total FROM visitor_pageviews").first(),
      env.DB.prepare("SELECT COUNT(*) AS total FROM visitor_pageviews WHERE is_bot = 1").first()
    ]);
    if (!state) return json({ error: "Visitor counter migration is not installed." }, 503);
    return json({
      total: Number(state.opening_total) + Number(state.new_unique_browsers),
      today: Number(daily?.total || 0),
      now: Number(active?.total || 0),
      pageviews: Number(pageviews?.total || 0),
      bot_pageviews: Number(bots?.total || 0),
      updated_at: null
    });
  } catch {
    return json({ error: "Visitor counter database error." }, 500);
  }
}

function cairoDate() {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Africa/Cairo", year: "numeric", month: "2-digit", day: "2-digit"
  }).format(new Date());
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
