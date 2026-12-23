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
    events: [],
    names: slots.map((slot, i) =>
      c.roster[i] && !c.roster[i].injury ? c.roster[i].name.split(" ").at(-1) : slot,
    ),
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
// Independent fourth-quarter situations. Only a touchdown can take the lead.
export const challenges = [
  { name: "Red zone", spot: 80, clock: 24, weather: 0, wind: 0, opponent: 5, lead: 4 },
  { name: "Rain game", spot: 55, clock: 30, weather: 4, wind: -5, opponent: 1, lead: 5 },
  { name: "Coast to coast", spot: 20, clock: 36, weather: 2, wind: 6, opponent: 6, lead: 5 },
];
export function lastDrive(c, index) {
  const drill = challenges[index],
    opponent = drill.opponent === c.team ? 11 : drill.opponent;
  const g = game(c, opponent);
  fresh(g, drill.spot);
  return Object.assign(g, {
    challenge: index,
    score: [21, 21 + drill.lead],
    mode: "play",
    q: 4,
    clock: drill.clock,
    weather: drill.weather,
    wind: drill.wind,
    outs: 1,
    last: drill.name + " · One drive to score a touchdown",
  });
}
function record(g, event) {
  (g.events ??= []).push({ quarter: g.q, clock: g.clock, ...event });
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
  if (g.challenge != null) {
    if (g.mode !== "play" || g.clock === 0) g.mode = "final";
    return;
  }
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
  record(g, { action: ["Stack box", "Cover deep", "Blitz"][choice], result: g.last });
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
  if (!r.knee) {
    const action = two
      ? "Two-point try"
      : returning
        ? "Return"
        : r.sack
          ? "Sack"
          : r.pass
            ? r.loft
              ? "Lob"
              : "Zip"
            : r.id === 0
              ? "Scramble"
              : "Run";
    const yards = returning ? end - 6 : gain;
    record(g, {
      actor: r.id ?? 0,
      action,
      result: g.last,
      finish: r.dive ? "Dive" : r.out ? "Out of bounds" : r.contact != null ? "Tackled" : null,
      gain: two || r.incomplete || r.turnover ? null : yards,
      yac: r.caughtAt != null ? Math.max(0, end - Math.round(r.caughtAt)) : 0,
      broken: r.broken || 0,
    });
  }
  period(g);
}
export function kick(g, good) {
  const extra = g.mode === "convert";
  if (good) g.score[0] += extra ? 1 : 3;
  g.last = (extra ? "Extra point" : "Field goal") + (good ? " is good!" : " missed");
  change(g, good || extra ? 25 : 100 - g.spot + 7);
  if (!extra) advanceClock(g, 4);
  record(g, { actor: 9, action: extra ? "PAT" : 117 - g.spot + " yd kick", result: g.last });
  period(g);
}
export function punt(g) {
  const field = 100 - g.spot - rand(36, 52);
  change(g, field <= 0 ? 20 : field);
  advanceClock(g, 6);
  g.last = "Punt · Opponent ball";
  record(g, { action: "Punt", result: "Opponent ball" });
  period(g);
}
const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
function chase(p, x, y, speed, dt) {
  const d = Math.hypot(x - p.x, y - p.y) || 0.0001;
  p.x += (x - p.x) * Math.min(1, (speed * dt) / d);
  p.y += (y - p.y) * Math.min(1, (speed * dt) / d);
}
export function snap(g, c, index, flipped = false) {
  const base = plays[index];
  const play = !flipped
    ? base
    : base.routes
      ? {
          ...base,
          routes: [base.routes[1], base.routes[0], base.routes[2]].map(([depth, bend]) => [depth, -bend]),
        }
      : { ...base, lane: -base.lane };
  const side = flipped ? -1 : 1;
  const spot = g.mode === "kickoff" ? 6 : g.spot,
    returning = g.mode === "kickoff";
  const rank = skills(c).rank;
  const qb = { x: spot - 3, y: 0, id: 0 };
  const targets = [-12, 12, 6 * side].map((y, i) => ({ x: spot - 0.4, y, id: i + 2 }));
  const blockers = [-4, -2, 0, 2, 4].map((y) => ({ x: spot, y, id: 5 }));
  const rb = { x: spot - 5, y: 2 * side, id: 1 };
  const runner = returning ? { x: spot, y: 0, id: 1 } : play.routes ? qb : rb;
  const fullback = { x: spot - 1.6, y: -6 * side, id: 5 };
  const offense = returning
    ? [
        runner,
        ...Array.from({ length: 10 }, (_, i) => ({
          id: 5,
          x: spot + (i < 5 ? 9 : 15),
          y: ((i % 5) - 2) * 7 + (i < 5 ? -1 : 1),
        })),
      ]
    : [...blockers, rb, qb, fullback, ...targets];
  const defense = [-3, 0, 3, -11, 10, 4, -6, 13, -14, -7, 7].map((y, i) => ({
    x:
      spot +
      (returning ? 31 + Math.abs(i - 5) * 2.4 : i < 3 ? 1.5 : i < 6 ? 5 : i === 6 ? 10 : i < 9 ? 19 : 2.5),
    y,
    delay: 0,
  }));
  if (returning) defense.forEach((d, i) => (d.y = (i - 5) * 3.25));
  else
    defense.forEach((d) => {
      d.y *= side;
      d.x = Math.min(d.x, 105);
    });
  return {
    play,
    side,
    index,
    focus: 1,
    scroll: clamp(spot - 16, -9, 62),
    loft: false,
    caughtAt: null,
    lastBreak: null,
    names: g.names ?? slots,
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
// Keep the aiming guide and the thrown ball on the same wind-adjusted path.
// A lob hangs long enough to clear underneath coverage but gives safeties time.
export function trajectory(s, g, x, y) {
  const reach = 16 + s.rank[0] * 0.26;
  const dx = Math.max(0, x - s.qb.x),
    dy = y - s.qb.y;
  const scale = Math.min(1, reach / (Math.hypot(dx, dy) || 1));
  const depth = dx * scale;
  const duration = clamp(Math.hypot(depth, dy * scale) / (s.loft ? 17 : 27), 0.22, 2.1);
  return {
    x: s.qb.x + depth,
    y: s.qb.y + dy * scale + g.wind * 0.11 * duration,
    duration,
    height: Math.min(s.loft ? 40 : 15, (s.loft ? 12 : 4) + depth * (s.loft ? 1.15 : 0.55)),
    loft: s.loft,
    time: 0,
  };
}
export function ballAt(s, f, fraction) {
  const r = clamp(fraction, 0, 1);
  return { x: s.qb.x + (f.x - s.qb.x) * r, y: s.qb.y + (f.y - s.qb.y) * r, height: f.height * 4 * r * (1 - r) };
}
export function aim(s, g, x, y) {
  if (s.phase !== "pass" || s.ended) return;
  const f = trajectory(s, g, x, y);
  const off = Math.max(0, 87 - s.rank[0]) * 0.053;
  f.x += off * (Math.random() - 0.5);
  f.y += off * (Math.random() - 0.5);
  s.flight = f;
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
    y: [-12, 12, 6 * s.side][i] + veer * fraction,
  };
}
export function leadPoint(s, g, i) {
  let point = s.targets[i];
  for (let j = 0; j < 4; j++) {
    const f = trajectory(s, g, point.x, point.y);
    point = route(s, i, s.seconds + f.duration);
  }
  return point;
}
export function lead(s, g, i) {
  if (s.phase !== "pass" || !s.targets[i]) return;
  const point = leadPoint(s, g, i);
  aim(s, g, point.x, point.y);
}
export function coverage(s, g, i) {
  const p = leadPoint(s, g, i);
  const gap = Math.min(...s.defense.map((d) => distance(d, p)));
  return gap > 4.2 ? "Open" : gap > 2.2 ? "Window" : "Tight";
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
  // Camera tracks the pass in flight, then eases into the runner's lead space.
  const follow = s.flight ? ballAt(s, s.flight, s.flight.time / s.flight.duration) : s.runner;
  const desired = clamp(follow.x - 15, -9, 62);
  s.scroll += (desired - s.scroll) * (1 - Math.exp(-dt * 8));
  const finish = (r = {}) =>
    (s.ended = {
      time: Math.max(3, Math.ceil(s.seconds) + 2),
      id: s.runner.id,
      x: s.runner.x,
      pass: s.attempt,
      broken: s.evaded,
      caughtAt: s.caughtAt,
      loft: s.loft,
      ...r,
    });
  const f = s.flight;
  let p = s.runner;
  if (s.phase === "pass" && input.scramble) s.phase = "run";
  if (s.phase === "pass" && input.focus) s.focus = Math.max(0, s.focus - dt / 0.55);
  if (s.phase === "pass") {
    s.qb.y = clamp(s.qb.y + input.axis * 4.3 * dt, -16, 16);
    s.qb.x = Math.max(s.spot - 5, s.qb.x - dt * 1.4);
    // The back picks up an outside blitzer.
    const rb = s.offense[5];
    chase(rb, s.spot - 1.8, s.scheme === 2 ? -5 : s.side * 4, 6, dt);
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
      if (f && distance(dest, f) < 4 && f.time > f.duration * 0.35) {
        dest.x = f.x;
        dest.y = f.y;
      }
      chase(p, dest.x, dest.y, 5.8 + s.rank[p.id] * 0.036, dt);
    });
  }
  if (s.phase === "air") {
    f.time += dt;
    const fraction = f.time / f.duration;
    if (fraction > 0.32 && fraction < 0.87 && !f.contested) {
      const ball = ballAt(s, f, fraction);
      // One playable window for an underneath defender. Higher arcs clear it.
      const pick = s.defense.find((d, i) => i >= 3 && !d.delay && distance(ball, d) < 0.98);
      if (pick && ball.height < 10) {
        f.contested = true;
        if (Math.random() < 0.1 + s.diff * 0.07) return finish({ turnover: "Intercepted", x: ball.x });
      }
    }
    if (f.time >= f.duration) {
      const closest = (arr) => [...arr].sort((a, b) => distance(a, f) - distance(b, f))[0];
      const player = closest(s.targets),
        db = closest(s.defense),
        reach = distance(player, f);
      if (Math.abs(f.y) > 18 || f.x > 106 || f.x < s.qb.x) return finish({ incomplete: true });
      if (distance(db, f) < 1.65 && distance(db, f) < reach + 0.24 && Math.random() < 0.14 + s.diff * 0.14)
        return finish({ turnover: "Intercepted", x: f.x });
      if (
        reach > 1.2 + s.rank[player.id] * 0.016 ||
        Math.random() < (s.weather === 4 ? 0.095 : 0.025) * Math.max(0.4, (92 - s.rank[player.id]) / 22)
      )
        return finish({ incomplete: true });
      s.caughtAt = player.x;
      s.catchTime = s.seconds;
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
    s.sprinting = sprint;
    s.energy = clamp(s.energy + (sprint ? -0.47 : input.sprint ? 0 : 0.15) * dt, 0, 1);
    p.y += dt * (s.cut > 0 ? s.dodge * 12 : dy * speed * 0.86);
    p.x += dt * speed * (s.boost > 0 ? 1.37 : sprint ? 1.2 : 1) * (1 - Math.abs(dy) * 0.16);
    if (input.dive) {
      p.x += 1.85;
      return finish({ dive: true });
    }
    if (Math.abs(p.y) > 18 || p.x >= 100) return finish({ out: Math.abs(p.y) > 18 });
    if (s.returning) {
      for (const a of s.offense.slice(1)) {
        if (!a.used && a.x < p.x + 11) chase(a, p.x + 8, a.y, 5.8, dt);
      }
    } else {
      for (const a of s.targets) {
        if (a !== p && !a.used)
          chase(a, p.x + 6, clamp(p.y + (a.id === 2 ? -5 : a.id === 3 ? 5 : 0), -17, 17), 6.8, dt);
      }
    }
  }
  for (const [i, d] of s.defense.entries()) {
    d.delay = Math.max(0, d.delay - dt);
    if (d.delay) continue;
    const blitz = s.scheme === 2;
    if (s.phase !== "run") {
      if (i < 3 || i >= 9 || (blitz && i === 6)) {
        const hold = 0.95 + (s.rank[5] - 50) * 0.029 - (blitz ? 0.42 : 0);
        if (i !== 6 && s.seconds < hold + (i >= 9 ? -0.36 : 0)) {
          chase(d, s.spot + 0.84, d.y, 2.5, dt);
          continue;
        }
        if (i === 6 && !s.offense[5].used && distance(s.offense[5], d) < 1.9) {
          s.offense[5].used = true;
          d.delay = 0.45;
          continue;
        }
        chase(d, p.x, p.y, 4.35 + aggression, dt);
        if (s.phase === "pass" && distance(p, d) < 1.18) return finish({ sack: true, contact: i });
      } else {
        const t = s.targets[i >= 5 ? 2 : s.side > 0 ? i - 3 : 4 - i];
        // Two deep safeties stay over the routes until the throw commits.
        if (i === 7 || i === 8) {
          const sign = (i === 7 ? 1 : -1) * s.side;
          const wide = s.targets[sign === 1 ? 1 : 0];
          const depth = Math.min(104, Math.max(s.spot + 17, wide.x + 7));
          if (f && f.y * sign > -2 && f.time > 0.18)
            chase(d, Math.min(105, f.x + 4), f.y, 6.1 + aggression, dt);
          else chase(d, depth, sign * 8, 6.3 + aggression, dt);
        } else if (f && distance(d, f) < 7 && f.time > 0.28) chase(d, f.x, f.y, 5.1 + aggression, dt);
        else if (s.scheme === 0 || blitz)
          chase(
            d,
            Math.min(105, t.x + (i >= 6 ? 5 : 1)),
            t.y + Math.sin(i) * 1.3,
            (i >= 6 ? 5.1 : 6.25) + aggression,
            dt,
          );
        else chase(d, Math.min(104, s.spot + (i < 6 ? 7 : 17)), [-11, 10, 2, -5][i - 3] * s.side, 4.4, dt);
      }
    } else {
      if ((i < 3 || i >= 9) && !s.returning && !s.attempt && s.seconds < 0.94 + s.rank[5] * 0.012) {
        chase(d, s.spot + 0.9, d.y, 2.2, dt);
        continue;
      }
      const block = s.offense.find(
        (b) =>
          b !== p && (b.id === 5 || b.id === 4 || (s.attempt && b.id >= 2)) && !b.used && distance(b, d) < 1.65,
      );
      if (block) {
        d.delay = 0.64 + s.rank[block.id] * 0.008;
        block.used = true;
        continue;
      }
      const deep = i === 7 || i === 8;
      const leadX = clamp((d.x - p.x) * 0.57 + Math.abs(d.y - p.y) * (deep ? 0.93 : 0.64), 0, deep ? 11 : 6);
      const chaseSpeed = 6.9 + aggression + (deep ? 1.6 : i >= 6 ? 0.58 : 0);
      chase(d, p.x + leadX, p.y, chaseSpeed, dt);
      if (distance(p, d) < 1.25) {
        if (s.cut > 0 || (s.evaded === 0 && Math.random() < Math.max(0.05, (s.rank[p.id] - 54) * 0.01))) {
          d.delay = 0.85;
          d.beaten = true;
          s.evaded++;
          s.lastBreak = { time: s.seconds, x: p.x, y: p.y };
          continue;
        }
        if (Math.random() < (s.weather === 4 ? 0.047 : 0.019))
          return finish({ turnover: "Fumble", contact: i });
        return finish({ contact: i });
      }
    }
  }
  if (s.seconds > 24) return finish();
}
