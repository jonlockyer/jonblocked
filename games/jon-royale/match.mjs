import { rank } from "./career.mjs";
export const PI = Math.PI,
  TAU = PI * 2,
  limit = (n, a, b) => Math.max(a, Math.min(b, n));
export const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const direction = (a, b) => Math.atan2(b.x - a.x, b.z - a.z);
const wrap = (x) => Math.atan2(Math.sin(x), Math.cos(x));
export const names = [
  "You",
  "Kicks",
  "Dizzy",
  "Spray",
  "Karma",
  "Reverb",
  "Shifty",
  "Spoke",
  "Nitro",
  "Zinc",
  "Pixel",
  "Jinx",
  "Patch",
  "Nova",
  "Vansh",
  "Bones",
];
export const radius = 36;
export function random(seed) {
  return () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
}
export function difficulty(rp) {
  const s = limit(rp / 2100, 0, 1);
  return {
    reaction: 0.48 - 0.385 * s,
    speed: 5.18 + 2.15 * s,
    precision: 0.84 - 0.76 * s,
    dodge: 0.04 + 0.67 * s,
    charge: 0.08 + 0.59 * s,
    aggression: 0.28 + 0.7 * s,
  };
}
function layout(park) {
  const pads = [],
    blocks = [];
  const ramp = (x, z, a) => pads.push({ x, z, a, w: 5, d: 4.6 });
  const crate = (x, z, r = 1.25) => blocks.push({ x, z, r });
  if (park === 1) {
    // Docks have parallel jump lanes with open spaces between rows of containers.
    for (const side of [-1, 1]) {
      for (const x of [-14, 0, 14]) ramp(x, side * 14, side > 0 ? PI : 0);
      for (const z of [-7, 7]) ramp(side * 20, z, (-side * PI) / 2);
      for (const z of [-16, -11, -6, 6, 11, 16]) crate(side * 7, z, 1.34);
      for (const x of [-14, 14]) crate(x, side * 2, 1.13);
      crate(side * 20, 0);
    }
  } else {
    const count = park === 2 ? 6 : 8;
    for (let i = 0; i < count; i++) {
      const a = (i * TAU) / count;
      const r = park === 2 ? 13 : i % 2 ? 20 : 14;
      // Angled ramps form a circuit around the plaza.
      ramp(Math.sin(a) * r, Math.cos(a) * r, a + PI - (park === 2 ? 1.18 : 0));
      const b = a + PI / count;
      const t = park === 2 ? 18 : i % 2 ? 12 : 21;
      crate(Math.sin(b) * t, Math.cos(b) * t);
      crate(Math.sin(b) * 30, Math.cos(b) * 30, 1.04);
      if (park === 2) crate(Math.sin(b) * 8, Math.cos(b) * 8, 0.92);
    }
  }
  return { blocks, pads };
}
const point = (a, r) => ({ x: r * Math.sin(a), z: r * Math.cos(a) });
export function makeMatch(profile, seed = Math.random() * 4294967296) {
  const rng = random(seed),
    ranked = profile.mode === "ranked",
    park = profile.park;
  const players = names.map((name, id) => {
    const theta = (id * TAU) / 16;
    const pos = point(theta, id ? 24 + rng() * 4 : 24);
    return {
      id,
      name,
      ...pos,
      y: 0,
      angle: theta + PI,
      vx: 0,
      vz: 0,
      vy: 0,
      hp: 100,
      max: 100,
      alive: true,
      kos: 0,
      bolts: 0,
      tricks: 0,
      charged: 0,
      xp: 0,
      level: 1,
      cd: 0,
      hold: 0,
      attack: 0,
      dash: 0,
      boost: 0,
      stun: 0,
      hit: 0,
      shield: 0,
      air: 0,
      think: rng() * 0.3,
      lastHitter: null,
      lastHit: -10,
      dx: 0,
      dz: 0,
      move: 0,
      action: "",
      wind: 0,
      dashCD: 0,
      phase: rng() * TAU,
      drop: 0,
      skater: id ? (id + Math.floor(rng() * 7)) % 12 : profile.skater,
      deck: id ? id % 12 : profile.deck,
    };
  });
  const m = {
    rng,
    players,
    seed,
    ranked,
    park,
    elapsed: 0,
    alive: 16,
    place: 0,
    ring: radius,
    tier: rank(profile.rp).tier,
    skill: difficulty(ranked ? profile.rp : 0),
    items: [],
    events: [],
    log: [],
    ...layout(park),
  };
  for (let i = 0; i < 123; i++) {
    const pos = point(rng() * TAU, Math.sqrt(rng()) * 33);
    if (m.blocks.some((b) => dist(pos, b) < b.r + 1) || m.pads.some((p) => dist(pos, p) < 3.2)) continue;
    m.items.push({ ...pos, type: i < 10 ? "heal" : i < 18 ? "guard" : "bolt", value: 1, phase: rng() * TAU });
  }
  for (const z of [21.7, 20.2, 18.7, 17.2]) m.items.push({ x: 0, z, type: "bolt", value: 1, phase: 0 });
  return m;
}
function emit(m, p, type, amount = 0) {
  m.events.push({ x: p.x, z: p.z, y: p.y || 0, id: p.id, type, amount });
}
function gain(m, p, n) {
  p.xp += n;
  if (p.level < 6 && p.xp >= p.level * 5) {
    p.xp -= p.level * 5;
    p.level++;
    p.max += 15;
    p.hp = Math.min(p.max, p.hp + 25);
    emit(m, p, "level", p.level);
  }
}
function lose(m, p, by) {
  if (!p.alive) return;
  p.hp = 0;
  p.alive = false;
  m.alive--;
  p.drop = m.elapsed;
  emit(m, p, "out");
  const killer = by?.alive ? by : null;
  m.log.unshift({ who: killer?.name || "Storm", out: p.name, t: m.elapsed });
  m.log.length = Math.min(4, m.log.length);
  if (killer) {
    killer.kos++;
    killer.hp = Math.min(killer.max, killer.hp + 16);
    gain(m, killer, 4);
    emit(m, killer, "ko", p.name);
  }
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * TAU;
    m.items.push({
      x: p.x + Math.sin(a) * 1.3,
      z: p.z + Math.cos(a) * 1.3,
      phase: a,
      type: i === 0 ? "heal" : "bolt",
      value: 2,
    });
  }
  if (!p.id) {
    m.place = m.alive + 1;
    m.cause = killer?.name || "The storm";
  } else if (m.alive === 1 && m.players[0].alive) m.place = 1;
}
function strike(m, p, charge, slam = false) {
  const reach = slam ? 4.35 : 3.1 + charge * 1.95 + (p.level - 1) * 0.22;
  p.attack = 0.33;
  p.wind = charge;
  p.cd = slam ? 0.4 : (p.id ? 0.92 : 0.55) + charge * 0.38;
  p.hold = 0;
  p.kind = slam ? "slam" : charge > 0.38 ? "heavy" : "spin";
  p.reach = reach;
  emit(m, p, p.kind);
  for (const q of m.players) {
    if (m.place || !q.alive || p === q || q.y > 1.7 || q.dash > 0.08 || dist(p, q) > reach) continue;
    const a = direction(p, q);
    const hit = Math.round(
      ((slam ? 40 : 22) + charge * 32 + (p.level - 1) * 3) * (q.shield > 0 ? 0.49 : 1) * (p.id ? 0.83 : 1),
    );
    q.hp -= hit;
    q.hit = 0.25;
    q.lastHitter = p;
    q.lastHit = m.elapsed;
    q.stun = 0.115 + charge * 0.14;
    q.hold = 0;
    const force = 8 + charge * 13 + (slam ? 5 : 0);
    q.vx = Math.sin(a) * force;
    q.vz = Math.cos(a) * force;
    emit(m, q, "hit", hit);
    if (charge > 0.38) p.charged++;
    if (q.hp <= 0) lose(m, q, p);
  }
}
function bot(m, p, dt) {
  const s = m.skill;
  p.think -= dt;
  if (p.think > 0) return;
  const r = m.rng;
  p.think = s.reaction * (0.73 + r() * 0.55);
  let enemy = null,
    near = 1e5,
    loot = null,
    cost = 100;
  for (const q of m.players) {
    if (q === p || !q.alive) continue;
    const d = dist(p, q);
    if (d < near) {
      enemy = q;
      near = d;
    }
  }
  for (const q of m.items) {
    if (q.type === "heal" && p.hp >= p.max) continue;
    const d = dist(p, q) * (q.type === "heal" && p.hp < p.max * 0.6 ? 0.34 : 1);
    if (d < cost && Math.hypot(q.x, q.z) < m.ring - 1) {
      loot = q;
      cost = d;
    }
  }
  const edge = Math.hypot(p.x, p.z) > Math.max(1.7, m.ring - 2.8);
  const attack = enemy && (near < 5 || near < cost * (0.8 + s.aggression) || m.alive < 4);
  const dest = edge ? { x: 0, z: 0 } : attack ? enemy : loot || enemy;
  if (!dest) return;
  let a = direction(p, dest) + (r() - 0.5) * s.precision;
  if (attack && !edge && near < 2.6) a += PI * (p.id % 2 ? 0.48 : -0.48);
  const threat = enemy && (enemy.hold > 0.24 || enemy.attack > 0.2);
  p.dashIntent = false;
  if (!edge && near < 4 && threat && r() < s.dodge) {
    a = direction(p, enemy) + PI;
    p.dashIntent = true;
  } else if ((edge || (near > 5 && near < 8 && attack)) && r() < s.aggression * 0.35) p.dashIntent = true;
  for (const block of m.blocks) {
    if (dist(block, p) > block.r + 2.1) continue;
    const turn = wrap(direction(p, block) - a);
    if (Math.abs(turn) < 1.06) a += turn > 0 ? -1.15 : 1.15;
  }
  if (p.move < 0.4 && !edge && r() > 0.5) a += 1.2;
  p.dx = Math.sin(a);
  p.dz = Math.cos(a);
  p.action = near < 3.05 + (p.level - 1) * 0.2 ? "tap" : near < 5.9 && r() < s.charge ? "charge" : "";
}
const timers = ["cd", "dash", "dashCD", "stun", "attack", "hit", "shield", "boost"];
function movement(m, p, dt, input) {
  if (p.id) bot(m, p, dt);
  for (const k of timers) p[k] = Math.max(0, p[k] - dt);
  let dx = p.id ? p.dx : input.x || 0,
    dz = p.id ? p.dz : input.z || 0;
  const len = Math.hypot(dx, dz);
  if (len > 1) {
    dx /= len;
    dz /= len;
  }
  const dash = p.id ? p.dashIntent : input.dash;
  p.dashIntent = false;
  if (dash && !p.stun && !p.dashCD && !p.air) {
    const a = len > 0.05 ? Math.atan2(dx, dz) : p.angle;
    p.vx = Math.sin(a) * 23;
    p.vz = Math.cos(a) * 23;
    p.dash = 0.225;
    p.dashCD = 2.35;
    p.hold = 0;
    emit(m, p, "dash");
  }
  if (!p.stun && !p.dash) {
    const speed = (p.id ? m.skill.speed : 7.55) * (p.hold ? 0.66 : 1) * (p.boost ? 1.27 : 1);
    const accel = 1 - Math.exp(-dt * (p.air ? 2.15 : 9.8));
    p.vx += (dx * speed - p.vx) * accel;
    p.vz += (dz * speed - p.vz) * accel;
    if (len > 0.08) p.angle += wrap(Math.atan2(dx, dz) - p.angle) * Math.min(1, dt * 14);
  }
  p.x += p.vx * dt;
  p.z += p.vz * dt;
  p.move = Math.min(1, Math.hypot(p.vx, p.vz) / 7);
  if (p.air) {
    p.air += dt;
    p.y += p.vy * dt;
    p.vy -= 27 * dt;
    if (p.y <= 0) {
      p.y = p.air = 0;
      p.tricks++;
      p.boost = 1.2;
      strike(m, p, 0, true);
      gain(m, p, 1);
    }
  } else {
    p.y = 0;
    for (const pad of m.pads) {
      const x = p.x - pad.x,
        z = p.z - pad.z;
      const across = x * Math.cos(pad.a) - z * Math.sin(pad.a);
      const forward = x * Math.sin(pad.a) + z * Math.cos(pad.a);
      if (Math.abs(across) > pad.w / 2 || Math.abs(forward) > pad.d / 2) continue;
      p.y = (forward / pad.d + 0.5) * 1.38;
      if (forward > pad.d / 2 - 0.45 && p.vx * Math.sin(pad.a) + p.vz * Math.cos(pad.a) > 2) {
        p.air = dt;
        p.vy = 8.6;
        p.boost = 0.86;
        emit(m, p, "jump");
      }
    }
  }
  if (p.y < 1.25) {
    for (const b of m.blocks) {
      const d = dist(p, b);
      if (d < b.r + 0.48) {
        const a = direction(b, p);
        p.x = b.x + Math.sin(a) * (b.r + 0.48);
        p.z = b.z + Math.cos(a) * (b.r + 0.48);
      }
    }
  }
  const r = Math.hypot(p.x, p.z);
  if (r > radius) {
    p.x *= radius / r;
    p.z *= radius / r;
  }
  if (r > m.ring) {
    p.hp -= dt * (m.ring <= 1 ? 65 : m.ring < 9 ? 19 : 11);
    if (p.hp <= 0) {
      lose(m, p, m.elapsed - p.lastHit < 4 ? p.lastHitter : null);
      return;
    }
  }
  if (!p.air && !p.stun && !p.dash && !p.cd) {
    if (p.id) {
      if (p.action === "tap") {
        strike(m, p, Math.min(1, p.hold / 0.78));
        p.action = "";
      } else if (p.action === "charge" || p.hold) {
        p.hold += dt;
        if (p.hold >= 0.68) strike(m, p, 1);
      }
    } else if (input.hold && !input.release) {
      p.hold = Math.min(0.78, p.hold + dt);
    } else if (input.release || p.hold) strike(m, p, p.hold / 0.78);
  }
}
export function step(m, dt, input = {}) {
  if (m.place) return;
  m.elapsed += dt;
  if (m.elapsed > 10) m.ring = Math.max(0, m.ring - dt * (m.alive <= 3 ? 0.89 : m.alive <= 6 ? 0.57 : 0.345));
  for (const p of m.players) {
    if (!p.alive || m.place) continue;
    movement(m, p, dt, input);
    if (!p.alive || m.place) continue;
    for (const q of m.players) {
      if (q.id <= p.id || !q.alive || p.air || q.air) continue;
      const d = dist(p, q);
      if (d < 1.14) {
        const a = direction(p, q),
          diff = (1.14 - d) * 0.5;
        p.x -= Math.sin(a) * diff;
        p.z -= Math.cos(a) * diff;
        q.x += Math.sin(a) * diff;
        q.z += Math.cos(a) * diff;
      }
    }
    for (let i = m.items.length - 1; i >= 0; i--) {
      const b = m.items[i];
      if (Math.abs(b.x - p.x) > 1.42 || Math.abs(b.z - p.z) > 1.42 || dist(p, b) > 1.42 || p.y > 1.6) continue;
      if (b.type === "bolt") {
        p.bolts += b.value;
        gain(m, p, b.value);
      } else if (b.type === "heal") {
        if (p.hp >= p.max) continue;
        p.hp = Math.min(p.max, p.hp + 31);
      } else p.shield = 7;
      emit(m, p, b.type, b.value);
      m.items.splice(i, 1);
    }
  }
}
