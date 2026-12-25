import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const api = await readFile(new URL("../../functions/api/visitors.js", import.meta.url), "utf8");
const middleware = await readFile(new URL("../../functions/_middleware.js", import.meta.url), "utf8");
const migration = await readFile(new URL("../../migrations/0011_visitor_counter_opening_4677.sql", import.meta.url), "utf8");
const heartbeat = await readFile(new URL("../../assets/visitor-heartbeat.js", import.meta.url), "utf8");

test("opening balance is seeded once and separated from legacy totals", () => {
  assert.match(migration, /INSERT OR IGNORE INTO visitor_counter_state[\\s\\S]*VALUES \\(1, 4677, 0\\)/);
  assert.match(migration, /opening_total INTEGER NOT NULL CHECK \\(opening_total = 4677\\)/);
  assert.doesNotMatch(migration, /UPDATE visitors|INSERT INTO visitors/);
  assert.match(migration, /SELECT session_id, first_seen, last_seen\\s+FROM visitor_sessions/);
  assert.match(migration, /SELECT session_id, last_visit_date\\s+FROM visitor_sessions/);
  assert.doesNotMatch(migration, /visitor_daily_unique_count_insert/);
});

test("GET visitor API is read-only and computes the carried-forward total", () => {
  assert.match(api, /onRequestGet/);
  assert.match(api, /opening_total\\) \\+ Number\\(state\\.new_unique_browsers/);
  assert.doesNotMatch(api, /\\.run\\(\\)|\\.batch\\(\\)|INSERT INTO|UPDATE |DELETE FROM|CREATE TABLE|set-cookie/i);
});

test("HTML middleware records pageviews and distinct browser IDs in one D1 batch", () => {
  assert.match(middleware, /text\\/html/);
  assert.match(middleware, /visitor_pageviews/);
  assert.match(middleware, /visitor_browser_registry/);
  assert.match(middleware, /visitor_daily_unique/);
  assert.match(middleware, /await db\\.batch\\(statements\\)/);
  assert.match(middleware, /isBot \\? 1 : 0/);
  assert.match(middleware, /cf-ray/);
});

test("legacy heartbeat cannot create synthetic GET traffic", () => {
  assert.match(heartbeat, /intentionally disabled/);
  assert.doesNotMatch(heartbeat, /fetch\\(/);
});
