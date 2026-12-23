import { random } from "../studio/studio.mjs";

export const count = 72,
  capacity = 4;
const topColor = (tube) => tube.at(-1);
export const complete = (tube) => tube.length === capacity && tube.every((color) => color === tube[0]);
export const sorted = (tubes) => tubes.every((tube) => !tube.length || complete(tube));
const key = (tubes) => tubes.map((tube) => tube.join("")).join("|");
const canonical = (tubes) =>
  tubes
    .map((tube) => tube.join(""))
    .sort()
    .join("|");

function group(tube) {
  let size = 0;
  for (let i = tube.length - 1; i >= 0 && tube[i] === topColor(tube); i--) size++;
  return size;
}
export function pourSize(tubes, from, to) {
  const a = tubes[from],
    b = tubes[to];
  if (from === to || !a.length || (b.length && topColor(a) !== topColor(b))) return 0;
  return Math.min(capacity - b.length, group(a));
}
export function poured(tubes, from, to, amount = pourSize(tubes, from, to)) {
  const copy = tubes.map((tube) => tube.slice());
  if (!amount) return copy;
  copy[to].push(...copy[from].splice(-amount));
  return copy;
}
export function levelAt(level) {
  const colors = Math.min(10, 3 + Math.floor(level / 6));
  const rng = random(35161 + level * 7057);
  const length = 6 + Math.floor(Math.min(level, 71) * 0.52);
  let best;
  for (let attempt = 0; attempt < 21; attempt++) {
    let tubes = Array.from({ length: colors + 2 }, (_, i) => (i < colors ? Array(capacity).fill(i) : []));
    const solution = new Map(),
      visited = new Set([canonical(tubes)]);
    for (let i = 0; i < length; i++) {
      const choices = [];
      for (const [from, a] of tubes.entries())
        for (const [to, b] of tubes.entries()) {
          if (from === to || !a.length || topColor(a) === topColor(b)) continue;
          const run = group(a);
          for (let amount = 1; amount <= Math.min(run, capacity - b.length); amount++) {
            if (amount === run && amount !== a.length) continue;
            const candidate = poured(tubes, from, to, amount);
            const signature = canonical(candidate);
            if (!visited.has(signature) && pourSize(candidate, to, from) === amount)
              choices.push({ candidate, signature, from, to });
          }
        }
      if (!choices.length) break;
      const { candidate, signature, from, to } = choices[Math.floor(rng() * choices.length)];
      solution.set(key(candidate), [to, from]);
      visited.add(signature);
      tubes = candidate;
    }
    const mixed = tubes.filter((tube) => tube.some((color) => color !== tube[0])).length;
    const grade = mixed * 3 + solution.size + tubes.filter((tube) => !tube.length).length * 2;
    if (!best || grade > best.grade) best = { tubes, solution, grade };
    if (mixed >= colors - 1 && solution.size >= length - 2) break;
  }
  return best;
}

export function hintFor(tubes, solution) {
  const original = solution.get(key(tubes));
  if (original) return original;
  const seen = new Map();
  let budget = 9000;
  function search(state, remaining) {
    if (sorted(state)) return [];
    const signature = canonical(state);
    if (remaining <= 0 || --budget < 0 || (seen.get(signature) ?? 0) >= remaining) return null;
    seen.set(signature, remaining);
    const moves = [];
    let usedEmpty = false;
    for (const [to, b] of state.entries()) {
      if (!b.length && usedEmpty) continue;
      if (!b.length) usedEmpty = true;
      for (const [from, a] of state.entries()) {
        const size = pourSize(state, from, to);
        if (!size || (!b.length && size === a.length) || complete(a)) continue;
        moves.push({ from, to, size, rank: Number(b.length > 0) * 8 + size });
      }
    }
    moves.sort((a, b) => b.rank - a.rank);
    for (const { from, to, size } of moves) {
      const next = poured(state, from, to, size);
      const result = search(next, remaining - 1);
      if (result) return [[from, to], ...result];
    }
    return null;
  }
  return search(tubes, 42)?.[0];
}
