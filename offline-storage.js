"use strict";

(() => {
  const prefix = "jonblocked.offline:";
  const fallback = new Map();
  let browser;
  try { browser = window.localStorage; } catch {}
  window.jonblockedOfflineStorage = {
    getItem(key) {
      if (fallback.has(key)) return fallback.get(key);
      try { return browser?.getItem(prefix + key) ?? null; } catch { return null; }
    },
    setItem(key, value) {
      value = String(value);
      try {
        if (browser) {
          browser.setItem(prefix + key, value);
          fallback.delete(key);
          return;
        }
      } catch {}
      fallback.set(key, value);
    },
    removeItem(key) {
      try {
        browser?.removeItem(prefix + key);
        fallback.delete(key);
      } catch { fallback.set(key, null); }
    },
    get temporary() {
      if (fallback.size || !browser) return true;
      try {
        browser.setItem(prefix + "storage-test", "1");
        browser.removeItem(prefix + "storage-test");
        return false;
      } catch { return true; }
    },
  };
  Object.defineProperty(window, "localStorage", {value: window.jonblockedOfflineStorage});
})();
