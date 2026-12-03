import { Chess } from "./vendor/chess.mjs";

const value = {p:100,n:320,b:335,r:500,q:920,k:0};
const timeout = Symbol("search timeout");

function evaluate(game) {
  let score = 0;
  for (const [rank,row] of game.board().entries()) {
    for (const [file,piece] of row.entries()) {
      if (!piece) continue;
      const center = 7 - Math.abs(file-3.5) - Math.abs(rank-3.5);
      const advance = piece.color === "w" ? 6-rank : rank-1;
      const position = piece.type === "p" ? advance*7+center*3 :
        piece.type === "n" || piece.type === "b" ? center*9 : piece.type === "k" ? -center*3 : center*2;
      score += (piece.color === game.turn() ? 1 : -1)*(value[piece.type]+position);
    }
  }
  return score;
}

function order(moves) {
  const priority = move => (move.captured ? 10*value[move.captured]-value[move.piece] : 0) +
    (move.promotion ? value[move.promotion] : 0) + (move.san.includes("+") ? 55 : 0);
  return moves.sort((a,b)=>priority(b)-priority(a));
}

export function chooseMove(fen, level, budget = 750) {
  const game = new Chess(fen), deadline = performance.now()+budget;
  const moves = order(game.moves({verbose:true}));
  if (!moves.length) return null;
  const input = ({from,to,promotion}) => ({from,to,...(promotion?{promotion}:{})});
  function search(depth, alpha, beta, ply) {
    if (performance.now()>deadline) throw timeout;
    if (depth===0) {
      if (game.inCheck() && !game.moves().length) return -100000+ply;
      return evaluate(game);
    }
    const next = order(game.moves({verbose:true}));
    if (!next.length) return game.inCheck() ? -100000+ply : 0;
    if (game.isInsufficientMaterial() || game.isDrawByFiftyMoves()) return 0;
    for (const move of next) {
      game.move(input(move));
      const score = -search(depth-1,-beta,-alpha,ply+1);
      game.undo();
      if (score>=beta) return score;
      alpha = Math.max(alpha,score);
    }
    return alpha;
  }
  let best = moves[0];
  for (let depth=1;depth<=[1,2,4][level];depth++) {
    try {
      const rated = [];
      for (const move of moves) {
        game.move(input(move));
        const score = -search(depth-1,-Infinity,Infinity,1);
        game.undo();
        rated.push({move,score});
      }
      rated.sort((a,b)=>b.score-a.score);
      best = rated[0].move;
      if (level===0 && Math.abs(rated[0].score)<90000) {
        const choices = rated.filter(item=>rated[0].score-item.score<=135).slice(0,5);
        best = choices[Math.floor(Math.random()*choices.length)].move;
      }
      moves.splice(0,moves.length,...rated.map(item=>item.move));
      if (Math.abs(rated[0].score)>90000) break;
    } catch (error) {
      if (error!==timeout) throw error;
      break;
    }
  }
  return input(best);
}
