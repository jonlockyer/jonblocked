import test from "node:test";
import assert from "node:assert/strict";
import { count, levelAt, hintFor, poured, pourSize, sorted } from "./levels.mjs";
test("each puzzle has a legal solution within its target", () => {
  for (let i = 0; i < count + 3; i++) {
    const level = levelAt(i >= count ? i + 20500 : i);
    let state = level.tubes;
    assert.ok(!sorted(state));
    for (let j = 0; j < level.solution.size && !sorted(state); j++) {
      const move = hintFor(state, level.solution);
      assert.ok(move && pourSize(state, ...move) > 0);
      state = poured(state, ...move);
    }
    assert.ok(sorted(state), "level " + i);
  }
});
