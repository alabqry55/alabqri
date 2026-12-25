# Visitor Counter Rebuild — Opening Balance 4677

## Decision and accounting boundary

- The platform's approved operational opening balance is **4,677**.
- This is a user-approved opening balance carried forward from the historical reconciliation decision. It is not represented as an independently verified count of human beings.
- Preserve this opening balance exactly once. Never import the 4,677 Preview session rows into Production as new events and never add 4,677 to the existing 3,502 value.
- The opening balance must be stored separately from post-cutover events so audits can distinguish the carried-forward balance from new observations.
- Existing historical `visitor_daily` rows remain historical observations. Do not rewrite, synthesize, or add them to the opening balance.

## Required API behavior

### GET /api/visitors

Read-only only:
- No CREATE/ALTER/DROP, INSERT, UPDATE, or DELETE.
- Return total = opening balance + accepted post-cutover unique-browser registrations.
- Return today's unique browser IDs, active browser sessions (last 5 minutes), and separately named visit metrics only when their definitions are implemented and tested.
- No cookie issuance or mutation on GET.

### POST /api/visitors

Dedicated heartbeat/registration endpoint:
- Validate same-origin request using Origin/Host (and Fetch Metadata where available); reject cross-origin writes.
- Use a first-party opaque browser identifier cookie; do not store IP addresses.
- Register a browser identifier once, and record at most one daily unique-browser event per identifier per Cairo calendar day.
- Repeated requests, retries, concurrent requests, and page refreshes must not inflate totals.
- Keep the session last_seen timestamp fresh for presence; presence refresh must not count as a new visitor.
- Use an atomic D1 batch/unique event ledger so session creation, cumulative increment, and daily increment cannot drift apart after partial failures.
- Set cookie only on POST; cookie lifetime and cleanup policy must not silently cause re-counting.

## Data model and invariants

Use an explicit counter state row with:
- `opening_total = 4677` (immutable after cutover except a separately approved correction),
- `new_unique_browsers = 0` at cutover,
- a cutover timestamp and documented source/decision.

Computed cumulative total:
`opening_total + new_unique_browsers`.

Use a unique event ledger for idempotency:
- one permanent `first_seen` event per browser ID,
- one `daily_unique` event per browser ID per Cairo date,
- active presence derived from `last_seen` and a five-minute window.

Do not equate browser IDs with people. Label metrics accurately in internal documentation and UI copy.

## Historical treatment

- Keep Production's existing `visitor_daily` rows unchanged.
- Do not merge Preview's 4,677 session rows into Production.
- Do not treat Production's `visitors.total = 3502` as an additional balance.
- Do not infer total page views from the 658 sum of daily unique-browser counts.
- Historical page views cannot be reconstructed from tables that did not record each page view.

## Required tests before any production change

1. GET performs zero D1 writes and sets no cookie.
2. First POST from a new browser increments cumulative total exactly once.
3. Repeated POSTs from the same browser do not increment cumulative total.
4. Concurrent first POSTs for one browser increment exactly once.
5. Same browser on a later Cairo date increments daily unique count once, not cumulative unique total.
6. Concurrent daily heartbeats increment daily count once.
7. Presence refresh updates last_seen without increasing visitor totals.
8. Midnight boundary uses Africa/Cairo consistently.
9. Invalid/missing Origin is rejected according to the selected deployment policy.
10. Failed/ retried requests cannot leave session/event/counter state inconsistent.
11. Cleanup cannot delete the permanent uniqueness ledger or cause old browsers to be counted again.
12. Migration is idempotent and preserves the 4,677 opening balance.
13. Regression tests cover existing API consumers and the homepage heartbeat.

## Release gate

This branch is for implementation and isolated tests only. No Production D1 writes, migration, import, merge to main, or deployment is authorized by this plan. Production release requires:
- fresh verified backup,
- isolated restore proof,
- passing security/regression tests,
- review of the exact migration and API diff,
- separate explicit user approval.
