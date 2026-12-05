import {size, shapes, positionCells, canPlay, place, newRun, validRun} from "./rules.mjs";

const $ = id => document.getElementById(id);
const board = $("board");
const tray = $("tray");
const slots = Array.from(tray.children);
const effects = $("effects");
const prefsKey = "jonblocked.preferences.v1";
const saveKey = "jonblocked.prism-blocks.v1";
const themes = ["burgundy", "ocean", "forest", "amethyst", "christmas"];
const root = document.documentElement;
const reduced = matchMedia("(prefers-reduced-motion: reduce)");
const format = new Intl.NumberFormat();
const read = key => {
  try { return JSON.parse(localStorage.getItem(key)); } catch { return null; }
};
const saved = read(saveKey);
let run = validRun(saved?.run) ? saved.run : newRun();
let previous = validRun(saved?.previous) ? saved.previous : null;
let best = Math.max(run.score, Number.isSafeInteger(saved?.best) ? saved.best : 0);
let selected = null;
let cursor = 0;
let previewCells = [];
let drag = null;
let ended = false;

const cells = [];
for (let row = 0; row < size; row++) {
  const rowElement = document.createElement("div");
  rowElement.setAttribute("role", "row");
  for (let col = 0; col < size; col++) {
    const cell = document.createElement("button");
    cell.type = "button";
    cell.className = "cell";
    cell.dataset.index = cells.length;
    cell.tabIndex = cells.length ? -1 : 0;
    cell.setAttribute("role", "gridcell");
    const gem = document.createElement("span");
    gem.className = "gem";
    gem.setAttribute("aria-hidden", "true");
    cell.append(gem);
    rowElement.append(cell);
    cells.push(cell);
  }
  board.append(rowElement);
}
slots.forEach((slot, index) => slot.style.setProperty("--slot-id", index));

