import test from "node:test";
import assert from "node:assert/strict";
import { webcrypto } from "node:crypto";
import { onRequest as taxonomyRequest } from "../../functions/api/library/taxonomy.js";

globalThis.crypto ||= webcrypto;

const SITE = "https://alabqri.example";
const SECRET = "local-test-secret-with-at-least-32-characters";

function base64url(bytes) {
  return Buffer.from(bytes).toString("base64url");
}

async function ownerCookie() {
  const now = Math.floor(Date.now() / 1000);
  const session = {
    id: "312770372",
    login: "alabqry55",
    iat: now,
    exp: now + 3600
  };
  const payload = base64url(Buffer.from(JSON.stringify(session), "utf8"));
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(SECRET),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  const signature = await crypto.subtle.sign(
    "HMAC",
    key,
    new TextEncoder().encode(payload)
  );
  return `__Host-abq_admin=${payload}.${base64url(signature)}`;
}

function taxonomyDb({ tables = true, complete = true, scheduleColumn = true } = {}) {
  const statements = [];
  const futureDate = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();
  const data = {
    library_sections: [{ id: "quran", name: "القرآن الكريم وعلومه", sort_order: 1, active: 1 }],
    library_specialties: [{ id: "quran-sciences", name: "علوم القرآن الكريم", sort_order: 1, active: 1, primary_section_id: "quran" }],
    library_content_types: [{ id: "article", name: "مقال", sort_order: 1, active: 1 }],
    articles: [
      { id: "a-1", scheduled_at: null },
      { id: "a-future", scheduled_at: futureDate }
    ],
    library_article_classification: [
      { article_id: "a-1", primary_section_id: "quran", primary_specialty_id: "quran-sciences", content_type_id: "article", editorial_status: "approved" },
      { article_id: "a-future", primary_section_id: "quran", primary_specialty_id: "quran-sciences", content_type_id: "article", editorial_status: "pending_review" }
    ]
  };
  return {
    statements,
    prepare(sql) {
      const statement = String(sql).trim();
      statements.push(statement);
      return {
        async all() {
          if (statement.startsWith("SELECT name FROM sqlite_master")) {
            return { results: tables ? Object.keys(data).map(name => ({ name })) : [] };
          }
          if (statement.startsWith("PRAGMA table_info(")) {
            const name = statement.match(/^PRAGMA table_info\(([^)]+)\)$/)?.[1];
            const columns = {
              library_sections: ["id", "name", "sort_order", "active"],
              library_specialties: ["id", "name", "sort_order", "active", ...(complete ? ["primary_section_id"] : [])],
              library_content_types: ["id", "name", "sort_order", "active"],
              library_article_classification: ["article_id", "primary_section_id", "primary_specialty_id", "content_type_id", "editorial_status"]
            };
            return { results: (columns[name] || []).map(column => ({ name: column })) };
          }
          if (statement.startsWith("SELECT article_id,primary_section_id,primary_specialty_id,content_type_id FROM library_article_classification")) {
            if (statement.includes("scheduled_at") && !scheduleColumn) throw new Error("no such column: scheduled_at");
            const articleRows = data.articles.filter(article =>
              !statement.includes("scheduled_at") ||
              article.scheduled_at === null ||
              Date.parse(article.scheduled_at) <= Date.now()
            );
            const visibleIds = new Set(articleRows.map(article => article.id));
            return {
              results: data.library_article_classification
                .filter(row => visibleIds.has(row.article_id))
                .map(({article_id,primary_section_id,primary_specialty_id,content_type_id}) =>
                  ({article_id,primary_section_id,primary_specialty_id,content_type_id}))
            };
          }
          const table = Object.keys(data).find(name => statement.includes("FROM " + name + " "));
          if (table) return { results: data[table] };
          throw new Error("Unexpected query: " + statement);
        }
      };
    },
    async batch() { throw new Error("Taxonomy GET must never write."); }
  };
}

