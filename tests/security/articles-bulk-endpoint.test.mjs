import test from "node:test";
import assert from "node:assert/strict";
import { webcrypto } from "node:crypto";
import { onRequest as bulkRequest } from "../../functions/api/articles-bulk.js";
import { onRequest as inventoryRequest } from "../../functions/api/articles-inventory.js";
import { onRequest as createRequest } from "../../functions/api/articles-create.js";
import { onRequest as updateRequest } from "../../functions/api/articles-update.js";

globalThis.crypto ||= webcrypto;

const SECRET = "local-test-secret-with-at-least-32-characters";
const SITE = "https://alabqri.example";

function b64url(bytes) { return Buffer.from(bytes).toString("base64url"); }

async function ownerCookie() {
  const now = Math.floor(Date.now() / 1000);
  const payload = b64url(Buffer.from(JSON.stringify({
    id: "312770372", login: "alabqry55", iat: now, exp: now + 3600
  }), "utf8"));
  const key = await crypto.subtle.importKey(
    "raw", new TextEncoder().encode(SECRET),
    { name: "HMAC", hash: "SHA-256" }, false, ["sign"]
  );
  const signature = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(payload));
  return "__Host-abq_admin=" + payload + "." + b64url(signature);
}

function makeRow(overrides = {}) {
  return {
    id: "article-existing-001",
    title: "مقال موجود",
    category: "التنمية البشرية",
    date: "30 نوفمبر 2026",
    excerpt: "ملخص محفوظ",
    content: "محتوى محفوظ",
    scheduled_at: null,
    tags_json: JSON.stringify(["وسم_قديم"]),
    seo_title: "SEO محفوظ",
    seo_description: "وصف SEO محفوظ",
    seo_keywords: "كلمات محفوظة",
    canonical_url: "https://alabqri.pages.dev/library/existing",
    og_image: "https://images.example/existing.jpg",
    created_at: "2026-11-30 10:00:00",
    updated_at: "2026-11-30 10:00:00",
    ...overrides
  };
}

