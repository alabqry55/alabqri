/**
 * ALABQRI visitor presence heartbeat.
 * POST records presence; GET remains read-only.
 */
(() => {
  "use strict";
  const endpoint = "/api/visitors";
  let requestInProgress = false;

  async function refreshPresence() {
    if (requestInProgress || document.visibilityState !== "visible") return;
    requestInProgress = true;
    try {
      await fetch(endpoint, {
        method: "POST",
        credentials: "same-origin",
        cache: "no-store",
        headers: { Accept: "application/json" }
      });
    } catch (_) {
      // A temporary network failure is harmless; the next heartbeat retries.
    } finally {
      requestInProgress = false;
    }
  }

  window.setInterval(refreshPresence, 60_000);
  refreshPresence();
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible") refreshPresence();
  });
  window.addEventListener("pageshow", refreshPresence);
})();
