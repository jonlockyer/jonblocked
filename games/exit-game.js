"use strict";

function returnToGames() {
  if (window.parent !== window) {
    if (location.href === "about:srcdoc" && typeof window.parent.jonblockedOfflineExit === "function") {
      window.parent.jonblockedOfflineExit(window);
      return;
    }
    window.parent.postMessage("jonblocked:return-to-library", location.origin);
  } else {
    location.assign(new URL("../#library", location.href));
  }
}
