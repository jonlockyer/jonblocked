import { random } from "../studio/studio.mjs";
import { route, downLabel, ballAt } from "./drive.mjs";
import { teams } from "./league.mjs";

export function mix(a, b, t) {
  const value = (i) => parseInt(a.slice(i, i + 2), 16) * (1 - t) + parseInt(b.slice(i, i + 2), 16) * t;
  return "#" + [1, 3, 5].map((i) => Math.round(value(i)).toString(16).padStart(2, "0")).join("");
}
function box(c, x, y, w, h, color) {
  c.fillStyle = color;
  c.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
}
function label(c, s, x, y, color, size = 8, align = "center") {
  c.font = "bold " + size + "px monospace";
  c.fillStyle = color;
  c.textAlign = align;
  c.fillText(s, Math.round(x), Math.round(y));
}
const black = "#111424",
  white = "#fff4de",
  sun = "#ffce6e";
function poly(c, points, fill) {
  c.fillStyle = fill;
  c.beginPath();
  for (const [x, y] of points) c.lineTo(x, y);
  c.closePath();
  c.fill();
}
export function helmet(c, x, y, scale, color, side = 1, variant = 0) {
  c.save();
  c.translate(x, y);
  c.scale(scale * side, scale);
  const dark = mix(color, black, 0.5),
    lit = mix(color, "#ffffff", 0.43);
  const parts = [
    [6, 1, 11, 16],
    [3, 3, 17, 13],
    [1, 6, 21, 9],
    [0, 8, 23, 6],
    [2, 13, 14, 6],
    [5, 15, 10, 5],
    [8, 18, 5, 3],
  ];
  for (const [x, y, w, h] of parts) box(c, x - 1, y - 1, w + 2, h + 2, black);
  for (const p of parts) box(c, ...p, color);
  box(c, 7, 1, 9, 1, lit);
  box(c, 4, 3, 9, 1, lit);
  box(c, 2, 6, 3, 1, lit);
  box(c, 1, 12, 6, 3, dark);
  box(c, 2, 14, 9, 3, dark);
  box(c, 4, 16, 8, 3, dark);
  box(c, 8, 18, 5, 3, dark);
  box(c, 14, 2, 2, 1, white);
  box(c, 16, 3, 2, 2, white);
  box(c, 18, 5, 2, 3, white);
  box(c, 15, 9, 9, 8, black);
  box(c, 13, 11, 4, 4, black);
  box(c, 15, 9, 6, 1, "#53517b");
  box(c, 15, 10, 3, 1, "#9397bc");
  box(c, 11, 14, 3, 4, lit);
  box(c, 12, 15, 1, 1, black);
  for (const [dx, dy, w, h] of [
    [13, 15, 12, 1],
    [23, 15, 1, 6],
    [17, 20, 7, 1],
    [17, 16, 1, 4],
    [14, 18, 10, 1],
  ]) {
    box(c, dx, dy + 1, w, h, black);
    box(c, dx, dy, w, h, white);
  }
  for (let i = 0; i < 4; i++) {
    const n = variant % 3;
    box(c, 5 + i, 6 + i, 5 - i, 1, black);
    box(c, 5 + i, 12 - i, 5 - i, 1, black);
    if (n === 0) box(c, 9 + i, 6 + i, 2, 1, white);
    if (n === 1) box(c, 5 + i, 10 - i, 3, 1, white);
    if (n === 2) box(c, 8, 6 + i * 2, 5, 1, white);
  }
  c.restore();
}
// Build a low resolution panorama in discrete layers, from skyline to turf.
export function stadium(c, w, h, theme, time = 0) {
  const rng = random(1543);
  const sky = c.createLinearGradient(0, 0, 0, h * 0.77);
  sky.addColorStop(0, mix(theme.deep, "#111735", 0.45));
  sky.addColorStop(0.55, theme.glow);
  sky.addColorStop(1, theme.accent);
  box(c, 0, 0, w, h, sky);
  for (let j = 0; j < 90; j++) box(c, rng() * w, rng() * h * 0.44, 1, 1, "#ffffff9c");
  const sx = w * 0.73,
    sy = h * 0.39,
    r = h * 0.25;
  for (let j = -Math.floor(r); j <= r; j++) {
    if (j > 0 && (j % 6 === 2 || j % 6 === 3)) continue;
    const dx = Math.sqrt(r * r - j * j);
    box(c, sx - dx, sy + j, dx * 2, 1, mix(white, theme.accent, (j + r) / 2 / r));
  }
  for (let j = 0; j < 26; j++)
    box(
      c,
      ((rng() * w + time * (1 + (j % 2))) % (w + 45)) - 45,
      rng() * h * 0.41 + 6,
      8 + rng() * 45,
      1 + rng() * 2,
      "#ffffff24",
    );
  for (let i = 0; i < 2; i++) {
    for (let x = 0; x < w;) {
      const bw = 6 + Math.floor(rng() * 16),
        bh = Math.floor(h * (rng() * 0.28 + 0.11)),
        y = h * (0.71 + 0.08 * i) - bh;
      const shade = mix(theme.deep, theme.glow, i ? 0.14 : 0.44);
      box(c, x, y, bw, bh, shade);
      box(c, x + 2, y - 3, bw * 0.56, 3, shade);
      if (rng() > 0.62) {
        box(c, x + 4, y - 13, 1, 10, shade);
        box(c, x + 4, y - 14, 1, 1, white);
      }
      for (let a = x + 2; a < x + bw - 2; a += 4)
        for (let b = y + 3; b < h * 0.7; b += 5) if (rng() > 0.54) box(c, a, b, 2, 2, "#ffe2aa88");
      x += bw + 1;
    }
  }
  const by = h * 0.69;
  for (const frac of [0.09, 0.31, 0.88]) {
    const x = frac * w;
    box(c, x, by - 38, 2, 44, black);
    box(c, x - 12, by - 41, 26, 12, black);
    for (let a = 0; a < 6; a++)
      for (let b = 0; b < 2; b++) box(c, x - 11 + a * 4, by - 40 + b * 5, 3, 4, white);
    const g = c.createRadialGradient(x, by - 35, 0, x, by - 35, 22);
    g.addColorStop(0, "#fffeddaa");
    g.addColorStop(1, "#fffae000");
    box(c, x - 22, by - 57, 44, 44, g);
  }
  for (let i = 0; i < w; i++) {
    const y = by - Math.abs(i - w * 0.58) * 0.086;
    box(c, i, y, 1, h, black);
    box(c, i, y, 1, 1, theme.accent);
    for (let j = y + 3; j < h * 0.86; j += 3)
      if (rng() > 0.4)
        box(c, i, j, 1, 1, [theme.glow, theme.accent, "#685f89", "#c3ae98"][Math.floor(rng() * 4)]);
  }
  box(c, 0, h * 0.84, w, h * 0.17, mix(theme.glow, black, 0.68));
  box(c, 0, h * 0.84, w, 2, white);
  for (let x = -20; x < w + 20; x += 26)
    poly(
      c,
      [
        [x, h],
        [x + 3, h],
        [(x - w / 2) * 0.5 + w / 2, h * 0.84],
      ],
      "#ffffff63",
    );
}
export function banner(c, theme, t, team, opp) {
  const { width: w, height: h } = c.canvas;
  stadium(c, w, h, theme, t);
  const step = 5;
  const x = w * 0.73 - 62,
    y = h * 0.52 - 52 + Math.sin(t * 1.5) * 2;
  box(c, x + 4, h * 0.94 - 4, 114, 5, "#0006");
  helmet(c, Math.round(x), Math.round(y), step, theme.accent, 1, team);
  if (opp != null) helmet(c, Math.round(x) + 147, Math.round(y) + 44, 3, teams[opp].color, -1, opp);
}
const frames = [
  [
    [0, 0],
    [3, 0],
  ],
  [
    [-1, -1],
    [4, 0],
  ],
  [
    [-2, -2],
    [5, -1],
  ],
  [
    [0, 0],
    [4, -2],
  ],
];
export function sprite(
  c,
  x,
  y,
  color,
  right,
  time,
  number,
  moving,
  ball,
  down,
  throwing = false,
  striped = false,
) {
  c.save();
  c.translate(Math.round(x), Math.round(y));
  if (!right) c.scale(-1, 1);
  if (down) {
    c.translate(-4 * down, -4 * down);
    c.rotate(1.45 * down);
  }
  const frame = moving ? Math.floor(time * 10 + number) % 4 : 0;
  const dark = mix(color, black, 0.51);
  box(c, -5, 0, 12, 2, "#0d172760");
  for (const [dx, dy] of frames[frame]) {
    box(c, -2 + dx, -4 + dy, 3, 4, black);
    box(c, -2 + dx, -5 + dy, 3, 3, white);
    box(c, -2 + dx, -1 + dy, 4, 1, black);
  }
  c.translate(0, frame === 2 ? -1 : 0);
  box(c, -4, -10, 9, 6, black);
  box(c, -3, -9, 7, 5, color);
  box(c, -3, -5, 6, 1, dark);
  box(c, -5, -9, 3, 3, dark);
  box(c, -5, -6, 2, 2, "#c87d4e");
  if (throwing) {
    box(c, 3, -10, 6, 2, "#ffbb79");
    box(c, 8, -11, 2, 2, white);
  } else box(c, 3, -8, 3, 2, "#ffc48d");
  if (striped) box(c, -5, -9, 3, 1, white);
  box(c, -1, -8, 1, 2, black);
  box(c, 1, -8, 1, 2, black);
  box(c, -3, -15, 8, 6, black);
  box(c, -4, -14, 9, 4, black);
  box(c, -3, -14, 7, 4, color);
  box(c, -2, -15, 5, 1, color);
  box(c, -2, -14, 3, 1, "#ffffff99");
  box(c, -3, -11, 3, 1, dark);
  if (striped) box(c, -1, -15, 1, 4, white);
  box(c, 1, -12, 4, 2, black);
  box(c, 3, -14, 1, 2, white);
  box(c, 3, -10, 3, 1, white);
  if (ball) football(c, 5, -6);
  c.restore();
}
export function football(c, x, y) {
  box(c, x - 3, y - 1, 7, 3, black);
  box(c, x - 2, y - 2, 5, 5, black);
  box(c, x - 2, y - 1, 5, 3, "#b85426");
  box(c, x - 1, y - 1, 3, 1, white);
}
// Sideline staff, camera flashes, team pennants and a moving chain crew.
function sideline(c, w, h, t, theme, rival, scroll) {
  for (const lower of [false, true]) {
    const y = lower ? h - 21 : 0;
    box(c, 0, y, w, 21, "#122238");
    const row = lower ? y + 10 : y;
    for (let x = -2; x < w + 4; x += 4) {
      for (let j = 0; j < 3; j++) {
        const n = Math.abs(x * 101 + j * 57 + Math.floor(x * 0.26)),
          xx = x + (j % 2) * 2;
        const bounce = Math.sin(t * 4 + n * 0.7 + x * 0.05) > 0.53 ? 1 : 0;
        const yy = row + 3 * j + bounce;
        box(c, xx, yy, 2, 1, ["#f5b181", "#bd835f", "#865142", "#fcda99"][n % 4]);
        box(
          c,
          xx - 1,
          yy + 1,
          3,
          2,
          [theme.accent, "#4c7897", theme.glow, rival.color, "#172d46", white][n % 6],
        );
      }
    }
    const flash = Math.floor(t * 3);
    if (!theme.reduced && t * 3 - flash < 0.17) {
      const x = (flash * 157 + (lower ? 296 : 43)) % w;
      box(c, x - 2, row + 4, 5, 1, white);
      box(c, x, row + 2, 1, 5, white);
    }
    const base = lower ? y + 9 : 16;
    box(c, 0, lower ? y : y + 17, w, 4, white);
    for (let i = 0; i < 14; i++) {
      const x = ((((i * 36 - Math.round(scroll * 8)) % 504) + 504) % 504) - 10;
      if (i % 5 === 1) {
        box(c, x - 6, base - 6, 14, 6, black);
        box(c, x - 5, base - 5, 12, 3, i % 2 ? theme.glow : rival.color);
        box(c, x - 4, base - 4, 10, 1, white);
      } else {
        for (let a = 0; a < 3; a++) {
          box(c, x + a * 6, base - 6, 3, 2, white);
          box(c, x + a * 6 - 1, base - 4, 5, 3, lower ? theme.accent : rival.color);
          box(c, x + a * 6, base - 1, 3, 1, black);
        }
      }
    }
  }
}
export function routeColor(i) {
  return [white, sun, "#8cfaff"][i];
}
function guidePath(c, s, f, X, Y) {
  const endX = X(f.x),
    endY = Y(f.y);
  const out = Math.abs(f.y) > 18 || f.x > 106;
  const color = out ? "#ff8176" : sun;
  for (let i = 1; i <= 18; i++) {
    const p = ballAt(s, f, i / 18);
    const x = X(p.x),
      y = Math.max(1, Y(p.y) - 7 - p.height);
    box(c, x - 1, y, 3, 3, black);
    box(c, x - 1, y, 2, 2, color);
  }
  c.beginPath();
  c.strokeStyle = white;
  c.lineWidth = 1.5;
  c.ellipse(endX, endY, 9, 4, 0, 0, 2 * Math.PI);
  c.stroke();
  box(c, endX - 5, endY, 11, 1, color);
  box(c, endX, endY - 4, 1, 9, color);
  const title = out ? "OUT" : (f.loft ? "LOB " : "ZIP ") + Math.round(f.x - s.spot) + " YD";
  const cx = Math.max(32, Math.min(416, endX)),
    cy = endY > 170 ? endY - 23 : endY + 9;
  box(c, cx - 26, cy, 53, 12, black);
  label(c, title, cx, cy + 9, color, 9);
}
function dust(c, x, y, t, wet) {
  for (let i = 0; i < 10; i++) {
    const dx = Math.cos(i * 14.6) * (4 + i) * t * 1.6,
      dy = Math.sin(i * 7.3) * t * 4 - Math.sin(t * Math.PI) * (4 + (i % 4) * 3);
    box(c, x + dx, y + dy, 2, 2, wet ? "#b6e8f7" : ["#aaca70", "#f4df9a", "#a7de8e"][i % 3]);
  }
}

