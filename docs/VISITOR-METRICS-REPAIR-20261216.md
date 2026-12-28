# Visitor counter repair — 2026-12-16

## Scope
This repair separates read-only metrics from presence writes:
- GET /api/visitors reads totals only.
- POST /api/visitors records the first-party browser ID and heartbeat.
- POST rejects missing or mismatched Origin.
- The POST database mutations run in one D1 batch (transaction).
- The first insert increments the cumulative browser-ID total once; daily
  unique browsers are reconciled from visitor_sessions.last_visit_date.
- The heartbeat uses POST and runs immediately on visible load, on visibility
  return, on pageshow, and once per minute while visible.

## Required schema prerequisite
Apply migrations/20261216_visitor_metrics_bootstrap.sql only to an isolated
Preview/Integration D1 after a fresh backup and restore rehearsal. It creates
the missing visitors table and initializes total from COUNT(*) of retained
visitor_sessions. This is only a lower bound on retained browser IDs, not a
verified all-time total or a count of people.

The legacy 2481 seed in schema.sql is intentionally NOT used because its
provenance has not been verified. Do not apply this migration to Production
until the Production DB binding and baseline have been independently audited.

## Important limits
- Existing visitor_sessions rows are retained.
- Daily values before this repair cannot be reconstructed reliably from the
  single last_visit_date field; the first successful POST reconciles the
  current Cairo date only.
- No page-view analytics are added.
- No IP address is collected.
- No migration is run by the request handler.

## Validation still required
Run npm run test:security, inspect the generated Preview deployment, then
apply the migration only to the isolated Integration DB after backup/restore.
Verify GET performs no writes; POST returns 200 and Set-Cookie; repeated POST
with the same cookie increments total once and refreshes last_seen; a new
cookie increments total once; daily count matches distinct session IDs for
the Cairo date; cross-origin POST returns 403.
