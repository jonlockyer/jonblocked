"use strict";

window.JonblockedCash = (() => {
  const key = "jonblocked.blackjack.cash";
  const channel = typeof BroadcastChannel === "function" ? new BroadcastChannel("jonblocked.cash") : null;
  const listeners = new Set();

  function newId() {
    return Array.from(crypto.getRandomValues(new Uint8Array(16)), byte => byte.toString(16).padStart(2, "0")).join("");
  }

  const database = new Promise((resolve, reject) => {
    const request = indexedDB.open("jonblocked-cash", 1);
    request.onupgradeneeded = () => {
      let legacy = 0;
      try { legacy = Number(localStorage.getItem(key)); } catch {}
      const balance = Number.isSafeInteger(legacy) && legacy >= 0 ? legacy : 0;
      const state = request.result.createObjectStore("state");
      state.put(balance, "balance");
      state.put(newId(), "device");
      request.result.createObjectStore("awards");
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });

  async function read(key) {
    const db = await database;
    return new Promise((resolve, reject) => {
      const request = db.transaction("state").objectStore("state").get(key);
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
  }

  let latest = 0;
  async function refresh() {
    try {
      latest = Math.max(latest, await read("balance"));
      listeners.forEach(listener => listener(latest));
    } catch {
      listeners.forEach(listener => listener(null));
    }
  }
  if (channel) channel.onmessage = refresh;
  addEventListener("pageshow", refresh);
  document.addEventListener("visibilitychange", () => { if (!document.hidden) refresh(); });

  async function award(id, amount) {
    if (!id || ![100, 150].includes(amount)) throw new Error("Invalid Cash award.");
    const db = await database;
    const added = await new Promise((resolve, reject) => {
      const transaction = db.transaction(["state", "awards"], "readwrite");
      const state = transaction.objectStore("state");
      const awards = transaction.objectStore("awards");
      let added = false;
      // Both the receipt and the balance commit in the same cross-tab transaction.
      const claim = awards.getKey(id);
      claim.onsuccess = () => {
        if (claim.result !== undefined) return;
        const balance = state.get("balance");
        balance.onsuccess = () => {
          awards.add(true, id);
          state.put(Math.min(Number.MAX_SAFE_INTEGER, balance.result + amount), "balance");
          added = true;
        };
      };
      transaction.oncomplete = () => resolve(added);
      transaction.onabort = () => reject(transaction.error);
    });
    if (added) channel?.postMessage("balance");
    await refresh();
    return added;
  }

  return {
    newId, award, device: () => read("device"),
    subscribe(listener) { listeners.add(listener); refresh(); }
  };
})();
