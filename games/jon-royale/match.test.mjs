import { recorder } from "./replay.mjs";
import test from "node:test";
import assert from "node:assert/strict";
import { makeMatch, step, difficulty, rebuildIndex, dist, radius, reachFor, scaleFor } from "./match.mjs";
import { profile, rank, level, threshold, settle, equip, parks, tiers } from "./career.mjs";

const tick = 1 / 60;

function training() {
  const match = makeMatch(profile(), 89);
  match.items = [];
  match.players[0].z = 24;
  rebuildIndex(match);
  for (const p of match.players) p.think = Infinity;
  return match;
}

test("charged attacks have more reach, shields reduce damage, dashes evade, and cooldowns prevent repeat hits", () => {
  const match = training();
  const [hero, near, guarded, dodging, outOfRange] = match.players;
  // Just beyond an quick slash, one rival on each side.
  Object.assign(near, { x: 4, z: hero.z });
  Object.assign(guarded, { x: -4, z: hero.z, shield: 7 });
  Object.assign(dodging, { x: 0, z: hero.z + 4 });
  Object.assign(outOfRange, { x: 0, z: hero.z - 6 });
  step(match, tick, { release: true });
  assert.equal(near.hp, 100);
  for (let i = 0; i < 90; i++) step(match, tick, { hold: true });
  assert.equal(hero.hold, 0.78);
  dodging.dash = 0.2;
  step(match, tick, { release: true });
  assert.equal(hero.kind, "heavy");
  assert.equal(near.hp, 46);
  assert.equal(guarded.hp, 74);
  assert.equal(dodging.hp, 100);
  assert.equal(outOfRange.hp, 100);
  assert.equal(hero.charged, 2);
  step(match, tick, { release: true });
  assert.equal(near.hp, 46);
  step(match, tick, { x: 1, dash: true });
  assert.ok(hero.dash > 0 && hero.dashCD > 2 && hero.vx > 20);
});

test("two quick strikes break a chest, grant gold once and scatter more loot", () => {
  const m = training(),
    p = m.players[0];
  const chest = { x: p.x, z: p.z - 2, hp: 2 };
  m.chests = [chest];
  rebuildIndex(m);
  step(m, tick, { release: true });
  assert.equal(chest.hp, 1);
  assert.equal(p.bolts, 0);
  for (let i = 0; i < 35; i++) step(m, tick);
  step(m, tick, { release: true });
  assert.equal(chest.hp, 0);
  assert.equal(p.tricks, 1);
  assert.ok(p.bolts >= 3);
  assert.equal(m.items.filter((it) => it.type === "bolt").length + p.bolts, 9);
  assert.equal(m.events.filter((e) => e.type === "treasure").length, 1);
  for (let i = 0; i < 35; i++) step(m, tick);
  step(m, tick, { release: true });
  assert.equal(p.tricks, 1);
});

test("running into a chest stops movement and a charged sweep opens it and grows the pirate", () => {
  const m = training(),
    p = m.players[0],
    reach = reachFor(p, 0);
  const chest = { x: 0, z: 14, hp: 2 };
  m.chests = [chest];
  rebuildIndex(m);
  m.items = [{ x: 0, z: 20, type: "bolt", value: 2 }];
  rebuildIndex(m);
  for (let i = 0; i < 140; i++) step(m, tick, { z: -1, hold: true });
  assert.ok(p.z > 15 && p.z < 16);
  step(m, tick, { release: true });
  assert.equal(chest.hp, 0);
  assert.ok(scaleFor(p) > 1 && p.max > 100 && reachFor(p, 0) > reach);
  assert.equal(p.tricks, 1);
});

test("an old save carries its gear slots, rank and currency into the pirate locker", () => {
  const old = {
    rp: 990,
    bank: 420,
    xp: 330,
    skater: 1,
    deck: 2,
    owned: { skater: [true, true], deck: [true, false, true] },
  };
  const p = profile(old);
  assert.equal(p.skater, 1);
  assert.equal(p.deck, 2);
  assert.equal(p.bank, 420);
  assert.equal(p.rp, 990);
  assert.equal(p.xp, 330);
});

