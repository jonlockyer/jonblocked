import {room} from "../rooms/room.mjs";
let net;
import {
  applyMove, darkSquare, legalMoves, matchStart, nextPosition, outcome, position,
  samePath, sideOf, squareIndex, squareName, squareNumber,
} from "./rules.mjs";
import {chooseMove} from "./opponent.mjs";

const $ = id => document.getElementById(id);
const board = $("board");
const modes = [...document.querySelectorAll("[data-mode]")];
const reduced = matchMedia("(prefers-reduced-motion: reduce)");
const saveKey = "jonblocked.checkers.v1";
const prefsKey = "jonblocked.preferences.v1";
const palettes = ["site", "classic", "burgundy", "ocean", "forest", "amethyst", "christmas"];
const sideName = side => side === 1 ? "Onyx" : "Ivory";
const lessons = [
  ["Step · Take the center", {c3:1, f6:-1}, "An uncrowned checker moves one dark square diagonally forward. Move toward the center.",
    "Select c3, then d4.", "c3 d4", "From d4, you have two forward directions on your next turn."],
  ["Jump · Captures are required", {c3:1, g3:1, d4:-1, h6:-1}, "A checker can jump an adjacent opponent if the landing square is empty. When any jump is available, you have to take a jump.",
    "Jump from c3 over d4 to e5.", "c3 e5", "The checker on d4 is removed. The checker on g3 had to wait."],
  ["Chain · Keep jumping", {c3:1, d4:-1, f6:-1, b8:-1}, "After your first jump, the same checker must take any further jump it has.",
    "Start at c3, land on e5, then jump again to g7.", "c3 e5 g7", "Both captures count as one turn."],
  ["Crown · Reach the far edge", {c7:1, g7:-1}, "Reach the opposite edge to crown a checker. Aim for d8.",
    "Move c7 to d8.", "c7 d8", "Your crowned king can move and jump in either direction starting next turn."],
  ["King · Step backward", {d4:2, b8:-1}, "Your crowned checker can retreat. Step one square diagonally backward to c3.",
    "Select your king on d4, then c3.", "d4 c3", "An uncrowned Onyx checker could only move toward higher ranks."],
  ["Choose · Look past the first jump", {c3:1, b4:-1, d4:-1, f6:-1}, "Either jump is legal. Find the route that takes two checkers.",
    "Start c3 to e5 instead of jumping to a5. Then continue to g7.", "c3 e5 g7", "You can choose any legal capture route. Looking ahead found the stronger one."],
  ["Finish · Take the last checker", {e5:2, d4:-1}, "Your king can jump backward to take the last Ivory checker.",
    "Jump from e5 over d4 to c3.", "e5 c3", "You win when the opponent has no checker that can move."],
].map(([name, pieces, intro, hint, route, done]) => ({
  name, pieces, intro, hint, path: route.split(" ").map(squareIndex), done,
}));

function read(key) {
  try { return JSON.parse(localStorage.getItem(key)); } catch { return null; }
}
const saved = read(saveKey);
let player = saved?.player === -1 ? -1 : 1;
let level = [0, 1, 2].includes(saved?.level) ? saved.level : 1;
let lessonIndex = Number.isInteger(saved?.lesson) && lessons[saved.lesson] ? saved.lesson : 0;
let mode = "compete";
let flipped = player === -1;
let focus = squareIndex("c3");
let selected = null, prefix = null, preview = null, travel = [];
let solved = false, hinted = false;
let learning = matchStart(position(lessons[lessonIndex].pieces));
let positions = [matchStart()], turns = [];
let thinking = false, job = 0, timer, worker, timeout;
let layout = null;
let boardButtons = new Map();
let lastRenderedTurns = null;

if (Array.isArray(saved?.turns) && saved.turns.length <= 3000) {
  for (const path of saved.turns) {
    const current = positions.at(-1);
    const moves = legalMoves(current.board, current.side);
    if (outcome(positions, moves)) break;
    const move = moves.find(candidate => samePath(candidate.path, path));
    if (!move) break;
    turns.push(move);
    positions.push(nextPosition(current, move));
  }
}

$("side").value = String(player);
$("level").value = String(level);
$("palette").value = palettes.includes(saved?.palette) ? saved.palette : "site";
$("lesson").replaceChildren(...lessons.map((lesson, index) => new Option(lesson.name, String(index))));
if (window.self === window.top) $("siteHome").hidden = false;

