import { rank, skaters, decks } from "./career.mjs?v=crew50";
export const PI = Math.PI,
  TAU = PI * 2,
  limit = (n, a, b) => Math.max(a, Math.min(b, n));
export const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const direction = (a, b) => Math.atan2(b.x - a.x, b.z - a.z);
const wrap = (x) => Math.atan2(Math.sin(x), Math.cos(x));
export const names = [
  "You",
  "Salt",
  "Riptide",
  "Sable",
  "Redfin",
  "Briar",
  "Pearl",
  "Fang",
  "Skipper",
  "Rogue",
  "Pike",
  "Jinx",
  "Patch",
  "Nova",
  "Gale",
  "Bones",
  "Finn",
  "Dagger",
  "Brine",
  "Anchor",
  "Calico",
  "Minnow",
  "Ivy",
  "Hook",
  "Grit",
  "Cove",
  "Squall",
  "Reef",
  "Claw",
  "Jade",
  "Flint",
  "Boots",
  "Crow",
  "Dusk",
  "Jet",
  "Echo",
  "Blue",
  "Gull",
  "Cinder",
  "Kelp",
  "Rebel",
  "Scar",
  "Tide",
  "Rust",
  "Spike",
  "Glow",
  "Finch",
  "Dune",
  "Mako",
  "Wren",
];
export const radius = 62;
const distance2 = (a, b) => (a.x - b.x) ** 2 + (a.z - b.z) ** 2;
// Eight-metre cells bound the number of obstacles and pickups tested per pirate.
const cell = (x, z) => Math.floor(x / 8) + 32 * Math.floor(z / 8);
function insert(grid, item) {
  const key = cell(item.x, item.z);
  if (!grid.has(key)) grid.set(key, []);
  grid.get(key).push(item);
}
function nearby(grid, p, range) {
  const result = [];
  for (let z = Math.floor((p.z - range) / 8); z <= Math.floor((p.z + range) / 8); z++) {
    for (let x = Math.floor((p.x - range) / 8); x <= Math.floor((p.x + range) / 8); x++) {
      const list = grid.get(x + 32 * z);
      if (list) for (const b of list) result.push(b);
    }
  }
  return result;
}
function drop(m, item) {
  m.items.push(item);
  insert(m.loot, item);
}
export function random(seed) {
  return () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
}
export function difficulty(rp, ranked = true) {
  const s = limit(rp / 2100, 0, 1);
  if (ranked)
    return {
      reaction: 0.215 - 0.135 * s,
      speed: 6.78 + 0.77 * s,
      precision: 0.34 - 0.29 * s,
      dodge: 0.46 + 0.44 * s,
      charge: 0.54 + 0.41 * s,
      aggression: 0.69 + 0.3 * s,
      cooldown: 0.69 - 0.14 * s,
      damage: 0.94 + 0.06 * s,
    };
  return {
    cooldown: 0.92,
    damage: 0.83,
    reaction: 0.48,
    speed: 5.18,
    precision: 0.84,
    dodge: 0.04,
    charge: 0.08,
    aggression: 0.28,
  };
}
function layout(park) {
  const chests = [],
    blocks = [];
  const treasure = (x, z) => chests.push({ x, z, hp: 2 });
  const crate = (x, z, r = 1.25) => blocks.push({ x, z, r });
  if (park === 1) {
    // Two cargo lanes and a pair of central treasure caches.
    for (const side of [-1, 1]) {
      for (const x of [-14, 0, 14]) treasure(x, side * 14);
      for (const z of [-7, 7]) treasure(side * 20, z);
      for (const z of [-16, -11, -6, 6, 11, 16]) crate(side * 7, z, 1.34);
      for (const x of [-14, 14]) crate(x, side * 2, 1.13);
      crate(side * 20, 0);
    }
  } else {
    const count = park === 2 ? 6 : 8;
    for (let i = 0; i < count; i++) {
      const a = (i * TAU) / count;
      const r = park === 2 ? 13 : i % 2 ? 20 : 14;
      treasure(Math.sin(a) * r, Math.cos(a) * r);
      const b = a + PI / count;
      const t = park === 2 ? 18 : i % 2 ? 12 : 21;
      crate(Math.sin(b) * t, Math.cos(b) * t);
      crate(Math.sin(b) * 30, Math.cos(b) * 30, 1.04);
      if (park === 2) crate(Math.sin(b) * 8, Math.cos(b) * 8, 0.92);
    }
  }
  treasure(0, 0);
  // Three distinct outer routes, keeping the original landmarks at the centre.
  for (let i = 0; i < 18; i++) {
    const a = (i * TAU) / 18 + 0.15;
    const r = park === 2 ? 39 : park === 1 ? 38 + (i % 3) * 3 : 36 + (i % 2) * 7;
    const stash = point(a, r);
    treasure(stash.x, stash.z);
    for (const side of [-1, 1]) {
      const post = point(a + side * (park === 1 ? 0.078 : 0.105), r + (park === 2 ? side * 3 : 1));
      crate(post.x, post.z, i % 2 ? 1.2 : 1.42);
    }
    if (i % 2 === 0) {
      const lookout = point(a, 55);
      crate(lookout.x, lookout.z, 1.55);
    }
  }
  return { blocks, chests };
}
const point = (a, r) => ({ x: r * Math.sin(a), z: r * Math.cos(a) });
export function makeMatch(profile, seed = Math.random() * 4294967296) {
  const rng = random(seed),
    split = profile.mode === "split",
    ranked = profile.mode === "ranked",
    park = profile.park;
  const terrain = layout(park);
  const obstacles = new Map();
  for (const b of [...terrain.blocks, ...terrain.chests]) insert(obstacles, b);
  // P2 starts opposite P1 on the outer ring.
  const players = names.map((name, id) => {
    const [start, count, r] = id < 30 ? [0, 30, 49] : id < 44 ? [30, 14, 31] : [44, 6, 17];
    const theta = ((id - start) * TAU) / count + (start ? 0.27 : 0);
    let pos = point(theta, r);
    for (let n = 0; n < 24; n++) {
      if (!nearby(obstacles, pos, 4).some((b) => dist(pos, b) < (b.r || 1) + 1.8)) break;
      pos = point(theta + Math.sin(n * 2.4) * 0.085, r + Math.cos(n * 2.4) * 3.4);
    }
    return {
      id,
      name: split && id === 0 ? "P1" : split && id === 15 ? "P2" : name,
      human: !id || (split && id === 15),
      ...pos,
      y: 0,
      angle: theta + PI,
      vx: 0,
      vz: 0,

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

      stun: 0,
      hit: 0,
      shield: 0,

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
      skater:
        split && id === 15
          ? (profile.skater + 1) % skaters.length
          : id
            ? (id + Math.floor(rng() * 7)) % skaters.length
            : profile.skater,
      deck: id ? id % decks.length : profile.deck,
    };
  });
  const m = {
    rng,
    players,
    seed,
    ranked,
    split,
    park,
    elapsed: 0,
    alive: players.length,
    place: 0,
    ring: radius,
    tier: rank(profile.rp).tier,
    skill: difficulty(profile.rp, ranked),
    obstacles,
    loot: new Map(),
    items: [],
    events: [],
    log: [],
    ...terrain,
  };
  for (let i = 0; i < 365; i++) {
    const pos = point(rng() * TAU, Math.sqrt(rng()) * (radius - 3));
    if (m.blocks.some((b) => dist(pos, b) < b.r + 1) || m.chests.some((p) => dist(pos, p) < 3.2)) continue;
    drop(m, { ...pos, type: i < 27 ? "heal" : i < 50 ? "guard" : "bolt", value: 1, phase: rng() * TAU });
  }
  for (const z of [47, 45.5, 44, 42.5]) {
    drop(m, { x: 0, z, type: "bolt", value: 1, phase: 0 });
    if (split) drop(m, { x: 0, z: -z, type: "bolt", value: 1, phase: 0 });
  }
  return m;
}
function emit(m, p, type, amount = 0) {
  m.events.push({ x: p.x, z: p.z, y: p.y || 0, id: p.id, type, amount });
}
function gain(m, p, n) {
  p.xp += n;
  while (p.level < 6 && p.xp >= p.level * 5) {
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
  const drops = 4 + p.level;
  for (let i = 0; i < drops; i++) {
    const a = (i / drops) * TAU;
    drop(m, {
      x: p.x + Math.sin(a) * 1.3,
      z: p.z + Math.cos(a) * 1.3,
      phase: a,
      type: i === 0 ? "heal" : "bolt",
      value: 2,
    });
  }
  p.place = m.alive + 1;
  p.cause = killer?.name || "The storm";
  p.killer = killer?.id;
  if (p.human && (!m.split || (!m.players[0].alive && !m.players[15].alive))) {
    m.focus = p.id;
    m.place = p.place;
    m.cause = p.cause;
  } else if (m.alive === 1) {
    const winner = m.players.find((q) => q.alive);
    if (winner?.human) {
      winner.place = 1;
      m.focus = winner.id;
      m.place = 1;
    }
  }
}
// Growth changes both weapon reach and the space each pirate occupies.
export const scaleFor = (p) => 1 + 0.14 * (p.level - 1);
export const reachFor = (p, charge) => 3.1 + charge * 1.95 + (p.level - 1) * 0.39;
function strike(m, p, charge) {
  const reach = reachFor(p, charge);
  p.attack = 0.33;
  p.wind = charge;
  p.cd = (!p.human ? m.skill.cooldown : 0.55) + charge * 0.38;
  p.hold = 0;
  p.kind = charge > 0.38 ? "heavy" : "slash";
  p.reach = reach;
  emit(m, p, p.kind);
  // Each chest can be broken with two swipes or one charged blow.
  for (const chest of m.chests) {
    if (chest.hp <= 0 || dist(chest, p) > reach) continue;
    chest.hp = Math.max(0, chest.hp - (charge > 0.38 ? 2 : 1));
    if (chest.hp) {
      emit(m, p, "crack");
      continue;
    }
    p.tricks++;
    p.bolts += 3;
    gain(m, p, 3);
    emit(m, p, "treasure", 3);
    for (let i = 0; i < 7; i++) {
      const a = (i * TAU) / 7;
      drop(m, {
        x: chest.x + Math.sin(a) * 2.35,
        z: chest.z + Math.cos(a) * 2.35,
        type: i === 0 ? "guard" : "bolt",
        value: 1,
        phase: a,
      });
    }
  }
  for (const q of m.players) {
    if (m.place || !q.alive || p === q || q.dash > 0.08 || dist(p, q) > reach) continue;
    const a = direction(p, q);
    const hit = Math.round(
      (22 + charge * 32 + (p.level - 1) * 3) * (q.shield > 0 ? 0.49 : 1) * (!p.human ? m.skill.damage : 1),
    );
    q.hp -= hit;
    q.hit = 0.25;
    q.lastHitter = p;
    q.lastHit = m.elapsed;
    q.stun = 0.115 + charge * 0.14;
    q.hold = 0;
    const force = 8 + charge * 13;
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
    const d = distance2(p, q);
    if (d < near) {
      enemy = q;
      near = d;
    }
  }
  near = Math.sqrt(near);
  const hurt = p.hp < p.max * 0.5;
  for (const q of nearby(m.loot, p, 11)) {
    if (q.type === "heal" && p.hp >= p.max) continue;
    const d =
      dist(p, q) *
      (q.type === "heal" && hurt
        ? m.ranked
          ? 0.18
          : 0.34
        : m.ranked && q.type === "guard" && !p.shield
          ? 0.45
          : 1);
    if (d < cost && Math.hypot(q.x, q.z) < m.ring - 1) {
      loot = q;
      cost = d;
    }
  }
  for (const chest of m.chests) {
    if (!chest.hp || Math.hypot(chest.x, chest.z) > m.ring - 1) continue;
    const d = dist(p, chest) * 0.55;
    if (d < cost) {
      loot = chest;
      cost = d;
    }
  }
  const edge = Math.hypot(p.x, p.z) > Math.max(1.7, m.ring - 2.8);
  const punish = m.ranked && enemy && (enemy.cd > 0.25 || enemy.hp < enemy.max * 0.35) && near < 9;
  const recover = m.ranked && hurt && loot?.type === "heal" && cost < 1.4 && near > 3.4;
  const attack = enemy && !recover && (punish || near < 5 || near < cost * (0.8 + s.aggression) || m.alive < 4);
  const dest = edge ? { x: 0, z: 0 } : attack ? enemy : loot || enemy;
  if (!dest) return;
  let a = direction(p, dest) + (r() - 0.5) * s.precision;
  if (m.ranked && attack && !edge && near > 3) {
    // Lead a moving rival, but let a change of direction beat the pursuit.
    const lead = Math.min(0.38, near * 0.045);
    a = direction(p, { x: enemy.x + enemy.vx * lead, z: enemy.z + enemy.vz * lead }) + (r() - 0.5) * s.precision;
  }
  if (attack && !edge && near < 2.6) a += PI * (p.id % 2 ? 0.48 : -0.48);
  const threat = enemy && (enemy.hold > 0.24 || enemy.attack > 0.2);
  p.dashIntent = false;
  if (m.ranked && !edge && !p.dashCD && near < reachFor(enemy, 1) + 0.3 && enemy.hold > 0.38 && r() < s.dodge) {
    a = direction(p, enemy) + PI + (p.id % 2 ? 0.35 : -0.35);
    p.dashIntent = true;
  } else if (m.ranked && !edge && punish && near > 4.8 && !p.cd && !p.hold && !p.dashCD) {
    p.dashIntent = true;
  } else if (!m.ranked && !edge && near < 4 && threat && r() < s.dodge) {
    a = direction(p, enemy) + PI;
    p.dashIntent = true;
  } else if ((edge || (near > 5 && near < 8 && attack)) && r() < s.aggression * 0.35) p.dashIntent = true;
  for (const block of nearby(m.obstacles, p, 4)) {
    if (!block.r) continue;
    if (dist(block, p) > block.r + 2.1) continue;
    const turn = wrap(direction(p, block) - a);
    if (Math.abs(turn) < 1.06) a += turn > 0 ? -1.15 : 1.15;
  }
  if (p.move < 0.4 && !edge && r() > 0.5) a += 1.2;
  p.dx = Math.sin(a);
  p.dz = Math.cos(a);
  const targetDistance = dest.hp && dest === loot ? dist(dest, p) : near;
  if (m.ranked && p.hold && targetDistance <= reachFor(p, p.hold / 0.78) && (p.hold >= 0.33 || enemy?.hp < 22)) {
    p.action = "tap";
    return;
  }
  p.action =
    targetDistance < reachFor(p, 0) - 0.05
      ? "tap"
      : targetDistance < reachFor(p, 1) + (m.ranked ? 2.1 : 0.85) && r() < s.charge
        ? "charge"
        : "";
}
const timers = ["cd", "dash", "dashCD", "stun", "attack", "hit", "shield"];
function movement(m, p, dt, input) {
  if (!p.human) bot(m, p, dt);
  for (const k of timers) p[k] = Math.max(0, p[k] - dt);
  let dx = !p.human ? p.dx : input.x || 0,
    dz = !p.human ? p.dz : input.z || 0;
  const len = Math.hypot(dx, dz);
  if (len > 1) {
    dx /= len;
    dz /= len;
  }
  const dash = !p.human ? p.dashIntent : input.dash;
  p.dashIntent = false;
  if (dash && !p.stun && !p.dashCD) {
    const a = len > 0.05 ? Math.atan2(dx, dz) : p.angle;
    p.vx = Math.sin(a) * 23;
    p.vz = Math.cos(a) * 23;
    p.dash = 0.225;
    p.dashCD = 2.35;
    p.hold = 0;
    emit(m, p, "dash");
  }
  if (!p.stun && !p.dash) {
    const speed = (!p.human ? m.skill.speed : 7.55) * (p.hold ? 0.66 : 1);
    const accel = 1 - Math.exp(-dt * 15.4);
    p.vx += (dx * speed - p.vx) * accel;
    p.vz += (dz * speed - p.vz) * accel;
    if (len > 0.08) p.angle += wrap(Math.atan2(dx, dz) - p.angle) * Math.min(1, dt * 14);
  }
  p.x += p.vx * dt;
  p.z += p.vz * dt;
  p.move = Math.min(1, Math.hypot(p.vx, p.vz) / 7);
  for (const b of nearby(m.obstacles, p, 3)) {
    if (b.hp === 0) continue;
    const min = (b.r || 0.91) + 0.48 * scaleFor(p);
    if (distance2(p, b) >= min * min) continue;
    const a = direction(b, p);
    p.x = b.x + Math.sin(a) * min;
    p.z = b.z + Math.cos(a) * min;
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
  if (!p.stun && !p.dash && !p.cd) {
    if (!p.human) {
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
export function rebuildIndex(m) {
  m.obstacles.clear();
  m.loot.clear();
  for (const b of [...m.blocks, ...m.chests]) insert(m.obstacles, b);
  for (const b of m.items) insert(m.loot, b);
}
export function step(m, dt, input = {}) {
  if (m.place) return;
  m.elapsed += dt;
  if (m.elapsed > 10) m.ring = Math.max(0, m.ring - dt * (m.alive <= 4 ? 1.4 : m.alive <= 12 ? 0.88 : 0.57));
  for (const p of m.players) {
    if (!p.alive || m.place) continue;
    movement(m, p, dt, p.human && p.id ? input.second || {} : input);
    if (!p.alive || m.place) continue;
    for (const q of m.players) {
      if (q.id <= p.id || !q.alive) continue;
      if (Math.abs(p.x - q.x) > 2 || Math.abs(p.z - q.z) > 2) continue;
      const min = 0.57 * (scaleFor(p) + scaleFor(q));
      const d = dist(p, q);
      if (d < min) {
        const a = direction(p, q),
          diff = (min - d) * 0.5;
        p.x -= Math.sin(a) * diff;
        p.z -= Math.cos(a) * diff;
        q.x += Math.sin(a) * diff;
        q.z += Math.cos(a) * diff;
      }
    }
    for (const b of nearby(m.loot, p, 1.42)) {
      if (Math.abs(b.x - p.x) > 1.42 || Math.abs(b.z - p.z) > 1.42 || dist(p, b) > 1.42) continue;
      if (b.type === "bolt") {
        p.bolts += b.value;
        gain(m, p, b.value);
      } else if (b.type === "heal") {
        if (p.hp >= p.max) continue;
        p.hp = Math.min(p.max, p.hp + 31);
      } else p.shield = 7;
      emit(m, p, b.type, b.value);
      const list = m.loot.get(cell(b.x, b.z));
      list.splice(list.indexOf(b), 1);
      const index = m.items.indexOf(b);
      m.items[index] = m.items.at(-1);
      m.items.pop();
    }
  }
}
