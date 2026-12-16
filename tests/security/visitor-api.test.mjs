import test from "node:test";
import assert from "node:assert/strict";
import { onRequestGet, onRequestPost } from "../../functions/api/visitors.js";

function makeDb() {
  const prepared = [];
  const db = {
    prepared,
    prepare(sql) {
      const item = {
        sql,
        values: [],
        bind(...values) {
          this.values = values;
          return this;
        },
        async first() {
          if (sql.includes("FROM visitors")) return { total: 12, updated_at: "2026-12-16 18:00:00" };
          if (sql.includes("FROM visitor_daily")) return { unique_visitors: 3 };
          if (sql.includes("active_now")) return { active_now: 2 };
          return null;
        },
        async run() { return { meta: { changes: 1 } }; }
      };
      prepared.push(item);
      return item;
    },
    async batch(statements) {
      this.batchStatements = statements;
      return statements.map(() => ({ success: true, meta: { changes: 1 } }));
    }
  };
  return db;
}

test("GET /api/visitors is read-only and does not set a cookie", async () => {
  const DB = makeDb();
  const response = await onRequestGet({ env: { DB } });
  assert.equal(response.status, 200);
  assert.equal(DB.prepared.length, 3);
  assert.equal(DB.prepared.some((item) => /^\\s*(INSERT|UPDATE|DELETE|CREATE)\\b/i.test(item.sql)), false);
  assert.equal(response.headers.get("set-cookie"), null);
  const body = await response.json();
  assert.equal(body.total, 12);
  assert.equal(body.today, 3);
  assert.equal(body.now, 2);
});

test("POST rejects a missing or cross-origin Origin before database writes", async () => {
  const DB = makeDb();
  const request = new Request("https://preview.example/api/visitors", { method: "POST" });
  const response = await onRequestPost({ env: { DB }, request });
  assert.equal(response.status, 403);
  assert.equal(DB.prepared.length, 0);
  assert.equal(DB.batchStatements, undefined);
});

test("POST records presence in one D1 batch and sets a persistent first-party cookie", async () => {
  const DB = makeDb();
  const request = new Request("https://preview.example/api/visitors", {
    method: "POST",
    headers: { Origin: "https://preview.example" }
  });
  const response = await onRequestPost({ env: { DB }, request });
  assert.equal(response.status, 200);
  assert.equal(DB.batchStatements.length, 5);
  assert.match(DB.batchStatements[0].sql, /ON CONFLICT\\(session_id\\) DO NOTHING/);
  assert.match(DB.batchStatements[1].sql, /changes\\(\\) > 0/);
  assert.match(DB.batchStatements[2].sql, /last_seen = CURRENT_TIMESTAMP/);
  assert.match(DB.batchStatements[3].sql, /COUNT\\(\\*\\).*visitor_sessions/s);
  assert.match(response.headers.get("set-cookie"), /^abq_vid=.*HttpOnly$/);
});
