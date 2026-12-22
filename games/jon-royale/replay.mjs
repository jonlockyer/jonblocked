// Store pose data instead of recording video. Pickups are immutable, so a frame only needs references.
const fields = [
  "x",
  "z",
  "angle",
  "hp",
  "max",
  "level",
  "move",
  "dash",
  "attack",
  "reach",
  "hold",
  "shield",
  "hit",
  "drop",
];
const capacity = 76;
export function recorder(match) {
  const frames = [];
  let head = 0,
    count = 0;
  function record() {
    const prev = frames[(head + capacity - 1) % capacity];
    if (!match.place && prev && match.elapsed - prev.t < 1 / 30 - 1e-6) return;
    const f = (frames[head] ??= {
      poses: new Float32Array(match.players.length * (fields.length + 2)),
      chests: new Uint8Array(match.chests.length),
      items: [],
    });
    let i = 0;
    for (const p of match.players) {
      for (const key of fields) f.poses[i++] = p[key] ?? 0;
      f.poses[i++] = p.alive ? 1 : 0;
      f.poses[i++] = p.kind === "heavy" ? 1 : 0;
    }
    f.items.length = match.items.length;
    for (let j = 0; j < f.items.length; j++) f.items[j] = match.items[j];
    for (let j = 0; j < f.chests.length; j++) f.chests[j] = match.chests[j].hp;
    f.t = match.elapsed;
    f.ring = match.ring;
    head = (head + 1) % capacity;
    count = Math.min(capacity, count + 1);
  }
  const at = (i) => frames[(head + capacity - count + i) % capacity];
  function restore(index) {
    const f = at(index);
    match.elapsed = f.t;
    match.ring = f.ring;
    let i = 0;
    for (const p of match.players) {
      for (const key of fields) p[key] = f.poses[i++];
      p.alive = !!f.poses[i++];
      p.kind = f.poses[i++] ? "heavy" : "slash";
    }
    for (let j = 0; j < f.chests.length; j++) match.chests[j].hp = f.chests[j];
    match.items = f.items;
  }
  // Only rewind after the result and rewards have been settled.
  return {
    record,
    restore,
    get length() {
      return count;
    },
  };
}
export function killcam(parent, clip, attacker, draw, done) {
  const bar = document.createElement("div");
  bar.id = "killcam";
  bar.innerHTML =
    '<div class="rec"><i></i> Killcam</div><b></b><span></span><button>Skip replay <svg><use href="#next"/></svg></button><div class="timeline"></div>';
  bar.querySelector("b").textContent = "Eliminated by " + attacker;
  const clock = bar.querySelector("span"),
    progress = bar.querySelector(".timeline");
  parent.classList.add("replaying");
  parent.append(bar);
  let raf,
    index = -1;
  const start = performance.now(),
    duration = (clip.length - 1) * 43;
  function finish() {
    cancelAnimationFrame(raf);
    window.removeEventListener("keydown", key);
    clip.restore(clip.length - 1);
    bar.remove();
    parent.classList.remove("replaying");
    done();
  }
  function key(e) {
    if (!e.repeat && (e.code === "Escape" || e.code === "Space" || e.code === "Enter")) {
      e.preventDefault();
      finish();
    }
  }
  const button = bar.querySelector("button");
  button.onclick = finish;
  window.addEventListener("keydown", key);
  button.focus({ preventScroll: true });
  function frame(now) {
    const elapsed = Math.max(0, now - start);
    if (elapsed >= duration + 550) return finish();
    // Slow down into the final blow and hold on the impact.
    const pct = Math.min(1, elapsed / duration);
    const next = Math.min(clip.length - 1, Math.floor((clip.length - 1) * (1 - (1 - pct) ** 1.35)));
    if (next !== index || elapsed >= duration) {
      index = next;
      clip.restore(index);
      draw(pct, Math.min(0.25, Math.max(0, elapsed - duration) / 1600));
      clock.textContent = "−" + ((clip.length - 1 - next) / 30).toFixed(2) + " s";
      progress.style.transform = "scaleX(" + pct + ")";
    }
    raf = requestAnimationFrame(frame);
  }
  frame(start);
}