function mockDb(seed = [], catalogs = {}) {
  const statements = [];
  const articles = new Map(seed.map(row => [row.id, structuredClone(row)]));
  const classifications = new Map((catalogs.classifications || []).map(row => [String(row.article_id), structuredClone(row)]));
  const sections = catalogs.sections || [];
  const specialties = catalogs.specialties || [];
  const contentTypes = catalogs.contentTypes || [];
  const operations = new Map();
  const targets = new Map();
  const audit = [];
  let batchCount = 0;
  let beforeBatch = null;

  function prepare(sql) {
    const statement = {
      sql: String(sql).trim(),
      values: [],
      bind(...values) { this.values = values; return this; },
      async all() {
        statements.push(this.sql);
        if (this.sql.endsWith("LIMIT 0")) return { results: [] };
        if (/^SELECT id,title,category,date,excerpt,content,scheduled_at,tags_json,seo_title,seo_description,seo_keywords,canonical_url,og_image,created_at,updated_at FROM articles(?: ORDER BY created_at ASC,id ASC)?$/i.test(this.sql)) {
          return { results: [...articles.values()].map(row => structuredClone(row)) };
        }
        if (this.sql.includes("FROM library_article_classification")) return { results: [...classifications.values()].map(row => structuredClone(row)) };
        if (this.sql.includes("FROM library_sections")) return { results: sections.map(row => structuredClone(row)) };
        if (this.sql.includes("FROM library_specialties")) return { results: specialties.map(row => structuredClone(row)) };
        if (this.sql.includes("FROM library_content_types")) return { results: contentTypes.map(row => structuredClone(row)) };
        return { results: [] };
      },
      async first() {
        statements.push(this.sql);
        if (this.sql.includes("FROM article_publish_operations WHERE request_id")) {
          const row = operations.get(String(this.values[0]));
          return row ? structuredClone(row) : null;
        }
        if (this.sql.includes("FROM articles WHERE id=")) {
          const row = articles.get(String(this.values[0]));
          return row ? structuredClone(row) : null;
        }
        if (this.sql.includes("FROM library_article_classification WHERE article_id=")) {
          const row = classifications.get(String(this.values[0]));
          return row ? structuredClone(row) : null;
        }
        return null;
      },
      async run() {
        statements.push(this.sql);
        if (this.sql.startsWith("UPDATE article_publish_operations SET")) {
          const [responseJson, requestId, payloadHash] = this.values;
          const row = operations.get(String(requestId));
          if (row && row.payload_hash === payloadHash) {
            row.status = "verified";
            row.verified_at = "2026-12-01 12:00:00";
            row.response_json = responseJson;
          }
        }
        return { success: true, meta: { changes: 1 } };
      }
    };
    return statement;
  }

  async function apply(statement) {
    const sql = statement.sql;
    const v = statement.values;
    if (sql.startsWith("INSERT INTO article_publish_operations(")) {
      if (operations.has(String(v[0]))) throw new Error("UNIQUE constraint failed: article_publish_operations.request_id");
      operations.set(String(v[0]), {
        request_id: v[0], payload_hash: v[1], status: "committed",
        response_json: v[2], created_at: "2026-12-01 12:00:00", verified_at: null
      });
      return;
    }
    if (sql.startsWith("INSERT INTO article_publish_update_targets(")) {
      for (let index = 0; index < v.length; index += 3) {
        const [operationId, articleId, expectedUpdatedAt] = v.slice(index, index + 3);
        const row = articles.get(String(articleId));
        if (!row || row.updated_at !== expectedUpdatedAt) throw new Error("ALABQRI_UPDATE_CONFLICT");
        targets.set(operationId + ":" + articleId, { operation_id: operationId, article_id: articleId });
      }
      return;
    }
    if (sql.startsWith("INSERT INTO articles(")) {
      const [id,title,category,date,excerpt,content,scheduled_at,tags_json,seo_title,seo_description,seo_keywords,canonical_url,og_image,updated_at] = v;
      if (articles.has(String(id))) throw new Error("UNIQUE constraint failed: articles.id");
      articles.set(String(id), { id,title,category,date,excerpt,content,scheduled_at,tags_json,seo_title,seo_description,seo_keywords,canonical_url,og_image,created_at:"2026-12-01 12:00:00",updated_at });
      return;
    }
    if (sql.startsWith("UPDATE articles SET")) {
      const [title,category,date,excerpt,content,scheduled_at,tags_json,seo_title,seo_description,seo_keywords,canonical_url,og_image,updated_at,id,expectedUpdatedAt] = v;
      const row = articles.get(String(id));
      if (!row || row.updated_at !== expectedUpdatedAt) throw new Error("ALABQRI_UPDATE_CONFLICT");
      articles.set(String(id), { ...row,title,category,date,excerpt,content,scheduled_at,tags_json,seo_title,seo_description,seo_keywords,canonical_url,og_image,updated_at });
      return;
    }
    if (sql.startsWith("INSERT INTO library_article_classification(")) {
      const [articleId, primarySectionId, primarySpecialtyId, contentTypeId] = v;
      classifications.set(String(articleId), {
        article_id: articleId, primary_section_id: primarySectionId,
        primary_specialty_id: primarySpecialtyId, content_type_id: contentTypeId
      });
      return;
    }
    if (sql.startsWith("INSERT INTO article_admin_audit(")) {
      audit.push({ values: v });
      return;
    }
    if (sql.startsWith("DELETE FROM article_publish_update_targets")) {
      for (const key of [...targets.keys()]) if (key.startsWith(String(v[0]) + ":")) targets.delete(key);
    }
  }

  return {
    statements, articles, classifications, operations, targets, audit,
    get batchCount() { return batchCount; },
    set beforeBatch(fn) { beforeBatch = fn; },
    prepare,
    async batch(batch) {
      batchCount++;
      if (beforeBatch) { const fn = beforeBatch; beforeBatch = null; await fn(); }
      const articleSnapshot = new Map([...articles].map(([k,v]) => [k,structuredClone(v)]));
      const operationSnapshot = new Map([...operations].map(([k,v]) => [k,structuredClone(v)]));
      const targetSnapshot = new Map([...targets].map(([k,v]) => [k,structuredClone(v)]));
      const classificationSnapshot = new Map([...classifications].map(([k,v]) => [k,structuredClone(v)]));
      const auditLength = audit.length;
      try {
        for (const item of batch) {
          statements.push(item.sql);
          await apply(item);
        }
      } catch (error) {
        articles.clear(); for (const [k,v] of articleSnapshot) articles.set(k,v);
        operations.clear(); for (const [k,v] of operationSnapshot) operations.set(k,v);
        targets.clear(); for (const [k,v] of targetSnapshot) targets.set(k,v);
        classifications.clear(); for (const [k,v] of classificationSnapshot) classifications.set(k,v);
        audit.length = auditLength;
        throw error;
      }
      return { results: [] };
    }
  };
}

