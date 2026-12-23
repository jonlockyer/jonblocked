import { rand, teams, skills, slots } from "./league.mjs";
export const plays = [
  {
    name: "Crossfire",
    type: "Pass",
    routes: [
      [8, 6],
      [17, -8],
      [11, -4],
    ],
  },
  { name: "Stretch", type: "Run", lane: -10 },
  {
    name: "Flood",
    type: "Pass",
    routes: [
      [20, 0],
      [9, -4],
      [5, 8],
    ],
  },
  { name: "Power", type: "Run", lane: 2 },
  {
    name: "Switch",
    type: "Pass",
    routes: [
      [12, 10],
      [21, -1],
      [7, -10],
    ],
  },
  { name: "Sweep", type: "Run", lane: 11 },
];
export const schemes = ["Man", "Zone", "Blitz"];
export const stages = ["Rookie", "Pro", "All-star"];
export function game(c, opp, seconds = 75) {
  return {
    team: c.team,
    opp,
    score: [0, 0],
    touchdowns: 0,
    stats: [0, 0, 0, 0],
    q: 1,
    clock: seconds,
    seconds,
    outs: 3,
    spot: 25,
    down: 1,
    line: 35,
    mode: "kickoff",
    last: "Opening kickoff",
    defense: rand(0, 2),
    wind: rand(-6, 6),
    weather: rand(0, 4),
    ot: 0,
    players: slots.map(() => ({ td: 0, yards: 0, stops: 0 })),
  };
}
const clamp = (n, a, b) => Math.max(a, Math.min(b, n));
export const heading = (g) => (g.q > 4 ? "OT" : "Q" + g.q);
export const yards = (g) => (g.line === 100 ? "Goal" : g.line - g.spot);
export const downLabel = (g) => ["", "1st", "2nd", "3rd", "4th"][g.down] + " & " + yards(g);
export function fieldGoal(g, rating) {
  return 117 - g.spot <= Math.round(34 + rating * 0.32);
}
function fresh(g, spot = 25) {
  g.spot = clamp(Math.round(spot), 1, 99);
  g.line = Math.min(100, g.spot + 10);
  g.down = 1;
}
function change(g, field = 25) {
  g.mode = "defend";
  g.theirSpot = g.q > 4 ? 75 : clamp(field, 1, 99);
}
function advanceClock(g, seconds) {
  if (g.q <= 4) g.clock = Math.max(0, g.clock - seconds);
}
function period(g, afterDefense = false) {
  if (g.mode === "convert") return;
  if (g.q > 4) {
    if (!afterDefense) return;
    if (g.score[0] !== g.score[1]) g.mode = "final";
    else {
      g.ot++;
      fresh(g, 75);
      g.mode = "play";
      g.last += " · OT " + g.ot;
    }
    return;
  }
  if (g.clock > 0) return;
  if (g.q === 4 && g.score[0] !== g.score[1]) {
    g.mode = "final";
    return;
  }
  g.q++;
  g.clock = g.seconds;
  if (g.q === 3) {
    g.outs = 3;
    change(g);
    g.last += " · Halftime";
  }
  if (g.q === 5) {
    g.ot = 1;
    fresh(g, 75);
    g.mode = "play";
    g.last += " · Overtime";
  }
}
export function defend(g, c, choice, random = Math.random) {
  const scout = g.defense,
    skill = skills(c).def - teams[g.opp].off;
  const roll =
    random() * 100 +
    skill * 0.72 +
    (choice === scout ? 17 : -4) +
    (1 - c.difficulty) * 10 -
    (g.theirSpot - 25) * 0.46;
  const score = roll > 54 ? 0 : roll > 33 ? 3 : 7;
  const turnover = roll >= 86;
  g.score[1] += score;
  const stop = choice === 0 ? 6 : choice === 1 ? 8 : 7;
  if (!score) {
    g.players[stop].stops++;
    g.stats[3]++;
  }
  advanceClock(g, rand(12, 24, random));
  g.last =
    score === 7
      ? "Touchdown for " + teams[g.opp].code
      : score === 3
        ? "Opponent field goal"
        : turnover
          ? "Takeaway! Short field."
          : "Defense forced a punt";
  g.mode = score && g.q < 5 ? "kickoff" : "play";
  fresh(g, turnover ? rand(46, 76, random) : score ? 25 : rand(12, 32, random));
  g.defense = rand(0, 2, random);
  period(g, true);
  return score;
}
export function endPlay(g, r) {
  const mode = g.mode,
    returning = mode === "kickoff",
    two = mode === "convert";
  const end = clamp(Math.floor(r.x + 0.4), 0, 100);
  const gain = end - g.spot;
  const who = g.players[r.id ?? 0];
  const passed = r.pass && !r.incomplete && !r.turnover;
  g.defense = rand(0, 2);
  if (returning && !r.knee) advanceClock(g, Math.max(1, r.time));
  if (!two && !returning) {
    advanceClock(g, r.time);
    if (r.pass) g.stats[1]++;
    if (passed) g.stats[0]++;
    if (!r.incomplete && !r.turnover) {
      g.stats[2] += gain;
      who.yards += gain;
      if (passed) g.players[0].yards += gain;
    }
  }
  if (two) {
    const success = end >= 100 && !r.turnover && !r.incomplete;
    if (success) g.score[0] += 2;
    g.last = success ? "Two points!" : "Conversion stopped";
    change(g);
  } else if (r.turnover) {
    g.last = r.turnover;
    change(g, 100 - end);
  } else if (r.incomplete) {
    g.last = "Incomplete pass";
    g.down++;
    g.mode = "play";
  } else if (end === 100) {
    g.score[0] += 6;
    g.touchdowns++;
    who.td++;
    if (passed) g.players[0].td++;
    g.last = "Touchdown!";
    g.mode = "convert";
    fresh(g, 98);
  } else if (returning) {
    fresh(g, Math.max(1, end));
    g.last = r.knee ? "Touchback" : "Return to the " + g.spot;
    g.mode = "play";
  } else if (!end) {
    g.score[1] += 2;
    g.last = "Safety";
    change(g, 40);
  } else {
    g.spot = end;
    g.mode = "play";
    const first = end >= g.line;
    g.last = (r.sack ? "Sack · " : first ? "First down · " : "") + (gain >= 0 ? "+" : "") + gain + " yd";
    if (first) fresh(g, end);
    else g.down++;
  }
  if (g.mode === "play" && g.down > 4) {
    g.last = "Turnover on downs";
    change(g, 100 - g.spot);
  }
  period(g);
}
export function kick(g, good) {
  const extra = g.mode === "convert";
  if (good) g.score[0] += extra ? 1 : 3;
  g.last = (extra ? "Extra point" : "Field goal") + (good ? " is good!" : " missed");
  change(g, good || extra ? 25 : 100 - g.spot + 7);
  if (!extra) advanceClock(g, 4);
  period(g);
}
export function punt(g) {
  const field = 100 - g.spot - rand(36, 52);
  change(g, field <= 0 ? 20 : field);
  advanceClock(g, 6);
  g.last = "Punt · Opponent ball";
  period(g);
}
const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
function chase(p, x, y, speed, dt) {
  const d = Math.hypot(x - p.x, y - p.y) || 0.0001;
  p.x += (x - p.x) * Math.min(1, (speed * dt) / d);
  p.y += (y - p.y) * Math.min(1, (speed * dt) / d);
}
export function snap(g, c, index) {
  const play = plays[index],
    spot = g.mode === "kickoff" ? 6 : g.spot,
    returning = g.mode === "kickoff";
  const rank = skills(c).rank;
  const qb = { x: spot - 3, y: 0, id: 0 };
  const targets = [-12, 12, 3].map((y, i) => ({ x: spot - 0.4, y, id: i + 2 }));
  const blockers = [-4, -2, 0, 2, 4].map((y) => ({ x: spot, y, id: 5 }));
  const rb = { x: spot - 5, y: 2, id: 1 };
  const runner = returning ? { x: spot, y: 0, id: 1 } : play.routes ? qb : rb;
  const offense = returning
    ? [runner, ...blockers.map((b, i) => ({ ...b, x: spot + 9, y: (i - 2) * 6 }))]
    : [...blockers, rb, qb, ...targets];
  const defense = [-3, 0, 3, -11, 10, 4, -6, 13, -14].map((y, i) => ({
    x: spot + (returning ? 23 + Math.abs(i - 4) * 2 : i < 3 ? 1.5 : i < 6 ? 5 : i === 6 ? 10 : 16),
    y,
    delay: 0,
  }));
  if (returning) defense.forEach((d, i) => (d.y = (i - 4) * 4));
  return {
    play,
    index,
    spot,
    rank,
    offense,
    defense,
    targets,
    qb,
    runner,
    phase: !returning && play.routes ? "pass" : "run",
    returning,
    seconds: 0,
    flight: null,
    energy: 1,
    boost: 0,
    cut: 0,
    evaded: 0,
    diff: c.difficulty,
    skill: teams[g.opp].def,
    scheme: g.defense,
    weather: g.weather,
    attempt: false,
    ended: null,
  };
}
export function aim(s, g, x, y) {
  if (s.phase !== "pass") return;
  const range = 16 + s.rank[0] * 0.26,
    dist = Math.hypot(x - s.qb.x, y - s.qb.y);
  const t = clamp(dist / 23, 0.24, 1.55);
  const off = Math.max(0, 87 - s.rank[0]) * 0.053;
  s.flight = {
    x: s.qb.x + (x - s.qb.x) * Math.min(1, range / Math.max(0.01, dist)) + off * (Math.random() - 0.5),
    y: y + (Math.random() - 0.5) * off + g.wind * 0.11 * t,
    time: 0,
    duration: t,
  };
  s.phase = "air";
  s.attempt = true;
}
export function route(s, i, time) {
  const [depth, veer] = s.play.routes?.[i] || [8, 0];
  const travel = time * (5.4 + s.rank[i + 2] * 0.034),
    bend = depth * 0.48;
  const fraction = clamp((travel - bend) / Math.hypot(depth - bend, veer), 0, 1);
  return {
    x: Math.min(105, s.spot + Math.min(travel, bend) + (depth - bend) * fraction),
    y: [-12, 12, 3][i] + veer * fraction,
  };
}
export function lead(s, g, i) {
  if (s.phase !== "pass") return;
  const point = route(s, i, s.seconds + clamp(distance(s.qb, s.targets[i]) / 19, 0.27, 1.3));
  aim(s, g, point.x, point.y);
}
export function cut(s, dir) {
  if (s.phase !== "run" || s.energy < 0.42 || s.cut > 0) return;
  s.energy -= 0.42;
  s.cut = 0.42;
  s.boost = 0.26;
  s.dodge = dir || Math.sign(-s.runner.y) || 1;
}
export function tick(s, dt, input) {
  if (s.ended) return;
  s.seconds += dt;
  const finish = (r = {}) =>
    (s.ended = {
      time: Math.max(3, Math.ceil(s.seconds) + 2),
      id: s.runner.id,
      x: s.runner.x,
      pass: s.attempt,
      ...r,
    });
  const f = s.flight;
  let p = s.runner;
  if (s.phase === "pass" && input.scramble) s.phase = "run";
  if (s.phase === "pass") {
    s.qb.y = clamp(s.qb.y + input.axis * 4.3 * dt, -16, 16);
    s.qb.x = Math.max(s.spot - 5, s.qb.x - dt * 1.4);
  }
  if (s.phase === "run" && !s.returning && !s.attempt) {
    // Lead guard pulls ahead of the back and opens a lane on designed runs.
    const lane = s.play.lane;
    if (lane != null)
      for (const j of [1, 3]) {
        const guard = s.offense[j];
        if (!guard.used) chase(guard, p.x + 5, lane + (j === 1 ? -1 : 1), 6 + s.rank[5] * 0.033, dt);
      }
  }
  if (s.phase !== "run") {
    s.targets.forEach((p, i) => {
      const dest = route(s, i, s.seconds);
      if (f && distance(dest, f) < 4) {
        dest.x = f.x;
        dest.y = f.y;
      }
      chase(p, dest.x, dest.y, 5.8 + s.rank[p.id] * 0.036, dt);
    });
  }
  if (s.phase === "air") {
    f.time += dt;
    if (f.time >= f.duration) {
      const closest = (arr) => [...arr].sort((a, b) => distance(a, f) - distance(b, f))[0];
      const player = closest(s.targets),
        db = closest(s.defense),
        reach = distance(player, f);
      if (Math.abs(f.y) > 18 || f.x > 106 || f.x < s.qb.x) return finish({ incomplete: true });
      if (distance(db, f) < 1.65 && distance(db, f) < reach + 0.24 && Math.random() < 0.19 + s.diff * 0.19)
        return finish({ turnover: "Intercepted", x: f.x });
      if (
        reach > 1.2 + s.rank[player.id] * 0.016 ||
        Math.random() < (s.weather === 4 ? 0.095 : 0.025) * Math.max(0.4, (92 - s.rank[player.id]) / 22)
      )
        return finish({ incomplete: true });
      s.runner = player;
      p = player;
      s.phase = "run";
      s.flight = null;
      s.cut = 0.16;
      s.dodge = 0;
    }
  }
  const aggression = (s.skill - 72) * 0.026 + (s.diff - 1) * 0.78;
  const speed = (5.32 + s.rank[p.id] * 0.039) * (s.weather === 4 ? 0.95 : 1);
  if (s.phase === "run") {
    const lane =
      !s.attempt && !s.returning && s.seconds < 1.35 && s.play.lane != null ? (s.play.lane - p.y) * 0.32 : 0;
    const dy = input.axis || clamp(lane, -1, 1);
    s.boost = Math.max(0, s.boost - dt);
    s.cut = Math.max(0, s.cut - dt);
    const sprint = input.sprint && s.energy > 0;
    s.energy = clamp(s.energy + (sprint ? -0.47 : 0.12) * dt, 0, 1);
    p.y += dt * (s.cut > 0 ? s.dodge * 12 : dy * speed * 0.86);
    p.x += dt * speed * (s.boost > 0 ? 1.37 : sprint ? 1.2 : 1) * (1 - Math.abs(dy) * 0.16);
    if (input.dive) {
      p.x += 1.85;
      return finish();
    }
    if (Math.abs(p.y) > 18 || p.x >= 100) return finish();
  }
  for (const [i, d] of s.defense.entries()) {
    d.delay = Math.max(0, d.delay - dt);
    if (d.delay) continue;
    const blitz = s.scheme === 2;
    if (s.phase !== "run") {
      if (i < 3 || (blitz && i === 6)) {
        const hold = 0.95 + (s.rank[5] - 50) * 0.029 - (blitz ? 0.42 : 0);
        if (i < 3 && s.seconds < hold) continue;
        chase(d, p.x, p.y, 4.35 + aggression, dt);
        if (s.phase === "pass" && distance(p, d) < 1.18) return finish({ sack: true });
      } else {
        const t = s.targets[(i - 3) % 3];
        if (f && distance(d, f) < 7 && f.time > 0.28) chase(d, f.x, f.y, 5.1 + aggression, dt);
        else if (s.scheme === 0 || blitz)
          chase(d, t.x + (i >= 6 ? 5 : 1), t.y + Math.sin(i) * 1.3, (i >= 6 ? 5.1 : 6.25) + aggression, dt);
        else chase(d, s.spot + (i < 6 ? 7 : 17), [-11, 10, 2, -5, 13, -15][i - 3], 4.4, dt);
      }
    } else {
      if (i < 3 && !s.returning && !s.attempt && s.seconds < 0.94 + s.rank[5] * 0.012) continue;
      const block = s.offense.find((b) => b !== p && b.id === 5 && !b.used && distance(b, d) < 1.65);
      if (block) {
        d.delay = 0.64 + s.rank[5] * 0.008;
        block.used = true;
        continue;
      }
      const leadX = clamp((d.x - p.x) * 0.6 + Math.abs(d.y - p.y) * 0.64, 0, 6);
      chase(d, p.x + leadX, p.y, 6.8 + aggression + (i >= 6 ? 0.65 : 0), dt);
      if (distance(p, d) < 1.25) {
        if (s.cut > 0 || (s.evaded === 0 && Math.random() < Math.max(0.05, (s.rank[p.id] - 54) * 0.01))) {
          d.delay = 0.85;
          s.evaded++;
          continue;
        }
        if (Math.random() < (s.weather === 4 ? 0.047 : 0.019)) return finish({ turnover: "Fumble" });
        return finish();
      }
    }
  }
  if (s.seconds > 24) return finish();
}
