import { $, appearance, read, write } from "../arcade-studio.mjs";
import { palette, symbols } from "../studio/studio.mjs";
import { voice, createAudio } from "../studio/audio.mjs";
import { complete, count, hintFor, levelAt, poured, pourSize, sorted } from "./levels.mjs";
import { glassRenderer } from "./glass.mjs";

const theme = appearance(),
  key = "jonblocked.water-sort.v1";
const old = read(key, {}),
  records = Array.from({ length: count }, (_, i) => (Number.isSafeInteger(old.records?.[i]) ? old.records[i] : 0));
const date = new Date().toISOString().slice(0, 10);
const dailyId = 72 + Math.floor(Date.parse(date) / 86400000);
const unlocked = () => (records.includes(0) ? records.indexOf(0) : count - 1);
const valid = (i) => Number.isInteger(i) && i >= 0 && i <= unlocked();
let level = valid(old.level) ? old.level : unlocked(),
  daily = false,
  dailyRecord = old.date === date ? old.dailyRecord || 0 : 0;
let saves = { main: old.main, today: old.date === date ? old.today : null },
  targets = Array.from({ length: count }, (_, i) => old.targets?.[i] || 0);
let sound = old.sound !== false,
  ctx;
for (const id of ["guide", "shapes", "fast"]) $(id).checked = old[id] ?? id !== "fast";
const board = $("board"),
  canvas = board.querySelector("canvas");
const colors = [
  "#ff5261",
  "#19e5aa",
  "#ffcf25",
  "#aa6cff",
  "#31acff",
  "#abf545",
  "#ff69ca",
  "#ff862f",
  "#5062ff",
  "#11e3f8",
];
let draw;
try {
  draw = glassRenderer(canvas, colors);
} catch (error) {
  console.warn(error);
}
board.classList.toggle("flat", !draw);
const layer = (name) => {
  const c = document.createElement("canvas");
  c.className = name;
  board.append(c);
  return c.getContext("2d");
};
const floor = layer("shadows"),
  spray = layer("spray");
let tubes,
  solution,
  path,
  future,
  buttons,
  selected = -1,
  suggested,
  won,
  motion,
  placed,
  unit,
  W,
  H,
  goal,
  pressed,
  burst,
  hover = -1;