export function field(c, s, g, theme, t, ready = false, preview = null, impact = 0) {
  const { width: w, height: h } = c.canvas;
  const p = s.runner,
    scale = w / 56,
    sy = (h - 44) / 36;
  const scroll = s.scroll;
  const X = (x) => Math.round((x - scroll) * scale),
    Y = (y) => Math.round(h * 0.5 + y * sy);
  const rain = s.weather === 4;
  const dark = mix(rain ? "#1b634e" : "#187548", theme.glow, 0.16),
    light = mix(dark, "#a8ed7c", 0.105);
  const rival = teams[g.opp],
    home = teams[g.team];
  box(c, 0, 0, w, h, theme.deep);
  for (let i = -10; i < 110; i += 5) {
    const turf = i < 0 ? mix(rival.color, black, 0.47) : i >= 100 ? theme.glow : i % 10 ? dark : light;
    box(c, X(i), 22, X(i + 5) - X(i), h - 44, turf);
    if (i < 0 || i >= 100) continue;
    for (let n = 0; n < 13; n++) {
      const x = X(i) + ((n * 47 + i * 17) % 40);
      box(c, x, 24 + ((i * 13 + n * 63) % 173), 2 + (n % 4), 1, n % 2 ? "#edffcd13" : "#0b271c19");
    }
  }
  // A painted midfield shield in club colors.
  const mid = X(50);
  if (mid > -45 && mid < w + 45) {
    c.save();
    c.globalAlpha = 0.53;
    for (const [dx, dy, color] of [
      [27, 27, white],
      [25, 25, theme.deep],
      [22, 22, theme.glow],
    ]) {
      poly(
        c,
        [
          [mid - dx, 111 - dy * 0.74],
          [mid + dx, 111 - dy * 0.74],
          [mid + dx * 0.86, 111 + dy * 0.55],
          [mid, 111 + dy],
          [mid - dx * 0.86, 111 + dy * 0.55],
        ],
        color,
      );
    }
    label(c, home.code, mid, 118, theme.accent, 21);
    c.restore();
  }
  for (let j = 0; j <= 100; j++) {
    if (j % 5 === 0) box(c, X(j), 22, j % 10 ? 1 : 2, h - 44, j % 10 ? "#ffffff4d" : "#ffffffa0");
    if (!(j % 10) && j > 0 && j < 100) {
      for (const y of [-13, 14]) {
        label(c, Math.min(j, 100 - j), X(j), Y(y), "#eefed5aa", 13);
        if (j !== 50) {
          const dx = j < 50 ? -1 : 1,
            x = X(j) + 10 * dx;
          poly(
            c,
            [
              [x, Y(y) - 6],
              [x + 3 * dx, Y(y) - 4],
              [x, Y(y) - 2],
            ],
            "#eeffdec0",
          );
        }
      }
    }
    for (const y of [-17, -6, 6, 17]) box(c, X(j), Y(y), 1, 3, "#ffffffa0");
  }
  for (let n of [-5, 105]) {
    const team = n < 0 ? rival : home;
    c.save();
    c.translate(X(n), h / 2);
    c.rotate(-Math.PI / 2);
    for (const y of [-30, 30]) box(c, -80, y, 160, 2, "#ffffff55");
    label(c, team.name.toUpperCase(), 1, 10, black, 24);
    label(c, team.name.toUpperCase(), 0, 8, n < 0 ? white : theme.accent, 24);
    c.restore();
  }
  // Goalposts and runoff beyond the end zone.
  for (const n of [-10, 110]) {
    const x = X(n),
      side = n === 110 ? 1 : -1;
    box(c, x + side * 5, 22, 2, h - 44, "#364553");
    box(c, x + side * 8, 70, 4, 86, black);
    box(c, x, 75, 2, 73, sun);
    for (const y of [75, 146]) box(c, x - (side < 0 ? 10 : 0), y, 12, 2, sun);
    box(c, x + side * 4 - 2, 103, 6, 16, sun);
  }
  sideline(c, w, h, theme.reduced ? 0 : t, theme, rival, scroll);
  for (const n of [0, 100]) for (const y of [20, h - 24]) box(c, X(n) - 1, y, 3, 6, "#ff7924");
  if (!s.returning) {
    box(c, X(g.spot), 22, 2, h - 44, "#7adeff");
    box(c, X(g.line), 22, 2, h - 44, "#ffe16b");
    for (const n of [g.spot, g.line]) {
      const x = X(n);
      box(c, x - 1, h - 24, 3, 10, "#ff9240");
      box(c, x - 4, h - 19, 9, 9, black);
      box(c, x - 3, h - 18, 7, 7, "#ff9240");
      box(c, x - 1, h - 16, 3, 3, black);
    }
  }
  if (ready && s.play.routes && !s.returning) {
    for (let i = 0; i < 3; i++) {
      c.beginPath();
      c.setLineDash([5, 3]);
      c.lineDashOffset = theme.reduced ? 0 : -t * 13;
      c.lineWidth = 1.8;
      c.strokeStyle = routeColor(i);
      for (let n = 0; n <= 45; n++) {
        const pos = route(s, i, n / 10);
        c.lineTo(X(pos.x), Y(pos.y));
      }
      c.stroke();
      c.setLineDash([]);
      const end = route(s, i, 5);
      const pos = route(s, i, 0.13),
        dx = X(end.x) - X(pos.x),
        dy = Y(end.y) - Y(pos.y);
      c.save();
      c.translate(X(end.x), Y(end.y));
      c.rotate(Math.atan2(dy, dx * 0.55));
      poly(
        c,
        [
          [4, 0],
          [-4, -4],
          [-2, 0],
          [-4, 4],
        ],
        routeColor(i),
      );
      c.restore();
    }
  } else if (ready && !s.returning) {
    c.strokeStyle = sun;
    c.lineWidth = 2;
    c.beginPath();
    c.moveTo(X(p.x), Y(p.y));
    c.lineTo(X(s.spot + 1), Y(s.play.lane * 0.65));
    c.lineTo(X(s.spot + 10), Y(s.play.lane));
    c.stroke();
    const x = X(s.spot + 10),
      y = Y(s.play.lane);
    poly(
      c,
      [
        [x + 5, y],
        [x - 4, y - 4],
        [x - 4, y + 4],
      ],
      sun,
    );
  }
  const us = theme.accent,
    them = mix(rival.color, black, 0.23);
  const active = !ready && !theme.reduced,
    caught = s.catchTime != null && s.seconds - s.catchTime < 0.18;
  const handoff = active && !s.returning && !s.flight && !s.ended && s.seconds < (p.id === 1 ? 0.32 : 0.14);
  if (active && s.phase === "run" && (s.sprinting || s.boost > 0)) {
    for (let i = 0; i < 5; i++) {
      const k = (i * 7 + t * 35) % 12;
      box(c, X(p.x) - k - 6, Y(p.y) - 2 - 2 * i, 5 - k * 0.23, 1, s.boost > 0 ? sun : "#e4efddaa");
    }
  }
  for (const a of [...s.offense, ...s.defense].sort((a, b) => a.y - b.y)) {
    const own = s.offense.includes(a),
      x = X(a.x),
      y = Y(a.y);
    if (x < -16 || x > w + 16) continue;
    const num = own ? a.id : s.defense.indexOf(a);
    const fallen = a.beaten && a.delay > 0.12;
    const tackle = impact > 0 && (a === p || (!own && num === s.ended?.contact));
    const carrier = a === p && !s.flight;
    if (carrier && !tackle) {
      c.strokeStyle = sun;
      c.lineWidth = 1.5;
      c.beginPath();
      c.ellipse(x, y, 9, 3, 0, 0, Math.PI * 2);
      c.stroke();
    }
    const jump = active && a === p && caught ? 4 * (1 - (s.seconds - s.catchTime) / 0.18) : 0;
    const passing = own && a.id === 0 && s.flight?.time < 0.17;
    const stride = !ready && !a.delay && (!own || a === p || (a.id !== 5 && a.id !== 0));
    sprite(
      c,
      x,
      y - jump,
      own ? us : them,
      own,
      t,
      num,
      stride,
      carrier && !handoff,
      fallen ? 1 : tackle ? impact : 0,
      passing,
      !own || a.id === 5,
    );
  }
  if (handoff) {
    const snap = s.seconds < 0.14;
    const ratio = snap ? s.seconds / 0.14 : (s.seconds - 0.14) / 0.18;
    const from = snap ? { x: s.spot, y: 0 } : s.qb;
    const to = snap ? s.qb : p;
    const x = X(from.x + (to.x - from.x) * ratio),
      y = Y(from.y + (to.y - from.y) * ratio);
    football(c, x + 3, y - 6 - Math.sin(ratio * Math.PI) * 3);
  }
  if (s.phase === "pass" && !s.returning && !impact) {
    for (const a of s.offense.filter((a) => a.id >= 2 && a.id <= 4)) {
      const x = X(a.x),
        y = Y(a.y),
        col = routeColor(a.id - 2);
      const text = ready ? a.id - 1 + " " + s.names[a.id].toUpperCase() : String(a.id - 1);
      const width = ready ? Math.round(text.length * 4.85) + 6 : 11;
      const xx = ready ? Math.max(width / 2 + 2, x - 9 - width / 2) : x,
        yy = ready ? y - 12 : y - 30;
      box(c, xx - width / 2, yy, width, 11, black);
      box(c, xx - width / 2, yy, width, 1, col);
      label(c, text, xx, yy + 8, col, ready ? 8 : 9);
    }
  }
  if (s.flight) {
    const f = s.flight,
      r = f.time / f.duration,
      b = ballAt(s, f, r),
      x = X(b.x),
      y = Y(b.y);
    c.strokeStyle = sun;
    c.lineWidth = 1;
    c.beginPath();
    c.ellipse(X(f.x), Y(f.y), 7, 3, 0, 0, Math.PI * 2);
    c.stroke();
    box(c, x - 3, y, 7, 2, "#0005");
    if (!theme.reduced)
      for (let n = 1; n <= 4; n++) {
        const trail = ballAt(s, f, r - 0.023 * n);
        box(c, X(trail.x), Math.max(1, Y(trail.y) - 7 - trail.height), 2, 1, "#fff3c989");
      }
    football(c, x, Math.max(3, y - 7 - b.height));
  }
  if (preview) guidePath(c, s, preview, X, Y);
  if (active && impact > 0 && impact < 1) dust(c, X(p.x), Y(p.y), impact, rain);
  if (s.lastBreak && s.seconds - s.lastBreak.time < 0.48) {
    const u = (s.seconds - s.lastBreak.time) / 0.48;
    if (active) dust(c, X(s.lastBreak.x), Y(s.lastBreak.y), u, rain);
    label(c, "SHED!", X(p.x), Y(p.y) - 20 - (active ? 6 * u : 0), sun, 10);
  }
  if (rain && !theme.reduced)
    for (let i = 0; i < 65; i++)
      box(c, (i * 47 + Math.floor(t * 31)) % w, (i * 97 + t * 126) % h, 1, 4, "#d6efff88");
  if (ready) {
    const title = s.returning
      ? "KICK RETURN"
      : g.mode === "convert"
        ? "TWO-POINT TRY"
        : downLabel(g).toUpperCase();
    const width = title.length * 6 + 17;
    box(c, 6, 26, width, 14, black);
    box(c, 6, 26, 3, 14, sun);
    label(c, title, 6 + width / 2 + 1, 36, white, 10);
  } else if (!impact && !s.flight && !s.returning && s.phase === "run") {
    const gain = Math.floor(p.x + 0.4) - s.spot;
    box(c, 8, 27, 55, 13, black);
    label(c, (gain >= 0 ? "+" : "") + gain + " YD", 35, 37, p.x >= g.line ? sun : white, 10);
  }
}
export function goalposts(c, theme, needle, wind, zone) {
  const { width: w, height: h } = c.canvas;
  stadium(c, w, h, theme, 0);
  box(c, w / 2 - 2, h * 0.55, 4, h * 0.33, sun);
  box(c, w / 2 - 48, h * 0.54, 96, 4, sun);
  for (const i of [-1, 1]) box(c, w / 2 + i * 47 - 2, h * 0.13, 4, h * 0.42, sun);
  if (!zone) return;
  box(c, 50, h * 0.71, w - 100, 18, black);
  const center = w / 2 - wind * 0.018 * (w - 100);
  box(c, center - (zone * (w - 100)) / 2, h * 0.71 + 3, zone * (w - 100), 12, "#58dfaf");
  box(c, 50 + ((w - 100) * (needle + 1)) / 2 - 2, h * 0.71 - 3, 4, 24, white);
  label(c, "LOCK THE KICK IN THE GREEN", w / 2, h * 0.69, white, 11);
}

