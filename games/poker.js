"use strict";

const byId = id => document.getElementById(id);
const api = new URL("../poker-api", location.href);
const sessionKey = "jonblocked.poker.session";
const preferencesKey = "jonblocked.poker.preferences";
const suitSymbols = {s: "♠", h: "♥", c: "♣", d: "♦"};
const suitNames = {s: "spades", h: "hearts", c: "clubs", d: "diamonds"};
const rankNames = {11: "Jack", 12: "Queen", 13: "King", 14: "Ace"};
const preferences = readStorage("localStorage", preferencesKey) ?? {};
const preferenceIds = ["motion", "effects", "sound", "contrast", "activity-visible", "scores-visible", "cash-visible"];
const seatNodes = new Map();
let session = readStorage("sessionStorage", sessionKey);
let room;
let lanLinks = [];
let clockOffset = 0;
let audioContext;
let pollTimer;
let busy = false;
let actionVersion = 0;
let disconnected = false;
const savedAwards = new Set();

JonblockedCash.subscribe(balance => {
  text(byId("cash"), balance === null ? "—" : balance.toLocaleString());
});

async function saveAwards(claims, owner) {
  for (const claim of claims) {
    if (savedAwards.has(claim)) continue;
    try {
      await JonblockedCash.award(claim, 100);
      if (session === owner) savedAwards.add(claim);
    } catch {
      // Keep the server receipt pending until browser storage is available.
      return;
    }
  }
}

function readStorage(storage, key) {
  try {
    const value = JSON.parse(window[storage].getItem(key));
    return value && typeof value === "object" ? value : null;
  } catch {
    return null;
  }
}

function writeStorage(storage, key, value) {
  try {
    if (value === null) window[storage].removeItem(key);
    else window[storage].setItem(key, JSON.stringify(value));
  } catch {}
}

function message(text = "") {
  byId("notice").textContent = text;
  byId("notice").hidden = !text;
}

function text(element, value) {
  if (element.textContent !== value) element.textContent = value;
}

function node(tag, className, label) {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (label) element.textContent = label;
  return element;
}

for (const id of preferenceIds) {
  const input = byId(id);
  input.checked = preferences[id] ?? input.checked;
  input.addEventListener("change", () => {
    preferences[id] = input.checked;
    writeStorage("localStorage", preferencesKey, preferences);
    if (id === "sound" && input.checked) {
      unlockAudio();
      playSound(false);
    }
    applyPreferences();
  });
}

function applyPreferences() {
  for (const id of ["motion", "effects", "contrast"]) {
    document.documentElement.toggleAttribute("data-" + id, byId(id).checked);
  }
  byId("cash-balance").hidden = !byId("cash-visible").checked;
  byId("score-panel").hidden = !byId("scores-visible").checked;
  byId("history-panel").hidden = !byId("activity-visible").checked;
  document.querySelector(".rail").hidden = byId("score-panel").hidden && byId("history-panel").hidden;
}
applyPreferences();

function unlockAudio() {
  if (!byId("sound").checked || !window.AudioContext) return;
  try {
    audioContext ??= new AudioContext();
    audioContext.resume().catch(() => {});
  } catch {}
}
document.addEventListener("pointerdown", unlockAudio);
document.addEventListener("keydown", unlockAudio);

function playSound(win) {
  if (!byId("sound").checked || audioContext?.state !== "running") return;
  const start = audioContext.currentTime;
  const notes = win ? [440, 554, 659] : [267];
  notes.forEach((frequency, index) => {
    const at = start + index * .082;
    const oscillator = audioContext.createOscillator();
    const volume = audioContext.createGain();
    oscillator.type = "sine";
    oscillator.frequency.setValueAtTime(frequency, at);
    volume.gain.setValueAtTime(.045, at);
    volume.gain.exponentialRampToValueAtTime(.001, at + .12);
    oscillator.connect(volume).connect(audioContext.destination);
    oscillator.start(at);
    oscillator.stop(at + .13);
  });
}

function cardKey(card) {
  return card ? card.rank + card.suit : "back";
}

