# ALABQRI — D1 Preview Reconciliation Record (2026-12-06)

## Scope and evidence

Database inspected: `alabqri-db-preview-test` only.

Evidence supplied from Wrangler read-only execution on 2026-12-06:
- Content-type query returned six rows.
- Classification query returned five rows.
- Both statements reported `changed_db: false`, `rows_written: 0`.
- Earlier read-only audit reported 12 tables and an empty `d1_migrations` table.
- Schema inspection confirmed `library_specialties.primary_section_id` and all four taxonomy integrity triggers exist.
- `article_publish_operations`, `article_publish_update_targets`, and `trg_article_publish_update_target_guard` were absent in the latest schema audit.
- `articles` has the columns required by migration 0006.
- Foreign-key check previously returned no violations; this does not detect the cross-table specialty/section mismatch described below.

No D1 writes, migrations, backup operations, or Cloudflare deployments were performed as part of this audit.

## 1. Content-type catalog discrepancy

Actual six rows returned by D1:

| sort_order | id | name |
|---:|---|---|
| 1 | `article` | مقال |
| 2 | `research` | بحث أصيل |
| 3 | `study` | دراسة تحليلية |
| 4 | `guide` | دليل إرشادي أو منهجي |
| 5 | `educational-material` | مادة تعليمية |
| 6 | `institutional-profile` | ملف تعريفي مؤسسي |

Migration `0002_library_taxonomy_foundation.sql` seeds five different baseline values:
- `article` / مقال
- `research` / بحث
- `study` / دراسة
- `course` / دورة
- `training-material` / مادة تدريبية

The actual database therefore differs in both identifiers and labels. The provenance of `guide`, `educational-material`, and `institutional-profile` is not established by the migration files reviewed. The existing values may be in use by classifications or application code.

**Decision:** preserve all six actual rows. Do not delete, rename, deactivate, or replace identifiers. Do not blindly rerun migration 0002 or seed the legacy `course` and `training-material` values. First inspect all application references and determine whether a new forward-only catalog migration is required. The current uniqueness constraint on `sort_order` also means blindly seeding old sort values 4 and 5 can conflict with the actual rows.

## 2. Classification consistency

Five current classification records were returned:

| article_id | primary_section_id | primary_specialty_id | content_type_id | status |
|---|---|---|---|---|
| `article-mvqim3r7-5675m0` | `knowledge-thought` | NULL | `article` | `needs_editorial_review` |
| `article-mw211mhx-yg6u9s` | `islamic-psychology-development` | `safe-access-method` | `article` | `needs_editorial_review` |
| `article-mw21bjes-dly783` | `complementary-health` | `safe-access-method` | `article` | `needs_scientific_review` |
| `article_1793869474653` | `knowledge-thought` | `safe-access-method` | `article` | `needs_scientific_review` |
| `azkar-balance` | `dhikr-balance` | NULL | `article` | `pending_review` |

The specialty `safe-access-method` belongs to `knowledge-thought`. Consequently, the first two rows using that specialty under other sections are inconsistent. The row for `article_1793869474653` is consistent. NULL specialty values are allowed and must remain allowed; in particular, no specialty should be invented for `azkar-balance`.

Migration `0004_library_classification_correction.sql` contains narrowly scoped conditional updates for exactly the two inconsistent rows. It clears only `primary_specialty_id` and updates `updated_at`, retaining each primary section and all article data.

**Decision:** migration 0004 is the candidate correction for Preview, but it has not been applied. Before execution, take and verify a restorable backup, confirm the exact two predicates still match exactly one row each, execute only the two conditional updates in a controlled transaction/batch, and reread the rows. Do not touch Production.

## 3. Seerah article review

The row `article-mvqim3r7-5675m0` has no specialty and is currently assigned to `knowledge-thought`. Its editorial note says it concerns the Prophetic biography and needs historical sequencing review. That note alone is insufficient to reclassify it. Inspect the actual article title and body before assigning `seerah-history`. Do not update the article category or classification solely from this note.

## 4. Migration history and schema state

The migration ledger `d1_migrations` was empty in the last audit, although substantial effects of migrations 0002 and 0003 exist:
- taxonomy tables, indexes, and audit table exist;
- `library_specialties.primary_section_id` exists;
- the four specialty/section integrity triggers exist.

Therefore, pending status in Wrangler cannot be interpreted as proof that 0002 or 0003 has never been applied. Reapplying 0003 as written would attempt to add an existing column and is unsafe.

Migration 0004's two target rows still match its correction predicates, so its intended correction is not reflected in the current data.

Migration 0006 is only partially represented: `article_admin_audit` and its index exist, while the publisher operation ledger, update-target table, and guard trigger were absent in the last schema audit. The required `articles` columns were present.

Migration 0007 has not yet been reflected in the last D1 read: the database had seven sections and no `seerah-history`. Its SQL changes section labels/order and adds the eighth section; it does not reclassify articles.

**Decision:** do not run `wrangler d1 migrations apply`, do not use `--force`, and do not manually insert rows into `d1_migrations`. Reconcile each migration's effects against a fresh schema/data snapshot and a verified backup. Create an explicit, evidence-based migration-history reconciliation plan before any migration execution.

## 5. Required execution sequence

1. Take a D1 Preview backup using the supported Cloudflare D1 export/backup procedure and verify that it can be restored to an isolated database. Do not assume an export exists until its artifact and restore test are confirmed.
2. Repeat the read-only schema/data preflight immediately before any write.
3. Resolve the content-type catalog by tracing all six current IDs through API, UI, and tests; preserve existing IDs and records.
4. Review the actual article body for `article-mvqim3r7-5675m0`; only then decide whether its classification belongs in `seerah-history`.
5. If approved, apply the two guarded 0004 correction predicates to Preview only and verify exact resulting rows.
6. Test a carefully constructed forward migration for the missing 0006 objects and 0007 eight-section alignment against an isolated restorable copy. Do not replay 0002/0003 blindly.
7. Establish a documented migration-history reconciliation based on verified effects, not assumptions.
8. Run regression/security tests, taxonomy endpoint checks, article save/draft restore tests, and post-migration SQL invariants.
9. Only after Preview is verified, present a separate explicit Production rollout plan. Production D1 and Cloudflare deployment remain untouched until separately approved.

## 6. Current authorization boundary

This record is an audit and plan, not permission to mutate D1. No database write, migration apply, migration-ledger edit, production change, PR merge, or Cloudflare deploy is authorized by this document.
