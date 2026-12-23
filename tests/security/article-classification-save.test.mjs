import test from "node:test";
import assert from "node:assert/strict";
import { webcrypto } from "node:crypto";
import { onRequest } from "../../functions/api/articles.js";
import { readFile } from "node:fs/promises";

globalThis.crypto ||= webcrypto;
const SECRET = "local-test-secret-with-at-least-32-characters";
const SITE = "https://alabqri.example";

function b64url(value) { return Buffer.from(value).toString("base64url"); }
async function ownerCookie() {
  const now = Math.floor(Date.now()/1000);
  const payload = b64url(JSON.stringify({id:"312770372",login:"alabqry55",iat:now,exp:now+3600}));
  const key = await crypto.subtle.importKey("raw",new TextEncoder().encode(SECRET),{name:"HMAC",hash:"SHA-256"},false,["sign"]);
  const sig = await crypto.subtle.sign("HMAC",key,new TextEncoder().encode(payload));
  return "__Host-abq_admin="+payload+"."+Buffer.from(sig).toString("base64url");
}

function mockDb({missingTaxonomy=false}={}) {
  const articles = new Map(), classifications = new Map(), batches = [];
  const tables = ["articles","article_admin_audit","library_sections","library_specialties","library_content_types","library_article_classification"];
  function prepare(sql) {
    let values=[];
    return {
      sql,
      get values(){return values;},
      bind(...args){values=args;return this;},
      async run(){return {success:true};},
      async all(){
        if (sql.includes("sqlite_master")) return {results:(missingTaxonomy?tables.slice(0,2):tables).map(name=>({name}))};
        if (sql.startsWith("SELECT id,title FROM articles WHERE id <>")) return {results:[...articles.values()].filter(a=>a.id!==values[0]).map(a=>({id:a.id,title:a.title}))};
        return {results:[]};
      },
      async first(){
        if (sql.includes("FROM library_sections")) return values[0]==="quran"?{id:"quran"}:null;
        if (sql.includes("FROM library_content_types")) return values[0]==="article"?{id:"article"}:null;
        if (sql.includes("FROM library_specialties")) return values[0]==="quran-sciences"&&values[1]==="quran"?{id:"quran-sciences"}:null;
        if (sql.includes("FROM articles WHERE id=?1")) return articles.get(values[0])||null;
        if (sql.includes("FROM library_article_classification WHERE article_id=?1")) return classifications.get(values[0])||null;
        return null;
      }
    };
  }
  return {
    articles,classifications,batches,
    prepare,
    async batch(statements){
      batches.push(statements);
      for(const st of statements){
        if(st.sql.includes("INSERT INTO articles")) {
          const v=st.values;
          articles.set(v[0],{id:v[0],title:v[1],category:v[2],date:v[3],excerpt:v[4],content:v[5],scheduled_at:v[6],tags_json:v[7],seo_title:v[8],seo_description:v[9],seo_keywords:v[10],canonical_url:v[11],og_image:v[12]});
        } else if(st.sql.includes("INSERT INTO library_article_classification")) {
          const v=st.values;
          classifications.set(v[0],{primary_section_id:v[1],primary_specialty_id:v[2],content_type_id:v[3]});
        }
      }
      return {success:true};
    }
  };
}

function article(classification) {
  return {id:"article-test-1",title:"اختبار التصنيف",category:"القرآن الكريم وعلومه",date:"23 ديسمبر 2026",
    excerpt:"ملخص الاختبار",content:"محتوى الاختبار",tags:[],seoTitle:"اختبار التصنيف",
    seoDescription:"ملخص الاختبار",seoKeywords:"",canonicalUrl:"",ogImage:"",scheduledAt:null,
    ...(classification===undefined?{}:{classification})};
}
async function save(db, a) {
  return onRequest({request:new Request(SITE+"/api/articles",{method:"POST",headers:{
    Cookie:await ownerCookie(),Origin:SITE,"Content-Type":"application/json"
  },body:JSON.stringify({action:"save",article:a})}),env:{DB:db,ADMIN_SESSION_SECRET:SECRET}});
}

test("article save persists section, specialty and content type atomically and verifies read-back",async()=>{
  const db=mockDb();
  const response=await save(db,article({primarySectionId:"quran",primarySpecialtyId:"quran-sciences",contentTypeId:"article"}));
  const body=await response.json();
  assert.equal(response.status,200);
  assert.equal(body.verified,true);
  assert.deepEqual(body.classification,{primary_section_id:"quran",primary_specialty_id:"quran-sciences",content_type_id:"article"});
  assert.equal(db.articles.get("article-test-1").title,"اختبار التصنيف");
  assert.deepEqual(db.classifications.get("article-test-1"),body.classification);
  assert.equal(db.batches.length,1);
  assert.equal(db.batches[0].length,3,"article, classification and audit must share one D1 batch");
});

test("article save rejects a specialty that belongs to a different section before writing",async()=>{
  const db=mockDb();
  const response=await save(db,article({primarySectionId:"quran",primarySpecialtyId:"foreign-specialty",contentTypeId:"article"}));
  assert.equal(response.status,400);
  assert.equal(db.batches.length,0);
  assert.equal(db.articles.size,0);
});

test("article save refuses classification when taxonomy tables are absent",async()=>{
  const db=mockDb({missingTaxonomy:true});
  const response=await save(db,article({primarySectionId:"quran",primarySpecialtyId:null,contentTypeId:"article"}));
  const body=await response.json();
  assert.equal(response.status,503);
  assert.equal(body.code,"TAXONOMY_NOT_READY");
  assert.equal(db.batches.length,0);
});

test("legacy article save remains backward compatible when classification is omitted",async()=>{
  const db=mockDb();
  const response=await save(db,article());
  assert.equal(response.status,200);
  assert.equal(db.articles.size,1);
  assert.equal(db.classifications.size,0);
  assert.equal(db.batches[0].length,2,"legacy save keeps article and audit only");
});

test("article editor exposes the three persisted classification fields and submits their identifiers",async()=>{
  const ui=await readFile(new URL("../../assets/articles-library.js",import.meta.url),"utf8");
  assert.ok(ui.includes('classificationField("القسم الرئيسي المعتمد","primarySectionId"'));
  assert.ok(ui.includes('classificationField("التخصص الفرعي (اختياري)","primarySpecialtyId"'));
  assert.ok(ui.includes('classificationField("نوع المحتوى","contentTypeId"'));
  assert.ok(ui.includes("primarySectionId: primarySectionField.select.value"));
  assert.ok(ui.includes("primarySpecialtyId: primarySpecialtyField.select.value || null"));
  assert.ok(ui.includes("contentTypeId: contentTypeField.select.value"));
  assert.ok(ui.includes("classificationsByArticle.set(String(article.id)"));
});