const best = () => (daily ? dailyRecord : records[level]);
const stars = (n, target) => (!n ? 0 : n <= target ? 3 : n <= target + 3 ? 2 : 1);
function store() {
  saves[daily ? "today" : "main"] = { id: daily ? dailyId : level, path, future };
  write(key, {
    ...saves,
    level,
    date,
    records,
    targets,
    dailyRecord,
    sound,
    guide: $("guide").checked,
    shapes: $("shapes").checked,
    fast: $("fast").checked,
  });
}
function ping(pitch, delay = 0, length = 0.13) {
  if (!sound) return;
  try {
    ctx ??= createAudio();
    if (ctx.state === "suspended") ctx.resume();
    voice(ctx, ctx.destination, { time: ctx.currentTime + delay, pitch, length, volume: 0.065, release: 0.22 });
  } catch {}
}
function playSequence(base, steps) {
  let state = base;
  for (const pair of steps) {
    if (
      !Array.isArray(pair) ||
      pair.length !== 2 ||
      !pair.every((i) => Number.isInteger(i) && state[i]) ||
      !pourSize(state, ...pair)
    )
      return null;
    state = poured(state, ...pair);
  }
  return state;
}
let initial;
function start(id, resume = false) {
  if (motion) finish(true);
  daily = id === dailyId;
  if (!daily) level = id;
  selected = hover = -1;
  motion = suggested = pressed = burst = null;
  const puzzle = levelAt(id);
  initial = puzzle.tubes;
  solution = puzzle.solution;
  goal = solution.size;
  if (!daily) targets[level] = goal;
  const save = saves[daily ? "today" : "main"];
  path = [];
  future = [];
  tubes = initial;
  if (resume && save?.id === id && Array.isArray(save.path)) {
    const loaded = playSequence(initial, save.path);
    if (loaded) {
      path = save.path;
      tubes = loaded;
      if (Array.isArray(save.future) && playSequence(loaded, [...save.future].reverse())) future = save.future;
    }
  }
  buttons = tubes.map((_, i) => {
    const el = document.createElement("button");
    el.type = "button";
    el.dataset.index = i;
    el.innerHTML = '<span class="marks"></span><b></b>';
    el.onpointerenter = () => {
      hover = i;
      dirty = true;
    };
    el.onpointerleave = () => {
      hover = -1;
      dirty = true;
    };
    el.onclick = (e) => {
      if (!e.detail) tap(i);
    };
    el.onpointerdown = (e) => {
      if (e.button || !e.isPrimary || motion) return;
      el.setPointerCapture(e.pointerId);
      pressed = i;
    };
    el.onpointerup = (e) => {
      if (pressed !== i || !e.isPrimary) return;
      pressed = null;
      const dest = document.elementFromPoint(e.clientX, e.clientY)?.closest("[data-index]");
      if (!dest) return;
      const j = +dest.dataset.index;
      if (i !== j && tubes[i].length) selected = i;
      tap(j);
    };
    el.onpointercancel = () => (pressed = null);
    return el;
  });
  $("targets").replaceChildren(...buttons);
  paint(path.length ? "Puzzle restored." : "Select a tube, then pour into a matching color or empty tube.");
  layout();
}
function paint(text) {
  won = sorted(tubes);
  const done = tubes.filter(complete).length;
  buttons.forEach((el, i) => {
    const tube = tubes[i];
    el.setAttribute("aria-pressed", String(selected === i));
    el.setAttribute(
      "aria-label",
      "Tube " +
        (i + 1) +
        ", " +
        (tube.length
          ? [...tube]
              .reverse()
              .map((n) => palette[n])
              .join(", ") + " from top"
          : "empty"),
    );
    el.toggleAttribute("data-full", complete(tube));
    el.toggleAttribute("data-legal", $("guide").checked && selected >= 0 && !!pourSize(tubes, selected, i));
    el.toggleAttribute("data-hint", !!suggested?.includes(i));
    el.querySelector("b").textContent = complete(tube) ? "✓" : i + 1;
    el.querySelector(".marks").replaceChildren(
      ...tube.map((n) => {
        const mark = document.createElement("i");
        mark.style.setProperty("--tone", colors[n]);
        if ($("shapes").checked) mark.textContent = symbols[n];
        return mark;
      }),
    );
  });
  $("field").toggleAttribute("data-won", won);
  $("levelNumber").textContent = daily ? "Daily" : "Level " + (level + 1);
  $("meterLabel").textContent = done + " / " + (tubes.length - 2) + " sorted";
  $("meter").innerHTML = tubes
    .slice(2)
    .map((_, i) => (i < done ? '<i class="on"></i>' : "<i></i>"))
    .join("");
  $("moves").textContent = path.length + (path.length === 1 ? " pour" : " pours");
  $("best").textContent = "Target " + goal + (best() ? " · Best " + best() : "");
  $("completed").textContent = records.filter(Boolean).length + " / " + count + " cleared";
  $("next").hidden = daily || level === count - 1 || !records[level];
  $("daily").textContent = daily
    ? "Back to collection"
    : dailyRecord
      ? "Daily ✓ · " + dailyRecord + " pours"
      : "Daily puzzle";
  $("undo").disabled = !path.length || !!motion;
  $("redo").disabled = !future.length || !!motion;
  $("hint").disabled = won || !!motion;
  $("audio").textContent = sound ? "Sound on" : "Sound off";
  if (text) $("status").textContent = text;
  if (won)
    $("status").textContent =
      "★".repeat(stars(path.length, goal)) + "  Sorted in " + path.length + " pours" + (daily ? " · " + date : "");
  store();
  dirty = true;
}
function layout() {
  W = board.clientWidth;
  H = board.clientHeight;
  const cols = Math.min(W < 520 ? 5 : 6, tubes.length),
    rows = Math.ceil(tubes.length / cols);
  const rowCount = Math.ceil(tubes.length / rows);
  const rowH = (H - 18) / rows;
  const cell = Math.min(W / rowCount, rowH * 0.54);
  unit = Math.min(cell / 2.22, (rowH - 25) / (rows === 1 ? 6.45 : 5.8), 79);
  placed = buttons.map((el, i) => {
    const row = Math.floor(i / rowCount),
      num = Math.min(rowCount, tubes.length - row * rowCount);
    const x = W / 2 + ((i % rowCount) - (num - 1) / 2) * cell,
      y = 16 + rowH * (row + 0.5) - 5 + (rows === 1 ? 0.61 : 0.25) * unit;
    Object.assign(el.style, {
      left: x - cell * 0.45 + "px",
      top: y - 2.49 * unit + "px",
      width: cell * 0.9 + "px",
      height: 4.85 * unit + 24 + "px",
    });
    const marks = el.querySelector(".marks");
    marks.style.bottom = 0.33 * unit + 24 + "px";
    marks.style.fontSize = Math.min(21, unit * 0.5) + "px";
    el.style.setProperty("--unit", unit * 0.968 + "px");
    return { x, y, lift: 0 };
  });
  for (const c of [floor, spray]) {
    const pixel = Math.min(devicePixelRatio, 2);
    c.canvas.width = W * pixel;
    c.canvas.height = H * pixel;
    c.setTransform(pixel, 0, 0, pixel, 0, 0);
  }
  dirty = true;
}
let dirty = true;
function tap(i) {
  if (motion || won) return;
  suggested = null;
  if (selected === i) {
    selected = -1;
    paint("Selection cleared.");
    return;
  }
  if (selected < 0 || !pourSize(tubes, selected, i)) {
    if (tubes[i].length) {
      const mismatch = selected >= 0;
      selected = i;
      ping(64 + i);
      paint((mismatch ? "Can’t pour there. " : "") + "Tube " + (i + 1) + " selected.");
    }
    return;
  }
  pour(selected, i);
}
function pour(from, to, redo = false) {
  const amount = pourSize(tubes, from, to);
  selected = -1;
  ping(59);
  motion = {
    from,
    to,
    amount,
    redo,
    time: performance.now(),
    duration: $("fast").checked ? 380 : 710 + amount * 55,
  };
  if (!draw || theme.reduced) finish();
  else paint("Pouring…");
}
function finish(silent = false) {
  const { from, to, amount, redo } = motion;
  tubes = poured(tubes, from, to, amount);
  if (redo) future.pop();
  else future = [];
  path.push([from, to]);
  motion = null;
  if (sorted(tubes)) {
    if (!best() || path.length < best()) {
      if (daily) dailyRecord = path.length;
      else records[level] = path.length;
    }
    if (!silent) [60, 64, 67, 72, 76].forEach((p, i) => ping(p, 0.085 * i, 0.24));
  } else if (!silent) ping(complete(tubes[to]) ? 81 : 70);
  if (!silent && complete(tubes[to]) && !theme.reduced) burst = { time: performance.now(), to };
  const stuck = !tubes.some((t, i) => t.length && !complete(t) && tubes.some((_, j) => pourSize(tubes, i, j)));
  paint(
    stuck
      ? "No moves left. Undo a pour to try another path."
      : amount + " layer" + (amount > 1 ? "s" : "") + " poured into tube " + (to + 1) + ".",
  );
}
const ease = (n) => (1 - Math.cos(Math.PI * Math.max(0, Math.min(n, 1)))) / 2;
function frame(now) {
  requestAnimationFrame(frame);
  if (!placed || !W || !H) return;
  if (motion && now - motion.time >= motion.duration) finish();
  if (!dirty && !motion && !burst && !lifting && (theme.reduced || now - last < 80)) return;
  let moving = false;
  const poses = placed.map((slot, i) => {
    const target = i === selected ? 0.39 : i === hover && !theme.reduced ? 0.09 : 0;
    slot.lift = theme.reduced ? target : slot.lift + (target - slot.lift) * 0.29;
    if (Math.abs(target - slot.lift) > 0.001) moving = true;
    const lift = slot.lift * unit;
    buttons[i].querySelector(".marks").style.translate = "-50% " + -lift + "px";
    buttons[i].toggleAttribute("data-air", motion?.from === i || motion?.to === i);
    return {
      x: slot.x,
      y: slot.y - lift,
      angle: 0,
      tube: tubes[i],
      amount: tubes[i].length,
      glow: i === selected ? 1 : 0,
    };
  });
  lifting = moving;
  dirty = false;
  last = now;
  floor.clearRect(0, 0, W, H);
  spray.clearRect(0, 0, W, H);
  for (const [i, { x, y }] of placed.entries()) {
    const hot = buttons[i].hasAttribute("data-legal") || selected === i || suggested?.includes(i);
    floor.fillStyle = "#0006";
    floor.beginPath();
    floor.ellipse(x, y + 2.12 * unit, 0.94 * unit, 0.23 * unit, 0, 0, 7);
    floor.fill();
    floor.strokeStyle = hot ? theme.accent : complete(tubes[i]) ? theme.good : "#ffffff23";
    floor.lineWidth = hot ? 2 : 1;
    floor.stroke();
  }
  if (motion) {
    const { from, to, amount, time, duration } = motion;
    const p = (now - time) / duration,
      f = ease(p / 0.34) * ease((1 - p) / 0.28),
      transfer = ease((p - 0.34) / 0.38);
    const a = poses[from],
      b = poses[to],
      side = b.x > W / 2 ? 1 : -1;
    const tilt = side * (1.08 + 0.47 * transfer) * f;
    a.angle = tilt;
    a.amount -= amount * transfer;
    b.amount += amount * transfer;
    b.tube = b.tube.concat(Array(amount).fill(a.tube.at(-1)));
    const mouth = Math.max(unit * 0.91, b.y - 2.99 * unit);
    a.x += (b.x - a.x) * f - 2.21 * unit * Math.sin(tilt);
    a.y += (mouth + 2.14 * unit - a.y) * f - 2.14 * unit * (1 - Math.cos(tilt));
    poses.push(...poses.splice(from, 1));
    if (p > 0.34 && p < 0.77) {
      const hit = b.y + unit * (2.02 - 0.968 * b.amount),
        shade = colors[a.tube.at(-1)];
      spray.lineCap = "round";
      spray.lineWidth = unit * 0.19;
      spray.strokeStyle = shade;
      spray.beginPath();
      spray.moveTo(b.x, mouth + (hit - mouth) * ease((p - 0.72) / 0.05));
      spray.lineTo(b.x, mouth + (hit - mouth) * ease((p - 0.34) / 0.075));
      spray.stroke();
      if (p > 0.41)
        for (let j = 0; j < 9; j++) {
          const t = (p * 7 + j / 9) % 1;
          spray.fillStyle = shade;
          spray.beginPath();
          spray.arc(
            b.x + Math.sin(j * 2) * unit * 0.58 * t,
            hit - Math.sin(Math.PI * t) * unit * 0.27,
            unit * 0.055,
            0,
            7,
          );
          spray.fill();
        }
    }
  }
  draw?.(W, H, unit, theme.accent, theme.reduced ? 0 : now / 1000, poses);
  if (burst) {
    const t = (now - burst.time) / 950;
    for (let i = 0; i < (won ? 92 : 20); i++) {
      const slot = placed[won ? i % placed.length : burst.to];
      spray.fillStyle = colors[i % 10];
      spray.globalAlpha = 1 - t;
      spray.fillRect(
        slot.x + Math.sin(i * 14) * unit * t * 2,
        slot.y - 2 * unit + unit * (8 * t * t - ((i % 6) + 2) * t),
        5,
        7,
      );
    }
    spray.globalAlpha = 1;
    if (t >= 1) {
      burst = null;
      dirty = true;
    }
  }
}
let last = 0,
  lifting = false;
