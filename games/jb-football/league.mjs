import { random, shuffle } from "../studio/studio.mjs";
export const teams = [
  ["Portland", "Comets", "POR", "#35e2ca", 72, 68],
  ["Milwaukee", "Ironclads", "MIL", "#ffc45b", 71, 81],
  ["Birmingham", "Blaze", "BIR", "#ff704c", 87, 69],
  ["Salt Lake", "Summit", "SLC", "#84cafa", 67, 76],
  ["Austin", "Rattlers", "AUS", "#bcdf44", 79, 75],
  ["Columbus", "Arrows", "COL", "#ff779e", 70, 64],
  ["Brooklyn", "Boroughs", "BKN", "#c08eff", 90, 85],
  ["Orlando", "Orbits", "ORL", "#7c9bff", 74, 68],
  ["San Diego", "Breakers", "SD", "#55aefe", 82, 74],
  ["Memphis", "Rhythm", "MEM", "#fa98db", 76, 81],
  ["Anchorage", "Aurora", "ANC", "#73f698", 65, 70],
  ["Richmond", "Royals", "RIC", "#f8be65", 85, 75],
].map(([city, name, code, color, off, def], id) => ({ city, name, code, color, off, def, id }));
export const slots = ["QB", "RB", "WR", "WR", "TE", "OL", "DL", "LB", "DB", "K"];
export const jobs = {
  QB: "Throw distance and accuracy",
  RB: "Speed and contact balance",
  WR: "Route speed and hands",
  TE: "Inside routes and blocking",
  OL: "Pass protection and rushing lanes",
  DL: "Run stops and sacks",
  LB: "Tackling and forced turnovers",
  DB: "Coverage and interceptions",
  K: "Kicking range and accuracy",
};
export const upgrades = [
  ["Grandstand", "Earn 2 extra credits per game."],
  ["Practice field", "Add 4 XP for every active player each week."],
  ["Recovery room", "Restore 5 extra fitness each week and reduce injury risk."],
  ["Film lab", "Improve defensive reads by 3 points."],
];
export const first =
  "Ari Jalen Nico Arlo Mateo Miles Finn Eric Cameron Devon Cruz Nate Dean Zeke Wade Julian Levi Ellis Rory Rex Carlos Malik Ari Kai Eddie Gus Leo Remy Max Ronan".split(
    " ",
  );
const last =
  "Stone Park North Rowe Evans Davis Price Lee Bennett Shaw Flynn West Hughes Ames Young King Ward Moon Boone Moss Reed Fenn Bryant Torres Quinn Khan Castro Cruz Silva Hill Dunn Vega Ross Cheng Moss Hart Liu Wolf Graham Harris Moss Bell Murphy".split(
    " ",
  );