function cardVisual(card) {
  const wrapper = node("div", "playing-card");
  wrapper.setAttribute("role", "img");
  wrapper.setAttribute("aria-label", card
    ? (rankNames[card.rank] || card.rank) + " of " + suitNames[card.suit]
    : "Face-down card");
  wrapper.classList.toggle("face-down", !card);
  wrapper.classList.toggle("red", card?.suit === "h" || card?.suit === "d");
  const core = node("div", "card-core");
  core.setAttribute("aria-hidden", "true");
  const back = node("div", "card-back");
  const logo = node("img");
  logo.src = "../logo.png";
  logo.alt = "";
  back.append(logo);
  core.append(back);
  if (card) {
    const rank = rankNames[card.rank]?.[0] || String(card.rank);
    const face = node("div", "card-face");
    const pip = suitSymbols[card.suit];
    face.append(node("span", "corner", rank), node("span", "pip", pip), node("span", "corner end", rank));
    core.append(face);
  }
  wrapper.append(core);
  return wrapper;
}

function syncCards(container, cards, count, winningCards) {
  for (let index = 0; index < count; index++) {
    const card = cards[index];
    const key = cardKey(card);
    const previous = container.children[index];
    let current = previous;
    if (previous?.dataset.card !== key) {
      current = cardVisual(card);
      current.dataset.card = key;
      current.style.setProperty("--delay", (index % 3) * 80 + "ms");
      current.classList.add(previous?.dataset.card === "back" ? "revealing" : "arriving");
      if (previous) previous.replaceWith(current);
      else container.append(current);
    }
    current.classList.toggle("highlight", winningCards.has(key));
  }
  while (container.children.length > count) container.lastElementChild.remove();
}

function renderSeats(next, winningCards) {
  const visibleSeats = new Set(next.players.map(player => player.seat));
  for (const [seat, entry] of seatNodes) {
    if (!visibleSeats.has(seat)) {
      entry.element.remove();
      seatNodes.delete(seat);
    }
  }

  const winners = new Set(next.result?.winners.map(winner => winner.seat));
  for (const player of next.players) {
    let entry = seatNodes.get(player.seat);
    if (!entry) {
      entry = {
        element: node("article", "seat"), name: node("h3", "seat-name"),
        status: node("p", "seat-status"), cards: node("div", "hole")
      };
      entry.element.append(entry.name, entry.status, entry.cards);
      byId("seats").append(entry.element);
      seatNodes.set(player.seat, entry);
    }

    const ownSeat = player.seat === next.you;
    const tags = [];
    if (player.seat === next.host) tags.push("Host");
    if (player.seat === next.dealer) tags.push("Dealer");
    if (!player.online) tags.push("Away");
    if (player.folded) tags.push("Folded");
    if (player.seat === next.turn) tags.push("Playing");
    if (winners.has(player.seat)) tags.push("Winner");
    text(entry.name, player.name + (ownSeat ? " (you)" : ""));
    text(entry.status, tags.join(" · "));
    entry.element.toggleAttribute("data-own-seat", ownSeat);
    entry.element.toggleAttribute("data-turn", player.seat === next.turn);
    entry.element.toggleAttribute("data-folded", player.folded);
    entry.element.toggleAttribute("data-win", winners.has(player.seat));
    syncCards(entry.cards, player.cards, player.cardCount, winningCards);
  }
}

function renderSidebars(next, previous) {
  if (!previous || JSON.stringify(next.players.map(p => [p.name, p.wins])) !==
    JSON.stringify(previous.players.map(p => [p.name, p.wins]))) {
    const ranked = [...next.players].sort((a, b) => b.wins - a.wins || a.seat - b.seat);
    byId("scores").replaceChildren(...ranked.map(player => {
      const item = node("li");
      item.append(node("span", "", player.name), node("b", "", String(player.wins)));
      return item;
    }));
  }
  if (!previous || next.history.join("\n") !== previous.history.join("\n")) {
    byId("activity").replaceChildren(...[...next.history].reverse().map(line => node("li", "", line)));
  }
}