$("undo").onclick = () => {
  if (motion || !path.length) return;
  future.push(path.pop());
  tubes = playSequence(initial, path);
  selected = -1;
  suggested = burst = null;
  paint("Pour undone.");
};
$("redo").onclick = () => {
  if (future.length && !motion) pour(...future.at(-1), true);
};
$("hint").onclick = () => {
  if (won || motion) return;
  suggested = hintFor(tubes, solution);
  selected = suggested?.[0] ?? -1;
  paint(
    suggested
      ? "Try tube " + (selected + 1) + " → tube " + (suggested[1] + 1) + "."
      : "Try undoing a pour to find another route.",
  );
};
$("daily").onclick = () => start(daily ? level : dailyId, true);
$("restart").onclick = () => start(daily ? dailyId : level);
$("next").onclick = () => start(level + 1);
$("audio").onclick = () => {
  sound = !sound;
  ping(69);
  paint();
};
$("settings").onclick = () => $("prefs").showModal();
$("done").onclick = () => $("prefs").close();
$("prefs").onchange = () => paint();
$("pickLevel").onclick = () => {
  let total = 0;
  $("levelGrid").replaceChildren(
    ...records.map((n, i) => {
      const star = stars(n, targets[i] || n);
      total += star;
      const btn = document.createElement("button");
      btn.innerHTML = String(i + 1).padStart(2, "0") + "<small>" + ("★".repeat(star) || "·") + "</small>";
      btn.setAttribute("aria-current", String(i === level && !daily));
      btn.disabled = i > unlocked();
      btn.onclick = () => {
        $("levels").close();
        start(i, i === level && !records[i]);
      };
      return btn;
    }),
  );
  $("stars").textContent = total + " / " + count * 3 + " stars · Beat the pour targets for three stars.";
  $("levels").showModal();
};
$("closeLevels").onclick = () => $("levels").close();
document.addEventListener("keydown", (e) => {
  if (document.querySelector("dialog[open]") || e.ctrlKey || e.metaKey || e.altKey) return;
  if (/^[1-9]$/.test(e.key) && +e.key <= tubes.length) tap(+e.key - 1);
  if (e.key.toLowerCase() === "h") $("hint").click();
  if (e.key.toLowerCase() === "z") $("undo").click();
  if (e.key.toLowerCase() === "y") $("redo").click();
});
start(level, true);
// A confirmed pour should survive leaving the game before the animation ends.
window.addEventListener("pagehide", () => {
  if (motion) finish(true);
});
document.addEventListener("visibilitychange", () => {
  if (document.hidden && motion) finish(true);
});
window.addEventListener("storage", () => (dirty = true));
canvas.addEventListener("webglcontextlost", (e) => {
  e.preventDefault();
  draw = null;
  board.classList.add("flat");
  if (motion) finish();
});
canvas.addEventListener("webglcontextrestored", () => {
  draw = glassRenderer(canvas, colors);
  board.classList.toggle("flat", !draw);
  dirty = true;
});
new ResizeObserver(layout).observe(board);
requestAnimationFrame(frame);
