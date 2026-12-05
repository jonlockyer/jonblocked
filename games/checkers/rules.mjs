export const sideOf = value => Math.sign(value);
export const squareName = index => "abcdefgh"[index % 8] + (8 - Math.floor(index / 8));
export const squareIndex = name => (8 - Number(name[1])) * 8 + "abcdefgh".indexOf(name[0]);
export const squareNumber = index => Math.floor(index / 2) + 1;
export const darkSquare = index => (Math.floor(index / 8) + index % 8) % 2 === 1;
const inBounds = (x, y) => x >= 0 && x < 8 && y >= 0 && y < 8;
const crownRow = side => side === 1 ? 0 : 7;

export function position(pieces) {
  const board = Array(64).fill(0);
  for (const [square, value] of Object.entries(pieces)) board[squareIndex(square)] = value;
  return board;
}

export function initialBoard() {
  return Array.from({length: 64}, (_, index) => {
    if (!darkSquare(index)) return 0;
    if (index < 24) return -1;
    return index >= 40 ? 1 : 0;
  });
}

function steps(board, from, value, jump) {
  const x = from % 8, y = Math.floor(from / 8);
  const distance = jump ? 2 : 1;
  const forward = -sideOf(value);
  const vertical = Math.abs(value) === 2 ? [forward, -forward] : [forward];
  const result = [];
  for (const dy of vertical) {
    for (const dx of [-1, 1]) {
      const tx = x + dx * distance, ty = y + dy * distance;
      if (!inBounds(tx, ty)) continue;
      const to = ty * 8 + tx, over = (y + dy) * 8 + x + dx;
      if (board[to] === 0 && (!jump || sideOf(board[over]) === -sideOf(value))) {
        result.push({to, over: jump ? over : null});
      }
    }
  }
  return result;
}

function collectJumps(board, path, captured, result) {
  const from = path.at(-1), value = board[from];
  const choices = steps(board, from, value, true);
  if (!choices.length) {
    if (captured.length) result.push({path, captured, crown: false});
    return;
  }
  for (const {to, over} of choices) {
    const next = board.slice();
    next[from] = next[over] = 0;
    next[to] = value;
    const route = [...path, to], taken = [...captured, over];
    const crowns = Math.abs(value) === 1 && Math.floor(to / 8) === crownRow(sideOf(value));
    if (crowns) result.push({path: route, captured: taken, crown: true});
    else collectJumps(next, route, taken, result);
  }
}

export function legalMoves(board, side) {
  const jumps = [], quiet = [];
  for (const [index, value] of board.entries()) {
    if (sideOf(value) === side) collectJumps(board, [index], [], jumps);
  }
  if (jumps.length) return jumps;
  for (const [index, value] of board.entries()) {
    if (sideOf(value) !== side) continue;
    for (const {to} of steps(board, index, value, false)) {
      quiet.push({path: [index, to], captured: [], crown: Math.abs(value) === 1 && Math.floor(to / 8) === crownRow(side)});
    }
  }
  return quiet;
}

export function applyMove(board, move, hops = move.path.length - 1) {
  const next = board.slice(), from = move.path[0];
  const end = move.path[hops];
  const value = next[from];
  next[from] = 0;
  for (const square of move.captured.slice(0, hops)) next[square] = 0;
  next[end] = move.crown && hops === move.path.length - 1 ? 2 * sideOf(value) : value;
  return next;
}

export function matchStart(board = initialBoard(), side = 1) {
  return {board, side, quiet: 0, key: positionKey(board, side)};
}

function positionKey(board, side) {
  return side + ":" + board.map(value => value + 2).join("");
}

export function nextPosition(current, move) {
  const board = applyMove(current.board, move);
  const side = -current.side;
  const progress = move.captured.length || Math.abs(current.board[move.path[0]]) === 1;
  return {board, side, quiet: progress ? 0 : current.quiet + 1, key: positionKey(board, side)};
}

export function outcome(positions, moves) {
  const current = positions.at(-1);
  if (!moves.length) return {winner: -current.side, reason: "blocked"};
  if (positions.filter(position => position.key === current.key).length >= 3) return {winner: 0, reason: "repetition"};
  if (current.quiet >= 80) return {winner: 0, reason: "quiet"};
  return null;
}

export const samePath = (a, b) => Array.isArray(b) && a.length === b.length && a.every((point, index) => point === b[index]);
