# ALABQRI Visitor Counter — Approved Opening Balance 4677

## Authoritative operating balance

- The approved operational opening balance is **4,677**.
- Migration 0011 established the earlier 4,655 baseline on the isolated test database. Migration 0012 is the one-time correction to 4,677.
- The historical 4,655 browser-session evidence is provenance only; it does not override the subsequently approved 4,677 operating balance.
- The conditional 4,655 alternative is not adopted: it may be reconsidered only if exact browser-ID matching is independently proven and separately approved.

## Counting rules

- Every successful HTML document GET is one visit, including repeated opens by the same browser, bots, crawlers, search-engine robots, and automated requests.
- `total` = 4,677 approved opening balance + every newly recorded HTML pageview after cutover.
- `today` = every recorded HTML pageview on the current `Africa/Cairo` calendar date, including bots and repeated opens by the same browser.
- `pageviews` = all recorded post-cutover HTML pageviews.
- `bot_pageviews` = the subset matching the operational user-agent heuristic. Bot classification can be spoofed and does not exclude requests from totals.
- Cloudflare Ray ID is the idempotency key when available. A retry of the same edge request does not double count; a separate page request is a separate visit.
- The middleware must persist the pageview synchronously before returning a successful HTML response. It must not rely on `waitUntil` for accounting because that is not a durable queue.
- If the D1 binding is missing or all bounded persistence retries fail, the middleware returns HTTP 503 with `Cache-Control: no-store` and `Retry-After: 1` rather than serving an uncounted successful HTML response. This favors count integrity over page availability during a D1 outage.
- Static assets, API requests, and client-side route changes without a new HTML document request are not counted as pageviews.

## Live-presence indicator

- `now` = distinct registered browser/request identities with activity in the last five minutes.
- Human browser identity is held in a first-party HttpOnly cookie; the heartbeat refreshes `last_seen` while the page is visible.
- Bot/crawler HTML requests are registered with synthetic request identities and remain included in the total pageview count.
- Heartbeat requests update presence only. They do not increment total, today, or pageviews.
- `visitor_daily_unique` is supporting non-bot unique-browser analytics only; it does not drive total or today.

## Database behavior

- `visitor_counter_state.opening_total` must equal 4677 after Migration 0012.
- `new_pageviews` is preserved by Migration 0012; existing `visitor_pageviews` rows are not deleted or rewritten.
- The insert trigger increments `new_pageviews` once for each new `visitor_pageviews.request_id`.
- Duplicate request IDs are ignored and do not increment the counter again.
- Migration 0012 is intentionally **one-time and non-idempotent**. Never rerun it after success. Verify the state before any application; do not use `d1 migrations apply` for this manual test migration.

## Release gates

- Migration 0011/0012 validation and restore rehearsals must target the dedicated isolated test D1 only.
- The local SQLite migration-chain test must prove preservation of existing pageviews and their accumulated count, the 4677 opening balance, trigger recreation, duplicate-request idempotency, and database integrity.
- The remote isolated-test database must be backed up and restored independently before its test state is changed.
- No Production or Preview D1 write, merge to `main`, or Production deployment is authorized by this change. Production release requires a fresh Production backup, isolated restore proof, passing tests, exact-diff review, and separate explicit approval.
