import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const sql = await readFile(new URL("../../scripts/database/audit-preview-readonly.sql", import.meta.url), "utf8");
const doc = await readFile(new URL("../../docs/database/ALABQRI_D1_PREVIEW_AUDIT.md", import.meta.url), "utf8");

test("preview audit SQL contains read-only statements only", () => {
  const statements = sql.split(";").map(part => part.trim()).filter(Boolean)
    .filter(part => !part.split("\n").every(line => !line.trim() || line.trim().startsWith("--")));
  for (const statement of statements) {
    assert.match(statement, /^(SELECT|PRAGMA)\b/i, statement.slice(0, 120));
  }
  assert.doesNotMatch(sql, /\b(INSERT\s+INTO|UPDATE\s+\w+\s+SET|DELETE\s+FROM|CREATE\s+|DROP\s+|ALTER\s+|REPLACE\s+INTO)\b/i);
});

test("preview audit is explicitly scoped to the preview database and blocks blind migration apply", () => {
  assert.ok(sql.includes("alabqri-db-preview-test"));
  assert.ok(doc.includes("alabqri-db-preview-test"));
  assert.ok(doc.includes("لا تشغّل `wrangler d1 migrations apply` الآن"));
  assert.ok(doc.includes("لا تنفذ أي أمر على `alabqri-db` الإنتاجية"));
});
