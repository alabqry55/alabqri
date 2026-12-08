import test from "node:test";
import assert from "node:assert/strict";
import { webcrypto } from "node:crypto";
import { readFile } from "node:fs/promises";

globalThis.crypto ||= webcrypto;

import { onRequest as articlesRequest } from "../../functions/api/articles.js";

const SECRET = "local-test-secret-with-at-least-32-characters";
const SITE = "https://alabqri.example";

function base64url(bytes) {
  return Buffer.from(bytes).toString("base64url");
}

async function ownerCookie() {
  const now = Math.floor(Date.now() / 1000);
  const payload = base64url(Buffer.from(JSON.stringify({
    id: "312770372", login: "alabqry55", iat: now, exp: now + 3600
  }), "utf8"));
  const key = await crypto.subtle.importKey(
    "raw", new TextEncoder().encode(SECRET),
    { name: "HMAC", hash: "SHA-256" }, false, ["sign"]
  );
  const signature = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(payload));
  return "__Host-abq_admin=" + payload + "." + base64url(signature);
}

function readOnlyDb() {
  const statements = [];
  return {
    statements,
    prepare(sql) {
      const statement = String(sql).trim();
      statements.push(statement);
      return {
        bind() { return this; },
        async all() { return { results: [] }; },
        async first() { return null; },
        async run() { throw new Error("GET attempted a D1 write: " + statement); }
      };
    },
    async batch() { throw new Error("GET attempted a D1 batch write."); }
  };
}

for (const authenticated of [false, true]) {
  test("GET /api/articles is read-only (owner session: " + authenticated + ")", async () => {
    const db = readOnlyDb();
    const headers = authenticated ? { Cookie: await ownerCookie() } : {};
    const response = await articlesRequest({
      request: new Request(SITE + "/api/articles", { method: "GET", headers }),
      env: { DB: db, ADMIN_SESSION_SECRET: SECRET }
    });
    assert.equal(response.status, 200);
    const payload = await response.json();
    assert.equal(payload.admin, authenticated);
    assert.ok(Array.isArray(payload.articles));
    assert.ok(db.statements.length > 0);
    assert.ok(db.statements.every(sql => sql.toUpperCase().startsWith("SELECT ")), db.statements.join("\n"));
  });
}

test("article UI uses GitHub OAuth and contains no shared admin-key transport", async () => {
  const source = await readFile(new URL("../../assets/articles-library.js", import.meta.url), "utf8");
  assert.equal(source.includes("ARTICLES_ADMIN_KEY"), false);
  assert.equal(source.includes("X-Admin-Key"), false);
  assert.ok(source.includes("/api/admin/github/session"));
  assert.ok(source.includes("/api/admin/github/login"));
});

test("legacy search cleanup is scoped to the articles tab", async () => {
  const source = await readFile(new URL("../../assets/articles-library.js", import.meta.url), "utf8");
  const start = source.indexOf("const cleanupLegacySearchArea");
  const end = source.indexOf("const cleanupLegacyArticleCards", start);
  assert.ok(start >= 0 && end > start);
  const cleanup = source.slice(start, end);
  assert.equal(cleanup.includes("document.querySelectorAll"), false);
  assert.ok(cleanup.includes("articleTab.querySelectorAll"));
});

test("duplicate script loading cannot initialize a second article renderer or OAuth gate", async () => {
  const source = await readFile(new URL("../../assets/articles-library.js", import.meta.url), "utf8");
  assert.ok(source.includes("window.__abqArticlesLibraryInitialized"));
  assert.ok(source.includes("window.__abqArticlesAdminGateInstalled"));
});

test("homepage article admin uses the owner OAuth session, not ARTICLES_ADMIN_KEY", async () => {
  const html = await readFile(new URL("../../index.html", import.meta.url), "utf8");
  assert.equal(html.includes("ARTICLES_ADMIN_KEY"), false);
  assert.equal(html.includes("ABQ_ARTICLE_TOKEN_KEY"), false);
  assert.equal(html.includes("getArticleAdminToken"), false);
  assert.ok(html.includes("/api/admin/github/session"));
  assert.ok(html.includes("credentials:'same-origin'"));
  assert.ok(html.includes("/assets/articles-library.js?v=oauth-single-render-20261101"));
  assert.ok(html.includes('id="abq-admin-scheduled-at"'));
  assert.ok(html.includes("scheduledAt}"));
});

