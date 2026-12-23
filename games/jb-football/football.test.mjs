import test from "node:test";
import assert from "node:assert/strict";
import { career, cap, rival, standings, sign, payroll, finishWeek, nextSeason, validate } from "./league.mjs";
import {
  game,
  endPlay,
  defend,
  kick,
  snap,
  tick,
  lead,
  cut,
  plays,
  schemes,
  route,
  coverage,
  trajectory,
  ballAt,
  challenges,
  lastDrive,
} from "./drive.mjs";

test("full season, postseason, offseason and new season", () => {
  for (const win of [true, false]) {
    const c = career(3, 17);
    const rivals = new Set();
    while (c.week < 14) {
      const id = rival(c);
      if (c.week <= 11) rivals.add(id);
      assert.notEqual(id, c.team);
      assert.ok(Number.isInteger(id));
      const g = game(c, id);
      g.score = win ? [35, 3] : [0, 31];
      finishWeek(c, g);
    }
    assert.equal(rivals.size, 11);
    assert.equal(c.cups, Number(win));
    assert.equal(c.history[0].w, win ? 11 : 0);
    assert.equal(c.log.length, 69);
    assert.equal(c.draft.length, 10);
    const p = c.draft[0];
    assert.ok(sign(c, 0, p));
    assert.equal(c.picks, 1);
    nextSeason(c);
    assert.ok(validate(JSON.parse(JSON.stringify(c))));
    assert.equal(c.week, 1);
    assert.equal(c.season, 2);
    assert.equal(standings(c)[0].w, 0);
    assert.ok(payroll(c) <= cap);
  }
});
test("field position, downs, points, conversions and overtime", () => {
  const c = career(0),
    g = game(c, 1);
  endPlay(g, { x: 25, knee: true });
  for (let i = 1; i <= 4; i++) {
    assert.equal(g.down, i);
    endPlay(g, { pass: true, incomplete: true, x: 25, time: 4 });
  }
  assert.equal(g.mode, "defend");
  defend(g, c, 0, () => 0.99);
  g.mode = "play";
  g.spot = 40;
  g.line = 50;
  endPlay(g, { id: 1, x: 57, time: 6 });
  assert.equal(g.down, 1);
  assert.equal(g.line, 67);
  endPlay(g, { id: 3, x: 104, pass: true, time: 7 });
  assert.equal(g.mode, "convert");
  kick(g, true);
  assert.equal(g.score[0], 7);
  g.q = 4;
  g.clock = 1;
  g.mode = "play";
  g.score = [7, 7];
  endPlay(g, { id: 2, pass: true, incomplete: true, x: 30, time: 3 });
  assert.equal(g.q, 5);
  assert.equal(g.spot, 75);
  kick(g, true);
  assert.equal(g.theirSpot, 75);
  defend(g, c, g.defense, () => 0.99);
  assert.equal(g.mode, "final");
});
test("team touchdowns count a pass once and include QB runs but exclude conversions", () => {
  const c = career(0),
    g = game(c, 1);
  endPlay(g, { x: 25, knee: true });
  endPlay(g, { id: 3, x: 100, pass: true, time: 5 });
  assert.equal(g.players[3].td, 1);
  assert.equal(g.players[0].td, 1);
  assert.equal(g.touchdowns, 1);
  endPlay(g, { id: 1, x: 100, time: 2 });
  assert.equal(g.score[0], 8);
  assert.equal(g.touchdowns, 1);
  defend(g, c, g.defense, () => 0.99);
  endPlay(g, { id: 0, x: 100, time: 10 });
  assert.equal(g.touchdowns, 2);
  assert.equal(g.players[0].td, 2);
});
test("every play resolves, including returns, scrambles and passes", () => {
  const c = career(1, 798);
  const g = game(c, 0);
  for (let i = 0; i < 36; i++) {
    g.mode = i < 6 ? "kickoff" : "play";
    const s = snap(g, c, i % plays.length);
    for (let tickNo = 0; tickNo < 2300 && !s.ended; tickNo++) {
      if (tickNo === 75) lead(s, g, i % 3);
      if (tickNo === 142) cut(s, -1);
      tick(s, 1 / 90, { axis: 0, scramble: i > 30 });
    }
    assert.ok(Number.isFinite(s.ended.x));
  }
});
test("salary cap, locked roster and position restrictions", () => {
  const c = career(2, 321),
    p = c.market[0];
  assert.ok(payroll(c) <= cap);
  assert.equal(sign(c, 1, p), false);
  p.pay = cap;
  assert.equal(sign(c, 0, p), false);
  c.game = game(c, rival(c));
  p.pay = 1;
  assert.equal(sign(c, 0, p), false);
});

