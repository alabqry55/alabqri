import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import vm from "node:vm";

const source = await readFile(
  new URL("../../assets/visitor-heartbeat.js", import.meta.url),
  "utf8"
);

function createBrowserHarness(initialVisibility = "visible") {
  const calls = [];
  const listeners = new Map();
  let intervalCallback = null;
  let resolveFetch;
  const fetchPromise = new Promise((resolve) => { resolveFetch = resolve; });

  const document = {
    visibilityState: initialVisibility,
    addEventListener(name, callback) {
      listeners.set(`document:${name}`, callback);
    }
  };
  const window = {
    setInterval(callback, delay) {
      intervalCallback = callback;
      assert.equal(delay, 60_000);
      return 1;
    },
    addEventListener(name, callback) {
      listeners.set(`window:${name}`, callback);
    }
  };
  const context = {
    document,
    window,
    fetch(url, options) {
      calls.push({ url, options });
      return fetchPromise;
    }
  };

  vm.runInNewContext(source, context, { filename: "visitor-heartbeat.js" });
  return {
    calls,
    document,
    listeners,
    tick: () => intervalCallback?.(),
    releaseFetch: () => resolveFetch({ ok: true })
  };
}

test("records initial presence immediately on a visible homepage", async () => {
  const browser = createBrowserHarness("visible");
  assert.equal(browser.calls.length, 1);
  assert.equal(browser.calls[0].url, "/api/visitors");
  assert.equal(browser.calls[0].options.method, "GET");
  assert.equal(browser.calls[0].options.credentials, "same-origin");
  assert.equal(browser.calls[0].options.cache, "no-store");
  browser.releaseFetch();
});

test("does not heartbeat while the document is hidden", () => {
  const browser = createBrowserHarness("hidden");
  assert.equal(browser.calls.length, 0);
  browser.tick();
  assert.equal(browser.calls.length, 0);
});

test("refreshes presence when the page becomes visible again", () => {
  const browser = createBrowserHarness("hidden");
  browser.document.visibilityState = "visible";
  browser.listeners.get("document:visibilitychange")();
  assert.equal(browser.calls.length, 1);
});

test("refreshes presence on pageshow for back-forward cache restores", () => {
  const browser = createBrowserHarness("hidden");
  browser.document.visibilityState = "visible";
  browser.listeners.get("window:pageshow")();
  assert.equal(browser.calls.length, 1);
});

test("does not overlap requests while a heartbeat is in flight", () => {
  const browser = createBrowserHarness("visible");
  browser.tick();
  assert.equal(browser.calls.length, 1);
  browser.releaseFetch();
});
