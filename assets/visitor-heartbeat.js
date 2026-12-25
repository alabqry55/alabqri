/**
 * Legacy heartbeat intentionally disabled.
 * HTML requests are now counted by functions/_middleware.js; this script must
 * not generate synthetic visits or mutate counters through GET requests.
 */
(() => {
  "use strict";
  // Kept as a no-op for cached HTML references during rollout.
})();