function save() {
  if(net?.connected)return;
  try {
    localStorage.setItem(saveKey, JSON.stringify({
      player, level, lesson: lessonIndex, palette: $("palette").value, turns: turns.map(move => move.path),
    }));
  } catch {}
}
function appearance() {
  const prefs = read(prefsKey);
  const palette = $("palette").value === "site" ? prefs?.theme : $("palette").value;
  const root = document.documentElement;
  root.dataset.board = palettes.includes(palette) ? palette : "burgundy";
  root.dataset.motion = prefs?.reduceMotion ? "reduced" : "system";
  $("chrome").content = getComputedStyle(root).getPropertyValue("--page").trim();
}
function motionOK() {
  return !reduced.matches && document.documentElement.dataset.motion !== "reduced";
}
function current() { return mode === "learn" ? learning : positions.at(-1); }
function playable() {
  if (mode === "learn") return !solved;
  return mode === "compete" && !thinking && current().side === player &&
    !outcome(positions, legalMoves(current().board, player));
}
function resetSelection() {
  selected = null;
  prefix = null;
  preview = null;
  travel = [];
}
function token(value) {
  const piece = document.createElement("span");
  piece.className = "disc " + (value > 0 ? "onyx" : "ivory") + (Math.abs(value) === 2 ? " king" : "");
  piece.setAttribute("aria-hidden", "true");
  if (Math.abs(value) === 2) piece.textContent = "♛";
  return piece;
}
function createBoard() {
  const buttons = [];
  boardButtons = new Map();
  for (let visual = 0; visual < 64; visual++) {
    const index = flipped ? 63 - visual : visual;
    const square = squareName(index);
    const button = document.createElement("button");
    button.type = "button";
    button.className = "square" + (darkSquare(index) ? " dark" : "");
    button.dataset.square = square;
    button.dataset.index = index;
    button.tabIndex = index === focus ? 0 : -1;
    button.onclick = () => pick(index);
    for (const [show, name, value] of [[visual % 8 === 0, "rank", square[1]], [visual >= 56, "file", square[0]]]) {
      if (!show) continue;
      const coord = document.createElement("span");
      coord.className = "coord " + name;
      coord.setAttribute("aria-hidden", "true");
      coord.textContent = value;
      button.append(coord);
    }
    buttons.push(button);
    boardButtons.set(index, button);
  }
  board.replaceChildren(...buttons);
}
function aim(index, moveFocus = true) {
  const before = boardButtons.get(focus);
  if (before) before.tabIndex = -1;
  focus = index;
  const button = boardButtons.get(index);
  button.tabIndex = 0;
  if (moveFocus) button.focus({preventScroll: true});
}
function announce(text) {
  if ($("status").textContent !== text) $("status").textContent = text;
}
function record(move) {
  return move.path.map(squareNumber).join(move.captured.length ? "x" : "-");
}
function showHistory() {
  const signature = turns.map(record).join(" ");
  if (signature === lastRenderedTurns) return;
  lastRenderedTurns = signature;
  const chart = $("moves");
  if (!turns.length) {
    const placeholder = document.createElement("p");
    placeholder.textContent = "Moves appear here once the match begins.";
    chart.replaceChildren(placeholder);
    return;
  }
  const rows = [];
  for (let index = 0; index < turns.length; index += 2) {
    const row = document.createElement("div");
    row.className = "move-row";
    for (const value of [index / 2 + 1 + ".", record(turns[index]), turns[index + 1] ? record(turns[index + 1]) : ""]) {
      const cell = document.createElement("span");
      cell.textContent = value;
      row.append(cell);
    }
    rows.push(row);
  }
  chart.replaceChildren(...rows);
  chart.scrollTop = chart.scrollHeight;
}
function render() {
  if (mode === "online") return;
  if (layout !== flipped) {
    createBoard();
    layout = flipped;
  }
  const snapshot = current();
  const values = preview ?? snapshot.board;
  const legal = legalMoves(snapshot.board, snapshot.side);
  const result = mode === "compete" ? outcome(positions, legal) : null;
  const candidates = prefix ? legal.filter(move => prefix.every((square, index) => move.path[index] === square)) :
    legal.filter(move => move.path[0] === selected);
  const targets = new Map(candidates.map(move => [move.path[prefix?.length ?? 1], move.captured.length > 0]));
  const expected = lessons[lessonIndex].path;
  const hint = mode === "learn" && hinted && !solved ? (prefix ? expected.slice(prefix.length - 1, prefix.length + 1) : expected.slice(0, 2)) : [];
  const last = travel.length ? travel : mode === "compete" ? turns.at(-1)?.path ?? [] : solved ? expected : [];
  for (const [index, button] of boardButtons) {
    const value = values[index];
    if (button.dataset.value !== String(value)) {
      button.querySelector(".disc")?.remove();
      if (value) button.append(token(value));
      button.dataset.value = value;
    }
    const origin = selected === index;
    button.classList.toggle("last", last.includes(index));
    button.classList.toggle("selected", origin);
    button.classList.toggle("target", targets.get(index) === false);
    button.classList.toggle("capture", targets.get(index) === true);
    button.classList.toggle("hint", hint.includes(index));
    const label = squareName(index) + (value ? ", " + sideName(sideOf(value)) + (Math.abs(value) === 2 ? " king" : " checker") :
      darkSquare(index) ? ", empty" : ", light square");
    button.setAttribute("aria-label", label + (targets.has(index) ? targets.get(index) ? ", jump here" : ", legal move" : ""));
    button.setAttribute("aria-pressed", String(origin));
  }
  const bottom = flipped ? -1 : 1;
  for (const [where, side] of [["top", -bottom], ["bottom", bottom]]) {
    $(where + "Name").textContent = mode === "learn" ? side === 1 ? "You" : "Practice position" : side === player ? "You" : (net?.connected?"Friend":"JonAI");
    $(where + "Side").textContent = sideName(side);
    const avatar = $(where + "Avatar");
    if (avatar.dataset.side !== String(side)) {
      avatar.dataset.side = side;
      avatar.replaceChildren(token(side));
    }
    const remaining = values.filter(value => sideOf(value) === side).length;
    $(where + "Captured").textContent = remaining + (remaining === 1 ? " piece" : " pieces");
  }
  document.querySelector(".state").toggleAttribute("data-thinking", mode === "compete" && thinking);
  if (mode === "learn") {
    announce(solved ? "Lesson complete" : prefix ? "Keep jumping with this checker" : "Your move · Onyx");
    $("hint").disabled = solved;
    $("nextLesson").disabled = !solved || lessonIndex === lessons.length - 1;
    return;
  }
  if (thinking) announce("JonAI is thinking…");
  else if (result?.winner) {
    const name = result.winner === player ? "You win" : (net?.connected?"Friend wins":"JonAI wins");
    announce(name + (snapshot.board.some(value => sideOf(value) === snapshot.side) ? " · No legal moves" : " · All pieces captured"));
  } else if (result) announce(result.reason === "repetition" ? "Draw · Threefold repetition" : "Draw · 40 moves without progress");
  else if (prefix) announce("Keep jumping with this checker");
  else announce((snapshot.side === player ? "Your move" : (net?.connected?"Friend’s move":"JonAI’s move")) + " · " +
    (legal[0]?.captured.length ? "Capture required" : sideName(snapshot.side)));
  showHistory();
  $("undo").textContent = prefix ? "Undo jump" : "Undo turn";
  $("undo").disabled = !prefix && !turns.some((_, index) => positions[index].side === player);
  $("copy").disabled = !turns.length;
}
function animateHop(from, to, captured, capturedValue, crown = false) {
  if (!motionOK()) return;
  const source = boardButtons.get(from);
  const target = boardButtons.get(to);
  const piece = target.querySelector(".disc");
  if (!piece?.animate) return;
  const a = source.getBoundingClientRect(), b = target.getBoundingClientRect();
  target.classList.add("in-motion");
  const keyframes = [{transform: "translate(" + (a.x - b.x) + "px," + (a.y - b.y) + "px)"}];
  if (captured !== undefined) {
    keyframes.push({transform: "translate(" + (a.x - b.x) * .35 + "px," + (a.y - b.y) * .35 + "px) scale(1.13)", offset: .65});
  }
  keyframes.push({transform: "translate(0,0)"});
  const animation = piece.animate(keyframes, {duration: 175, easing: "cubic-bezier(.22,.75,.24,1)"});
  animation.onfinish = animation.oncancel = () => target.classList.remove("in-motion");
  if (capturedValue) {
    const ghost = token(capturedValue);
    ghost.classList.add("captured-ghost");
    boardButtons.get(captured).append(ghost);
    const fade = ghost.animate([{opacity:1,scale:1},{opacity:0,scale:.28}], {delay:70,duration:160,fill:"both"});
    fade.onfinish = fade.oncancel = () => ghost.remove();
  }
  if (crown) piece.animate([{filter:"brightness(1.65)"},{filter:"brightness(1)"}], {delay:90,duration:300});
}
function playHuman(move, index) {
  const snapshot = current();
  const hops = prefix?.length ?? 1;
  const from = move.path[hops - 1], captured = move.captured[hops - 1];
  const capturedValue = preview?.[captured] ?? snapshot.board[captured];
  const complete = hops === move.path.length - 1;
  if (mode === "learn" && complete && !samePath(move.path, lessons[lessonIndex].path)) {
    resetSelection();
    $("lessonFeedback").textContent = "That move is legal. Try the lesson goal or reveal the hint.";
    render();
    return;
  }
  if (!complete) {
    prefix = move.path.slice(0, hops + 1);
    travel = prefix;
    selected = index;
    preview = applyMove(snapshot.board, move, hops);
  } else {
    resetSelection();
    hinted = false;
    if (mode === "learn") {
      learning = nextPosition(snapshot, move);
      solved = true;
      $("lessonFeedback").textContent = lessons[lessonIndex].done;
    } else {
      if(net?.connected)net.send(move.path);
      turns = [...turns, move];
      positions.push(nextPosition(snapshot, move));
      save();
    }
  }
  render();
  animateHop(from, index, captured, capturedValue, complete && move.crown);
  if (complete && mode === "compete") scheduleOpponent();
}
function pick(index) {
  aim(index);
  if (!playable()) return;
  const snapshot = current();
  const moves = legalMoves(snapshot.board, snapshot.side);
  const candidate = moves.find(move => prefix
    ? prefix.every((square, step) => move.path[step] === square) && move.path[prefix.length] === index
    : move.path[0] === selected && move.path[1] === index);
  if (candidate) {
    playHuman(candidate, index);
    return;
  }
  if (prefix) return;
  if (moves.some(move => move.path[0] === index)) selected = selected === index ? null : index;
  else {
    selected = null;
    if (sideOf(snapshot.board[index]) === snapshot.side && mode === "learn") {
      $("lessonFeedback").textContent = "This checker cannot move here. Try a highlighted jump or use the hint.";
    }
  }
  render();
}
board.addEventListener("keydown", event => {
  const steps = {ArrowLeft: -1, ArrowRight: 1, ArrowUp: -8, ArrowDown: 8};
  const offset = steps[event.key], index = [...board.children].indexOf(event.target);
  if (!offset || index < 0) return;
  event.preventDefault();
  const destination = index + offset;
  if (destination < 0 || destination > 63 ||
      (Math.abs(offset) === 1 && Math.floor(index / 8) !== Math.floor(destination / 8))) return;
  aim(Number(board.children[destination].dataset.index));
});