export const cap = 135;
export const rand = (a, b, rng = Math.random) => Math.floor(rng() * (b - a + 1)) + a;
const pick = (a, rng) => a[rand(0, a.length - 1, rng)];
export const salary = (n) => Math.round(4 + (n - 50) * 0.41);
function player(pos, id, rng, rookie = false) {
  const rating = rand(61, rookie ? 79 : 83, rng);
  return {
    id,
    pos,
    name: pick(first, rng) + " " + pick(last, rng),
    age: rookie ? 21 : rand(22, 31, rng),
    rating,
    potential: Math.min(99, rating + rand(rookie ? 12 : 4, 24, rng)),
    pay: rookie ? 7 : salary(rating),
    years: rookie ? 3 : rand(1, 3, rng),
    fitness: 100,
    injury: 0,
    xp: 0,
    stats: { yards: 0, td: 0, stops: 0 },
  };
}
export function table() {
  return teams.map((t) => ({ id: t.id, w: 0, l: 0, pts: 0, against: 0 }));
}
export function standings(c) {
  return [...c.table].sort(
    (a, b) => b.w - a.w || b.pts - b.against - (a.pts - a.against) || b.pts - a.pts || a.id - b.id,
  );
}
export function fixtures(c) {
  if (c.week > 11) return c.bracket;
  const ids = c.order.slice();
  for (let i = 1; i < c.week; i++) ids.splice(1, 0, ids.pop());
  return ids.slice(0, 6).map((id, j) => [id, ids[11 - j]]);
}
export function rival(c) {
  return fixtures(c)
    .find((pair) => pair.includes(c.team))
    ?.find((id) => id !== c.team);
}
export const payroll = (c) => c.roster.reduce((n, p) => n + (p?.pay || 0), 0);
export function skills(c) {
  const rank = c.roster.map((p) => (p && !p.injury ? Math.round(p.rating * (0.7 + 0.003 * p.fitness)) : 51));
  return {
    rank,
    off: Math.round(rank.slice(0, 6).reduce((s, n) => s + n) / 6),
    def: Math.round((rank[6] + rank[7] + rank[8]) / 3) + c.buildings[3] * 3,
  };
}
function market(c, rng = Math.random) {
  c.market = slots.map((pos) => player(pos, c.next++, rng));
}
export function career(team, seed = Date.now(), difficulty = 1) {
  const rng = random(seed);
  const c = {
    team,
    season: 1,
    week: 1,
    order: shuffle(
      teams.map((t) => t.id),
      rng,
    ),
    table: table(),
    bracket: [],
    log: [],
    roster: slots.map((pos, i) => player(pos, i, rng)),
    next: 10,
    credits: 28,
    fans: 42,
    buildings: [0, 0, 0, 0],
    history: [],
    cups: 0,
    market: [],
    difficulty,
    game: null,
  };
  while (payroll(c) > cap) c.roster.reduce((a, b) => (a.pay > b.pay ? a : b)).pay--;
  market(c, rng);
  return c;
}
export function sign(c, index, p) {
  if (!p || p.pos !== slots[index] || c.game || payroll(c) - (c.roster[index]?.pay || 0) + p.pay > cap)
    return false;
  const draft = c.draft?.includes(p);
  const fee = draft ? 0 : Math.max(4, p.pay - 5);
  if ((draft && !c.picks) || (!draft && !c.market.includes(p)) || c.credits < fee) return false;
  c.credits -= fee;
  c.roster[index] = p;
  if (draft) c.picks--;
  c.market = c.market.filter((other) => other.id !== p.id);
  if (draft) c.draft = c.draft.filter((other) => other.id !== p.id);
  return true;
}
function record(c, a, b, x, y) {
  const l = c.table[a],
    r = c.table[b];
  l.pts += x;
  l.against += y;
  r.pts += y;
  r.against += x;
  l[x > y ? "w" : "l"]++;
  r[y > x ? "w" : "l"]++;
}
function schedule(c, result) {
  const wins = [];
  for (const [a, b] of fixtures(c)) {
    let x, y;
    if (result && [a, b].includes(c.team)) {
      x = result[a === c.team ? 0 : 1];
      y = result[a === c.team ? 1 : 0];
    } else {
      const score = (a, b) => Math.max(3, rand(10, 35) + Math.round((teams[a].off - teams[b].def) * 0.42));
      x = score(a, b);
      y = score(b, a);
      if (x === y) x += 3;
    }
    if (c.week <= 11) record(c, a, b, x, y);
    wins.push(x > y ? a : b);
    c.log.push([c.week, a, b, x, y]);
  }
  if (c.week === 11) {
    const top = standings(c)
      .slice(0, 4)
      .map((t) => t.id);
    c.bracket = [
      [top[0], top[3]],
      [top[1], top[2]],
    ];
  } else if (c.week === 12) c.bracket = [wins];
  c.week++;
  if (c.week === 14) {
    const champion = wins[0];
    c.history.push({ champion, season: c.season, ...c.table[c.team] });
    if (champion === c.team) {
      c.cups++;
      c.credits += 30;
    }
    c.draft = slots.map((pos) => player(pos, c.next++, Math.random, true));
    c.picks = 2;
    for (let i = 0; i < c.roster.length; i++) {
      const p = c.roster[i];
      if (!p) continue;
      p.age++;
      p.years--;
      p.injury = 0;
      p.fitness = 100;
      if (p.age > 31) p.rating = Math.max(50, p.rating - rand(1, 4));
      if (!p.years || p.age > 37) c.roster[i] = null;
    }
  }
}
export function finishWeek(c, g) {
  const win = g.score[0] > g.score[1];
  const reward = 6 + (win ? 5 : 0) + c.buildings[0] * 2 + Math.floor(c.fans / 25);
  const notes = [];
  c.credits += reward;
  c.fans = Math.max(5, Math.min(100, c.fans + (win ? 6 : -4)));
  c.roster.forEach((p, i) => {
    if (!p) return;
    if (p.injury) {
      p.injury--;
      p.fitness = 100;
      return;
    }
    const stats = g.players[i];
    for (const k in p.stats) p.stats[k] += stats[k];
    p.xp +=
      12 +
      (win ? 6 : 0) +
      c.buildings[1] * 4 +
      Math.min(15, stats.td * 4 + stats.stops * 2 + Math.floor(Math.max(0, stats.yards) / 10));
    if (p.xp >= 60 && p.rating < p.potential) {
      p.rating++;
      p.xp -= 60;
      notes.push(p.name + " gained 1 OVR.");
    }
    p.fitness = Math.max(55, Math.min(100, p.fitness - rand(3, 12) + 5 * c.buildings[2]));
    if (Math.random() < (105 - p.fitness) * 0.002 * (1 - c.buildings[2] * 0.24)) {
      p.injury = rand(1, 2);
      notes.push(p.name + " out for " + p.injury + " game" + (p.injury === 1 ? "" : "s") + ".");
    }
  });
  c.game = null;
  schedule(c, g.score);
  while (c.week < 14 && rival(c) == null) schedule(c);
  if (c.week < 14) market(c);
  return { reward, notes, win };
}
export function nextSeason(c) {
  c.week = 1;
  c.season++;
  c.log = [];
  c.order = shuffle(c.order, Math.random);
  c.bracket = [];
  c.table = table();
  delete c.draft;
  delete c.picks;
  market(c);
}
export function validate(c) {
  return (
    c &&
    teams[c.team] &&
    Number.isInteger(c.week) &&
    c.week >= 1 &&
    c.week <= 14 &&
    c.roster?.length === 10 &&
    c.roster.every((p, i) => !p || (p.pos === slots[i] && /^[A-Za-z ]{1,32}$/.test(p.name))) &&
    c.order?.length === 12 &&
    c.table?.length === 12 &&
    Array.isArray(c.market) &&
    Array.isArray(c.history)
  );
}