const headers = async () => ({
  Origin: SITE,
  Cookie: await ownerCookie(),
  "Content-Type": "application/json"
});

async function send(db, body) {
  return bulkRequest({
    request: new Request(SITE + "/api/articles-bulk", {
      method: "POST", headers: await headers(), body: JSON.stringify(body)
    }),
    env: { DB: db, ADMIN_SESSION_SECRET: SECRET }
  });
}

function newArticle(id, title) {
  return {
    id, title, category: "التنمية البشرية", date: "1 ديسمبر 2026",
    excerpt: "ملخص جديد", content: "محتوى جديد وموسع",
    publishImmediately: true, tags: ["وسم_جديد"]
  };
}

test("dedicated CREATE route rejects UPDATE operations", async () => {
  const db = mockDb();
  const response = await createRequest({
    request: new Request(SITE + "/api/articles-create", {
      method: "POST", headers: await headers(),
      body: JSON.stringify({
        action: "bulk", requestId: "bulk-route-create-0001",
        articles: [{ operation: "update", id: "article-missing", expectedTitle: "x", expectedUpdatedAt: "y", patch: { content: "z" } }]
      })
    }),
    env: { DB: db, ADMIN_SESSION_SECRET: SECRET }
  });
  assert.equal(response.status, 400);
  assert.equal(db.batchCount, 0);
});

test("dedicated UPDATE route rejects CREATE operations", async () => {
  const db = mockDb();
  const response = await updateRequest({
    request: new Request(SITE + "/api/articles-update", {
      method: "POST", headers: await headers(),
      body: JSON.stringify({
        action: "bulk", requestId: "bulk-route-update-001",
        articles: [{ operation: "create", article: newArticle("article-route-001", "مقال إنشاء") }]
      })
    }),
    env: { DB: db, ADMIN_SESSION_SECRET: SECRET }
  });
  assert.equal(response.status, 400);
  assert.equal(db.batchCount, 0);
});

test("bulk API rejects unauthenticated writes before D1 access", async () => {
  const db = mockDb();
  const response = await bulkRequest({
    request: new Request(SITE + "/api/articles-bulk", {
      method: "POST", headers: { Origin: SITE, "Content-Type": "application/json" },
      body: JSON.stringify({ action: "bulk", requestId: "bulk-test-unauth-0001", articles: [] })
    }),
    env: { DB: db, ADMIN_SESSION_SECRET: SECRET }
  });
  assert.equal(response.status, 401);
  assert.equal(db.statements.length, 0);
});

test("bulk API reports invalid article fields as 400 and performs no writes", async () => {
  const db = mockDb();
  const invalid = { ...newArticle("article-invalid-001", "مقال غير صالح"), publishImmediately: "true" };
  const response = await send(db, {
    action: "bulk", requestId: "bulk-test-invalid-0001",
    articles: [{ operation: "create", article: invalid }]
  });
  assert.equal(response.status, 400);
  assert.equal(db.batchCount, 0);
  assert.equal(db.articles.size, 0);
});

test("bulk CREATE supports multiple immediate articles and verifies every field", async () => {
  const db = mockDb();
  const articles = [
    { operation: "create", article: newArticle("article-new-001", "مقال جديد أول") },
    { operation: "create", article: newArticle("article-new-002", "مقال جديد ثان") }
  ];
  const response = await send(db, { action: "bulk", requestId: "bulk-test-create-0001", articles });
  const result = await response.json();
  assert.equal(response.status, 200);
  assert.equal(result.verified, true);
  assert.deepEqual(result.created, ["article-new-001", "article-new-002"]);
  assert.deepEqual(result.immediatePublishedIds, ["article-new-001", "article-new-002"]);
  assert.equal(db.articles.size, 2);
  assert.equal(db.audit.length, 2);
});

