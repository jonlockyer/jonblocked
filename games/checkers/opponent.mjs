import {applyMove, legalMoves, sideOf} from "./rules.mjs";

const priorities = (a, b) => b.captured.length - a.captured.length || Number(b.crown) - Number(a.crown);

function evaluate(board, side) {
  let score = 0;
  for (const [index, value] of board.entries()) {
    if (!value) continue;
    const color = sideOf(value);
    const y = Math.floor(index / 8), x = index % 8;
    const advance = color === 1 ? 7 - y : y;
    const center = 7 - Math.abs(x - 3.5) - Math.abs(y - 3.5);
    const points = Math.abs(value) === 2 ? 173 + center * 5 : 100 + center * 3 + advance * 4 + (advance === 0 ? 8 : 0);
    score += color * points;
  }
  return side * score;
}

export function chooseMove(board, side, level = 1, now = () => performance.now()) {
  const moves = legalMoves(board, side).sort(priorities);
  if (moves.length <= 1) return moves[0] ?? null;
  if (level === 0) return moves[Math.floor(Math.random() * moves.length)];
  const deadline = now() + (level === 2 ? 380 : 140);
  const depths = level === 2 ? 8 : 4;
  const timeout = Symbol();
  let calls = 0;
  function search(position, color, depth, alpha, beta, ply, extension = 2) {
    if ((++calls & 127) === 0 && now() >= deadline) throw timeout;
    const legal = legalMoves(position, color);
    if (!legal.length) return -10000 + ply;
    if (depth <= 0 && (!legal[0].captured.length || !extension)) return evaluate(position, color);
    let best = -Infinity;
    for (const move of legal.sort(priorities)) {
      const value = -search(applyMove(position, move), -color, depth - 1, -beta, -alpha, ply + 1,
        depth <= 0 ? extension - 1 : extension);
      best = Math.max(best, value);
      alpha = Math.max(alpha, value);
      if (alpha >= beta) break;
    }
    return best;
  }
  let best = moves[0];
  for (let depth = 1; depth <= depths && now() < deadline; depth++) {
    try {
      let value = -Infinity, candidate = best;
      const ordered = [best, ...moves.filter(move => move !== best)];
      for (const move of ordered) {
        const rating = -search(applyMove(board, move), -side, depth - 1, -Infinity, -value, 1);
        if (rating > value) {
          value = rating;
          candidate = move;
        }
      }
      best = candidate;
      if (value > 9900) break;
    } catch (error) {
      if (error !== timeout) throw error;
      break;
    }
  }
  return best;
}
