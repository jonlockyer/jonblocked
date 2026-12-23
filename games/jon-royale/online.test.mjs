import test from "node:test";
import assert from "node:assert/strict";
import { channel } from "./online.mjs";
import { makeMatch, step } from "./match.mjs";

test("guest controls preserve short taps between host ticks", () => {
  const c = channel(),
    player = {};
  const net = {
    send(data) {
      c.applyInput(player, data);
    },
  };
  c.controls(net, { x: 1, z: 0, hold: false, release: true, dash: true });
  c.controls(net, { x: 0, z: 0, hold: false, release: false, dash: false });
  assert.equal(player.x, 0);
  assert.ok(player.release && player.dash);
});

test("both players see the same final standings on each island", () => {
  for (let park = 0; park < 3; park++) {
    const config = { mode: "split", park, skater: 0, deck: 0, rp: 0 };
    const host = makeMatch(config, park),
      guest = makeMatch(config, park);
    const sender = channel(),
      receiver = channel();
    const net = {
      send(data) {
        const packet = JSON.stringify({ type: "play", data });
        assert.ok(Buffer.byteLength(packet) < 16000);
        receiver.apply(guest, JSON.parse(packet).data);
      },
    };
    for (let tick = 0; tick < 9000 && !host.place; tick++) {
      step(host, 1 / 60);
      sender.publish(net, host);
      host.events.length = guest.events.length = 0;
    }
    assert.ok(host.place);
    assert.equal(guest.place, host.place);
    assert.equal(guest.focus, host.focus);
    assert.equal(guest.items.length, host.items.length);
    assert.deepEqual(
      guest.players.map((p) => p.alive),
      host.players.map((p) => p.alive),
    );
  }
});