test("legacy article administration dashboard exposes all eight canonical categories", async () => {
  const html = await readFile(new URL("../../index.html", import.meta.url), "utf8");
  const selectStart = html.indexOf('<select id="abq-admin-category-input"');
  const selectEnd = html.indexOf("</select>", selectStart);
  assert.ok(selectStart >= 0 && selectEnd > selectStart, "legacy admin category selector is missing");
  const selector = html.slice(selectStart, selectEnd + "</select>".length);
  for (const label of [
    "القرآن الكريم وعلومه",
    "الحديث الشريف وعلومه",
    "السيرة والتاريخ الإسلامي",
    "علم النفس الإسلامي والتنمية البشرية",
    "الطب التكميلي والتوعية الصحية",
    "📿 الذكر والإتزان الإيماني",
    "الأبحاث والدراسات",
    "المعرفة والفكر"
  ]) assert.ok(selector.includes(label), "legacy admin selector missing: " + label);
  for (const value of [
    "القرآن الكريم وعلومه",
    "الحديث الشريف وعلومه",
    "السيرة والتاريخ الإسلامي",
    "التنمية البشرية",
    "الطب التكميلي",
    "الأذكار والاتزان",
    "البحث العلمي",
    "موضوعات معرفية"
  ]) assert.ok(selector.includes('value="' + value + '"'), "legacy admin selector missing stored value: " + value);
});

test("eight-section library replaces the legacy article list only after a valid API response", async () => {
  const html = await readFile(new URL("../../index.html", import.meta.url), "utf8");
  const source = await readFile(new URL("../../assets/articles-library.js", import.meta.url), "utf8");
  assert.ok(html.includes('id="abq-articles-list"'));
  assert.equal(html.includes('id="abq-article-search"'), false);
  assert.equal(html.includes('id="abq-article-category"'), false);
  assert.ok(source.includes('const legacyArticleList = articleTab.querySelector("#abq-articles-list")'));
  assert.equal(source.includes('if (articleTab.querySelector("#abq-articles-list")) { window.__abqArticlesLibraryInitialized = true; return; }'), false);
  assert.ok(source.includes('if (legacyArticleList?.isConnected) legacyArticleList.replaceWith(root)'));
});

test("homepage cloud sync skips identical remote articles and reports the real API failure", async () => {
  const html = await readFile(new URL("../../index.html", import.meta.url), "utf8");
  assert.ok(html.includes("window.__abqArticleCloudSyncRunning"));
  assert.ok(html.includes("const remoteById=new Map"));
  assert.ok(html.includes("sameArticle(article,existing)"));
  assert.ok(html.includes("result.data?.error"));
  assert.ok(html.includes("titleConflict"));
  assert.ok(html.includes("تم تجاوز '+alreadySynced+' مقالًا مطابقًا"));
});


import { onRequest as githubOAuthRequest } from "../../functions/api/admin/github/[action].js";

const OAUTH_ENV = {
  GITHUB_CLIENT_ID: "test-client-id",
  GITHUB_CLIENT_SECRET: "test-client-secret",
  GITHUB_REDIRECT_URI: "https://fix-library-specialty-sectio-mtg8.alabqri.pages.dev/api/admin/github/callback",
  ADMIN_SESSION_SECRET: "test-session-secret-that-is-at-least-32-characters-long"
};

test("immutable Cloudflare preview login redirects to the configured stable branch hostname", async () => {
  const response = await githubOAuthRequest({
    request: new Request("https://8d94ca1d.alabqri.pages.dev/api/admin/github/login"),
    env: OAUTH_ENV
  });
  assert.equal(response.status, 302);
  assert.equal(response.headers.get("location"), "https://fix-library-specialty-sectio-mtg8.alabqri.pages.dev/api/admin/github/login");
  assert.equal(response.headers.get("set-cookie"), null);
});

test("OAuth callback rejects requests on a non-canonical preview hostname", async () => {
  const response = await githubOAuthRequest({
    request: new Request("https://8d94ca1d.alabqri.pages.dev/api/admin/github/callback?code=x&state=y"),
    env: OAUTH_ENV
  });
  assert.equal(response.status, 403);
  assert.match((await response.json()).error, /canonical ALABQRI hostname/);
});

