# ALABQRI — Preview D1 reconciliation runbook

## Purpose and verified scope

This runbook governs the remote Preview database `alabqri-db-preview-test` and the isolated restore-test database only. It does not authorize Production changes.

The last verified Preview read-only snapshot (2026-12-09) reported:

- 32 articles, 5 classifications, 14 specialties, and 6 content types.
- Seven current sections; `seerah-history` is absent.
- No collisions in the reserved staging range `-1000008..-1000001`.
- No orphan specialty references or orphan classification references in the inspected queries.
- `article_admin_audit` exists with the expected six columns.
- `article_publish_operations` and `article_publish_update_targets` are absent.
- `d1_migrations` exists but has no rows.
- `library_sections.sort_order` is UNIQUE.
- `PRAGMA foreign_key_check` returned no rows.

These observations are point-in-time snapshots, not a guarantee that either database has not changed since.

## Restore-test evidence — completed with a limitation

The Preview export is:

- Original path: `C:/Users/ahmed/ALABQRI_D1_Backups/alabqri-preview-20261209-001449.sql`
- SHA-256: `187ec11972926ec516235f26a51c3b146b3cb10056c1db97fd6aff7c5008f11d`

It was imported into the separate disposable D1 database `alabqri-preview-restore-test` (UUID `a899cb2d-903c-4ec0-a0d0-559a700f6738`), not into Preview or Production.

Recorded restore results:

- Import completed: 4,239 queries; 241 rows read; 8,602 rows written.
- Restored counts: 32 articles, 7 sections, 14 specialties, 6 content types, 5 classifications, and 0 migration-ledger rows.
- Section IDs and order matched the recorded Preview snapshot.
- `PRAGMA quick_check` returned `ok`.
- `PRAGMA foreign_key_check` returned no rows.
- A full `PRAGMA integrity_check` was attempted but the service returned `not authorized: SQLITE_AUTH [code: 7500]`; therefore the full integrity check is **not** claimed as passed.

This satisfies the available isolated-restore and quick-check gates for preparing a disposable DDL test. It does not establish a full integrity_check result, nor does it authorize any operation against Preview or Production. Keep the export unchanged and retain its SHA-256.

## Critical migration-ledger warning

Do **not** run `wrangler d1 migrations apply` against the existing `migrations/` directory in this state.

The migration ledger is empty while migrations 0002–0004 have already materially shaped the database. Replaying 0003 would attempt to add `library_specialties.primary_section_id` a second time. The historical migration files therefore cannot safely be treated as pending migrations merely because the ledger is empty.

Do not insert rows into `d1_migrations` manually. Do not run the archived rollback for 0002. Do not use `--force`.

The controlled SQL files in `scripts/database/` are operational repair scripts, not a replacement migration history. They intentionally do not write to `d1_migrations`. A separate migration-history strategy must be designed after both Preview and Production are audited.

## Publisher schema design gate

The original publisher repair script and bootstrap schema had two integrity gaps:

1. `article_publish_update_targets.operation_id` had no foreign key to `article_publish_operations.request_id`.
2. The target guard checked article identity and `updated_at`, but did not check that the referenced operation existed.

The bulk API inserts the operation row before target rows in one D1 `batch()`, then performs the article writes and deletes the temporary target rows in that same batch. The corrected DDL therefore adds an immediate foreign key from targets to operations and extends the trigger to reject a target whose operation does not exist, while retaining the optimistic article-version check. The transaction statement order is compatible with this constraint.

The corrected definitions are prepared in `scripts/database/preview-reconcile-publisher-objects.sql` and `schema.sql`. They have **not** been executed against any D1 database. A disposable restore-test execution and postflight must pass before any Preview proposal.

## Pre-change gates for the isolated DDL test

Immediately before any DDL on `alabqri-preview-restore-test`, rerun read-only checks against that exact database and confirm:

- Database name and UUID are the isolated restore-test target.
- The restored counts and section catalog still match the recorded snapshot.
- Required article columns and `article_admin_audit` schema exist.
- Publisher tables, index, and trigger are absent, or match the corrected definitions exactly.
- No unrelated section occupies staging values `-1000008..-1000001`.
- `library_sections.sort_order` uniqueness and all taxonomy references remain valid.
- `PRAGMA quick_check` returns `ok` and `PRAGMA foreign_key_check` returns no rows.

If any condition differs, stop. Do not redirect the command to Preview or Production.

## Controlled DDL test — isolated restore database only

After the isolated preflight and automated safety gate pass, the only permitted write target for this rehearsal is `alabqri-preview-restore-test`:

1. `0007_library_eight_sections_alignment.sql` — aligns the approved eight section names and order. It uses temporary negative sort values; the workflow blocks execution unless the restore snapshot is still at the expected seven-section state and the staging range is clear. It does not rewrite articles, classifications, specialties, or content types.
2. `preview-reconcile-publisher-objects.sql` — creates the publisher operation and update-target tables, index, and corrected guard trigger. It must not alter article rows or audit history.
3. `postflight-preview-reconciliation.sql` — read-only verification. Its expected object checks include the eight-section contract, foreign-key definition, and trigger's operation-existence guard.

