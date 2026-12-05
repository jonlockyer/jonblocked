export const size = 8;
export const tileColors = 6;
export const shapes = Object.fromEntries([
  ["dot", "X"],
  ["pair", "XX"],
  ["pair-v", "X/X"],
  ["bar", "XXX"],
  ["bar-v", "X/X/X"],
  ["quad", "XXXX"],
  ["quad-v", "X/X/X/X"],
  ["plank", "XXXXX"],
  ["plank-v", "X/X/X/X/X"],
  ["square", "XX/XX"],
  ["slab", "XXX/XXX"],
  ["tall-slab", "XX/XX/XX"],
  ["large-square", "XXX/XXX/XXX"],
  ["elbow", "X./XX"],
  ["elbow-se", ".X/XX"],
  ["elbow-nw", "XX/X."],
  ["elbow-ne", "XX/.X"],
  ["corner", "X../X../XXX"],
  ["corner-nw", "XXX/X../X.."],
  ["corner-ne", "XXX/..X/..X"],
  ["corner-se", "..X/..X/XXX"],
  ["tee", "XXX/.X."],
  ["tee-v", "X./XX/X."],
  ["step", ".XX/XX."],
  ["step-v", "X./XX/.X"],
  ["beam", "XXXX/X..."],
].map(([id, pattern]) => {
  const rows = pattern.split("/");
  const cells = rows.flatMap((row, y) => Array.from(row).flatMap((cell, x) => cell === "X" ? [[x, y]] : []));
  return [id, {width: rows[0].length, height: rows.length, cells}];
}));

const pools = [
  ["dot", "pair", "pair-v", "bar", "bar-v", "elbow", "elbow-se", "elbow-nw", "elbow-ne"],
  ["square", "quad", "quad-v", "tee", "tee-v", "step", "step-v"],
  ["plank", "plank-v", "corner", "corner-nw", "corner-ne", "corner-se", "slab", "tall-slab", "large-square", "beam"],
];

export function drawTray(random = Math.random) {
  const pieces = pools.map((pool, index) => ({
    shape: pool[Math.floor(random() * pool.length)],
    tone: 1 + (index * 2 + Math.floor(random() * 2)) % tileColors,
  }));
  for (let index = pieces.length - 1; index > 0; index--) {
    const other = Math.floor(random() * (index + 1));
    [pieces[index], pieces[other]] = [pieces[other], pieces[index]];
  }
  return pieces;
}

export function newRun() {
  return {board: Array(size * size).fill(0), tray: [
    {shape: "elbow", tone: 1}, {shape: "quad", tone: 3}, {shape: "slab", tone: 5},
  ], score: 0, lines: 0, streak: 0};
}

export function positionCells(shape, col, row) {
  return shape.cells.map(([x, y]) => [col + x, row + y]);
}

export function fits(board, shape, col, row) {
  return Number.isInteger(col) && Number.isInteger(row) &&
    col >= 0 && row >= 0 && col + shape.width <= size && row + shape.height <= size &&
    shape.cells.every(([x, y]) => board[(row + y) * size + col + x] === 0);
}

export function canPlay(run) {
  return run.tray.some(piece => {
    if (!piece) return false;
    const shape = shapes[piece.shape];
    for (let row = 0; row <= size - shape.height; row++) {
      for (let col = 0; col <= size - shape.width; col++) {
        if (fits(run.board, shape, col, row)) return true;
      }
    }
    return false;
  });
}

export function place(run, slot, col, row, random = Math.random, preview = false) {
  const piece = run.tray[slot];
  if (!piece || !fits(run.board, shapes[piece.shape], col, row)) return null;
  const board = [...run.board];
  const placed = positionCells(shapes[piece.shape], col, row).map(([x, y]) => y * size + x);
  for (const index of placed) board[index] = piece.tone;
  const rows = [], cols = [];
  for (let line = 0; line < size; line++) {
    if (board.slice(line * size, (line + 1) * size).every(Boolean)) rows.push(line);
    if (Array.from({length: size}, (_, row) => board[row * size + line]).every(Boolean)) cols.push(line);
  }
  const cleared = board.flatMap((tone, index) =>
    rows.includes(Math.floor(index / size)) || cols.includes(index % size) ? [{tone, index}] : []);
  for (const {index} of cleared) board[index] = 0;
  const count = rows.length + cols.length;
  const streak = count ? run.streak + 1 : 0;
  const perfect = count > 0 && board.every(tone => tone === 0);
  const gained = placed.length + 10 * count * count + 5 * count * Math.min(4, Math.max(0, streak - 1)) + (perfect ? 50 : 0);
  const tray = run.tray.map((item, index) => index === slot ? null : item);
  return {
    run: {
      board, tray: !preview && tray.every(item => item === null) ? drawTray(random) : tray,
      score: run.score + gained, lines: run.lines + count, streak,
    },
    placed, cleared, rows, cols, perfect, gained,
  };
}

export function validRun(run) {
  const whole = value => Number.isSafeInteger(value) && value >= 0;
  return run && [run.score, run.lines, run.streak].every(whole) &&
    Array.isArray(run.board) && run.board.length === size * size &&
    run.board.every(value => whole(value) && value <= tileColors) &&
    Array.isArray(run.tray) && run.tray.length === 3 && run.tray.some(Boolean) &&
    run.tray.every(piece => piece === null ||
      (piece && Object.hasOwn(shapes, piece.shape) && whole(piece.tone) && piece.tone > 0 && piece.tone <= tileColors));
}
