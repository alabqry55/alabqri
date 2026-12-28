import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

import { onRequest as middleware } from "../../functions/_middleware.js";
import { onRequestGet as visitorsGet } from "../../functions/api/visitors.js";
import { onRequestPost as heartbeatPost } from "../../functions/api/visitors/heartbeat.js";

const migration = await readFile(new URL("../../migrations/0011_visitor_counter_opening_4655.sql", import.meta.url), "utf8");
const heartbeatClient = await readFile(new URL("../../assets/visitor-heartbeat.js", import.meta.url), "utf8");

class MockD1 {
  constructor() {
    this.state = { opening_total: 4655, new_pageviews: 0 };
    this.pageviews = new Map();
    this.registry = new Map();
    this.dailyUnique = new Set();
    this.failBatch = false;
    this.failBatchCount = 0;
    this.batchAttempts = 0;
  }
  prepare(sql) {
    const statement = { sql, values: [], bind(...values) { this.values = values; return this; } };
    statement.first = async () => {
      const q = sql.replace(/\s+/g, " ").trim();
      if (q.includes("SELECT opening_total, new_pageviews")) return { ...this.state };
      if (q.includes("FROM visitor_pageviews WHERE visit_date")) return { total: [...this.pageviews.values()].filter(x => x.visit_date === statement.values[0]).length };
      if (q.includes("FROM visitor_browser_registry WHERE last_seen")) return { total: [...this.registry.values()].filter(x => Date.now() - x.last_seen < 300_000).length };
      if (q.includes("SELECT COUNT(*) AS total FROM visitor_pageviews WHERE is_bot")) return { total: [...this.pageviews.values()].filter(x => x.is_bot === 1).length };
      if (q.includes("SELECT COUNT(*) AS total FROM visitor_pageviews")) return { total: this.pageviews.size };
      throw new Error("Unexpected SELECT: " + q);
    };
    statement.run = async () => {
      const q = sql.replace(/\s+/g, " ").trim();
      if (q.startsWith("UPDATE visitor_browser_registry")) {
        const row = this.registry.get(statement.values[0]);
        if (row) row.last_seen = Date.now();
        return { meta: { changes: row ? 1 : 0 } };
      }
      throw new Error("Unexpected run: " + q);
    };
    return statement;
  }
  async batch(statements) {
    this.batchAttempts += 1;
    if (this.failBatch || this.failBatchCount > 0) {
      if (this.failBatchCount > 0) this.failBatchCount -= 1;
      throw new Error("simulated D1 failure");
    }
    for (const s of statements) {
      const q = s.sql.replace(/\s+/g, " ").trim();
      if (q.startsWith("INSERT INTO visitor_pageviews")) {
        const [request_id, visit_date, path, is_bot] = s.values;
        if (!this.pageviews.has(request_id)) {
          this.pageviews.set(request_id, { request_id, visit_date, path, is_bot });
          this.state.new_pageviews += 1;
        }
      } else if (q.startsWith("INSERT INTO visitor_browser_registry")) {
        const [browser_id] = s.values;
        const old = this.registry.get(browser_id);
        this.registry.set(browser_id, { last_seen: Date.now(), first_seen: old?.first_seen ?? Date.now() });
      } else if (q.startsWith("INSERT INTO visitor_daily_unique")) {
        this.dailyUnique.add(s.values.join("|"));
      } else {
        throw new Error("Unexpected batch statement: " + q);
      }
    }
    return statements.map(() => ({ meta: { changes: 1 } }));
  }
}

class MockHTMLRewriter {
  on() { return this; }
  transform(response) { return response; }
}

function todayCairo() {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Cairo", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
}

function makeContext(db, { method = "GET", path = "/", type = "text/html; charset=utf-8", status = 200, ua = "Mozilla/5.0", ray = crypto.randomUUID(), cookie = "", defer = false } = {}) {
  const request = new Request("https://alabqri.example" + path, { method, headers: { "user-agent": ua, "cf-ray": ray, ...(cookie ? { cookie } : {}) } });
  const response = new Response("ok", { status, headers: { "content-type": type } });
  const pending = [];
  const context = { request, env: { DB: db }, next: async () => response };
  if (defer) context.waitUntil = promise => pending.push(promise);
  context.pending = pending;
  return context;
}

