export function read(key, fallback) {
  try { return JSON.parse(localStorage.getItem(key)) ?? fallback; } catch { return fallback; }
}
export function write(key, value) {
  try { localStorage.setItem(key, JSON.stringify(value)); } catch {}
}
export const clamp = (n, low, high) => Math.max(low, Math.min(n, high));
export const number = n => n.toLocaleString();
export const $ = id => document.getElementById(id);

export function appearance() {
  const watch = matchMedia("(prefers-reduced-motion: reduce)");
  const state = {};
  function update() {
    const preferences = read("jonblocked.preferences.v1", {});
    document.documentElement.dataset.theme = preferences.theme || "burgundy";
    const css = getComputedStyle(document.documentElement);
    for (const key of ["bg","panel","ink","muted","edge","accent","deep","glow","good","bad","t1","t2","t3","t4","t5","t6","t7","t8"]) {
      state[key] = css.getPropertyValue("--" + key).trim();
    }
    state.reduced = preferences.reduceMotion === true || watch.matches;
  }
  if (window.self === window.top) $("siteHome").hidden = false;
  watch.addEventListener("change", update);
  window.addEventListener("storage", event => {
    if (event.key === "jonblocked.preferences.v1" || event.key === null) update();
  });
  update();
  return state;
}
export function display(canvas, width, height) {
  const context = canvas.getContext("2d", {alpha:false});
  function resize() {
    const size = Math.min(2, window.devicePixelRatio || 1);
    if (canvas.width !== Math.round(width * size) || canvas.height !== Math.round(height * size)) {
      canvas.width = Math.round(width * size);
      canvas.height = Math.round(height * size);
    }
    context.setTransform(canvas.width / width, 0, 0, canvas.height / height, 0, 0);
  }
  window.addEventListener("resize", resize);
  resize();
  return context;
}
export function rounded(ctx, x, y, w, h, radius, fill = null, stroke = null) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, radius);
  if (fill) { ctx.fillStyle = fill; ctx.fill(); }
  if (stroke) { ctx.strokeStyle = stroke; ctx.stroke(); }
}
