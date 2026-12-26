# ALABQRI Visitor Counter — Verified Opening Balance 4655

## Cutover evidence

- The verified Production backup from 2026-12-19 and its isolated D1 restore export are byte-identical (SHA-256 `3808318478672fd1c85a742d8d61516075a2bb45cb8f4a47c4d9e1e15d032e9e`).
- Both contain exactly 4,655 valid, distinct `visitor_sessions.session_id` values, with zero missing or extra IDs in the exact-set comparison.
- The historical opening balance is preserved as 4,655. It is not reset, reconstructed from Preview, or added to legacy `visitors.total`.

## Counting rules after cutover

- Every successful HTML document GET is one visit, including repeated opens by the same browser, bots, crawlers, search-engine robots, and automated requests.
- `total` = 4,655 historical opening balance + every newly recorded HTML pageview after cutover.
- `today` = every recorded HTML pageview on the current `Africa/Cairo` calendar date, including bots and repeated opens by the same browser.
- `pageviews` = all recorded post-cutover HTML pageviews.
- `bot_pageviews` = the subset whose user-agent matches the documented bot heuristic. The heuristic is operational and can be spoofed; it does not exclude these requests from totals.
- Cloudflare Ray ID is the idempotency key when available, so retrying the same edge request does not double count it. A separate new page request receives a new ID.
- The counter measures successful HTML document requests. It does not count static assets, API requests, or client-side route changes that do not request a new HTML document.

## Live-presence indicator

- `now` = distinct registered browser/request identities with activity in the last five minutes.
- Human browser identity is held in a first-party HttpOnly cookie; the injected heartbeat refreshes `last_seen` every minute while the page is visible.
- Bot/crawler HTML requests are also registered using a synthetic request identity, so they appear in the recent-activity window without being mistaken for a verified human.
- Heartbeat requests update presence only. They do not increment total, today, or pageviews.
- `visitor_daily_unique` is supporting non-bot unique-browser analytics only; it does not drive total or today.

## Database behavior

- `visitor_counter_state.opening_total` stores 4655.
- An insert trigger increments `new_pageviews` once for every new `visitor_pageviews.request_id`.
- Duplicate request IDs are ignored by the primary key and do not increment the counter again.
- Historical browser identities are seeded before the pageview trigger is created; seeding does not add visits.
- The migration is designed to be safely repeatable using `IF NOT EXISTS` and `INSERT OR IGNORE`.

## Release gates

- Migration 0011 must be exercised on the dedicated isolated D1 database only.
- Test the 4655 opening balance, two pageviews from the same browser, a bot pageview, duplicate request ID idempotency, daily totals, heartbeat presence refresh, and safe migration re-run.
- No Production D1 write, merge to main, or deployment is authorized by this change. Production release requires a fresh backup, isolated D1 restore proof, passing tests, exact-diff review, and separate explicit approval.