function syncTheme() {
  const preferences = read(prefsKey);
  root.dataset.theme = themes.includes(preferences?.theme) ? preferences.theme : "burgundy";
  root.dataset.motion = preferences?.reduceMotion ? "reduced" : "system";
  if (!motionOK()) effects.replaceChildren();
}
function motionOK() {
  return !reduced.matches && root.dataset.motion !== "reduced";
}
function save() {
  try {
    localStorage.setItem(saveKey, JSON.stringify({run, previous, best}));
  } catch {
    $("saveNote").textContent = "Saving is unavailable in this browser.";
  }
}
function shapeView(piece) {
  const shape = shapes[piece.shape];
  const element = document.createElement("span");
  element.className = "piece-shape";
  element.dataset.tone = piece.tone;
  element.style.setProperty("--w", shape.width);
  element.style.setProperty("--h", shape.height);
  element.setAttribute("aria-hidden", "true");
  for (const [x, y] of shape.cells) {
    const gem = document.createElement("span");
    gem.className = "gem";
    gem.style.gridColumn = x + 1;
    gem.style.gridRow = y + 1;
    element.append(gem);
  }
  return element;
}
function pieceLabel(piece) {
  const shape = shapes[piece.shape];
  return piece.shape.replaceAll("-", " ") + ", " + shape.cells.length + " blocks";
}
function render(freshTray = false) {
  clearPreview();
  for (const [index, cell] of cells.entries()) {
    const tone = run.board[index];
    cell.dataset.tone = tone;
    cell.firstChild.classList.remove("land");
    cell.setAttribute("aria-label",
      "Row " + (Math.floor(index / size) + 1) + ", column " + (index % size + 1) + (tone ? ", filled" : ", empty"));
  }
  ended = !canPlay(run);
  slots.forEach((slot, index) => {
    const piece = run.tray[index];
    slot.replaceChildren(...(piece ? [shapeView(piece)] : []));
    slot.disabled = !piece || ended;
    slot.setAttribute("aria-pressed", selected === index);
    slot.setAttribute("aria-label", piece ? "Piece " + (index + 1) + ", " + pieceLabel(piece) : "Empty slot " + (index + 1));
    slot.classList.toggle("dealt", freshTray && motionOK());
  });
  $("score").textContent = format.format(run.score);
  $("best").textContent = format.format(best);
  $("lines").textContent = format.format(run.lines);
  $("streak").hidden = run.streak < 2;
  $("streak").textContent = run.streak + " clears in a row";
  $("undo").disabled = !previous;
  $("endUndo").hidden = !previous;
  $("finalScore").textContent = format.format(run.score);
  $("end").hidden = !ended;
  board.inert = ended;
}
function announce(message) {
  $("announcement").textContent = message;
}
function aim(index, focus = false) {
  cells[cursor].tabIndex = -1;
  cursor = index;
  cells[cursor].tabIndex = 0;
  if (focus) cells[cursor].focus();
}
function select(slot, focusBoard = false) {
  if (ended || (slot !== null && !run.tray[slot])) return;
  selected = slot;
  slots.forEach((element, index) => element.setAttribute("aria-pressed", index === selected));
  clearPreview();
  if (slot !== null) {
    announce("Selected piece " + (slot + 1) + ", " + pieceLabel(run.tray[slot]) + ".");
    if (focusBoard) {
      aim(cursor, true);
      previewAt(cursor % size, Math.floor(cursor / size));
    }
  }
}
function clearPreview() {
  for (const cell of previewCells) {
    delete cell.dataset.preview;
    cell.classList.remove("will-clear");
    if (cell.dataset.tone === "0") cell.style.removeProperty("--tile");
  }
  previewCells = [];
}
function previewAt(col, row) {
  clearPreview();
  const piece = run.tray[selected];
  if (!piece) return false;
  const result = place(run, selected, col, row, Math.random, true);
  for (const [x, y] of positionCells(shapes[piece.shape], col, row)) {
    if (x < 0 || y < 0 || x >= size || y >= size) continue;
    const cell = cells[y * size + x];
    cell.dataset.preview = result ? "valid" : "invalid";
    if (cell.dataset.tone === "0") cell.style.setProperty("--tile", "var(--tone-" + piece.tone + ")");
    previewCells.push(cell);
  }
  for (const {index} of result?.cleared ?? []) {
    const cell = cells[index];
    cell.classList.add("will-clear");
    previewCells.push(cell);
  }
  return Boolean(result);
}
function animatePlacement(result) {
  if (!motionOK()) return;
  effects.replaceChildren();
  for (const index of result.placed) cells[index].firstChild.classList.add("land");
  if (!result.cleared.length) return;
  const origin = effects.getBoundingClientRect();
  const rect = index => {
    const bounds = cells[index].getBoundingClientRect();
    return {left: bounds.left - origin.left, top: bounds.top - origin.top, width: bounds.width, height: bounds.height};
  };
  const node = (className, x, y, width, height) => {
    const element = document.createElement("span");
    element.className = className;
    Object.assign(element.style, {left: x + "px", top: y + "px", width: width + "px", height: height + "px"});
    effects.append(element);
    return element;
  };
  for (const {index, tone} of result.cleared) {
    const cell = rect(index);
    node("gem fading-gem", cell.left, cell.top, cell.width, cell.height).dataset.tone = tone;
    for (let count = 0; count < 3; count++) {
      const speck = node("fragment", cell.left + cell.width / 2, cell.top + cell.height / 2, 3 + count * 2, 3 + count * 2);
      speck.dataset.tone = tone;
      speck.style.setProperty("--dx", (Math.random() - .5) * 110 + "px");
      speck.style.setProperty("--dy", (Math.random() - .62) * 110 + "px");
      speck.style.setProperty("--spin", Math.random() * 260 + "deg");
    }
  }
  const first = rect(0), last = rect(size * size - 1);
  for (const row of result.rows) {
    const cell = rect(row * size);
    node("beam", first.left, cell.top + cell.height / 2 - 2, last.left + last.width - first.left, 4);
  }
  for (const col of result.cols) {
    const cell = rect(col);
    node("beam vertical", cell.left + cell.width / 2 - 2, first.top, 4, last.top + last.height - first.top);
  }
  const bonus = document.createElement("span");
  bonus.className = "bonus";
  const count = result.rows.length + result.cols.length;
  bonus.textContent = (result.perfect ? "Perfect clear" : count + (count === 1 ? " line" : " lines")) + "  ·  +" + format.format(result.gained);
  effects.append(bonus);
  const animated = Array.from(effects.children);
  setTimeout(() => animated.forEach(element => element.remove()), 900);
}
function commit(col, row, fromKeyboard = false) {
  if (ended || selected === null) return false;
  const result = place(run, selected, col, row);
  if (!result) {
    announce("That piece doesn’t fit there.");
    return false;
  }
  const fresh = run.tray.filter(Boolean).length === 1;
  previous = run;
  run = result.run;
  selected = null;
  best = Math.max(best, run.score);
  save();
  render(fresh);
  animatePlacement(result);
  const count = result.rows.length + result.cols.length;
  const status = count ? count + (count === 1 ? " line cleared. " : " lines cleared. ") : "Piece placed. ";
  announce(status + result.gained + " points." + (ended ? " No pieces fit." : ""));
  if (ended) $("again").focus();
  else if (fromKeyboard) slots.find(slot => !slot.disabled)?.focus();
  return true;
}
function undo() {
  if (!previous) return;
  cancelDrag();
  run = previous;
  previous = null;
  selected = null;
  effects.replaceChildren();
  save();
  render();
  announce("Last move undone.");
  slots.find(slot => !slot.disabled)?.focus();
}
function start() {
  cancelDrag();
  run = newRun();
  previous = null;
  selected = null;
  effects.replaceChildren();
  aim(0);
  save();
  render(true);
  announce("New board ready.");
  slots[0].focus();
}
function pointerTarget(event, shape) {
  const bounds = board.getBoundingClientRect();
  const cellWidth = cells[0].getBoundingClientRect().width;
  const step = cells[1].getBoundingClientRect().left - bounds.left;
  const x = event.clientX;
  const y = event.clientY - (event.pointerType === "touch" ? Math.min(34, step * .8) : 0);
  const over = x >= bounds.left && y >= bounds.top && x < bounds.right && y < bounds.bottom;
  return {
    x, y, width: cellWidth + (shape.width - 1) * step, over,
    col: Math.min(size - shape.width, Math.max(0, Math.round((x - bounds.left - cellWidth / 2) / step - (shape.width - 1) / 2))),
    row: Math.min(size - shape.height, Math.max(0, Math.round((y - bounds.top - cellWidth / 2) / step - (shape.height - 1) / 2))),
  };
}
function cancelDrag() {
  const item = drag;
  if (!item) return;
  drag = null;
  item.ghost?.remove();
  if (item.slot.hasPointerCapture(item.pointerId)) item.slot.releasePointerCapture(item.pointerId);
  clearPreview();
}
tray.addEventListener("pointerdown", event => {
  const slot = event.target.closest(".piece");
  if (!slot || slot.disabled || event.button !== 0 || drag) return;
  drag = {slot, index: Number(slot.dataset.slot), pointerId: event.pointerId, x: event.clientX, y: event.clientY};
  slot.setPointerCapture(event.pointerId);
});
tray.addEventListener("pointermove", event => {
  if (!drag || event.pointerId !== drag.pointerId) return;
  if (!drag.ghost && Math.hypot(event.clientX - drag.x, event.clientY - drag.y) < 7) return;
  const piece = run.tray[drag.index];
  if (!drag.ghost) {
    select(drag.index);
    drag.ghost = document.createElement("div");
    drag.ghost.className = "drag-piece";
    drag.ghost.setAttribute("aria-hidden", "true");
    drag.ghost.append(shapeView(piece));
    document.body.append(drag.ghost);
  }
  const target = pointerTarget(event, shapes[piece.shape]);
  Object.assign(drag.ghost.style, {left: target.x + "px", top: target.y + "px", width: target.width + "px"});
  if (!target.over) clearPreview();
  drag.ghost.style.opacity = target.over && previewAt(target.col, target.row) ? ".35" : ".85";
});
tray.addEventListener("pointerup", event => {
  if (!drag || event.pointerId !== drag.pointerId) return;
  const {index, ghost} = drag;
  const target = ghost ? pointerTarget(event, shapes[run.tray[index].shape]) : null;
  cancelDrag();
  if (target?.over) commit(target.col, target.row);
  else if (!target) select(selected === index ? null : index);
});
tray.addEventListener("pointercancel", event => { if (event.pointerId === drag?.pointerId) cancelDrag(); });
tray.addEventListener("lostpointercapture", event => { if (event.pointerId === drag?.pointerId) cancelDrag(); });
tray.addEventListener("click", event => {
  const slot = event.target.closest(".piece");
  if (event.detail === 0 && slot && !slot.disabled) select(Number(slot.dataset.slot), true);
});
board.addEventListener("pointermove", event => {
  if (selected === null || drag || event.pointerType !== "mouse") return;
  const cell = event.target.closest(".cell");
  if (!cell) return;
  const index = Number(cell.dataset.index);
  previewAt(index % size, Math.floor(index / size));
});
board.addEventListener("pointerleave", () => { if (!drag) clearPreview(); });
board.addEventListener("click", event => {
  const cell = event.target.closest(".cell");
  if (!cell || drag) return;
  const index = Number(cell.dataset.index);
  aim(index);
  if (selected === null) announce("Choose a piece from the tray first.");
  else commit(index % size, Math.floor(index / size), event.detail === 0);
});
board.addEventListener("keydown", event => {
  const moves = {ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0]};
  const direction = moves[event.key];
  if (!direction) return;
  event.preventDefault();
  const limit = value => Math.min(size - 1, Math.max(0, value));
  const col = limit(cursor % size + direction[0]);
  const row = limit(Math.floor(cursor / size) + direction[1]);
  aim(row * size + col, true);
  previewAt(col, row);
});
board.addEventListener("focusin", event => {
  if (event.target.classList.contains("cell")) aim(Number(event.target.dataset.index));
});
document.addEventListener("keydown", event => {
  if (event.ctrlKey || event.altKey || event.metaKey || document.querySelector("dialog[open]") || drag) return;
  if (/^[1-3]$/.test(event.key)) select(Number(event.key) - 1, true);
  if (event.key === "Escape" && selected !== null) select(null);
});
$("guideButton").onclick = () => $("guide").showModal();
$("newGame").onclick = () => {
  if (run.score && !ended) {
    $("restart").returnValue = "";
    $("restart").showModal();
  } else start();
};
$("restart").addEventListener("close", () => { if ($("restart").returnValue === "start") start(); });
$("again").onclick = start;
$("undo").onclick = undo;
$("endUndo").onclick = undo;
window.addEventListener("storage", event => { if (event.key === prefsKey || event.key === null) syncTheme(); });
window.addEventListener("blur", cancelDrag);
reduced.addEventListener("change", syncTheme);
syncTheme();
render();