function render(next) {
  const previous = room;
  room = next;
  void saveAwards(next.cashAwards, session);
  clockOffset = next.now - Date.now();
  byId("lobby").hidden = true;
  byId("game").hidden = false;
  text(byId("code"), next.code);
  text(byId("stage"), next.stage === "Result" ? "Hand complete" : next.stage);
  text(byId("hand-number"), next.round ? "Hand " + next.round : "");

  if (previous?.round !== next.round) {
    byId("board").replaceChildren();
    seatNodes.forEach(entry => entry.cards.replaceChildren());
  }
  const winningCards = new Set(next.result?.winningCards.map(cardKey));
  const board = byId("board");
  if (previous?.round !== next.round || previous.board.length !== next.board.length || Boolean(previous.result) !== Boolean(next.result)) {
    syncCards(board, next.board, next.board.length, winningCards);
    for (let index = next.board.length; index < 5; index++) {
      const slot = node("span", "slot");
      slot.setAttribute("aria-hidden", "true");
      board.append(slot);
    }
  }
  const winner = byId("winner");
  winner.hidden = !next.result;
  if (next.result) {
    const names = next.result.winners.map(player => player.name).join(" & ");
    text(winner, names + (next.result.winners.length === 1 ? " wins" : " tie") + " · " + next.result.label);
  }
  renderSeats(next, winningCards);
  renderSidebars(next, previous);
  refreshControls();
  updateClock();

  if (next.result && !previous?.result) playSound(true);
  else if (previous && (next.round !== previous.round || next.board.length > previous.board.length)) playSound(false);
}

function refreshControls() {
  if (!room) return;
  const onTurn = room.turn === room.you;
  const host = room.host === room.you;
  const ready = room.players.filter(player => player.online).length >= 2;
  const deal = byId("deal");
  deal.hidden = !host || room.turn !== null;
  deal.disabled = !ready || busy || disconnected;
  text(deal, room.round ? "Deal next hand" : "Deal hand");
  for (const action of ["check", "fold"]) {
    const button = byId(action);
    button.hidden = !onTurn;
    button.disabled = busy || disconnected;
  }
  const actor = room.players.find(player => player.seat === room.turn);
  let status = "Waiting for the host to deal.";
  if (!ready && room.turn === null) status = "Waiting for at least two connected players.";
  else if (onTurn) status = "Your turn. Check or fold.";
  else if (actor) status = actor.name + " is playing.";
  else if (host) status = "Ready to deal.";
  text(byId("turn-status"), status);
}

function updateClock() {
  const deadline = room?.deadline;
  byId("clock").hidden = !deadline;
  if (!deadline) {
    text(byId("clock-text"), "");
    return;
  }
  const seconds = Math.max(0, (deadline - Date.now() - clockOffset) / 1000);
  byId("clock-fill").style.width = Math.min(100, seconds / room.seconds * 100) + "%";
  text(byId("clock-text"), Math.ceil(seconds) + "s");
}
setInterval(updateClock, 150);

async function send(body) {
  const response = await fetch(api, {
    method: "POST", headers: {"Content-Type": "application/json"},
    body: JSON.stringify(body), signal: AbortSignal.timeout(4500)
  });
  const data = await response.json();
  if (!response.ok) {
    const error = new Error(data.error || "The server could not complete that action.");
    error.fromTable = response.status === 400;
    throw error;
  }
  return data;
}

function schedulePoll() {
  clearTimeout(pollTimer);
  if (session) pollTimer = setTimeout(poll, 800);
}

async function poll() {
  if (busy || !session) return schedulePoll();
  const current = session;
  const version = actionVersion;
  try {
    const acknowledged = [...savedAwards].slice(0, 32);
    const data = await send({...current, action: "state", savedAwards: acknowledged});
    if (session !== current || version !== actionVersion) return;
    acknowledged.forEach(claim => savedAwards.delete(claim));
    if (disconnected) message();
    disconnected = false;
    render(data.room);
  } catch (error) {
    if (session !== current || version !== actionVersion) return;
    if (error.fromTable) {
      exitRoom();
      message(error.message);
    } else {
      disconnected = true;
      refreshControls();
      message("Connection interrupted. Trying the LAN server again…");
    }
  } finally {
    schedulePoll();
  }
}

async function connect() {
  byId("connecting").hidden = false;
  byId("setup").hidden = true;
  byId("room-form").hidden = true;
  try {
    const response = await fetch(api, {signal: AbortSignal.timeout(3500)});
    if (!response.ok) throw new Error();
    const server = await response.json();
    if (server.game !== "jonblocked-poker") throw new Error();
    lanLinks = server.links;
    byId("room-form").hidden = false;
    if (session) await poll();
  } catch {
    byId("setup").hidden = false;
  } finally {
    byId("connecting").hidden = true;
  }
}

