import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { onRequest as articlePage } from "../../functions/articles/[id].js";
import { renderMarkdown } from "../../functions/_shared/markdown.js";

function mockDb(row) {
  const statements=[];
  return {
    statements,
    prepare(sql) {
      statements.push(String(sql));
      return {
        bind(id) { assert.equal(id,row?.id || "missing"); return this; },
        async first() { return String(sql).includes("FROM article_workflow") ? {state:"published"} : row; }
      };
    }
  };
}

const baseArticle = {
  id:"raqya-001",
  title:"مفهوم الرقية الشرعية <script>alert(1)</script>",
  category:"القرآن الكريم وعلومه",
  date:"26/11/2026",
  excerpt:"تعريف بالرقية الشرعية & ضوابطها",
  content:"المحتوى الكامل\nالسطر الثاني <img src=x onerror=alert(1)>",
  scheduled_at:null,
  tags_json:'["الرقية_الشرعية","القرآن_الكريم"]',
  seo_title:"مفهوم الرقية الشرعية وأدلتها",
  seo_description:"تعرف على الضوابط الشرعية للرقية.",
  canonical_url:"",
  og_image:"https://alabqri.pages.dev/assets/og.png"
};

test("permalink renders a public article with stable canonical and social metadata", async () => {
  const db=mockDb({...baseArticle});
  const response=await articlePage({
    request:new Request("https://preview.alabqri.pages.dev/articles/raqya-001"),
    params:{id:"raqya-001"},
    env:{DB:db}
  });
  assert.equal(response.status,200);
  const html=await response.text();
  assert.match(html,/<link rel="canonical" href="https:\/\/alabqri\.pages\.dev\/articles\/raqya-001">/);
  assert.match(html,/property="og:url" content="https:\/\/alabqri\.pages\.dev\/articles\/raqya-001"/);
  assert.match(html,/<title>مفهوم الرقية الشرعية وأدلتها<\/title>/);
  assert.match(html,/application\/ld\+json/);
  assert.match(html,/المحتوى الكامل/);
  assert.doesNotMatch(html,/<script>alert\(1\)<\/script>/);
  assert.doesNotMatch(html,/<img src=x onerror=alert\(1\)>/);
  assert.ok(db.statements.every(sql=>sql.trim().toUpperCase().startsWith("SELECT ")));
});

