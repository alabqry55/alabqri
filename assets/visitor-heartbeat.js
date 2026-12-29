/**
 * Refresh live presence without creating a visit.
 * Pageviews are counted only by the HTML request middleware.
 */
(() => {
  "use strict";

  const endpoint = "/api/visitors/heartbeat";
  let inFlight = false;

  async function refreshPresence() {
    if (inFlight || document.visibilityState !== "visible") return;
    inFlight = true;
    try {
      await fetch(endpoint, {
        method: "POST",
        credentials: "same-origin",
        cache: "no-store",
        headers: { "Content-Type": "application/json" },
        body: "{}"
      });
    } catch (_) {
      // The next heartbeat retries; the page remains available.
    } finally {
      inFlight = false;
    }
  }

  window.setInterval(refreshPresence, 60_000);
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible") refreshPresence();
  });
})();
