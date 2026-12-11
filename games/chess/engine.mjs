import { Chess } from "./vendor/chess.mjs";
import { levels } from "./rating.mjs";

const value = {p:100,n:320,b:335,r:510,q:950,k:0};
const mate = 100000;
const timeout = Symbol("search timeout");
const col = square => square & 7;
const row = square => square >> 4;
const squareName = square => "abcdefgh"[col(square)] + (8-row(square));
const moveKey = move => move.from + ":" + move.to + (move.promotion ?? "");
const publicMove = ({from,to,promotion}) => ({from:squareName(from),to:squareName(to),...(promotion?{promotion}:{})});

// Use the pinned chess.js engine's reversible moves to avoid building SAN and FEN at every search node.
class SearchBoard extends Chess {
  legal() { return this._moves(); }
  play(move) { this._makeMove(move); return this._hash; }
  rewind() { this._undoMove(); }
  key() { return this._hash; }
  evaluate() {
    let phase = 0;
    const pawnFiles = {w:Array(8).fill(0), b:Array(8).fill(0)};
    const bishops = {w:0,b:0};
    for (const piece of this._board) {
      if (!piece) continue;
      phase += piece.type==="q"?4:piece.type==="r"?2:piece.type==="b"||piece.type==="n"?1:0;
    }
    let score = 0;
    for (let square=0; square<128; square++) {
      if (square&0x88) { square+=7; continue; }
      const piece = this._board[square];
      if (!piece) continue;
      const {type,color} = piece, x=col(square), y=row(square);
      const distance = Math.abs(x-3.5)+Math.abs(y-3.5);
      const advance = color==="w"?6-y:y-1;
      let bonus = 0;
      if(type==="p") { pawnFiles[color][x]++; bonus=advance*(phase<=7?12:6)+(7-distance)*3; }
      if(type==="n") bonus=42-distance*12;
      if(type==="b") { bishops[color]++; bonus=24-distance*5; }
      if(type==="r") bonus=advance===5?22:0;
      if(type==="q") bonus=phase>17?-(advance+1)*4:15-distance*3;
      if(type==="k") {
        const safety = (x<=2||x>=6?28:0)-Math.abs(advance+1)*17;
        bonus = safety*phase/24+(34-distance*9)*(24-phase)/24;
      }
      score += (color===this.turn()?1:-1)*(value[type]+bonus);
    }
    for (const color of ["w","b"]) {
      const files=pawnFiles[color], sign=color===this.turn()?1:-1;
      if (bishops[color]>=2) score+=sign*28;
      for (let x=0;x<8;x++) {
        if (files[x]>1) score-=sign*14*(files[x]-1);
        if (files[x]&&!files[x-1]&&!files[x+1]) score-=sign*12;
      }
    }
    return score;
  }
}

export function chooseMove(fen, level, budget = levels[level]?.budget ?? 750, history = []) {
  const config = levels[level] ?? levels[1];
  const strong = level >= 2;
  const game = new SearchBoard(fen), deadline = performance.now()+budget;
  const table = new Map(), killers = [], path = new Map();
  let nodes = 0;
  for (const position of history.slice(-100)) {
    try {
      const key=new SearchBoard(position).key();
      path.set(key,(path.get(key)??0)+1);
    } catch {}
  }
  const start=game.key();
  path.set(start,(path.get(start)??0)+1);
  function order(moves, preferred, ply) {
    const priority = move => (moveKey(move)===preferred?20000:0)
      + (move.captured ? 8000+value[move.captured]*6-value[move.piece] : 0)
      + (move.promotion ? 6000+value[move.promotion] : 0)
      + (moveKey(move)===killers[ply]?1500:0)
      + (7-Math.abs(col(move.to)-3.5)-Math.abs(row(move.to)-3.5))*5;
    return moves.sort((a,b)=>priority(b)-priority(a));
  }
  function descend(move, depth, alpha, beta, ply, quiet) {
    const key = game.play(move), visits=path.get(key)??0;
    path.set(key,visits+1);
    try { return -search(depth,-beta,-alpha,ply,quiet); }
    finally {
      game.rewind();
      if(visits)path.set(key,visits);
      else path.delete(key);
    }
  }
  function search(depth, alpha, beta, ply, quiet = 4) {
    if ((++nodes & 63)===0 && performance.now()>deadline) throw timeout;
    const key = game.key(), checked=game.inCheck();
    const moves = game.legal();
    if (!moves.length) return checked ? -mate+ply : 0;
    if (game.isDrawByFiftyMoves() || game.isInsufficientMaterial() || path.get(key)>=3) return 0;
    if (depth<=0) {
      const stand = game.evaluate();
      if (!strong || quiet<=0) return stand;
      if (!checked) {
        if(stand>=beta)return stand;
        alpha=Math.max(alpha,stand);
      }
      for(const move of order(checked?moves:moves.filter(move=>move.captured||move.promotion),null,ply)) {
        const score=descend(move,0,alpha,beta,ply+1,quiet-1);
        if(score>=beta)return score;
        alpha=Math.max(alpha,score);
      }
      return alpha;
    }
    const cached=table.get(key), lower=alpha;
    const useCache=path.get(key)===1;
    if (useCache && cached?.depth>=depth && (cached.flag==="exact" ||
        cached.flag==="upper"&&cached.score<=alpha || cached.flag==="lower"&&cached.score>=beta)) return cached.score;
    let best=-Infinity, bestMove;
    for(const move of order(moves,cached?.move,ply)) {
      const score=descend(move,depth-1,alpha,beta,ply+1,quiet);
      if(score>best) { best=score; bestMove=moveKey(move); }
      if(score>=beta) {
        if(!move.captured)killers[ply]=moveKey(move);
        break;
      }
      alpha=Math.max(alpha,score);
    }
    if(useCache && Math.abs(best)<mate-100 && table.size<100000) {
      table.set(key,{depth,score:best,move:bestMove,flag:best>=beta?"lower":best<=lower?"upper":"exact"});
    }
    return best;
  }

  const moves=order(game.legal(),null,0);
  if (!moves.length) return null;
  let best=moves[0];
  for(let depth=1;depth<=config.depth;depth++){
    try {
      let alpha=-Infinity;
      const rated=[];
      for(const move of moves){
        if(performance.now()>deadline)throw timeout;
        const score=descend(move,depth-1,strong?alpha:-Infinity,Infinity,1,level===3?5:3);
        rated.push({move,score});
        alpha=Math.max(alpha,score);
      }
      rated.sort((a,b)=>b.score-a.score);
      best=rated[0].move;
      if(level===0 && Math.abs(rated[0].score)<mate-100) {
        const choices=rated.filter(item=>rated[0].score-item.score<=135).slice(0,5);
        best=choices[Math.floor(Math.random()*choices.length)].move;
      }
      moves.splice(0,moves.length,...rated.map(item=>item.move));
      if(rated[0].score>mate-100)break;
    } catch(error) {
      if(error!==timeout)throw error;
      break;
    }
  }
  return publicMove(best);
}