test("the storm shrinks after a grace period and ends a match with the correct placement", () => {
  const m = training();
  m.players[0].z = radius - 1;
  for (let i = 0; i < 599; i++) step(m, tick);
  assert.equal(m.ring, radius);
  for (let i = 0; i < 900; i++) step(m, tick);
  assert.ok(m.ring < radius);
  assert.equal(m.place, 50);
  assert.equal(m.cause, "The storm");
});

test("last rival falling to a weapon strike wins the round and freezes the result", () => {
  const m = training();
  for (const p of m.players.slice(2)) p.alive = false;
  m.alive = 2;
  Object.assign(m.players[1], { x: 2, z: 24, hp: 12 });
  step(m, tick, { release: true });
  assert.equal(m.place, 1);
  assert.equal(m.alive, 1);
  assert.equal(m.players[0].kos, 1);
  step(m, tick);
  assert.equal(m.elapsed, tick);
});

test("every rank tier speeds up bots, improves reaction and raises evasion, while Casual stays at baseline", () => {
  for (let i = 1; i < tiers.length; i++) {
    const rp = i * 300;
    const m = makeMatch(profile({ mode: "ranked", rp }), 22);
    const lower = difficulty(rp - 300);
    assert.equal(rank(rp).tier, i);
    assert.ok(m.skill.speed > lower.speed && m.skill.reaction < lower.reaction && m.skill.dodge > lower.dodge);
  }
  assert.deepEqual(makeMatch(profile({ rp: 2200 })).skill, difficulty(0, false));
  assert.deepEqual(difficulty(2200), difficulty(2100));
});

test("ranked and casual rounds finish on all islands with finite coordinates and consistent elimination counts", () => {
  for (const [park] of parks.entries()) {
    for (const rp of [0, 650, 1450, 2100]) {
      for (const mode of ["ranked", "casual"]) {
        const m = makeMatch(profile({ park, mode, rp }), rp + park * 100 + 7 + (mode === "ranked" ? 1 : 0));
        assert.equal(m.alive, 50);
        for (let n = 0; n < 130 * 60 && !m.place; n++) {
          step(m, tick, {
            x: Math.sin(n * 0.012),
            z: -Math.cos(n * 0.012),
            release: n % 41 === 0,
            dash: n % 217 === 0,
          });
        }
        assert.ok(m.place >= 1 && m.place <= 50);
        assert.equal(m.players.filter((p) => p.alive).length, m.alive);
        assert.equal(m.place, m.players[0].alive ? 1 : m.alive + 1);
        for (const p of m.players) assert.ok([p.x, p.y, p.z, p.hp].every(Number.isFinite));
      }
    }
  }
});

test("promotion, history and bonuses settle once, forfeits grant nothing, and casual play preserves RP", () => {
  const p = profile({ rp: 289, mode: "ranked" });
  const round = (place, forfeit = false) => {
    const m = makeMatch(p, 7);
    m.place = place;
    m.forfeit = forfeit;
    m.players[0].kos = 2;
    return m;
  };
  const win = round(1);
  const first = settle(p, win);
  assert.equal(rank(p.rp).tier, 1);
  assert.equal(first.unlocked.length, 3);
  assert.equal(settle(p, win), undefined);
  assert.equal(p.wins, 1);
  assert.equal(settle(p, round(1)).unlocked.length, 0);
  const { xp, bank, rp } = p;
  settle(p, round(16, true));
  assert.deepEqual([p.xp, p.bank, p.rp, p.peak], [xp, bank, rp - 20, rp]);
  p.mode = "casual";
  for (let i = 0; i < 10; i++) settle(p, round(16));
  assert.equal(p.rp, rp - 20);
  assert.equal(p.history.length, 8);
  assert.equal(p.ranked, 2);
  assert.equal(p.games, 12);
});

test("profile guards missing peaks and locked gear, and equipment charges once across reloads", () => {
  const p = profile({ rp: 588, skater: 8, bank: 65, quality: "missing" });
  assert.equal(p.peak, p.rp);
  assert.equal(p.skater, 0);
  assert.equal(p.quality, "High");
  assert.equal(equip(p, "skater", 1), false);
  p.xp = threshold(2);
  assert.equal(equip(p, "skater", 1), true);
  assert.equal(equip(p, "deck", 1), false);
  const saved = profile(JSON.parse(JSON.stringify(p)));
  assert.equal(saved.skater, 1);
  assert.equal(equip(saved, "skater", 0), true);
  assert.equal(equip(saved, "skater", 1), true);
  assert.equal(saved.bank, 10);
  for (let i = 2; i <= 99; i++) {
    assert.equal(level(threshold(i) - 1), i - 1);
    assert.equal(level(threshold(i)), i);
  }
});