test("bulk CREATE persists a valid hierarchy in the same transaction and verifies it", async () => {
  const catalogs = {
    sections: [{ id: "quran", active: 1 }],
    specialties: [{ id: "quran-sciences", active: 1, primary_section_id: "quran" }],
    contentTypes: [{ id: "article", active: 1 }]
  };
  const db = mockDb([], catalogs);
  const article = {
    ...newArticle("article-taxonomy-001", "مقال بتصنيف هرمي"),
    classification: {
      primarySectionId: "quran",
      primarySpecialtyId: "quran-sciences",
      contentTypeId: "article"
    }
  };
  const response = await send(db, {
    action: "bulk", requestId: "bulk-taxonomy-create-001",
    articles: [{ operation: "create", article }]
  });
  const result = await response.json();
  assert.equal(response.status, 200);
  assert.equal(result.verified, true);
  assert.deepEqual(db.classifications.get(article.id), {
    article_id: article.id,
    primary_section_id: "quran",
    primary_specialty_id: "quran-sciences",
    content_type_id: "article"
  });
});

test("bulk CREATE rejects a specialty that belongs to a different section before writing", async () => {
  const catalogs = {
    sections: [{ id: "quran", active: 1 }, { id: "hadith", active: 1 }],
    specialties: [{ id: "quran-sciences", active: 1, primary_section_id: "quran" }],
    contentTypes: [{ id: "article", active: 1 }]
  };
  const db = mockDb([], catalogs);
  const article = {
    ...newArticle("article-taxonomy-invalid-001", "تصنيف غير متوافق"),
    classification: {
      primarySectionId: "hadith",
      primarySpecialtyId: "quran-sciences",
      contentTypeId: "article"
    }
  };
  const response = await send(db, {
    action: "bulk", requestId: "bulk-taxonomy-invalid-001",
    articles: [{ operation: "create", article }]
  });
  assert.equal(response.status, 400);
  assert.equal(db.batchCount, 0);
  assert.equal(db.articles.size, 0);
});

test("bulk UPDATE preserves existing hierarchy when classification is omitted", async () => {
  const original = makeRow();
  const existingClassification = {
    article_id: original.id,
    primary_section_id: "quran",
    primary_specialty_id: null,
    content_type_id: "research"
  };
  const catalogs = {
    classifications: [existingClassification],
    sections: [{ id: "quran", active: 1 }],
    specialties: [],
    contentTypes: [{ id: "research", active: 1 }]
  };
  const db = mockDb([original], catalogs);
  const response = await send(db, {
    action: "bulk", requestId: "bulk-taxonomy-preserve-001",
    articles: [{
      operation: "update", id: original.id,
      expectedTitle: original.title, expectedUpdatedAt: original.updated_at,
      patch: { content: "تحديث دون لمس التصنيف" }
    }]
  });
  assert.equal(response.status, 200);
  assert.deepEqual(db.classifications.get(original.id), existingClassification);
});

test("bulk UPDATE accepts a classification-only patch without changing article metadata", async () => {
  const original = makeRow();
  const catalogs = {
    classifications: [{
      article_id: original.id, primary_section_id: "quran",
      primary_specialty_id: null, content_type_id: "article"
    }],
    sections: [{ id: "hadith", active: 1 }],
    specialties: [],
    contentTypes: [{ id: "research", active: 1 }]
  };
  const db = mockDb([original], catalogs);
  const response = await send(db, {
    action: "bulk", requestId: "bulk-taxonomy-only-001",
    articles: [{
      operation: "update", id: original.id,
      expectedTitle: original.title, expectedUpdatedAt: original.updated_at,
      patch: { classification: {
        primarySectionId: "hadith", primarySpecialtyId: "",
        contentTypeId: "research"
      } }
    }]
  });
  assert.equal(response.status, 200);
  assert.equal(db.articles.get(original.id).content, original.content);
  assert.deepEqual(db.classifications.get(original.id), {
    article_id: original.id, primary_section_id: "hadith",
    primary_specialty_id: null, content_type_id: "research"
  });
});

test("bulk UPDATE preserves every omitted metadata field", async () => {
  const original = makeRow();
  const db = mockDb([original]);
  const response = await send(db, {
    action: "bulk", requestId: "bulk-test-update-0001",
    articles: [{
      operation: "update",
      id: original.id,
      expectedTitle: original.title,
      expectedUpdatedAt: original.updated_at,
      patch: { content: "محتوى محدث فقط" }
    }]
  });
  const result = await response.json();
  const saved = db.articles.get(original.id);
  assert.equal(response.status, 200);
  assert.deepEqual(result.updated, [original.id]);
  assert.deepEqual(result.immediatePublishedIds, []);
  assert.equal(saved.content, "محتوى محدث فقط");
  assert.equal(saved.seo_title, original.seo_title);
  assert.equal(saved.seo_description, original.seo_description);
  assert.equal(saved.seo_keywords, original.seo_keywords);
  assert.equal(saved.tags_json, original.tags_json);
  assert.equal(saved.canonical_url, original.canonical_url);
  assert.equal(saved.og_image, original.og_image);
  assert.equal(saved.category, original.category);
  assert.equal(saved.date, original.date);
  assert.equal(saved.excerpt, original.excerpt);
});