function cancelOpponent() {
  job++;
  clearTimeout(timer);
  clearTimeout(timeout);
  worker?.terminate();
  worker = null;
  thinking = false;
}
function scheduleOpponent(remote) {
  if(net?.connected&&!remote)return;
  const snapshot = current();
  if (mode !== "compete" || thinking || snapshot.side === player) return;
  const legal = legalMoves(snapshot.board, snapshot.side);
  if (outcome(positions, legal)) return;
  thinking = true;
  const request = ++job;
  render();
  const reply = path => {
    if (request !== job || !thinking || positions.at(-1) !== snapshot) return;
    clearTimeout(timeout);
    worker?.terminate();
    worker = null;
    const move = legal.find(candidate => samePath(candidate.path, path)) ??
      chooseMove(snapshot.board, snapshot.side, Math.min(level, 1)) ?? legal[0];
    const finish = () => {
      resetSelection();
      thinking = false;
      turns = [...turns, move];
      positions.push(nextPosition(snapshot, move));
      save();
      render();
    };
    const hop = step => {
      if (request !== job) return;
      const captured = move.captured[step - 1];
      const capturedValue = (preview ?? snapshot.board)[captured];
      if (step === move.path.length - 1) finish();
      else {
        preview = applyMove(snapshot.board, move, step);
        travel = move.path.slice(0, step + 1);
        render();
        timer = setTimeout(() => hop(step + 1), 220);
      }
      animateHop(move.path[step - 1], move.path[step], captured, capturedValue, step === move.path.length - 1 && move.crown);
    };
    if (motionOK()) hop(1);
    else finish();
  };
  if(net?.connected){reply(remote);return;}
  timer = setTimeout(() => {
    if (request !== job) return;
    // A restrictive iframe can block module workers. Use the short search on the main thread as a fallback.
    try {
      worker = new Worker(new URL("./worker.mjs", import.meta.url), {type: "module"});
      worker.onmessage = ({data}) => { if (data.id === request) reply(data.path); };
      worker.onerror = () => reply(null);
      worker.postMessage({id: request, board: snapshot.board, side: snapshot.side, level});
      timeout = setTimeout(() => reply(null), 1600);
    } catch { reply(null); }
  }, motionOK() ? 185 : 35);
}
function loadLesson() {
  const lesson = lessons[lessonIndex];
  learning = matchStart(position(lesson.pieces));
  resetSelection();
  solved = hinted = false;
  $("lesson").value = String(lessonIndex);
  $("lessonTitle").textContent = lesson.name;
  $("lessonIntro").textContent = lesson.intro;
  $("lessonFeedback").textContent = "Select a checker to see its legal moves.";
  save();
  render();
}
function changeMode(next) {
  if(net?.connected)return;
  if(next==="online"){net.open();return;}
  if (mode === next) return;
  cancelOpponent();
  resetSelection();
  mode = next;
  flipped = mode === "compete" && player === -1;
  for (const button of modes) button.setAttribute("aria-pressed", String(button.dataset.mode === mode));
  $("play").hidden = mode === "online";
  $("online").hidden = mode !== "online";
  $("learnControls").hidden = mode !== "learn";
  $("competeControls").hidden = mode !== "compete";
  if (mode === "learn") loadLesson();
  else if (mode === "compete") { render(); scheduleOpponent(); }
}
function newGame() {
  cancelOpponent();
  const choice = $("side").value;
  player = choice === "random" ? Math.random() < .5 ? 1 : -1 : Number(choice);
  flipped = player === -1;
  positions = [matchStart()];
  turns = [];
  resetSelection();
  save();
  render();
  scheduleOpponent();
}
$("newGame").onclick = () => {
  const snapshot = current();
  if ((turns.length || prefix) && !outcome(positions, legalMoves(snapshot.board, snapshot.side))) $("confirm").showModal();
  else newGame();
};
$("cancelNew").onclick = () => $("confirm").close();
$("confirmNew").onclick = () => { $("confirm").close(); newGame(); };
$("undo").onclick = () => {
  const previous = turns.findLastIndex((_, index) => positions[index].side === player);
  if (!prefix && previous < 0) return;
  cancelOpponent();
  if (!prefix) {
    turns = turns.slice(0, previous);
    positions = positions.slice(0, previous + 1);
  }
  resetSelection();
  save();
  render();
};
$("copy").onclick = async () => {
  const snapshot = current();
  const result = outcome(positions, legalMoves(snapshot.board, snapshot.side));
  const score = result ? result.winner ? result.winner === 1 ? "1-0" : "0-1" : "1/2-1/2" : "*";
  const moves = turns.map((move, index) => (index % 2 ? "" : (index / 2 + 1) + ". ") + record(move));
  const pdn = [
    '[Event "Jonblocked Checkers"]', '[GameType "21"]',
    '[Black "' + (player === 1 ? "Player" : (net?.connected?"Friend":"JonAI")) + '"]',
    '[White "' + (player === -1 ? "Player" : (net?.connected?"Friend":"JonAI")) + '"]',
    '[Result "' + score + '"]', "", moves.join(" ") + " " + score,
  ].join("\n");
  try {
    await navigator.clipboard.writeText(pdn);
    announce("Game notation copied.");
  } catch {
    announce("Clipboard unavailable here. Open Checkers directly to copy the game.");
  }
};
$("level").onchange = () => {
  level = Number($("level").value);
  save();
};
$("flip").onclick = () => { flipped = !flipped; render(); };
$("palette").onchange = () => { appearance(); save(); };
$("lesson").onchange = () => { lessonIndex = Number($("lesson").value); loadLesson(); };
$("hint").onclick = () => {
  if (prefix && !prefix.every((square, step) => square === lessons[lessonIndex].path[step])) resetSelection();
  hinted = true;
  $("lessonFeedback").textContent = lessons[lessonIndex].hint;
  render();
};
$("resetLesson").onclick = loadLesson;
$("nextLesson").onclick = () => { if (solved && lessons[lessonIndex + 1]) { lessonIndex++; loadLesson(); } };
$("onlineBack").onclick = () => changeMode("compete");
for (const button of modes) button.onclick = () => changeMode(button.dataset.mode);
window.addEventListener("storage", event => { if (event.key === prefsKey || event.key === null) appearance(); });
appearance();
render();
scheduleOpponent();

net=room("checkers",{
  start(){
    cancelOpponent();
    mode="compete";
    player=net.host?1:-1;flipped=!net.host;positions=[matchStart()];turns=[];resetSelection();
    $("play").hidden=false;
    $("learnControls").hidden=true;
    $("competeControls").hidden=true;
    document.querySelector(".modes").hidden=true;
    render();
  },
  receive(data){
    const s=current();
    if(s.side!==player&&!thinking&&legalMoves(s.board,s.side).some(m=>samePath(m.path,data)))scheduleOpponent(data);
  }
});
