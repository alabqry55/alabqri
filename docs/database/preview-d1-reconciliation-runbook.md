# ALABQRI — Preview D1 reconciliation runbook

## Purpose and current verified state

This runbook is for the remote Preview database `alabqri-db-preview-test` only. It does not authorize production changes.

The 2026-12-09 read-only checks reported:

- 32 articles, 5 classifications, 14 specialties, and 6 content types.
- Seven current sections; `seerah-history` is absent.
- No collisions in the reserved staging range `-1000008..-1000001`.
- No orphan specialty references and no orphan classification references in the inspected queries.
- `article_admin_audit` exists with the expected six columns.
- `article_publish_operations` and `article_publish_update_targets` are absent.
- `d1_migrations` exists but has no rows.
- `library_sections.sort_order` is UNIQUE.
- Earlier `PRAGMA foreign_key_check` returned no rows.

These observations are a point-in-time snapshot, not a guarantee that the database has not changed since.

## Critical migration-ledger warning

Do **not** run `wrangler d1 migrations apply` against the existing `migrations/` directory in this state.

The migration ledger is empty while migrations 0002–0004 have already materially shaped the database. Replaying 0003 would attempt to add `library_specialties.primary_section_id` a second time. The historical migration files therefore cannot safely be treated as pending migrations merely because the ledger is empty.

Do not insert rows into `d1_migrations` manually. Do not run the archived rollback for 0002. Do not use `--force`.

The controlled SQL files in `scripts/database/` are operational repair scripts, not a replacement migration history. They intentionally do not write to `d1_migrations`. A separate migration-history strategy must be designed after both Preview and Production are audited; do not point the current production Wrangler migration directory at an empty-ledger database.

## Mandatory recovery gate

The existing export file was created on the operator's machine:

- `C:/Users/ahmed/ALABQRI_D1_Backups/alabqri-preview-20261209-001449.sql`
- SHA-256: `187ec11972926ec516235f26a51c3b146b3cb10056c1db97fd6aff7c5008f11d`

The export has not yet been proven restorable. Before any DDL/DML:

1. Create a separate disposable D1 database, not production and not the existing Preview database.
2. Import the export into that isolated database.
3. Confirm the import completes without errors.
4. Compare table names, row counts (especially articles, classifications, specialties, content types, and audit), key schema definitions, and `PRAGMA foreign_key_check` with the recorded Preview snapshot.
5. Keep the original export unchanged and retain its SHA-256.
6. If restore fails or counts/schema differ unexpectedly, stop. Do not repair the original Preview database.

No restore-test result is currently available; this gate is still open.

## Pre-change gates for Preview

Immediately before any controlled SQL execution, rerun the read-only preflight against the exact Preview database and confirm:

- Database name and UUID are the expected Preview target.
- The article columns required by the publisher exist: `id,title,category,date,excerpt,content,scheduled_at,updated_at,tags_json,seo_title,seo_description,seo_keywords,canonical_url,og_image`.
- `article_admin_audit` has the expected columns and index.
- No publisher table, index, or trigger exists with an incompatible definition.
- No unrelated section occupies staging values `-1000008..-1000001`.
- All eight canonical section IDs and their current rows are understood.
- Specialty and classification integrity queries return no errors.
- The latest export has passed the isolated restore test.

If any condition differs from the recorded snapshot, stop and reassess the SQL; do not blindly rerun.

## Controlled Preview execution — only after all gates pass

Use the operational scripts in this directory, explicitly targeting `alabqri-db-preview-test` with `wrangler.d1-preview.jsonc`:

1. `preview-reconcile-publisher-objects.sql` — creates only the two missing publisher tables, their required index, and the optimistic-update trigger. It leaves the existing audit table and its history untouched.
2. `0007_library_eight_sections_alignment.sql` — aligns the eight approved section names and order. It does not rewrite articles, classifications, specialties, or content types. It uses temporary negative sort values; the preflight collision check is mandatory because `sort_order` is UNIQUE.
3. `postflight-preview-reconciliation.sql` — read-only verification.

Do not execute steps 1–2 until the recovery and pre-change gates are explicitly satisfied. Do not execute them against Production.

## Postflight acceptance criteria

The read-only postflight must show:

- Exactly the eight approved section IDs, with sort_order 1–8 and the approved Arabic labels.
- The two publisher tables, publisher index, and guard trigger exist.
- The existing audit table and audit history remain intact.
- Counts for articles, classifications, specialties, and content types match the pre-change snapshot.
- No missing publisher objects.
- No section-order errors.
- No orphan specialty or classification references.
- `PRAGMA foreign_key_check` returns no rows.
- No article rows were inserted, updated, or deleted by these taxonomy/publisher DDL scripts.

The migration ledger will still be empty after these direct SQL scripts. This is intentional and must not be represented as a completed migration-history reconciliation. Do not run the old migration directory afterward.

## Application verification after Preview postflight

Only after the SQL postflight passes, run the existing repository test suite and deploy the relevant branch to a Preview deployment (never Production). Verify:

- Publisher schema preflight succeeds.
- Bulk immediate publishing sets `scheduled_at = NULL` for every article marked `publishImmediately: true`.
- Scheduled articles require a valid future timestamp.
- Duplicate IDs/titles are rejected without replacing existing articles.
- Optimistic update conflicts abort the batch safely.
- Draft save/restore remains isolated in the `ARTICLE_DRAFTS` KV namespace.
- Public article listing and taxonomy endpoints remain readable.

Do not use real content for write-path tests. Use disposable test records in a dedicated test database or a fully isolated test environment, and clean them up only within that disposable environment.

## Production boundary

Production D1, Pages production, DNS, secrets, KV, and the primary hosting configuration are out of scope. Production must receive its own independent read-only schema/data audit, backup, and recovery test before any production plan is proposed.

## Current completion status

- Read-only Preview inspection: completed.
- Backup export: completed; restore test: pending.
- Publisher DDL repair script: prepared, not executed.
- Eight-section migration: reviewed; not executed.
- Postflight script: prepared, not executed.
- Migration ledger reconciliation: intentionally unresolved pending a safe repository-wide migration strategy.
- Production changes: none.
