export const cols = 11, rows = 21;
export const shapes = ["XXX/..X", "X./XX", "XXX/.X.", "XX/XX", "X../XXX", ".XX/XX.", "XXX/.X./.X.", "XX./.XX/..X", "XXXXX"]
  .map(pattern => pattern.split("/").flatMap((row, y) => [...row].flatMap((cell, x) => cell === "X" ? [[x, y]] : [])));
export const blank = () => Array.from({length: rows}, () => Array(cols).fill(0));
export function bag(random = Math.random) {
  const list = shapes.map((_, i) => i);
  for (let i = list.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [list[i], list[j]] = [list[j], list[i]];
  }
  return list;
}
export function spawn(id) {
  const cells = shapes[id];
  const width = Math.max(...cells.map(([x]) => x)) + 1;
  return {id, cells, x: Math.floor((cols - width) / 2), y: cells.every(([, y]) => y === 0) ? 0 : -1};
}
export function fits(board, shape) {
  return shape.cells.every(([x, y]) => {
    const col = shape.x + x, row = shape.y + y;
    return col >= 0 && col < cols && row < rows && (row < 0 || !board[row][col]);
  });
}
export function move(board, shape, dx, dy) {
  const candidate = {...shape, x: shape.x + dx, y: shape.y + dy};
  return fits(board, candidate) ? candidate : null;
}
export function rotate(board, shape, direction) {
  if (shape.id === 3) return shape;
  const cells = shape.cells.map(([x, y]) => direction === 2 ? [-x, -y] : direction === 1 ? [-y, x] : [y, -x]);
  const minX = Math.min(...cells.map(([x]) => x)), minY = Math.min(...cells.map(([,y]) => y));
  const turned = {...shape, cells: cells.map(([x, y]) => [x - minX, y - minY])};
  const kicks = shape.id === 8
    ? [[0,0],[-1,0],[1,0],[-2,0],[2,0],[-3,0],[3,0],[-4,0],[4,0],[0,-1],[0,-2],[0,-3],[0,-4]]
    : [[0,0],[-1,0],[1,0],[-2,0],[2,0],[0,-1],[-1,-1],[1,-1],[0,-2]];
  for (const [dx,dy] of kicks) {
    const candidate = move(board, turned, dx, dy);
    if (candidate) return candidate;
  }
  return null;
}
export function landing(board, shape) {
  let result = shape, step;
  while ((step = move(board, result, 0, 1))) result = step;
  return result;
}
export function lock(board, piece) {
  if (piece.cells.some(([,y]) => piece.y + y < 0)) return null;
  const filled = board.map(row => [...row]);
  for (const [x,y] of piece.cells) filled[piece.y+y][piece.x+x] = piece.id + 1;
  const clears = filled.flatMap((row, index) => row.every(Boolean) ? [index] : []);
  return {filled, clears, board: [...clears.map(() => Array(cols).fill(0)), ...filled.filter((_,index) => !clears.includes(index))]};
}
export function surge(board, gaps) {
  if (board[0].some(Boolean)) return null;
  return [...board.slice(1), Array.from({length:cols}, (_, index) => gaps.includes(index) ? 0 : 10)];
}

// Multi-row clears counter incoming debris before attacking the other board.
export function sendDebris(clears, incoming, rival, nextHole) {
  const attack=Math.max(0,clears-1), canceled=Math.min(attack,incoming.length);
  incoming.splice(0,canceled);
  const sent=Math.min(attack-canceled,Math.max(0,8-rival.length));
  for(let i=0;i<sent;i++)rival.push(nextHole());
  return sent;
}
