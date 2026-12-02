"use strict";

function returnToGames() {
  if (window.parent !== window) {
    window.parent.postMessage("jonblocked:return-to-library", location.origin);
  } else {
    location.assign(new URL("../#library", location.href));
  }
}
