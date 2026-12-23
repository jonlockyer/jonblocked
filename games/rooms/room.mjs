import { version } from "./version.mjs";
import { games } from "./games.mjs";
const latest = "https://github.com/jonlockyer/jonblocked/raw/refs/heads/main/Jonblocked-Offline.html";
const lan = location.protocol === "http:" && new URLSearchParams(location.search).get("lan") === "1";
const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const randomCode = () => Array.from(crypto.getRandomValues(new Uint8Array(8)), (n) => alphabet[n % 32]).join("");
const mismatch = "Different versions. Both players must update and reopen the game.";
export function room(game, callbacks) {
  const dialog = document.createElement("dialog");
  dialog.className = "jb-room";
  dialog.innerHTML = `<div><header><small>${games[game]} · ${lan ? "LOCAL NETWORK" : "PRIVATE MATCH"}</small><button type="button" aria-label="Close room">×</button></header>
 <h2>Play a friend</h2><p role="status"></p>
 <section><button class="jr-main">Create room</button><div class="jr-code"><input autocapitalize="characters" aria-label="Room code" placeholder="Room code" maxlength="12" autocomplete="off" required><button>Join</button></div><aside></aside></section>
 <article hidden><strong></strong><button>Copy invite link</button><input hidden readonly aria-label="Invite link"></article>
 <footer hidden><button class="jr-main">Accept player</button><button>Decline</button></footer>
 <details><summary>Local network & updates</summary><p>On one computer, run the <a target="_blank" rel="noopener" href="https://github.com/jonlockyer/jonblocked/blob/main/ROOMS.md">local lobby</a>. Open its address on each device to see available rooms. Internet codes and local codes are separate.</p></details>
 <small>Build ${version} · <a target="_blank" rel="noopener" href="${latest}" data-latest-offline download>Update offline edition</a></small></div>`;
  if (window.frameElement?.hasAttribute("sandbox") && parent.document.querySelector("#offlineDownload")) {
    const update = dialog.querySelector("[data-latest-offline]");
    update.removeAttribute("data-latest-offline");
    update.onclick = (e) => {
      e.preventDefault();
      const parentLink = parent.document.querySelector("#offlineDownload");
      parentLink.click();
      update.textContent = parentLink.textContent;
      const observer = new MutationObserver(() => {
        update.textContent = parentLink.textContent;
        if (parentLink.ariaBusy !== "true") observer.disconnect();
      });
      observer.observe(parentLink, { childList: true, attributes: true });
    };
  }
  const leaveButton = document.createElement("button");
  leaveButton.className = "jr-leave";
  leaveButton.hidden = true;
  document.body.append(dialog, leaveButton);
  const get = (s) => dialog.querySelector(s);
  const input = get(".jr-code input"),
    status = get("[role=status]");
  let peer,
    wire,
    code,
    host,
    connected = false,
    phase,
    timeout,
    poll,
    generation = 0,
    seed,
    options;
  const alive = (gen) => generation === gen;
  function dispose() {
    ++generation;
    connected = false;
    clearTimeout(timeout);
    clearInterval(poll);
    wire?.close();
    peer?.destroy();
    wire = peer = null;
  }
  function leave() {
    dispose();
    const f = window.frameElement;
    if (f?.hasAttribute("srcdoc")) f.srcdoc = f.srcdoc;
    else {
      if (location.hash.startsWith("#room=")) history.replaceState(null, "", location.href.split("#")[0]);
      location.reload();
    }
  }
  function screen(next, text) {
    phase = next;
    status.textContent = text;
    get("section").hidden = next !== "menu";
    get("article").hidden = next !== "waiting";
    get("footer").hidden = next !== "approve";
    get("h2").textContent =
      next === "waiting"
        ? "Your room"
        : next === "approve"
          ? "Player ready"
          : next === "ended"
            ? "Match closed"
            : "Play a friend";
    get("header button").ariaLabel = next === "ended" ? "Return to lobby" : "Close room";
  }
  async function refresh(gen) {
    try {
      const list = await (await fetch("/rooms", { cache: "no-store" })).json();
      if (!alive(gen)) return;
      get("aside").replaceChildren(
        ...list
          .filter((r) => r.game === game)
          .map((r) => {
            const button = document.createElement("button");
            button.textContent = r.code + (r.version === version ? " · Join" : " · Update required");
            button.onclick = () =>
              r.version === version ? connect(false, r.code) : (status.textContent = mismatch);
            return button;
          }),
      );
    } catch {}
  }
  function menu(text) {
    dispose();
    screen(
      "menu",
      text ||
        (lan
          ? "Rooms are visible to everyone in this local lobby."
          : "Send a friend a private code or enter theirs. Internet required. Only connect with people you trust."),
    );
    if (lan) {
      refresh(generation);
      poll = setInterval(refresh, 2500, generation);
    }
  }
  function fail(text) {
    if (connected) {
      dispose();
      leaveButton.hidden = true;
      screen("ended", text);
      if (!dialog.open) dialog.showModal();
    } else menu(text);
  }
  function wait(ms = 18000) {
    clearTimeout(timeout);
    timeout = setTimeout(() => fail("Connection timed out. Check the code and network, then try again."), ms);
  }
  function open() {
    if (connected || dialog.open) return;
    menu();
    dialog.showModal();
  }
  function waiting() {
    clearTimeout(timeout);
    get("strong").textContent = code;
    get("article input").hidden = true;
    get("article button").textContent = "Copy invite link";
    screen(
      "waiting",
      lan
        ? "Listed in the local lobby. Waiting for a player…"
        : "Share this code with one friend. Keep this window open.",
    );
  }
  function send(msg) {
    if (!wire) return;
    if ((lan ? wire.readyState : wire.dataChannel?.readyState) !== (lan ? WebSocket.OPEN : "open")) {
      fail("Connection lost. Close to return to the lobby.");
      return;
    }
    if (lan) wire.send(JSON.stringify(msg));
    else wire.send(msg);
  }
  const hello = { game, version };
  function paired() {
    screen("pair", "Checking versions…");
    wait();
    if (!host) {
      send({ type: "join", ...hello });
      status.textContent = "Waiting for the host to accept…";
      wait(65000);
    }
  }
  function reject(reason) {
    send({ type: "error", reason });
    screen("reject", reason);
    const gen = generation;
    clearTimeout(timeout);
    timeout = setTimeout(() => {
      if (alive(gen)) menu(reason);
    }, 600);
  }
  function start() {
    clearTimeout(timeout);
    connected = true;
    phase = "play";
    dialog.close();
    leaveButton.textContent = (host ? "P1" : "P2") + " · Leave";
    leaveButton.hidden = false;
    document.documentElement.dataset.room = host ? "1" : "2";
    callbacks.start(seed, options);
  }
  function receive(m) {
    if (!m || typeof m !== "object") return;
    if (connected) {
      if (m.type === "play") callbacks.receive(m.data);
      return;
    }
    if (phase === "reject") return;
    if (phase === "relay" && m.relay === "ready" && host) {
      waiting();
      return;
    }
    if (lan && ["relay", "waiting"].includes(phase) && m.relay === "paired") {
      paired();
      return;
    }
    if (lan && m.relay === "mismatch") return fail(mismatch);
    if (m.type === "error") {
      fail(m.reason === mismatch ? mismatch : "The room was closed or the request was declined.");
      return;
    }
    if (phase !== "pair") return;
    if (m.game !== game) return reject("Open the same game as your friend.");
    if (m.version !== version) return reject(mismatch);
    if (host && m.type === "join") {
      screen("approve", "Let player 2 join " + code + "?");
      wait(60000);
    } else if (!host && m.type === "ready" && Number.isInteger(m.seed)) {
      seed = m.seed;
      options = m.options;
      send({ type: "go", ...hello });
      start();
    } else if (host && m.type === "go" && seed !== undefined) start();
  }
  get("footer .jr-main").onclick = () => {
    seed = crypto.getRandomValues(new Uint32Array(1))[0];
    options = callbacks.options?.();
    screen("pair", "Starting game…");
    wait();
    send({ type: "ready", ...hello, seed, options });
  };
  get("footer button:last-child").onclick = () => reject("Request declined.");
  async function connect(create, id) {
    dispose();
    host = create;
    code = id;
    seed = undefined;
    const gen = generation;
    const on =
      (fn) =>
      (...args) => {
        if (alive(gen)) fn(...args);
      };
    const closed = on(() => {
      if (phase !== "reject")
        fail(
          connected
            ? "Your friend disconnected. Close to return to the game lobby."
            : "Room unavailable. Check the code and try again.",
        );
    });
    screen("relay", "Connecting…");
    wait();
    try {
      if (lan) {
        wire = new WebSocket("ws://" + location.host + "/relay");
        wire.onopen = on(() => send({ host, code, ...hello }));
        wire.onmessage = on((e) => {
          try {
            receive(JSON.parse(e.data));
          } catch {
            closed();
          }
        });
        wire.onclose = closed;
        return;
      }
      const { Peer } = await import("./peer.mjs");
      if (!alive(gen)) return;
      const peerId = "jb-friends-" + code;
      peer = new Peer(host ? peerId : undefined);
      function bind(c) {
        if (wire) {
          c.close();
          return;
        }
        wire = c;
        wait();
        c.on("open", on(paired));
        c.on("data", on(receive));
        c.on("close", closed);
        c.on("error", closed);
      }
      peer.on(
        "disconnected",
        on(() => {
          if (!connected) closed();
        }),
      );
      peer.on(
        "connection",
        on((c) => (host ? bind(c) : c.close())),
      );
      peer.on(
        "error",
        on((e) => {
          if (!connected)
            fail(
              e.type === "peer-unavailable"
                ? "Room not found. Check the code."
                : "Cannot connect. Check your internet connection or use a local lobby.",
            );
        }),
      );
      peer.on(
        "open",
        on(() => (host ? waiting() : bind(peer.connect(peerId, { serialization: "json", reliable: true })))),
      );
    } catch {
      closed();
    }
  }
  get("section .jr-main").onclick = () => connect(true, randomCode());
  input.onkeydown = (e) => {
    if (e.key === "Enter") get(".jr-code button").click();
  };
  get(".jr-code button").onclick = (e) => {
    e.preventDefault();
    const id = input.value.toUpperCase().replace(/[\s-]/g, "");
    if (!/^[A-Z2-9]{8}$/.test(id)) {
      status.textContent = "Enter the eight characters from your friend.";
      return;
    }
    connect(false, id);
  };
  get("article button").onclick = async () => {
    const link =
      (lan ? location.origin : "https://jonblocked.com") +
      "/games/" +
      game +
      "/index.html" +
      (lan ? "?lan=1" : "") +
      "#room=" +
      code;
    try {
      await navigator.clipboard.writeText(link);
      get("article button").textContent = "Copied!";
    } catch {
      const field = get("article input");
      field.value = link;
      field.hidden = false;
      field.select();
    }
  };
  function close() {
    if (phase === "ended") return leave();
    dispose();
    dialog.close();
  }
  dialog.oncancel = (e) => {
    e.preventDefault();
    close();
  };
  get("header button").onclick = close;
  leaveButton.onclick = leave;
  window.addEventListener("jb-room", open);
  window.addEventListener("pagehide", dispose);
  window.addEventListener("pageshow", (event) => {
    if (event.persisted && (document.documentElement.dataset.room || dialog.open)) leave();
  });
  if (location.hash.startsWith("#room=")) {
    input.value = location.hash.slice(6, 14);
    setTimeout(open, 0);
  }
  return {
    open,
    leave,
    get host() {
      return host;
    },
    get connected() {
      // Keep solo saves and AI disabled while the disconnect notice is open.
      return connected || phase === "ended";
    },
    send(data) {
      if (connected) send({ type: "play", data });
    },
  };
}
