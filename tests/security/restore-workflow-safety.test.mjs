import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const workflow = await readFile(new URL("../../.github/workflows/alabqri-restore-d1-ddl-test.yml", import.meta.url), "utf8");

test("restore rehearsal requires an explicit isolated D1 target and backup hash", () => {
  assert.ok(workflow.includes("workflow_dispatch:"));
  assert.ok(workflow.includes("restore_database_name:"));
  assert.ok(workflow.includes("restore_database_id:"));
  assert.ok(workflow.includes("backup_sha256:"));
  assert.ok(workflow.includes("ALABQRI_RESTORE_D1_ID: ${{ inputs.restore_database_id }}"));
  assert.ok(workflow.includes("ALABQRI_BACKUP_SHA256: ${{ inputs.backup_sha256 }}"));
});

test("restore rehearsal cannot silently target the known Preview or Production D1 IDs", () => {
  assert.ok(workflow.includes('test "$ALABQRI_RESTORE_D1_ID" != "$ALABQRI_PREVIEW_D1_ID"'));
  assert.ok(workflow.includes('test "$ALABQRI_RESTORE_D1_ID" != "$ALABQRI_PRODUCTION_D1_ID"'));
  assert.equal(workflow.includes("ALABQRI_RESTORE_D1_ID: a899cb2d-903c-4ec0-a0d0-559a700f6738"), false);
  assert.ok(workflow.includes('[[ "$ALABQRI_RESTORE_D1_ID" =~ ^[0-9a-fA-F-]{36}$ ]]'));
});

test("restore rehearsal validates the eight-section backup baseline before writes", () => {
  assert.ok(workflow.includes("(SELECT COUNT(*) FROM library_sections)=8"));
  assert.ok(workflow.includes("(SELECT COUNT(*) FROM library_article_classification)=5"));
  assert.ok(workflow.includes("RESTORE_BASELINE_OK"));
  assert.ok(workflow.includes("RESTORE_BASELINE_FAILED"));
});

test("migration verification covers ten sections and all 26 pending-review articles", () => {
  assert.ok(workflow.includes("(SELECT COUNT(*) FROM library_sections WHERE active=1)=10"));
  assert.ok(workflow.includes("AND editorial_status='pending_review')=26"));
  assert.ok(workflow.includes("TEN_SECTION_REHEARSAL_OK"));
});

test("rollback order is dependency-safe: 0010, then 0009, then 0008", () => {
  const a = workflow.indexOf("rollback_0010_article_37_critical_thinking_section_review.sql");
  const b = workflow.indexOf("rollback_0009_library_initial_article_section_mapping.sql");
  const c = workflow.indexOf("rollback_0008_library_ten_sections_extension.sql");
  assert.ok(a >= 0 && b > a && c > b);
  assert.ok(workflow.includes("ROLLBACK_REHEARSAL_OK"));
  assert.ok(workflow.includes("ROLLBACK_REHEARSAL_FAILED"));
});

test("restore rehearsal is manual-only and has no push trigger", () => {
  assert.equal(workflow.includes("  push:"), false);
  assert.equal(workflow.includes("workflow_run:"), false);
});
