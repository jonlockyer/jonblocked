// Only the host runs bot AI, hit tests, loot and the storm. Send poses at 20 Hz.
// Keep pickup lists separate: most frames don't change them.
const fields =
  "x z y angle hp max kos bolts xp level cd hold attack dash hit shield move dashCD drop reach place".split(" ");
const types = ["bolt", "guard", "heal"];
const num = (x) => (Number.isFinite(x) && Math.abs(x) < 1000000 ? x : 0);
const pack = (x) => Math.round(num(x) * 1000);
export function channel() {
  let loot,
    elapsed = 0,
    events = [],
    lastInput = "";
  return {
    controls(net, input) {
      const axes = [input.x, input.z, input.hold, input.release, input.dash];
      const key = JSON.stringify(axes);
      if (key !== lastInput || input.release || input.dash) net.send(axes);
      lastInput = key;
      input.dash = input.release = false;
    },
    applyInput(p, d) {
      if (!Array.isArray(d)) return;
      p.x = Math.max(-1, Math.min(1, num(d[0])));
      p.z = Math.max(-1, Math.min(1, num(d[1])));
      p.hold = !!d[2];
      p.release ||= !!d[3];
      p.dash ||= !!d[4];
    },
    publish(net, m) {
      const id = (name) => m.players.findIndex((p) => p.name === name);
      events.push(...m.events.map((e) => [e.id, e.type, e.amount]));
      if (!m.place && m.elapsed - elapsed < 0.049) return;
      elapsed = m.elapsed;
      const state = {
        elapsed,
        alive: m.alive,
        ring: m.ring,
        place: m.place,
        focus: m.focus,
        players: m.players.map((p) => [
          ...fields.map((k) => pack(p[k])),
          +p.alive,
          +(p.kind === "heavy"),
          p.killer,
        ]),
        chests: m.chests.map((b) => b.hp),
        log: m.log.map((e) => [id(e.who), id(e.out), e.t]),
        events: events.slice(-48),
      };
      events = [];
      // Collected items are removed by swapping the final item into the gap.
      if (!loot || loot.length !== m.items.length || loot.some((item, i) => item !== m.items[i])) {
        loot = m.items.slice();
        net.send({ items: loot.map((b) => [pack(b.x), pack(b.z), types.indexOf(b.type), pack(b.phase)]) });
      }
      net.send(state);
    },
    apply(m, d) {
      if (!d || m.place) return;
      if (Array.isArray(d.items)) {
        m.items = d.items
          .slice(0, 1200)
          .map((b) => ({
            x: num(b?.[0]) / 1000,
            z: num(b?.[1]) / 1000,
            type: types[b?.[2] | 0] ?? "bolt",
            phase: num(b?.[3]) / 1000,
          }));
        return;
      }
      if (
        !Array.isArray(d.players) ||
        d.players.length !== m.players.length ||
        !d.players.every(Array.isArray) ||
        ![d.chests, d.events, d.log].every(Array.isArray)
      )
        return;
      const name = (i) => m.players[i | 0]?.name ?? "Storm";
      m.elapsed = num(d.elapsed);
      m.ring = num(d.ring);
      m.alive = num(d.alive);
      m.focus = d.focus === 15 ? 15 : 0;
      m.place = num(d.place);
      m.players.forEach((p, i) => {
        const row = d.players[i];
        fields.forEach((k, j) => (p[k] = Number.isFinite(row[j]) ? row[j] / 1000 : 0));
        p.alive = !!row.at(-3);
        p.kind = row.at(-2) ? "heavy" : "slash";
        const killer = row.at(-1);
        p.killer = Number.isInteger(killer) && m.players[killer] ? killer : null;
      });
      m.chests.forEach((b, i) => (b.hp = num(d.chests[i])));
      m.log = d.log.slice(0, 4).map((e) => ({ who: name(e?.[0]), out: name(e?.[1]), t: num(e?.[2]) }));
      for (const e of d.events.slice(0, 48)) {
        const p = m.players[e?.[0] | 0];
        if (p && typeof e?.[1] === "string" && m.events.length < 60)
          m.events.push({ id: p.id, x: p.x, z: p.z, y: p.y, type: e[1], amount: num(e[2]) });
      }
      if (m.place) m.cause = m.players[m.focus].killer == null ? "Storm" : name(m.players[m.focus].killer);
    },
  };
}