test("bulk CREATE rejects an existing ID without changing the stored article", async () => {
  const original = makeRow();
  const db = mockDb([original]);
  const response = await send(db, {
    action: "bulk", requestId: "bulk-test-existing-id-001",
    articles: [{ operation: "create", article: newArticle(original.id, "عنوان إنشاء مكرر") }]
  });
  assert.equal(response.status, 409);
  assert.equal(db.batchCount, 0);
  assert.equal(db.articles.get(original.id).title, original.title);
});

test("bulk UPDATE changes an existing article to a future schedule", async () => {
  const original = makeRow();
  const db = mockDb([original]);
  const scheduledAt = new Date(Date.now() + 86400000).toISOString();
  const response = await send(db, {
    action: "bulk", requestId: "bulk-test-schedule-future-001",
    articles: [{
      operation: "update", id: original.id,
      expectedTitle: original.title, expectedUpdatedAt: original.updated_at,
      patch: { scheduledAt }
    }]
  });
  const result = await response.json();
  assert.equal(response.status, 200);
  assert.deepEqual(result.updated, [original.id]);
  assert.deepEqual(result.immediatePublishedIds, []);
  assert.equal(db.articles.get(original.id).scheduled_at, scheduledAt);
});

test("bulk UPDATE publishes immediately only when explicitly requested", async () => {
  const original = makeRow({ scheduled_at: new Date(Date.now() + 86400000).toISOString() });
  const db = mockDb([original]);
  const response = await send(db, {
    action: "bulk", requestId: "bulk-test-schedule-immediate-001",
    articles: [{
      operation: "update", id: original.id,
      expectedTitle: original.title, expectedUpdatedAt: original.updated_at,
      patch: { publishImmediately: true }
    }]
  });
  const result = await response.json();
  assert.equal(response.status, 200);
  assert.deepEqual(result.immediatePublishedIds, [original.id]);
  assert.equal(db.articles.get(original.id).scheduled_at, null);
});

test("bulk UPDATE rejects scheduledAt null without explicit immediate publishing", async () => {
  const original = makeRow({ scheduled_at: new Date(Date.now() + 86400000).toISOString() });
  const db = mockDb([original]);
  const response = await send(db, {
    action: "bulk", requestId: "bulk-test-schedule-null-001",
    articles: [{
      operation: "update", id: original.id,
      expectedTitle: original.title, expectedUpdatedAt: original.updated_at,
      patch: { scheduledAt: null }
    }]
  });
  assert.equal(response.status, 400);
  assert.equal(db.batchCount, 0);
  assert.equal(db.articles.get(original.id).scheduled_at, original.scheduled_at);
});

test("bulk UPDATE rejects publishImmediately false without a valid scheduledAt", async () => {
  const original = makeRow();
  const db = mockDb([original]);
  const response = await send(db, {
    action: "bulk", requestId: "bulk-test-schedule-false-001",
    articles: [{
      operation: "update", id: original.id,
      expectedTitle: original.title, expectedUpdatedAt: original.updated_at,
      patch: { publishImmediately: false }
    }]
  });
  assert.equal(response.status, 400);
  assert.equal(db.batchCount, 0);
  assert.equal(db.articles.get(original.id).scheduled_at, original.scheduled_at);
});

test("bulk UPDATE preserves the existing schedule when scheduling fields are omitted", async () => {
  const scheduledAt = new Date(Date.now() + 86400000).toISOString();
  const original = makeRow({ scheduled_at: scheduledAt });
  const db = mockDb([original]);
  const response = await send(db, {
    action: "bulk", requestId: "bulk-test-schedule-preserve-001",
    articles: [{
      operation: "update", id: original.id,
      expectedTitle: original.title, expectedUpdatedAt: original.updated_at,
      patch: { content: "محتوى محدث مع الحفاظ على الموعد" }
    }]
  });
  const result = await response.json();
  assert.equal(response.status, 200);
  assert.deepEqual(result.immediatePublishedIds, []);
  assert.equal(db.articles.get(original.id).scheduled_at, scheduledAt);
});
test("bulk UPDATE rejects stale expectedUpdatedAt without writing", async () => {
  const original = makeRow();
  const db = mockDb([original]);
  const response = await send(db, {
    action: "bulk", requestId: "bulk-test-stale-0001",
    articles: [{
      operation: "update", id: original.id,
      expectedTitle: original.title, expectedUpdatedAt: "stale-version",
      patch: { content: "لا يجب حفظه" }
    }]
  });
  assert.equal(response.status, 409);
  assert.equal(db.batchCount, 0);
  assert.equal(db.articles.get(original.id).content, original.content);
});

