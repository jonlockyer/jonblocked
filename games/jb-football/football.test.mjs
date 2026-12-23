import test from "node:test";
import assert from "node:assert/strict";
import { career, cap, rival, standings, sign, payroll, finishWeek, nextSeason, validate } from "./league.mjs";
import { game, endPlay, defend, kick, snap, tick, lead, cut, plays } from "./drive.mjs";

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
  const c = career(0), g = game(c, 1);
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