function exitRoom() {
  if (room) byId("room-code").value = room.code;
  session = null;
  room = null;
  disconnected = false;
  writeStorage("sessionStorage", sessionKey, null);
  clearTimeout(pollTimer);
  savedAwards.clear();
  seatNodes.clear();
  byId("seats").replaceChildren();
  byId("game").hidden = true;
  byId("lobby").hidden = false;
}

byId("room-code").value = new URL(location.href).searchParams.get("room")?.slice(0, 6) ?? "";
byId("room-form").addEventListener("submit", async event => {
  event.preventDefault();
  if (busy) return;
  const action = event.submitter?.value ?? "join";
  const name = byId("player-name").value.trim();
  const code = byId("room-code").value.trim();
  if (action === "join" && code.length !== 6) return message("Enter the six-character room code.");
  const buttons = [...event.currentTarget.querySelectorAll("button")];
  buttons.forEach(button => { button.disabled = true; });
  busy = true;

  try {
    const data = await send({
      action, name, code, device: await JonblockedCash.device(), seats: byId("seat-count").value, seconds: byId("turn-time").value
    });
    session = {code: data.room.code, token: data.token};
    writeStorage("sessionStorage", sessionKey, session);
    message();
    render(data.room);
    byId("room-title").setAttribute("tabindex", "-1");
    byId("room-title").focus({preventScroll: true});
    if (action === "create") openInvite();
  } catch (error) {
    message(error.fromTable ? error.message : "Could not reach the LAN server. Try again.");
  } finally {
    busy = false;
    refreshControls();
    buttons.forEach(button => { button.disabled = false; });
    schedulePoll();
  }
});

async function tableAction(action) {
  if (busy || !session) return;
  busy = true;
  actionVersion++;
  refreshControls();
  try {
    const data = await send({...session, action, round: room.round, turnId: room.turnId});
    message();
    if (action === "leave") {
      exitRoom();
      byId("room-code").focus();
    } else {
      render(data.room);
    }
  } catch (error) {
    message(error.fromTable ? error.message : "The server did not respond. Try again.");
  } finally {
    busy = false;
    refreshControls();
    schedulePoll();
  }
}

for (const action of ["deal", "check", "fold", "leave"]) {
  byId(action).addEventListener("click", () => tableAction(action));
}

byId("settings-button").addEventListener("click", () => byId("settings").showModal());
byId("retry-server").addEventListener("click", connect);
byId("fullscreen").addEventListener("click", async () => {
  try {
    if (document.fullscreenElement) await document.exitFullscreen();
    else await document.documentElement.requestFullscreen();
  } catch {
    message("This browser can’t switch this view to fullscreen. You can keep playing here.");
  }
});
document.addEventListener("fullscreenchange", () => {
  text(byId("fullscreen"), document.fullscreenElement ? "Exit fullscreen" : "⛶ Fullscreen");
});

function updateInvite() {
  const address = byId("invite-address").value;
  const link = new URL("/games/poker.html", address || location.origin);
  link.searchParams.set("room", room.code);
  byId("invite-url").value = link.href;
  text(byId("copy-status"), "");
}

function openInvite() {
  const addresses = /^localhost$|^127\./.test(location.hostname) ? lanLinks : [location.origin];
  const select = byId("invite-address");
  select.replaceChildren(...addresses.map(address => {
    const option = node("option", "", address);
    option.value = address;
    return option;
  }));
  select.hidden = addresses.length <= 1;
  updateInvite();
  if (!addresses.length) text(byId("copy-status"), "No Wi-Fi address detected. Check the host computer’s network connection.");
  byId("invite-panel").showModal();
}
byId("invite").addEventListener("click", openInvite);
byId("invite-address").addEventListener("change", updateInvite);
byId("copy-invite").addEventListener("click", async () => {
  const input = byId("invite-url");
  try {
    await navigator.clipboard.writeText(input.value);
    text(byId("copy-status"), "Link copied.");
  } catch {
    input.focus();
    input.select();
    text(byId("copy-status"), "Link selected. Use your browser’s Copy command.");
  }
});

connect();
