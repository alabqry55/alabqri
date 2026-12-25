import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const api = await readFile(new URL("../../functions/api/visitors.js", import.meta.url), "utf8");
const middleware = await readFile(new URL("../../functions/_middleware.js", import.meta.url), "utf8");
const migration = await readFile(new URL("../../migrations/0011_visitor_counter_opening_4655.sql", import.meta.url), "utf8");
const heartbeat = await readFile(new URL("../../assets/visitor-heartbeat.js", import.meta.url), "utf8");
const heartbeatApi = await readFile(new URL("../../functions/api/visitors/heartbeat.js", import.meta.url), "utf8");

test("verified 4655 opening balance is separated from post-cutover pageviews", () => {
  assert.match(migration, /INSERT OR IGNORE INTO visitor_counter_state[\s\S]*VALUES \(1, 4655, 0\)/);
  assert.match(migration, /opening_total INTEGER NOT NULL CHECK \(opening_total = 4655\)/);
  assert.match(migration, /new_pageviews INTEGER NOT NULL DEFAULT 0/);
  assert.doesNotMatch(migration, /UPDATE visitors|INSERT INTO visitors/);
  assert.match(migration, /SELECT session_id, first_seen, last_seen\s+FROM visitor_sessions/);
  assert.match(migration, /AFTER INSERT ON visitor_pageviews/);
  assert.match(migration, /new_pageviews = new_pageviews \+ 1/);
  assert.doesNotMatch(migration, /visitor_browser_registry_count_insert/);
});

test("every successful HTML GET records one pageview regardless of bot classification", () => {
  assert.match(middleware, /request.method !== "GET"/);
  assert.match(middleware, /text\/html/);
  assert.match(middleware, /INSERT INTO visitor_pageviews/);
  assert.match(middleware, /isBot \? 1 : 0/);
  assert.match(middleware, /cf-ray/);
  assert.match(middleware, /INSERT INTO visitor_browser_registry/);
  assert.match(middleware, /await db\.batch\(statements\)/);
  assert.match(middleware, /if \(!isBot\)[\s\S]*visitor_daily_unique/);
  assert.doesNotMatch(middleware, /if \(!isBot\)\s*\{\s*statements\.push\([\s\S]*visitor_pageviews/);
});

test("GET API uses pageviews for cumulative and daily visit totals, including bots", () => {
  assert.match(api, /opening_total, new_pageviews/);
  assert.match(api, /opening_total\) \+ Number\(state\.new_pageviews/);
  assert.match(api, /COUNT\(\*\).*visitor_pageviews WHERE visit_date = \?1/);
  assert.doesNotMatch(api, /visitor_daily_unique WHERE visit_date/);
  assert.match(api, /WHERE is_bot = 1/);
  assert.doesNotMatch(api, /\.run\(\)|\.batch\(\)|INSERT INTO|UPDATE |DELETE FROM|CREATE TABLE|set-cookie/i);
});

test("heartbeat refreshes presence only and cannot create another pageview", () => {
  assert.match(heartbeat, /method:\s*"POST"/);
  assert.match(heartbeat, /\/api\/visitors\/heartbeat/);
  assert.match(heartbeatApi, /onRequestPost/);
  assert.match(heartbeatApi, /UPDATE visitor_browser_registry/);
  assert.doesNotMatch(heartbeatApi, /INSERT INTO visitor_pageviews|UPDATE visitor_counter_state/);
});
