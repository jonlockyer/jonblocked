"use strict";

(() => {
  const $ = id => document.getElementById(id);
  const keys = [
    "jonblocked.preferences.v1",
    "jonblocked.neon-drop.v1",
    "jonblocked.jb-slope.v1",
    "jonblocked.color-connect.v1",
    "jonblocked.fruit-merge.v1",
    "jonblocked.jb-pool.v1",
    "jonblocked.jon-royale.v1",
    "jonblocked.sound-memory.v1",
    "jonblocked.dj-booth.v1",
    "jonblocked.water-sort.v1",
    "jonblocked.jb-football.v1",
    "jonblocked.count-control.v1",
    "jonblocked.prism-blocks.v1",
    "jonblocked.chess.v1",
    "jonblocked.chess-rating.v1",
    "jonblocked.classics.v1",
    "jonblocked.checkers.v1",
    "jonblocked.mechanic.v1",
    "jonblocked.rooftop-radio.v1",
    "jon-clicker-v1",
    "aquarium-shift",
    "jonblocked.blackjack.settings",
  ];
  const format = "jonblocked-backup";
  const maxSize = 512 * 1024;
  const status = $("backupStatus");
  const log = text => { status.textContent = text; };
  let pending;

  function validValue(value, depth = 0) {
    if (depth > 24) return false;
    if (typeof value === "string") return !/[<>&"'\x00-\x1f]/.test(value);
    if (typeof value === "number") return Number.isFinite(value);
    if (!value || typeof value === "boolean") return true;
    return Object.entries(value).every(([key, item]) =>
      !["__proto__", "constructor", "prototype"].includes(key) &&
      !/[<>&"'\x00-\x1f]/.test(key) && validValue(item, depth + 1));
  }

  $("exportSaves").onclick = () => {
    try {
      const data = Object.create(null);
      for (const key of keys) {
        const value = localStorage.getItem(key);
        if (value !== null) data[key] = JSON.parse(value);
      }
      const file = new Blob([JSON.stringify({format, version:1, data}, null, 2)], {type:"application/json"});
      const url = URL.createObjectURL(file);
      const link = document.createElement("a");
      link.href = url;
      link.download = "jonblocked-saves.json";
      document.body.append(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(url), 30_000);
      log("Backup downloaded.");
    } catch { log("Couldn’t read the saves in this browser."); }
  };

  $("importSaves").onclick = () => $("backupFile").click();
  $("backupFile").onchange = async event => {
    const file = event.target.files[0];
    event.target.value = "";
    pending = null;
    $("applyBackup").hidden = true;
    if (!file) return;
    try {
      if (file.size > maxSize) throw new Error("Large file");
      const {format: type, version, data} = JSON.parse(await file.text());
      if (type !== format || version !== 1 || !data || Array.isArray(data) || typeof data !== "object") {
        throw new Error("Invalid backup");
      }
      const entries = keys.filter(key => Object.hasOwn(data,key)).map(key => {
        const value = data[key];
        const validRoot = key === "aquarium-shift" ? Number.isInteger(value) && value >= 0 :
          value && typeof value === "object" && !Array.isArray(value);
        if (!validRoot || !validValue(value)) throw new Error("Invalid save");
        return [key, JSON.stringify(value)];
      });
      if (!entries.length) { log("This backup has no saved settings or progress."); return; }
      pending = entries;
      $("applyBackup").hidden = false;
      log("Apply this backup to replace the matching saves in this browser.");
    } catch { log("Choose a valid Jonblocked backup file."); }
  };

  $("applyBackup").onclick = () => {
    if (!pending) return;
    const originals = new Map();
    try {
      for (const [key, value] of pending) {
        originals.set(key, localStorage.getItem(key));
        localStorage.setItem(key, value);
      }
    } catch {
      for (const [key, original] of originals) {
        try {
          if (original === null) localStorage.removeItem(key);
          else localStorage.setItem(key, original);
        } catch {}
      }
      log("Couldn’t import the backup into browser storage.");
      return;
    }
    pending = null;
    $("applyBackup").hidden = true;
    if (window.jonblockedOfflineStorage?.temporary) {
      window.applyJonblockedPreferences();
      log("Backup loaded for this visit. Export a copy before closing this file.");
    } else location.reload();
  };
})();