The GitHub Actions workflow `ALABQRI isolated restore D1 DDL rehearsal` is manual-dispatch only. It binds Wrangler to the fixed restore-test UUID, runs the read-only preflight, enforces the recorded counts/empty migration ledger/no staging collisions/no pre-existing publisher objects/no foreign-key errors, then runs steps 1–3 and the final quick/foreign-key checks. It requires the dedicated `ALABQRI_D1_RESTORE_EDIT_TOKEN` secret. If that secret is absent or any gate differs, the workflow stops before DDL. Do not run either write script on `alabqri-db-preview-test` or Production.

## Postflight acceptance criteria

The read-only postflight must show:

- Exactly the eight approved section IDs, with sort_order 1–8 and approved Arabic labels, if the section alignment DDL was run.
- Both publisher tables, the publisher index, and guard trigger exist with the corrected definitions.
- `article_publish_update_targets.operation_id` references `article_publish_operations.request_id`.
- The trigger rejects a target with a nonexistent operation and rejects stale/missing article versions.
- The existing audit table and audit history remain intact.
- Counts for articles, classifications, specialties, and content types match the pre-DDL snapshot.
- No missing publisher objects, section-order errors, orphan specialty references, or orphan classification references.
- `PRAGMA foreign_key_check` returns no rows.
- No article rows were inserted, updated, or deleted by the publisher/taxonomy DDL.

The migration ledger will remain empty after these controlled SQL scripts. This is intentional and is not a completed migration-history reconciliation.

## Application verification after isolated schema test

Only after the isolated DDL postflight passes:

- Run repository security and regression tests.
- Verify the API schema preflight against the isolated schema.
- Test bulk immediate publishing with disposable records in a fully isolated test database: every `publishImmediately: true` article must have `scheduled_at = NULL`.
- Verify scheduled articles require valid future timestamps.
- Verify duplicate IDs/titles are rejected without replacing existing articles.
- Verify stale optimistic updates abort the batch safely.
- Verify draft save/restore remains isolated in the `ARTICLE_DRAFTS` KV namespace.

Do not use real content for write-path tests. Any disposable records must be confined to the isolated test environment.

## Production boundary

Production D1, Pages production, DNS, secrets, KV, and primary hosting configuration remain out of scope. Production requires its own independent read-only schema/data audit, backup, and restore test before any production plan is proposed.

## Current completion status

- Read-only Preview inspection: completed.
- Preview export: completed.
- Isolated restore import and count comparison: completed.
- Isolated `quick_check`: passed.
- Isolated `foreign_key_check`: passed with no rows.
- Full `integrity_check`: unavailable; service returned SQLITE_AUTH.
- Corrected publisher DDL/schema definitions: prepared, not executed.
- Eight-section alignment migration: reviewed, not executed.
- Isolated DDL test: workflow hardened with exact-target read-only preflight and automated snapshot/staging gates; its first execution stopped safely because the dedicated `ALABQRI_D1_RESTORE_EDIT_TOKEN` secret is absent.
- Preview DDL: not executed.
- Migration-ledger reconciliation: intentionally unresolved pending a safe repository-wide strategy.
- Production changes: none.

## Postflight hardening — 2026-12-09

The read-only postflight script was strengthened to report:
- Missing, mislabeled, inactive, or misordered canonical section rows.
- Unexpected extra section rows and duplicate section sort orders.
- A missing or incorrectly targeted publisher operation foreign key.
- Orphan publisher operation targets and missing publisher objects.
- Specialty and classification reference errors, plus the final foreign-key check.

These are diagnostic result sets: an empty error result is the expected outcome. The trigger SQL is displayed for inspection; its behavioral rejection cases still require a disposable isolated write-path test. No SQL was executed against any D1 database by this documentation/script update.

## Verification update — 2026-12-09

- The approved Seerah section label is `📜 السيرة والتاريخ الإسلامي` (not the prior `🕌` variant).
- The label is aligned in migration `0007_library_eight_sections_alignment.sql`, the legacy category selector in `index.html`, and `tests/security/library-eight-sections-contract.test.mjs`.
- Pull request CI for head commit `a7ea91271dd0fb22df06a09acb88308c66bf349c` completed successfully:
  - Security and regression suite: success.
  - Owner session and API authorization checks: success.
  - Safe CI (no deployment): success.
- These checks validate repository code and contracts only. They do not apply migrations or modify any D1 database.
- Migration `0007` remains unapplied outside the disposable restore database. The DDL rehearsal workflow now runs a fresh preflight and an automated fail-closed gate before applying `0007` and the publisher-object SQL to the fixed restore-test UUID only.
- The latest manual DDL workflow run #5 (`48238436147`) passed the restore-account identity guard (the configured `ALABQRI_RESTORE_ACCOUNT_ID` differs from primary `CLOUDFLARE_ACCOUNT_ID`), the fresh read-only preflight, and snapshot/staging safety gate. The first taxonomy DDL request then failed with Cloudflare `permission error [code: 7500]`. Publisher-object DDL, postflight, and integrity steps were skipped. The configured `ALABQRI_D1_RESTORE_EDIT_TOKEN` therefore lacks write authorization for the selected restore account/database, or the token/account binding is mismatched. Create/verify a D1 Edit token inside the separate restore account and confirm it is mapped to `CLOUDFLARE_API_TOKEN`; never use the primary account's token. No successful DDL write was reported; no Preview or Production write occurred. The workflow remains manual-only to prevent an unattended write when the secret is later added.
- Production and Preview remain unchanged.