export function defensiveSeries(c, g, theme, s, progress) {
  const w = c.canvas.width,
    h = c.canvas.height;
  const color = teams[g.opp].color;
  const X = (x) => w - 10 - (x * (w - 20)) / 100;
  box(c, 0, 0, w, h, theme.deep);
  for (let i = 0; i < 10; i++) {
    const turf = mix(i % 2 ? "#155f46" : "#20674b", theme.glow, 0.23);
    box(c, X(i * 10 + 10), 51, (w - 20) / 10 + 1, h - 100, turf);
    box(c, X(i * 10), 51, 1, h - 100, "#ffffff55");
    label(c, Math.min(100 - i * 10, i * 10), X(i * 10), h - 56, "#ffffff88", 8);
  }
  for (const y of [49, h - 50]) box(c, 10, y, w - 20, 2, white);
  label(c, teams[g.opp].name.toUpperCase() + "  /  DRIVE TRACKER", w / 2, 29, white, 13);
  label(c, s ? s.call.toUpperCase() : "PICK YOUR DEFENSE", w / 2, h - 17, theme.accent, 12);
  const spot = s?.start ?? g.theirSpot;
  const end = s?.end ?? spot;
  const pct = progress * 3;
  const path = [0, 0.44, 0.72, 1].map((fraction, i) => [
    X(spot + (end - spot) * fraction),
    h * 0.5 + [0, -22, 11, -7][i],
  ]);
  let x = X(spot),
    y = h * 0.5;
  for (let i = 0; i < 3; i++) {
    if (i > pct) break;
    const part = Math.min(pct - i, 1);
    x = path[i][0] + (path[i + 1][0] - path[i][0]) * part;
    y = path[i][1] + (path[i + 1][1] - path[i][1]) * part;
    c.beginPath();
    c.moveTo(...path[i]);
    c.lineTo(x, y);
    c.lineWidth = 2;
    c.strokeStyle = color;
    c.stroke();
    box(c, path[i][0] - 2, path[i][1] - 2, 5, 5, color);
  }
  for (let i = 0; i < 5; i++) {
    const gap = s?.score === 7 ? 15 : -12;
    const xx = x + (-36 - i * 8) * (1 - progress) + gap * progress;
    sprite(c, xx, y + (i - 2) * (12 - 7 * progress), theme.accent, true, pct, i, !!s, false, false);
  }
  sprite(c, x, y, color, false, pct, 0, !!s, true, progress > 0.9 && !s.score);
  label(c, teams[g.opp].code + "  " + Math.round(spot + (end - spot) * progress) + " YD", w / 2, 43, color, 9);
}
export function kickFlight(c, theme, t, good, dir) {
  const w = c.canvas.width,
    h = c.canvas.height;
  goalposts(c, theme, 0, 0, 0);
  const y = h * (0.9 - 0.55 * t - 0.26 * Math.sin(t * Math.PI));
  const x = w / 2 + dir * t * (good ? 23 : 72);
  football(c, x, y);
}

export function celebrate(c, theme, t, team) {
  const { width: w, height: h } = c.canvas;
  stadium(c, w, h, theme, t);
  const y = h * 0.84;
  const jump = Math.abs(Math.sin(t * 5)) * 5;
  box(c, w / 2 - 35, y + 1, 70, 5, "#111327");
  box(c, w / 2 - 29, y + 6, 58, 12, theme.accent);
  label(c, teams[team].code, w / 2, y + 15, black, 10);
  c.save();
  c.translate(w / 2, y - jump);
  c.scale(5, 5);
  sprite(c, 0, 0, theme.accent, Math.sin(t * 4) > 0.2, t, 1, true, true, false);
  c.restore();
  const seed = random(705);
  for (let j = 0; j < 100; j++) {
    const x = (seed() * w + Math.cos(j + t * 3) * 8 + w) % w;
    const y = (seed() * h + t * (36 + seed() * 45)) % h;
    box(c, x, y, 2 + Math.sin(j + t) * 2, 3, [theme.accent, sun, white, theme.t3][j % 4]);
  }
  box(c, w / 2 - 100, 22, 200, 35, black);
  label(c, "TOUCHDOWN", w / 2, 47, theme.accent, 26);
}