test("migration defines the one-time 4655 opening balance and idempotent pageview trigger", () => {
  assert.match(migration, /INSERT OR IGNORE INTO visitor_counter_state[\s\S]*VALUES \(1, 4655, 0\)/);
  assert.match(migration, /opening_total INTEGER NOT NULL CHECK \(opening_total = 4655\)/);
  assert.match(migration, /AFTER INSERT ON visitor_pageviews/);
  assert.match(migration, /new_pageviews = new_pageviews \+ 1/);
  assert.doesNotMatch(migration, /DROP TABLE|DELETE FROM|UPDATE visitors|INSERT INTO visitors/i);
});

test("middleware counts repeat browser opens separately and retains one browser identity", async () => {
  const db = new MockD1();
  const oldRewriter = globalThis.HTMLRewriter;
  globalThis.HTMLRewriter = MockHTMLRewriter;
  try {
    const first = await middleware(makeContext(db, { ray: "ray-browser-1" }));
    const cookie = first.headers.get("set-cookie");
    assert.match(cookie, /abq_vid=/);
    assert.equal(db.state.new_pageviews, 1);
    const second = await middleware(makeContext(db, { ray: "ray-browser-2", cookie: cookie.split(";")[0] }));
    assert.equal(db.state.new_pageviews, 2);
    assert.equal(db.registry.size, 1);
    assert.equal(second.status, 200);
  } finally {
    if (oldRewriter === undefined) delete globalThis.HTMLRewriter;
    else globalThis.HTMLRewriter = oldRewriter;
  }
});

test("middleware counts bots and automated requests instead of excluding them", async () => {
  const db = new MockD1();
  const oldRewriter = globalThis.HTMLRewriter;
  globalThis.HTMLRewriter = MockHTMLRewriter;
  try {
    await middleware(makeContext(db, { ua: "ExampleBot/1.0", ray: "ray-bot-1" }));
    assert.equal(db.state.new_pageviews, 1);
    assert.equal([...db.pageviews.values()][0].is_bot, 1);
    assert.equal(db.registry.size, 1);
  } finally {
    if (oldRewriter === undefined) delete globalThis.HTMLRewriter;
    else globalThis.HTMLRewriter = oldRewriter;
  }
});

test("middleware ignores non-HTML, non-GET, and unsuccessful responses", async () => {
  const db = new MockD1();
  for (const options of [
    { type: "application/json" },
    { method: "POST" },
    { status: 404 },
    { status: 302 }
  ]) {
    const ctx = makeContext(db, options);
    await middleware(ctx);
  }
  assert.equal(db.state.new_pageviews, 0);
});

test("middleware waits for transient D1 retries before serving counted HTML", async () => {
  const db = new MockD1();
  db.failBatchCount = 1;
  const oldRewriter = globalThis.HTMLRewriter;
  globalThis.HTMLRewriter = MockHTMLRewriter;
  try {
    const context = makeContext(db, { ray: "ray-retry-success-1", defer: true });
    const response = await middleware(context);
    assert.equal(response.status, 200);
    assert.equal(context.pending.length, 0, "accounting must not be delegated to waitUntil");
    assert.equal(db.batchAttempts, 2);
    assert.equal(db.state.new_pageviews, 1);
    assert.equal(db.pageviews.size, 1);
  } finally {
    if (oldRewriter === undefined) delete globalThis.HTMLRewriter;
    else globalThis.HTMLRewriter = oldRewriter;
  }
});