test("bulk operation is idempotent when the same request is replayed", async () => {
  const db = mockDb();
  const body = {
    action: "bulk", requestId: "bulk-test-idempotent-001",
    articles: [{ operation: "create", article: newArticle("article-idem-001", "مقال منع التكرار") }]
  };
  const first = await send(db, body);
  assert.equal(first.status, 200);
  const second = await send(db, body);
  const replay = await second.json();
  assert.equal(second.status, 200);
  assert.equal(replay.replayed, true);
  assert.equal(db.batchCount, 1);
  assert.equal(db.articles.size, 1);
});

test("same requestId with different content is rejected", async () => {
  const db = mockDb();
  const firstBody = {
    action: "bulk", requestId: "bulk-test-reuse-0001",
    articles: [{ operation: "create", article: newArticle("article-reuse-001", "عنوان أول") }]
  };
  assert.equal((await send(db, firstBody)).status, 200);
  const changedBody = {
    ...firstBody,
    articles: [{ operation: "create", article: newArticle("article-reuse-002", "عنوان مختلف") }]
  };
  const response = await send(db, changedBody);
  assert.equal(response.status, 409);
  assert.equal(db.articles.size, 1);
});

test("stale update discovered inside the transaction rolls back the whole mixed batch", async () => {
  const original = makeRow();
  const db = mockDb([original]);
  db.beforeBatch = async () => {
    const row = db.articles.get(original.id);
    db.articles.set(original.id, { ...row, updated_at: "concurrent-new-version" });
  };
  const response = await send(db, {
    action: "bulk", requestId: "bulk-test-rollback-001",
    articles: [
      { operation: "create", article: newArticle("article-rollback-new", "إنشاء يجب أن يتراجع") },
      {
        operation: "update", id: original.id,
        expectedTitle: original.title, expectedUpdatedAt: original.updated_at,
        patch: { content: "تحديث يجب أن يتراجع" }
      }
    ]
  });
  assert.equal(response.status, 409);
  assert.equal(db.articles.has("article-rollback-new"), false);
  assert.equal(db.articles.get(original.id).content, original.content);
  assert.equal(db.operations.size, 0);
});

test("owner-only inventory returns unfiltered D1 rows using read-only SELECT statements", async () => {
  const row = makeRow({ id: "legacy-hijama-row", title: "سجل قديم مخفي" });
  const db = mockDb([row]);
  const response = await inventoryRequest({
    request: new Request(SITE + "/api/articles-inventory", {
      method: "GET", headers: { Cookie: await ownerCookie() }
    }),
    env: { DB: db, ADMIN_SESSION_SECRET: SECRET }
  });
  const result = await response.json();
  assert.equal(response.status, 200);
  assert.equal(result.readOnly, true);
  assert.equal(result.count, 1);
  assert.equal(result.articles[0].id, "legacy-hijama-row");
  assert.ok(db.statements.every(sql => /^\s*SELECT\b/i.test(sql)));
});

async function testPayloadHash(articles) {
  const bytes = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(JSON.stringify(articles))
  );
  return [...new Uint8Array(bytes)]
    .map(byte => byte.toString(16).padStart(2, "0"))
    .join("");
}

test("status reports not found for an unknown operation", async () => {
  const db = mockDb();
  const requestId = "bulk-status-unknown-001";
  const payloadHash = await testPayloadHash([]);

  const response = await send(db, {
    action: "status",
    requestId,
    payloadHash
  });

  const result = await response.json();
  assert.equal(response.status, 200);
  assert.equal(result.found, false);
  assert.equal(result.requestId, requestId);
  assert.equal(db.batchCount, 0);
});