test("canonical branch login uses the exact configured GitHub callback URI", async () => {
  const response = await githubOAuthRequest({
    request: new Request("https://fix-library-specialty-sectio-mtg8.alabqri.pages.dev/api/admin/github/login"),
    env: OAUTH_ENV
  });
  assert.equal(response.status, 302);
  const authorize = new URL(response.headers.get("location"));
  assert.equal(authorize.origin, "https://github.com");
  assert.equal(authorize.pathname, "/login/oauth/authorize");
  assert.equal(authorize.searchParams.get("redirect_uri"), OAUTH_ENV.GITHUB_REDIRECT_URI);
  assert.ok(response.headers.get("set-cookie")?.includes("__Host-abq_github_state="));
});

test("OAuth callback configuration rejects non-HTTPS and foreign hosts", async () => {
  for (const redirect of [
    "http://fix-library-specialty-sectio-mtg8.alabqri.pages.dev/api/admin/github/callback",
    "https://attacker.example/api/admin/github/callback"
  ]) {
    const response = await githubOAuthRequest({
      request: new Request("https://fix-library-specialty-sectio-mtg8.alabqri.pages.dev/api/admin/github/login"),
      env: { ...OAUTH_ENV, GITHUB_REDIRECT_URI: redirect }
    });
    assert.equal(response.status, 503);
  }
});


test("new article library exposes the eight subject sections and client-side search without changing stored category values", async () => {
  const source = await readFile(new URL("../../assets/articles-library.js", import.meta.url), "utf8");
  for (const section of ["القرآن الكريم وعلومه","الحديث الشريف وعلومه","السيرة والتاريخ الإسلامي","علم النفس الإسلامي والتنمية البشرية","الطب التكميلي","الذكر والإتزان الإيماني","البحث العلمي","موضوعات معرفية"]) {
    assert.ok(source.includes(section), "missing library section: " + section);
  }
  assert.ok(source.includes('searchInput.type = "search"'));
  assert.ok(source.includes('categorySelect.setAttribute("aria-label","تصفية حسب القسم")'));
  assert.ok(source.includes('const sectionMatch = !selectedSectionId || sectionForArticle(article) === selectedSectionId;'));
  assert.ok(source.includes('(!query || haystack.includes(query))'));
  assert.equal(source.includes('comingSoon:true'), false);
  // Editor options are generated from canonical section definitions and preserve legacy category values.
  assert.ok(source.includes('librarySections.forEach((section, index) =>'));
  assert.ok(source.includes('option.value = section.category || section.title;'));
  for (const category of ['category:"القرآن الكريم وعلومه"','category:"الحديث الشريف وعلومه"','category:"السيرة والتاريخ الإسلامي"','category:"الأذكار والاتزان"','category:"التنمية البشرية"','category:"الطب التكميلي"','category:"البحث العلمي"','category:"موضوعات معرفية"']) {
    assert.ok(source.includes(category), "missing stored category mapping: " + category);
  }
  assert.ok(source.includes('category:"القرآن الكريم وعلومه"'));
  assert.equal(source.includes('comingSoon:true'), false);
  const api = await readFile(new URL("../../functions/api/articles.js", import.meta.url), "utf8");
  assert.ok(api.includes('const CATEGORIES = new Set(["القرآن الكريم وعلومه","الحديث الشريف وعلومه","التنمية البشرية","الطب التكميلي","الأذكار والاتزان","البحث العلمي","موضوعات معرفية","السيرة والتاريخ الإسلامي"])'));
});


test("article deletion is guarded when a library classification still references it", async () => {
  const source = await readFile(new URL("../../functions/api/articles.js", import.meta.url), "utf8");
  const deleteStart = source.indexOf('if (body.action === "delete")');
  const deleteEnd = source.indexOf('return json({error:"Unsupported action."}', deleteStart);
  assert.ok(deleteStart >= 0 && deleteEnd > deleteStart, "delete handler is missing");
  const handler = source.slice(deleteStart, deleteEnd);
  assert.ok(handler.includes("library_article_classification"));
  assert.ok(handler.includes("ARTICLE_CLASSIFICATION_EXISTS"));
  assert.ok(handler.includes("},409)"));
  assert.ok(
    handler.indexOf("ARTICLE_CLASSIFICATION_EXISTS") < handler.indexOf("env.DB.batch(["),
    "classification conflict must be returned before deleting the article or writing the audit row"
  );
});
