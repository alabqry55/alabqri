import test from "node:test";
import assert from "node:assert/strict";
import { webcrypto } from "node:crypto";
import { onRequest as articlesRequest } from "../../functions/api/articles.js";

globalThis.crypto ||= webcrypto;

const SECRET = "local-test-secret-with-at-least-32-characters";
const SITE = "https://alabqri.example";

async function ownerCookie() {
  const now = Math.floor(Date.now() / 1000);
  const payload = Buffer.from(JSON.stringify({
    id: "312770372", login: "alabqry55", iat: now, exp: now + 3600
  }), "utf8").toString("base64url");
  const key = await crypto.subtle.importKey(
    "raw", new TextEncoder().encode(SECRET),
    { name: "HMAC", hash: "SHA-256" }, false, ["sign"]
  );
  const signature = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(payload));
  return "__Host-abq_admin=" + payload + "." + Buffer.from(signature).toString("base64url");
}

function mockDb(initial) {
  const statements = [];
  let row = structuredClone(initial);
  return {
    statements,
    prepare(sql) {
      return {
        sql: String(sql).trim(),
        values: [],
        bind(...values) { this.values = values; return this; },
        async all() {
          statements.push(this.sql);
          if (this.sql.startsWith("SELECT id,title FROM articles WHERE id <>")) {
            return { results: [{ id: row.id, title: row.title }] };
          }
          return { results: [] };
        },
        async first() {
          statements.push(this.sql);
          if (this.sql.startsWith("SELECT tags_json,seo_title")) return {
            tags_json: row.tags_json, seo_title: row.seo_title, seo_description: row.seo_description,
            seo_keywords: row.seo_keywords, canonical_url: row.canonical_url, og_image: row.og_image
          };
          if (this.sql.startsWith("SELECT id,title,category,date,excerpt,content")) return structuredClone(row);
          return null;
        }
      };
    },
    async batch(batch) {
      for (const statement of batch) {
        statements.push(statement.sql);
        if (statement.sql.startsWith("INSERT INTO articles(")) {
          const v = statement.values;
          row = {
            id:v[0],title:v[1],category:v[2],date:v[3],excerpt:v[4],content:v[5],scheduled_at:v[6],
            tags_json:v[7],seo_title:v[8],seo_description:v[9],seo_keywords:v[10],
            canonical_url:v[11],og_image:v[12],updated_at:"2026-12-01 12:00:00"
          };
        }
      }
      return { results: [] };
    }
  };
}

test("legacy single-save preserves omitted SEO, tags, canonical and OG without runtime DDL", async () => {
  const initial = {
    id:"article-legacy-001",title:"عنوان سابق",category:"التنمية البشرية",
    date:"30 نوفمبر 2026",excerpt:"ملخص سابق",content:"محتوى سابق",scheduled_at:null,
    tags_json:'["وسم_محفوظ"]',seo_title:"عنوان SEO محفوظ",seo_description:"وصف SEO محفوظ",
    seo_keywords:"كلمات SEO محفوظة",canonical_url:"https://alabqri.pages.dev/library/legacy",
    og_image:"https://images.example/legacy.jpg",updated_at:"2026-11-30 10:00:00"
  };
  const db = mockDb(initial);
  const cookie = await ownerCookie();
  const response = await articlesRequest({
    request: new Request(SITE + "/api/articles", {
      method:"POST",
      headers:{ Origin:SITE, Cookie:cookie, "Content-Type":"application/json" },
      body:JSON.stringify({
        action:"save",
        article:{
          id:initial.id,title:"عنوان محدث",category:initial.category,
          date:initial.date,excerpt:"ملخص محدث",content:"محتوى محدث"
        }
      })
    }),
    env:{ DB:db, ADMIN_SESSION_SECRET:SECRET }
  });
  const result = await response.json();
  assert.equal(response.status,200);
  assert.equal(result.verified,true);
  const saved = await db.prepare("SELECT id,title,category,date,excerpt,content").bind(initial.id).first();
  assert.equal(saved.title,"عنوان محدث");
  assert.equal(saved.tags_json,initial.tags_json);
  assert.equal(saved.seo_title,initial.seo_title);
  assert.equal(saved.seo_description,initial.seo_description);
  assert.equal(saved.seo_keywords,initial.seo_keywords);
  assert.equal(saved.canonical_url,initial.canonical_url);
  assert.equal(saved.og_image,initial.og_image);
  assert.ok(db.statements.every(sql => !/^\s*(CREATE|ALTER|DROP)\b/i.test(sql)),db.statements.join("\n"));
  assert.ok(db.statements.every(sql => !/^\s*UPDATE\s+articles\b/i.test(sql)),db.statements.join("\n"));
});
