# ALABQRI Visitor Metrics — Audit and Safe Upgrade Plan

Date: 2026-12-16
Scope: source review of the default `main` branch and the supplied read-only D1 results for `alabqri-preview-restore-test`.

## Verified source behavior

- `functions/api/visitors.js` creates/uses `visitor_sessions` and `visitor_daily`.
- The browser identifier is stored in a first-party `abq_vid` cookie for one year (`HttpOnly; Secure; SameSite=Lax`). The value is used as `session_id`.
- Therefore, despite the table name, `session_id` currently behaves as a persistent browser identifier, not a short-lived browsing session identifier.
- `visitors.total` increments once when a previously unseen cookie identifier is inserted.
- `visitor_daily.unique_visitors` increments once per stored identifier per Cairo calendar date.
- `now` is a count of identifiers whose `last_seen` falls within five minutes.
- `assets/visitor-heartbeat.js` calls `GET /api/visitors` every 60 seconds while the document is visible. `functions/_middleware.js` currently injects this script on the homepage only.
- The endpoint is a state-changing GET. The current heartbeat uses same-origin credentials and the cookie is SameSite=Lax; nevertheless, a future API hardening pass should separate read and write semantics or use an explicit POST for heartbeat updates.
- The endpoint does not record page views, page paths, referrers, device details, IP addresses, or a durable person-level identity.

## Supplied D1 evidence

The user supplied read-only results from `alabqri-preview-restore-test`:

- `visitor_sessions` has exactly four columns: `session_id` (primary key), `first_seen`, `last_seen`, `last_visit_date`.
- 4,110 rows and 4,110 distinct `session_id` values.
- Recorded range: 2026-10-21 07:17:03 through 2026-12-08 21:20:05.
- 33 distinct non-null `last_visit_date` values.

These are browser identifiers as represented by the current source logic, not verified human beings. They are not a production traffic count. The supplied output also does not establish whether the legacy `visitors.total` or `visitor_daily` aggregates reconcile with the session table.

## Risks and gaps

1. A browser cookie is not a person identity. Cookie deletion, private browsing, multiple browsers/devices, and shared devices affect uniqueness.
2. The homepage-only heartbeat means `now` is closer to "recently active homepage browser identifiers" than "currently active platform visitors".
3. Heartbeat calls refresh presence but are not page views. Do not infer page views from `visitor_sessions` or heartbeat request counts.
4. The initial source has no explicit page-view event table.
5. The current endpoint performs multiple independent writes. A failure between session insertion, cumulative total increment, and daily increment can leave aggregates inconsistent.
6. The legacy schema seeds `visitors.total` with 2,481. That seed is not evidence that the supplied 4,110 rows are a reconciled cumulative total.
7. Existing rows must not be reinterpreted as human visitors, deleted, or silently recounted.

## Safe target metric definitions

- **إجمالي معرّفات المتصفحات المرصودة:** cumulative distinct first-party browser IDs recorded (not people).
- **معرّفات المتصفحات اليوم:** distinct browser IDs observed on the Cairo calendar date.
- **نشاط حديث:** browser IDs with a heartbeat in the preceding five minutes; label this precisely.
- **مشاهدات الصفحات:** a separate event count, incremented once per page load/navigation event, never by heartbeat.
- **زوار فريدون بشريًا:** do not claim this metric; it cannot be reliably established by this first-party cookie design.

## Safe implementation sequence

1. Preserve all current rows and the legacy cumulative total.
2. Add a separately versioned page-view event/aggregate design only after agreeing retention, deduplication, and privacy requirements. Prefer aggregate daily counters and avoid storing full URLs with query strings.
3. Change heartbeat writes to POST with same-origin/Origin validation and explicit no-store responses; keep GET read-only if a read endpoint is needed.
4. Make the session/browser-ID insert and its aggregate increments atomic (D1 batch/transaction semantics verified against the actual binding).
5. Ensure the heartbeat is injected on the intended scope (homepage only versus all public pages) and label the five-minute metric accordingly.
6. Add deterministic tests for new/returning cookie IDs, same-day repeats, next-day repeats, concurrent first requests, invalid cookies, midnight Cairo rollover, expired presence, database failures, and no IP persistence.
7. Run all existing security tests and Pages build checks on the feature branch.
8. Export the isolated Preview database, verify SHA-256, rehearse restore into a disposable D1 database, then run end-to-end tests against Preview.
9. No Production D1 writes, migration, PR merge, or live deployment until all gates pass and the owner separately approves that release.

## Current execution boundary

This audit branch is documentation-only at this point. No D1 statement, migration, secret, production setting, merge, or deployment was changed.
