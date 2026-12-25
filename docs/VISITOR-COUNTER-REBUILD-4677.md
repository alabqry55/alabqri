# Visitor Counter Rebuild — Opening Balance 4677

## Implementation in this pull request

- Adds migration `0011_visitor_counter_opening_4677.sql`.
- Carries the approved opening balance in a dedicated state row; new unique browsers are counted separately.\n- Seeds the new browser registry from existing Production `visitor_sessions` before installing the insert trigger, preventing returning cookie IDs from being counted as new at cutover.\n- Carries forward available `last_visit_date` identities into the new daily-unique ledger.
- Adds permanent browser registry, per-Cairo-day unique-browser ledger, and request-idempotent HTML pageview ledger.
- Pages middleware records successful HTML GET responses, including requests whose user agent matches the crawler/bot heuristic. Bot pageviews are separate and do not inflate the unique-browser total.
- Middleware commits pageview, browser activity, and daily uniqueness statements through one D1 batch.
- `GET /api/visitors` is read-only and returns cumulative unique-browser total, today's unique browsers, active browsers, pageviews, and bot pageviews.
- Disables the old synthetic GET heartbeat. It remains a no-op to tolerate cached HTML references.

## Accounting definitions

- `total` = 4,677 approved opening balance + distinct first-party browser IDs registered after cutover.
- `today` = distinct non-bot browser IDs with an HTML request on the Cairo calendar date.
- `now` = registered browser IDs whose last HTML request was within five minutes.
- `pageviews` = successful HTML GET responses recorded by middleware, deduplicated by Cloudflare Ray ID where available.
- `bot_pageviews` = pageviews whose user-agent matches the documented heuristic. This is an operational heuristic, not definitive bot verification.

The opening balance is not added to legacy `visitors.total`, and Preview rows are not imported. Existing `visitor_daily` history is left untouched.

## Important limitations / release gates

- The counter measures HTML document requests, not every SPA route transition, asset request, or a verified human identity.
- User-agent bot classification can be spoofed and is not a substitute for a managed bot score.
- The D1 migration has not been applied to Production. It must first be tested against an isolated restored copy of the verified backup.
- The code and migration require automated tests and review, followed by a real isolated D1 restore rehearsal.
- No Production D1 write, merge to main, or deployment is authorized by this PR. Production release still requires fresh backup, isolated restore proof, passing tests, review of exact diff, and separate explicit approval.