test("status rejects a mismatched payloadHash without changing the operation", async () => {
  const db = mockDb();
  const requestId = "bulk-status-mismatch-001";
  const originalHash = "a".repeat(64);
  const suppliedHash = "b".repeat(64);

  db.operations.set(requestId, {
    request_id: requestId,
    payload_hash: originalHash,
    status: "committed",
    response_json: JSON.stringify({
      publicResult: { ok: true },
      expectedRows: []
    }),
    created_at: "2026-12-01 12:00:00",
    verified_at: null
  });

  const response = await send(db, {
    action: "status",
    requestId,
    payloadHash: suppliedHash
  });

  const result = await response.json();
  assert.equal(response.status, 409);
  assert.equal(db.operations.get(requestId).status, "committed");
  assert.equal(db.operations.get(requestId).payload_hash, originalHash);
  assert.equal(db.batchCount, 0);
  assert.ok(result.error);
});

test("status recovers a committed operation and marks it verified after checking every row", async () => {
  const expected = makeRow({ id: "article-recovery-001" });
  const db = mockDb([expected]);
  const requestId = "bulk-status-recovery-001";
  const articles = [{
    operation: "create",
    article: newArticle(expected.id, "Recovery test article")
  }];
  const payloadHash = await testPayloadHash(articles);

  const publicResult = {
    ok: true,
    requestId,
    saved: 1,
    created: [expected.id],
    updated: [],
    ids: [expected.id],
    immediatePublishedIds: [expected.id],
    verified: true
  };

  db.operations.set(requestId, {
    request_id: requestId,
    payload_hash: payloadHash,
    status: "committed",
    response_json: JSON.stringify({
      publicResult,
      expectedRows: [expected]
    }),
    created_at: "2026-12-01 12:00:00",
    verified_at: null
  });

  const response = await send(db, {
    action: "status",
    requestId,
    payloadHash
  });

  const result = await response.json();
  assert.equal(response.status, 200);
  assert.equal(result.ok, true);
  assert.equal(result.replayed, true);
  assert.deepEqual(result.ids, [expected.id]);
  assert.equal(db.operations.get(requestId).status, "verified");
  assert.equal(db.batchCount, 0);

  const storedResult = JSON.parse(
    db.operations.get(requestId).response_json
  );
  assert.equal(storedResult.requestId, requestId);
  assert.equal(storedResult.verified, true);
  assert.equal(storedResult.expectedRows, undefined);
});

test("verified operation replay returns its stored result without another write", async () => {
  const db = mockDb();
  const requestId = "bulk-status-verified-001";
  const articles = [{
    operation: "create",
    article: newArticle("article-verified-001", "Verified replay test")
  }];
  const payloadHash = await testPayloadHash(articles);

  const publicResult = {
    ok: true,
    requestId,
    saved: 1,
    created: ["article-verified-001"],
    updated: [],
    ids: ["article-verified-001"],
    immediatePublishedIds: ["article-verified-001"],
    verified: true
  };

  db.operations.set(requestId, {
    request_id: requestId,
    payload_hash: payloadHash,
    status: "verified",
    response_json: JSON.stringify(publicResult),
    created_at: "2026-12-01 12:00:00",
    verified_at: "2026-12-01 12:01:00"
  });

  const response = await send(db, {
    action: "status",
    requestId,
    payloadHash
  });

  const result = await response.json();
  assert.equal(response.status, 200);
  assert.equal(result.ok, true);
  assert.equal(result.replayed, true);
  assert.deepEqual(result.ids, publicResult.ids);
  assert.equal(db.batchCount, 0);
  assert.equal(db.articles.size, 0);
  assert.equal(db.operations.get(requestId).status, "verified");
});


test("status refuses to verify a committed operation with empty expectedRows", async () => {
  const db = mockDb();
  const requestId = "bulk-status-empty-rows-001";
  const articles = [{
    operation: "create",
    article: newArticle("article-empty-recovery-001", "Empty recovery test")
  }];
  const payloadHash = await testPayloadHash(articles);

  db.operations.set(requestId, {
    request_id: requestId,
    payload_hash: payloadHash,
    status: "committed",
    response_json: JSON.stringify({
      publicResult: { ok: true, requestId },
      expectedRows: []
    }),
    created_at: "2026-12-01 12:00:00",
    verified_at: null
  });

  const response = await send(db, {
    action: "status",
    requestId,
    payloadHash
  });

  const result = await response.json();
  assert.equal(response.status, 503);
  assert.equal(result.verified, false);
  assert.equal(db.operations.get(requestId).status, "committed");
  assert.equal(db.batchCount, 0);
});