test("taxonomy endpoint returns ordered taxonomy collections using read-only queries", async () => {
  const db = taxonomyDb();
  const response = await taxonomyRequest({
    request: new Request(SITE + "/api/library/taxonomy"),
    env: { DB: db }
  });
  assert.equal(response.status, 200);
  const payload = await response.json();
  assert.equal(payload.available, true);
  assert.equal(payload.sections[0].id, "quran");
  assert.equal(payload.specialties[0].primary_section_id, "quran");
  assert.equal(payload.contentTypes[0].id, "article");
  assert.equal(payload.classifications.length, 1);
  assert.equal(payload.classifications[0].article_id, "a-1");
  assert.equal(payload.classifications[0].primary_specialty_id, "quran-sciences");
  assert.equal(Object.hasOwn(payload.classifications[0], "editorial_status"), false);
  assert.equal(db.statements.some(sql => sql.includes("editorial_status")), false);
  assert.ok(db.statements.every(sql => /^(SELECT|PRAGMA)\b/i.test(sql)), db.statements.join("\n"));
});

test("taxonomy endpoint never exposes classifications for future-scheduled articles", async () => {
  const db = taxonomyDb();
  const response = await taxonomyRequest({
    request: new Request(SITE + "/api/library/taxonomy"),
    env: { DB: db }
  });
  const payload = await response.json();
  assert.equal(payload.classifications.some(row => row.article_id === "a-future"), false);
  assert.ok(db.statements.some(sql => sql.includes("julianday(scheduled_at) <= julianday('now')")));
});

test("taxonomy endpoint exposes future-scheduled classifications only to the signed owner session", async () => {
  const db = taxonomyDb();
  const cookie = await ownerCookie();
  const response = await taxonomyRequest({
    request: new Request(SITE + "/api/library/taxonomy", {
      headers: { Cookie: cookie }
    }),
    env: { DB: db, ADMIN_SESSION_SECRET: SECRET }
  });
  assert.equal(response.status, 200);
  const payload = await response.json();
  assert.equal(payload.classifications.some(row => row.article_id === "a-future"), true);
  assert.equal(payload.classifications.some(row => row.editorial_status !== undefined), false);
  assert.ok(db.statements.some(sql =>
    sql.startsWith("SELECT article_id,primary_section_id,primary_specialty_id,content_type_id FROM library_article_classification") &&
    !sql.includes("scheduled_at")
  ));
});

test("taxonomy endpoint follows the legacy public-article behavior when scheduling column is absent", async () => {
  const db = taxonomyDb({ scheduleColumn: false });
  const response = await taxonomyRequest({
    request: new Request(SITE + "/api/library/taxonomy"),
    env: { DB: db }
  });
  assert.equal(response.status, 200);
  const payload = await response.json();
  assert.deepEqual(payload.classifications.map(row => row.article_id), ["a-1", "a-future"]);
});

test("taxonomy endpoint reports missing migrations without attempting writes", async () => {
  const db = taxonomyDb({ tables: false });
  const response = await taxonomyRequest({
    request: new Request(SITE + "/api/library/taxonomy"),
    env: { DB: db }
  });
  assert.equal(response.status, 503);
  const payload = await response.json();
  assert.equal(payload.available, false);
  assert.equal(payload.code, "TAXONOMY_NOT_INSTALLED");
  assert.deepEqual(payload.sections, []);
  assert.deepEqual(payload.classifications, []);
  assert.ok(db.statements.every(sql => /^(SELECT|PRAGMA)\b/i.test(sql)));
});

test("taxonomy endpoint detects an incomplete specialty schema before querying rows", async () => {
  const db = taxonomyDb({ complete: false });
  const response = await taxonomyRequest({
    request: new Request(SITE + "/api/library/taxonomy"),
    env: { DB: db }
  });
  assert.equal(response.status, 503);
  const payload = await response.json();
  assert.equal(payload.code, "TAXONOMY_SCHEMA_INCOMPLETE");
  assert.ok(payload.missingColumns.some(item => item.table === "library_specialties" && item.column === "primary_section_id"));
  assert.equal(db.statements.some(sql => sql.startsWith("SELECT id,name,sort_order,active,primary_section_id FROM library_specialties")), false);
});

test("taxonomy endpoint rejects non-GET methods and missing D1 bindings", async () => {
  const methodResponse = await taxonomyRequest({
    request: new Request(SITE + "/api/library/taxonomy", { method: "POST" }),
    env: { DB: taxonomyDb() }
  });
  assert.equal(methodResponse.status, 405);
  const missingDbResponse = await taxonomyRequest({
    request: new Request(SITE + "/api/library/taxonomy"),
    env: {}
  });
  assert.equal(missingDbResponse.status, 503);
  assert.equal((await missingDbResponse.json()).code, "D1_NOT_CONFIGURED");
});