test("canonical Azkar permalink resolves a legacy row by title when its database ID differs", async () => {
  const row={...baseArticle,id:"legacy-azkar-row",title:"🌿 أثر الأذكار في الإتزان النفسي"};
  const statements=[];
  const db={prepare(sql){statements.push(String(sql));return{bind(){return this;},async first(){if(String(sql).includes("FROM article_workflow"))return{state:"published"};return statements.filter(item=>item.includes("FROM articles")).length===1?null:row;}};}};
  const response=await articlePage({
    request:new Request("https://alabqri.pages.dev/articles/azkar-balance"),
    params:{id:"azkar-balance"},
    env:{DB:db}
  });
  assert.equal(response.status,200);
  const html=await response.text();
  assert.match(html,/canonical" href="https:\/\/alabqri\.pages\.dev\/articles\/azkar-balance"/);
  assert.match(html,/أثر الأذكار/);
  assert.ok(statements.every(sql=>sql.trim().toUpperCase().startsWith("SELECT ")));
});

test("permalink hides articles scheduled for a future date", async () => {
  const db=mockDb({...baseArticle,scheduled_at:"2999-01-01T00:00:00.000Z"});
  const response=await articlePage({
    request:new Request("https://alabqri.pages.dev/articles/raqya-001"),
    params:{id:"raqya-001"},
    env:{DB:db}
  });
  assert.equal(response.status,404);
  assert.match(await response.text(),/غير منشور للعامة/);
});

test("permalink rejects invalid IDs and unsupported methods", async () => {
  const invalid=await articlePage({
    request:new Request("https://alabqri.pages.dev/articles/%3Cscript%3E"),
    params:{id:"<script>"},
    env:{DB:mockDb({...baseArticle})}
  });
  assert.equal(invalid.status,404);
  const method=await articlePage({
    request:new Request("https://alabqri.pages.dev/articles/raqya-001",{method:"POST"}),
    params:{id:"raqya-001"},
    env:{DB:mockDb({...baseArticle})}
  });
  assert.equal(method.status,405);
});

test("library cards expose direct links while preserving the existing reader UI", async () => {
  const source=await readFile(new URL("../../assets/articles-library.js",import.meta.url),"utf8");
  assert.ok(source.includes('permalink.href = "/articles/" + encodeURIComponent(String(a.id))'));
  assert.ok(source.includes('const permalinkForArticle = article =>'));
  assert.ok(source.includes('article.canonical_url||article.canonicalUrl||permalinkForArticle(article)'));
  assert.ok(source.includes('article.canonical_url || permalinkForArticle(article)'));
  assert.ok(source.includes('details.appendChild(summary)'));
  assert.ok(source.includes('classList.add("is-expanded")'));
});


test("article Markdown renders structure and inline emphasis without exposing raw syntax", () => {
  const rendered=renderMarkdown("# عنوان رئيسي\n\n## محور **مهم**\n\nهذا **نص عريض** و\x60كود\x60.\n\n- بند أول\n- بند ثانٍ\n\n> اقتباس موثق\n\n---");
  assert.match(rendered,/<h1>عنوان رئيسي<\/h1>/);
  assert.match(rendered,/<h2>محور <strong>مهم<\/strong><\/h2>/);
  assert.match(rendered,/<strong>نص عريض<\/strong>/);
  assert.match(rendered,/<code>كود<\/code>/);
  assert.match(rendered,/<ul>[\s\S]*<li>بند أول<\/li>[\s\S]*<li>بند ثانٍ<\/li>[\s\S]*<\/ul>/);
  assert.match(rendered,/<blockquote><p>اقتباس موثق<\/p><\/blockquote>/);
  assert.match(rendered,/<hr>/);
  assert.doesNotMatch(rendered,/##|\*\*|---/);
});

test("Markdown renderer escapes raw HTML and script payloads", () => {
  const rendered=renderMarkdown('<script>alert(1)</script> **آمن**');
  assert.equal(rendered,'<p>&lt;script&gt;alert(1)&lt;/script&gt; <strong>آمن</strong></p>');
  assert.doesNotMatch(rendered,/<script>/i);
});

test("public article page uses the safe Markdown renderer and preserves stored editorial text", async () => {
  const contentText="## بيانات النشر المقترحة\n\nحالة المادة: جاهز للإدخال في نظام النشر بعد المراجعة.";
  const db=mockDb({...baseArticle,content:contentText});
  const response=await articlePage({
    request:new Request("https://alabqri.pages.dev/articles/raqya-001"),
    params:{id:"raqya-001"},
    env:{DB:db}
  });
  const html=await response.text();
  assert.match(html,/<h2>بيانات النشر المقترحة<\/h2>/);
  assert.match(html,/حالة المادة: جاهز للإدخال في نظام النشر بعد المراجعة\./);
  assert.ok(db.statements.every(sql=>sql.trim().toUpperCase().startsWith("SELECT ")));
});


test("Quran article presentation hides the internal publishing block without changing stored content", async () => {
  const id="article-mwwwneov-5167dz";
  const stored="## مقدمة\nمحتوى المقال الأصلي.\n\n**بيانات النشر المقترحة**\n\n- عنوان SEO داخلي\n- حالة المادة: جاهز للإدخال في نظام النشر.\n#الرقية*الشرعية";
  const db=mockDb({...baseArticle,id,title:"مفهوم الرقية الشرعية وضوابطها",content:stored,tags_json:'["الرقية*الشرعية"]'});
  const response=await articlePage({request:new Request("https://alabqri.pages.dev/articles/"+id),params:{id},env:{DB:db}});
  const html=await response.text();
  assert.equal(response.status,200);
  assert.match(html,/محتوى المقال الأصلي/);
  assert.doesNotMatch(html,/بيانات النشر المقترحة|عنوان SEO داخلي|حالة المادة: جاهز للإدخال/);
  assert.match(html,/#الرقية_الشرعية/);
  assert.equal(stored.includes("حالة المادة: جاهز للإدخال"),true);
  assert.ok(db.statements.every(sql=>sql.trim().toUpperCase().startsWith("SELECT ")));
});

test("the short fear article receives a matching public title, excerpt and SEO metadata", async () => {
  const id="article-mwlxs57o-6mvjtf";
  const db=mockDb({...baseArticle,id,title:"الخوف في القرآن الكريم",excerpt:"ملخص قديم لا يطابق المتن",content:"## الفرق بين الخوف والخشية في القرآن الكريم\nمحتوى الدراسة الموجزة."});
  const response=await articlePage({request:new Request("https://alabqri.pages.dev/articles/"+id),params:{id},env:{DB:db}});
  const html=await response.text();
  assert.match(html,/<h1>الفرق بين الخوف والخشية في القرآن الكريم: دراسة موجزة<\/h1>/);
  assert.match(html,/دراسة قرآنية موجزة تتناول دلالات الخوف والخشية/);
  assert.match(html,/<title>الفرق بين الخوف والخشية في القرآن الكريم \| دراسة موجزة<\/title>/);
  assert.match(html,/headline":"الفرق بين الخوف والخشية في القرآن الكريم: دراسة موجزة/);
  assert.ok(db.statements.every(sql=>sql.trim().toUpperCase().startsWith("SELECT ")));
});

test("the expanded fear article is clearly distinguished in its public title and SEO", async () => {
  const id="article_1794992060280";
  const db=mockDb({...baseArticle,id,title:"الفرق بين الخوف والخشية في القرآن الكريم",excerpt:"ملخص قديم",content:"## المحور الأول\nمحتوى الدراسة الموسعة."});
  const response=await articlePage({request:new Request("https://alabqri.pages.dev/articles/"+id),params:{id},env:{DB:db}});
  const html=await response.text();
  assert.match(html,/<h1>الفرق بين الخوف والخشية في القرآن الكريم: دراسة موسعة<\/h1>/);
  assert.match(html,/<title>الفرق بين الخوف والخشية في القرآن الكريم \| دراسة موسعة<\/title>/);
  assert.match(html,/بحث قرآني لغوي ونفسي موسع/);
  assert.ok(db.statements.every(sql=>sql.trim().toUpperCase().startsWith("SELECT ")));
});
