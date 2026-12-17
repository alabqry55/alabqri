import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const read = path => readFile(new URL(path, import.meta.url), "utf8");

test("public articles fail closed when article governance is not installed", async () => {
  const source = await read("../../functions/api/articles.js");
  assert.match(source, /ARTICLE_WORKFLOW_NOT_INSTALLED/);
  assert.match(source, /if\s*\(!isAdmin\)\s*return json\([\s\S]*?503\)/);
  assert.doesNotMatch(source, /if\s*\(!workflowAvailable\)\s*return true/);
});

test("workflow migration seeds every article and preserves the approved ten-section taxonomy", async () => {
  const migration = await read("../../migrations/0011_article_governance_workflow.sql");
  assert.match(migration, /CREATE TABLE IF NOT EXISTS article_workflow/);
  assert.match(migration, /CREATE TABLE IF NOT EXISTS article_workflow_events/);
  assert.match(migration, /FROM articles a[\s\S]*?WHERE c\.article_id IS NULL/);
  assert.match(migration, /'draft'/);
  assert.match(migration, /'pending_editorial_review'/);
  assert.match(migration, /'pending_scientific_review', 1/);
  assert.match(migration, /WHERE c\.editorial_status = 'needs_scientific_review'/);
  assert.match(migration, /WHERE c\.editorial_status = 'approved'/);
  assert.doesNotMatch(migration, /UPDATE\s+(articles|library_article_classification|library_sections)/i);
});

test("workflow enforces scientific review, optimistic concurrency and approval-before-publish", async () => {
  const source = await read("../../functions/api/admin/article-workflow.js");
  assert.match(source, /current\.requires_scientific_review && current\.state !== "pending_scientific_review"/);
  assert.match(source, /current\.version !== expectedVersion/);
  assert.match(source, /WHERE article_id=\?3 AND version=\?4/);
  assert.match(source, /current\.state !== "approved"/);
  assert.match(source, /state='approved'/);
  assert.match(source, /expectedVersion \+ 1/);
});

test("workflow verification checks cardinality, legacy drafts, approved-state consistency and review routing", async () => {
  const source = await read("../../migrations/verification/verify_0011_article_governance_workflow.sql");
  for (const check of [
    "articles_without_workflow",
    "workflow_without_article",
    "classified_articles_without_workflow",
    "unclassified_articles_not_draft",
    "approved_classification_state_mismatch",
    "approved_workflow_classification_mismatch",
    "scientific_review_mapping_mismatch",
    "editorial_review_mapping_mismatch"
  ]) assert.ok(source.includes(check), "Missing verification: " + check);
  assert.match(source, /10 AS expected/);
  assert.match(source, /PRAGMA foreign_key_check/);
  assert.match(source, /PRAGMA quick_check/);
});

test("books verification references the correctly numbered 0012 migration", async () => {
  const source = await read("../../migrations/verification/verify_0012_library_books.sql");
  assert.match(source, /0012_library_books_foundation\.sql/);
  assert.doesNotMatch(source, /0011_library_books_foundation\.sql/);
});