test("all mirrored formations can play against every scheme with eleven players on each side", () => {
  const c = career(0, 77),
    g = game(c, 1);
  g.mode = "play";
  for (const i of plays.keys())
    for (const scheme of schemes.keys()) {
      g.defense = scheme;
      const normal = snap(g, c, i),
        mirrored = snap(g, c, i, true);
      if (plays[i].routes) {
        for (const j of [0, 1, 2]) {
          const a = route(normal, j, 3),
            b = route(mirrored, [1, 0, 2][j], 3);
          assert.equal(a.x, b.x);
          assert.equal(a.y + b.y, 0);
        }
      } else assert.equal(normal.play.lane, -mirrored.play.lane);
      for (const s of [normal, mirrored]) {
        assert.equal(s.offense.length, 11);
        assert.equal(s.defense.length, 11);
        for (let j = 0; j < 2250 && !s.ended; j++) {
          if (j === 100 && s.phase === "pass") {
            assert.ok(["Open", "Window", "Tight"].includes(coverage(s, g, scheme)));
            lead(s, g, scheme);
          }
          const start = s.scroll;
          tick(s, 1 / 90, { axis: 0 });
          assert.ok(Number.isFinite(s.scroll) && Math.abs(s.scroll - start) < 1);
        }
        assert.ok(Number.isFinite(s.ended.x));
      }
    }
});
test("lob arcs clear a zip, wind affects landing, and focus runs out", () => {
  const c = career(2, 8),
    g = game(c, 1);
  g.mode = "play";
  g.wind = 4;
  const s = snap(g, c, 0);
  const zip = trajectory(s, g, 45, 0);
  s.loft = true;
  const lob = trajectory(s, g, 45, 0);
  assert.ok(lob.duration > zip.duration);
  assert.ok(lob.y > zip.y);
  assert.ok(ballAt(s, lob, 0.5).height > ballAt(s, zip, 0.5).height);
  assert.equal(ballAt(s, lob, 1).height, 0);
  assert.equal(ballAt(s, lob, 1).x, 45);
  for (let i = 0; i < 55; i++) tick(s, 1 / 90, { axis: 0, focus: true });
  assert.equal(s.focus, 0);
});
test("Last Drive resolves on a score, turnover, failed fourth down or expiration without changing a franchise", () => {
  for (const i of challenges.keys()) {
    const c = career(challenges[i].opponent, 51);
    const before = JSON.stringify(c);
    const drive = lastDrive(c, i);
    assert.notEqual(drive.opp, c.team);
    assert.equal(drive.q, 4);
    endPlay(drive, { x: 100, id: 3, pass: true, time: 8, loft: true, caughtAt: 95, broken: 1 });
    assert.equal(drive.mode, "final");
    assert.ok(drive.score[0] > drive.score[1]);
    assert.equal(drive.events[0].yac, 5);
    assert.equal(drive.events[0].broken, 1);
    assert.equal(drive.events[0].action, "Lob");
    const lost = lastDrive(c, i);
    endPlay(lost, { x: 30, turnover: "Fumble", time: 3 });
    assert.equal(lost.mode, "final");
    const downs = lastDrive(c, i);
    for (let j = 0; j < 4; j++) endPlay(downs, { x: downs.spot, incomplete: true, pass: true, time: 3 });
    assert.equal(downs.mode, "final");
    const expired = lastDrive(c, i);
    endPlay(expired, { x: expired.spot + 1, id: 1, time: expired.clock });
    assert.equal(expired.mode, "final");
    assert.equal(JSON.stringify(c), before);
  }
});
test("existing career saves without a play log can resume and record new plays", () => {
  const c = career(1, 39),
    g = game(c, 3);
  delete g.events;
  endPlay(g, { knee: true, x: 25 });
  endPlay(g, { id: 1, x: 34, time: 4 });
  assert.equal(g.events.length, 1);
  assert.equal(g.events[0].gain, 9);
  const resumed = JSON.parse(JSON.stringify(g));
  kick(resumed, false);
  defend(resumed, c, 1, () => 0.45);
  assert.equal(resumed.events.length, 3);
});