test("50 unique spawns on every island clear all obstacles and opposing players", () => {
  for (const [park] of parks.entries()) {
    const m = makeMatch(profile({ park }), 148);
    assert.equal(new Set(m.players.map((p) => p.name)).size, 50);
    assert.ok(m.chests.length >= 25 && m.ring > 60);
    for (const p of m.players) {
      assert.ok(Math.hypot(p.x, p.z) < radius);
      assert.ok([...m.blocks, ...m.chests].every((b) => dist(b, p) > (b.r || 1) + 0.5));
      assert.ok(m.players.every((q) => p === q || dist(p, q) > 8));
    }
  }
});

test("Ranked starts faster, dodges more and rushes a vulnerable rival", () => {
  const m = makeMatch(profile({ mode: "ranked" }), 55);
  const [hero, rival] = m.players;
  const starter = difficulty(0, false);
  assert.ok(
    m.skill.dodge > starter.dodge && m.skill.reaction < starter.reaction && m.skill.cooldown < starter.cooldown,
  );
  m.players.slice(2).forEach((p) => (p.alive = false));
  m.alive = 2;
  m.items = [];
  m.blocks = [];
  m.chests = [];
  rebuildIndex(m);
  Object.assign(hero, { x: 0, z: 0, cd: 0.5 });
  Object.assign(rival, { x: 7, z: 0, think: 0, move: 1 });
  step(m, tick);
  assert.ok(rival.dash > 0 && rival.vx < -20);
});

test("split mode controls both pirates, survives P1 elimination, and awards P2 first", () => {
  const m = makeMatch(profile({ mode: "split" }), 90);
  const [a, b] = m.players.filter((p) => p.human);
  assert.equal(m.alive, 50);
  assert.equal(m.ranked, false);
  step(m, tick, { x: -1, second: { x: 1, hold: true } });
  assert.ok(a.vx < 0 && b.vx > 0 && b.hold > 0 && !a.hold);
  m.players.forEach((p) => (p.alive = p.human));
  m.alive = 2;
  Object.assign(a, { x: 0, z: 4, hp: 8 });
  Object.assign(b, { x: 2, z: 4 });
  step(m, tick, { second: { release: true } });
  assert.equal(a.place, 2);
  assert.equal(m.place, 1);
  assert.equal(b.place, 1);
  assert.equal(m.focus, b.id);
  assert.equal(b.kos, 1);
});
test("a bot can knock out one local player without ending the other’s round", () => {
  const m = makeMatch(profile({ mode: "split" }), 444);
  const [a, b] = m.players.filter((p) => p.human);
  const bot = m.players[2];
  Object.assign(a, { x: 0, z: 4, hp: 1 });
  Object.assign(bot, { x: 2, z: 4, action: "tap", think: 10 });
  step(m, tick);
  assert.equal(m.place, 0);
  assert.equal(a.place, 50);
  assert.ok(b.alive);
  Object.assign(b, { x: 1, z: 4, hp: 1 });
  Object.assign(bot, { action: "tap", cd: 0 });
  step(m, tick);
  assert.equal(m.focus, b.id);
  assert.equal(m.place, 49);
});
test("Killcam retains a bounded final window, restores chest and loot state, and leaves rewards intact", () => {
  const m = training(),
    clip = recorder(m);
  m.chests = [{ x: 0, z: 22, hp: 2 }];
  rebuildIndex(m);
  for (let n = 0; n < 200; n++) {
    step(m, tick, { hold: true });
    clip.record();
  }
  step(m, tick, { release: true });
  clip.record();
  m.place = 12;
  clip.record();
  const p = profile();
  settle(p, m);
  const original = JSON.stringify(p);
  assert.equal(clip.length, 76);
  clip.restore(0);
  assert.equal(m.chests[0].hp, 2);
  assert.equal(m.items.length, 0);
  clip.restore(75);
  assert.equal(m.chests[0].hp, 0);
  assert.ok(m.items.length > 0);
  assert.equal(settle(p, m), undefined);
  assert.equal(JSON.stringify(p), original);
});