test("middleware refuses a successful HTML response after all D1 retries fail", async () => {
  const db = new MockD1();
  db.failBatch = true;
  const oldRewriter = globalThis.HTMLRewriter;
  const oldError = console.error;
  const logged = [];
  globalThis.HTMLRewriter = MockHTMLRewriter;
  console.error = (...args) => logged.push(args);
  try {
    const context = makeContext(db, { ray: "ray-retry-exhausted-1", defer: true });
    const response = await middleware(context);
    assert.equal(response.status, 503);
    assert.equal(response.headers.get("cache-control"), "no-store");
    assert.equal(response.headers.get("retry-after"), "1");
    assert.equal(context.pending.length, 0);
    assert.equal(db.batchAttempts, 4);
    assert.equal(db.state.new_pageviews, 0);
    assert.equal(logged.length, 1);
    assert.match(logged[0][0], /persistence exhausted retries/);
  } finally {
    console.error = oldError;
    if (oldRewriter === undefined) delete globalThis.HTMLRewriter;
    else globalThis.HTMLRewriter = oldRewriter;
  }
});

test("middleware refuses to serve uncounted HTML when the D1 binding is missing", async () => {
  const context = {
    request: new Request("https://alabqri.example/", { headers: { "user-agent": "Mozilla/5.0" } }),
    env: {},
    next: async () => new Response("page", { status: 200, headers: { "content-type": "text/html" } })
  };
  const response = await middleware(context);
  assert.equal(response.status, 503);
});

test("read-only API returns opening balance plus pageviews and today's all-request count", async () => {
  const db = new MockD1();
  db.pageviews.set("one", { request_id: "one", visit_date: todayCairo(), path: "/", is_bot: 0 });
  db.pageviews.set("two", { request_id: "two", visit_date: todayCairo(), path: "/about", is_bot: 1 });
  db.state.new_pageviews = 2;
  db.registry.set("browser-1", { last_seen: Date.now(), first_seen: Date.now() });
  db.registry.set("bot:ray-bot-recent", { last_seen: Date.now(), first_seen: Date.now() });
  const response = await visitorsGet({ env: { DB: db } });
  const data = await response.json();
  assert.equal(data.total, 4657);
  assert.equal(data.today, 2);
  assert.equal(data.now, 2);
  assert.equal(data.pageviews, 2);
  assert.equal(data.bot_pageviews, 1);
});

test("heartbeat refreshes presence without creating a pageview", async () => {
  const db = new MockD1();
  db.registry.set("browser-1", { last_seen: Date.now() - 600_000, first_seen: Date.now() - 600_000 });
  const before = db.state.new_pageviews;
  const response = await heartbeatPost({ request: new Request("https://alabqri.example/api/visitors/heartbeat", { method: "POST", headers: { cookie: "abq_vid=browser-1" } }), env: { DB: db } });
  assert.equal(response.status, 204);
  assert.equal(db.state.new_pageviews, before);
  assert.ok(Date.now() - db.registry.get("browser-1").last_seen < 1000);
  assert.match(heartbeatClient, /method:\s*"POST"/);
});

test("heartbeat without an identity is a no-op", async () => {
  const db = new MockD1();
  const response = await heartbeatPost({ request: new Request("https://alabqri.example/api/visitors/heartbeat", { method: "POST" }), env: { DB: db } });
  assert.equal(response.status, 204);
  assert.equal(db.registry.size, 0);
});

test("same edge request is counted only once", async () => {
  const db = new MockD1();
  const oldRewriter = globalThis.HTMLRewriter;
  globalThis.HTMLRewriter = MockHTMLRewriter;

  try {
    const first = await middleware(
      makeContext(db, { ray: "ray-idempotency-check-001" })
    );
    const cookie = first.headers.get("set-cookie");

    assert.equal(db.state.new_pageviews, 1);
    assert.equal(db.pageviews.size, 1);

    await middleware(
      makeContext(db, {
        ray: "ray-idempotency-check-001",
        cookie: cookie.split(";")[0]
      })
    );

    assert.equal(db.state.new_pageviews, 1);
    assert.equal(db.pageviews.size, 1);
  } finally {
    if (oldRewriter === undefined) delete globalThis.HTMLRewriter;
    else globalThis.HTMLRewriter = oldRewriter;
  }
});
