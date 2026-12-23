import {room} from "../rooms/room.mjs";
let net;
import { Chess } from "./vendor/chess.mjs";
import { chooseMove } from "./engine.mjs";
import { levels, ratingChange, ratingKey, readRating, recordRating } from "./rating.mjs";

const $ = id=>document.getElementById(id);
const files="abcdefgh";
const names={p:"Pawn",n:"Knight",b:"Bishop",r:"Rook",q:"Queen",k:"King"};
const glyphs={p:"♟",n:"♞",b:"♝",r:"♜",q:"♛",k:"♚"};
const paths={
 p:"M24 7a6 6 0 1 0 0 12 6 6 0 0 0 0-12ZM18 21h12l-1 5 4 9H15l4-9Z",
 n:"M14 34l2-7 11-6-1-5-5 4-8 1-3-4 9-8 4-6 3 5c11 1 15 10 13 26Z",
 b:"M24 5c-3 4-10 9-10 15 0 4 3 6 6 7l-3 8h14l-3-8c3-1 6-3 6-7 0-6-7-11-10-15Z",
 r:"M12 9h6v6h4V9h5v6h4V9h6v12l-6 5 2 9H16l2-9-6-5Z",
 q:"m12 13 7 8 5-11 5 11 7-8-4 21H16ZM11 8a3 3 0 1 0 0 6 3 3 0 0 0 0-6Zm13-4a3 3 0 1 0 0 6 3 3 0 0 0 0-6Zm13 4a3 3 0 1 0 0 6 3 3 0 0 0 0-6Z",
 k:"M23 4h2v4h4v2h-4v5h-2v-5h-4V8h4ZM24 18c-6-8-15-3-14 4 1 5 7 6 7 12h14c0-6 6-7 7-12 1-7-8-12-14-4Z"
};
function pieceArt(type,color) {
  const art=document.createElementNS("http://www.w3.org/2000/svg","svg");
  art.setAttribute("viewBox","0 0 48 48");
  art.setAttribute("class","piece "+(color==="w"?"white":"black"));
  art.setAttribute("aria-hidden","true");
  const detail={b:"M27 12l-7 9",n:"M22 12h.5m-6 16 12-5",r:"M17 22h15",q:"M17 29h14",k:"M17 25q7-6 14 0",p:"M20 23h8"};
  art.innerHTML='<path d="'+paths[type]+' M15 34h18l3 4v4H12v-4Z" fill="var(--piece)" stroke="var(--edge)" stroke-width="1.55" stroke-linejoin="round"/><path d="'+detail[type]+' M15 38h18" fill="none" stroke="var(--detail)" stroke-width="1.4" stroke-linecap="round"/>';
  return art;
}
const lessons=[
 {name:"Pawn · Claim the center",intro:"Pawns can advance one square, or two on their first move if the path is clear. Play the king’s pawn to e4.",hint:"Select the pawn on e2, then tap e4.",move:["e2","e4"],done:"e4 claims space and opens lines for the queen and bishop."},
 {name:"Knight · Jump into play",intro:"The knight jumps in an L shape. Develop your king’s knight toward the center on f3.",hint:"The knight on g1 can jump to f3.",move:["g1","f3"],done:"A knight on f3 guards d4 and e5."},
 {name:"Castle · Protect the king",fen:"4k3/8/8/8/8/8/8/4K2R w K - 0 1",intro:"The squares between your king and rook are open. Castle on the king’s side.",hint:"Select the king on e1 and move it two squares to g1.",move:["e1","g1"],done:"The rook moved to f1 and the king moved to g1 in one turn."},
 {name:"En passant · Capture in passing",fen:"4k3/8/8/3pP3/8/8/8/4K3 w - d6 0 2",intro:"Black just pushed its pawn from d7 to d5. Capture it en passant while you still can.",hint:"Move the white pawn from e5 to d6.",move:["e5","d6"],done:"Your pawn lands on d6 and takes the pawn on d5. This option lasts one turn."},
 {name:"Promotion · Choose a queen",fen:"7k/P7/8/8/8/8/8/7K w - - 0 1",intro:"Advance the white pawn to the last rank and choose a queen.",hint:"Move from a7 to a8, then select Queen.",move:["a7","a8","q"],done:"A pawn can become a queen, rook, bishop, or knight."},
 {name:"Fork · Attack two pieces",fen:"4k3/3q4/8/8/4N3/8/8/4K3 w - - 0 1",intro:"Find a knight move that checks the king and attacks the queen.",hint:"f6 lets the knight attack both e8 and d7.",move:["e4","f6"],done:"The knight forks both targets. The king must answer the check first."},
 {name:"Checkmate · Finish in one",fen:"6k1/5ppp/8/8/8/8/8/R5K1 w - - 0 1",intro:"Deliver checkmate in one move. The black king is boxed in by its own pawns.",hint:"The white rook can reach the eighth rank in one move.",move:["a1","a8"],mate:true,done:"Back-rank mate. The king has no escape and Black cannot block or capture the rook."}
];
const saveKey="jonblocked.chess.v1", prefsKey="jonblocked.preferences.v1";
const validPalettes=["site","classic","burgundy","ocean","forest","amethyst","christmas"];
const read=key=>{try{return JSON.parse(localStorage.getItem(key))}catch{return null}};
const saved=read(saveKey);
let game=new Chess(), learn=new Chess(), mode="compete", selected=null, hintShown=false, solved=false;
let lessonIndex=Number.isInteger(saved?.lesson)&&lessons[saved.lesson]?saved.lesson:0;
const levelIndex = value => Number.isInteger(value) && levels[value] ? value : 1;
let player=saved?.color==="b"?"b":"w", level=levelIndex(saved?.level), matchLevel=levelIndex(saved?.match?.level ?? level);
let rating=readRating(), ratingPending=null, ratingError=false;
let matchId=typeof saved?.match?.id==="string" && /^[a-z0-9-]{10,80}$/.test(saved.match.id)?saved.match.id:null;
let resigned=Boolean(matchId && saved?.match?.resigned===true);
let flipped=player==="b", thinking=false, jobId=0, pendingPromotion=null, worker, workerTimer, pendingFen;
let boardSignature="", focusedSquare="e2", opponentDue;
const moveAnimations=new Set();
const reduced=matchMedia("(prefers-reduced-motion:reduce)");
const board=$("board"), promote=$("promotion");
if(Array.isArray(saved?.moves)&&saved.moves.length<2000){
  try{for(const move of saved.moves)game.move(move)}catch{game=new Chess();matchId=null;resigned=false}
}
$("level").replaceChildren(...levels.map(({name,elo},index)=>new Option(name+" · "+elo+" Elo",String(index))));
$("level").value=String(level);
$("rated").checked=saved?.rated!==false;
if(!saved)matchId=createMatchId();
$("side").value=player;
$("palette").value=validPalettes.includes(saved?.palette)?saved.palette:"site";
$("lesson").replaceChildren(...lessons.map((lesson,index)=>new Option(lesson.name,String(index))));
if(window.self===window.top)$("siteHome").hidden=false;

function createMatchId(){return globalThis.crypto?.randomUUID?.() ?? Date.now().toString(36)+"-"+Math.random().toString(36).slice(2)}
function appearance(){
  const site=read(prefsKey);
  const theme=$("palette").value==="site"?site?.theme:$("palette").value;
  document.documentElement.dataset.board=validPalettes.includes(theme)?theme:"burgundy";
  document.documentElement.dataset.motion=site?.reduceMotion?"reduced":"system";
  $("chrome").content=getComputedStyle(document.documentElement).getPropertyValue("--page").trim();
}
function save(){
  if(net?.connected)return;
  try{localStorage.setItem(saveKey,JSON.stringify({
    moves:game.history(),color:player,level,lesson:lessonIndex,palette:$("palette").value,
    rated:$("rated").checked,match:{id:matchId,level:matchLevel,resigned}
  }))}catch{}
}
function motionOK(){
  return !reduced.matches&&document.documentElement.dataset.motion!=="reduced";
}
function squareAt(i){return files[i%8]+(8-Math.floor(i/8))}
function opposite(color){return color==="w"?"b":"w"}
function sideName(color){return color==="w"?"White":"Black"}
function current(){return mode==="learn"?learn:game}
function ended(){return resigned||game.isGameOver()||Boolean(matchId&&Object.hasOwn(rating.results,matchId))}
function playable(){return mode==="learn"?!solved:mode==="compete"&&!thinking&&game.turn()===player&&!ended()}
const signed = change => (change>0?"+":change<0?"−":"")+Math.abs(change);
function renderRating(){
  const opponent=levels[matchLevel];
  const result=matchId&&rating.results[matchId];
  $("playerElo").textContent=rating.elo;
  $("ratedGames").textContent=rating.games+" rated "+(rating.games===1?"game":"games");
  $("peakElo").textContent=rating.peak;
  $("placement").textContent=rating.games<10?"Placement · "+rating.games+" / 10":"";
  $("placement").hidden=rating.games>=10;
  const tally=[0,0,0];
  for(const value of Object.values(rating.results)){
    if([1,.5,0].includes(value?.score))tally[(1-value.score)*2]++;
  }
  $("ratingRecord").textContent=tally[0]+" W · "+tally[1]+" D · "+tally[2]+" L";
  $("matchRating").textContent=(matchId?"Rated match":"Casual match")+" · "+opponent.name+" ("+opponent.elo+" Elo)";
  $("ratingDelta").textContent=ratingError?"Rating needs to be saved.":
    result?signed(result.delta)+" Elo":ratingPending?"Saving rating…":"";
  $("ratingDelta").dataset.result=result?.delta>0?"gain":result?.delta<0?"loss":"";
  $("retryRating").hidden=!ratingError;
  $("ratingStakes").hidden=!matchId||ended();
  if(!$("ratingStakes").hidden)for(const [id,score] of [["winElo",1],["drawElo",.5],["lossElo",0]]){
    $(id).textContent=signed(ratingChange(rating.exact,opponent.elo,score,rating.games));
  }
}
function syncResult(){
  if(!matchId||!ended()||Object.hasOwn(rating.results,matchId))return Promise.resolve(true);
  if(ratingPending)return ratingPending;
  const score=resigned?0:game.isCheckmate()?Number(game.turn()!==player):.5;
  ratingError=false;
  ratingPending=recordRating(matchId,levels[matchLevel].elo,score).then(next=>{
    rating=next;return true;
  }).catch(()=>{
    ratingError=true;return false;
  }).finally(()=>{
    ratingPending=null;render();
  });
  return ratingPending;
}
function moveInput(move){return {from:move.from,to:move.to,...(move.promotion?{promotion:move.promotion}:{})}}
function announce(text){if($("status").textContent!==text)$("status").textContent=text}
function drawReason(c){
  if(c.isStalemate())return "Draw by stalemate";
  if(c.isThreefoldRepetition())return "Draw by threefold repetition";
  if(c.isInsufficientMaterial())return "Draw by insufficient material";
  return "Draw by the fifty-move rule";
}
function updateStatus(c){
  document.querySelector(".state").toggleAttribute("data-thinking",mode==="compete"&&thinking);
  if(mode==="learn"){announce(solved?"Lesson complete":c.isCheck()?"White is in check":"Your move · White");return}
  if(resigned){announce("You resigned · JonAI wins");return}
  if(c.isCheckmate()){announce((opposite(c.turn())===player?"You win":(net?.connected?"Friend wins":"JonAI wins"))+" by checkmate");return}
  if(c.isDraw()){announce(drawReason(c));return}
  if(matchId&&Object.hasOwn(rating.results,matchId)){announce("Rated match already completed");return}
  if(thinking){announce("JonAI is thinking…");return}
  announce((c.turn()===player?"Your move":(net?.connected?"Friend’s move":"JonAI’s move"))+" · "+sideName(c.turn())+(c.isCheck()?" is in check":" to move"));
}
function createBoard(){
  const squares=[];
  for(let pos=0;pos<64;pos++){
    const i=flipped?63-pos:pos, sq=squareAt(i);
    const button=document.createElement("button");
    button.type="button";
    button.className="square"+((Math.floor(i/8)+i%8)%2?" dark":"");
    button.dataset.square=sq;
    button.tabIndex=sq===focusedSquare?0:-1;
    button.onclick=()=>pick(sq);
    if(pos%8===0){const rank=document.createElement("span");rank.className="coord rank";rank.textContent=sq[1];rank.setAttribute("aria-hidden","true");button.append(rank)}
    if(pos>=56){const file=document.createElement("span");file.className="coord file";file.textContent=sq[0];file.setAttribute("aria-hidden","true");button.append(file)}
    squares.push(button);
  }
  board.replaceChildren(...squares);
}
function focusSquare(sq,focus=true){
  focusedSquare=sq;
  for(const button of board.children){
    button.tabIndex=button.dataset.square===sq?0:-1;
    if(focus&&button.tabIndex===0)button.focus({preventScroll:true});
  }
}
function history(c){
  const moves=c.history();
  const chart=$("moves");
  if(!moves.length){chart.innerHTML="<p>Moves appear here once the match begins.</p>";return}
  chart.replaceChildren(...Array.from({length:Math.ceil(moves.length/2)},(_,index)=>{
    const row=document.createElement("div");row.className="move-row";
    for(const value of [String(index+1)+".",moves[index*2],moves[index*2+1]??""]){
      const cell=document.createElement("span");cell.textContent=value;
      if(index===Math.ceil(moves.length/2)-1&&row.children.length===(moves.length%2?1:2))cell.className="latest-move";
      row.append(cell);
    }
    return row;
  }));
  chart.scrollTop=chart.scrollHeight;
}
function render(){
  if(mode==="online")return;
  const c=current(), signature=flipped?"black":"white";
  if(boardSignature!==signature){createBoard();boardSignature=signature}
  const moves=c.history({verbose:true}), last=moves.at(-1), inCheck=c.isCheck();
  const destinations=new Map(selected&&playable()?c.moves({square:selected,verbose:true}).map(m=>[m.to,m]):[]);
  const hint=mode==="learn"&&hintShown&&!solved?lessons[lessonIndex].move:[];
  for(const button of board.children){
    const sq=button.dataset.square,piece=c.get(sq), previous=button.dataset.piece, id=piece?piece.color+piece.type:"";
    if(previous!==id){
      button.querySelector(".piece")?.remove();
      if(piece)button.append(pieceArt(piece.type,piece.color));
      button.dataset.piece=id;
    }
    button.classList.toggle("last",sq===last?.from||sq===last?.to);
    button.classList.toggle("selected",sq===selected);
    button.classList.toggle("checked",piece?.type==="k"&&piece.color===c.turn()&&inCheck);
    button.classList.toggle("hint",hint.slice(0,2).includes(sq));
    button.classList.toggle("target",destinations.has(sq)&&!destinations.get(sq).captured);
    button.classList.toggle("capture",Boolean(destinations.get(sq)?.captured));
    button.setAttribute("aria-label",sq+(piece?", "+sideName(piece.color)+" "+names[piece.type].toLowerCase():", empty")+(destinations.has(sq)?", legal move":""));
    button.setAttribute("aria-pressed",String(sq===selected));
  }
  const top=flipped?"w":"b",bottom=opposite(top);
  for(const [where,color] of [["top",top],["bottom",bottom]]){
    $(where+"Name").closest(".player").toggleAttribute("data-turn",c.turn()===color && (mode==="learn"?!solved:!ended()));
    $(where+"Name").textContent=mode==="learn"?(color==="w"?"You":"Practice position"):(color===player?"You":(net?.connected?"Friend":"JonAI"));
    $(where+"Side").textContent=sideName(color)+(mode==="compete"&&!net?.connected?" · "+(color===player?rating.elo:levels[matchLevel].elo)+" Elo":"");
    $(where+"Avatar").textContent=color===player||mode==="learn"?"♟":"♞";
    const captured=moves.filter(move=>move.color===color&&move.captured).map(move=>glyphs[move.captured]);
    $(where+"Captured").textContent=captured.join("");
    $(where+"Captured").setAttribute("aria-label",captured.length+" pieces captured");
  }
  updateStatus(c);
  if(mode==="compete"){
    if($("moves").dataset.last!==c.fen()){$("moves").dataset.last=c.fen();history(c)}
    $("undo").hidden=Boolean(matchId);
    $("undo").disabled=Boolean(matchId)||!moves.some(move=>move.color===player);
    $("resign").hidden=!matchId;
    $("resign").disabled=ended()||!moves.some(move=>move.color===player);
    $("copy").disabled=!moves.length;
    renderRating();
  }
  else{
    $("hint").disabled=solved;
    $("nextLesson").disabled=lessonIndex===lessons.length-1||!solved;
  }
}
function square(name){return board.querySelector('[data-square="'+name+'"]')}
function playAnimation(element,frames,duration,cleanup=()=>{}) {
  if(!element?.animate)return;
  const animation=element.animate(frames,{duration,easing:"cubic-bezier(.24,.77,.28,1)"});
  moveAnimations.add(animation);
  animation.oncancel=animation.onfinish=()=>{moveAnimations.delete(animation);cleanup()};
}
function animateMove(move){
  if(!motionOK())return;
  function slide(from,to,isKnight=false){
    const source=square(from), target=square(to), piece=target?.querySelector(".piece");
    if(!source||!piece)return;
    const a=source.getBoundingClientRect(),b=target.getBoundingClientRect();
    const x=a.x-b.x,y=a.y-b.y;
    target.classList.add("in-motion");
    playAnimation(piece,[
      {transform:"translate("+x+"px,"+y+"px)"},
      {transform:"translate("+x*.49+"px,"+(y*.49-(isKnight?7:2))+"px) scale(1.07)",offset:.49},
      {transform:"none"},
    ],215+Math.min(90,Math.hypot(x,y)*.22),()=>target.classList.remove("in-motion"));
  }
  slide(move.from,move.to,move.piece==="n");
  if(move.isKingsideCastle()||move.isQueensideCastle()){
    const rank=move.to[1], long=move.to[0]==="c";
    slide((long?"a":"h")+rank,(long?"d":"f")+rank);
  }
  if(move.captured){
    const target=square(move.isEnPassant()?move.to[0]+move.from[1]:move.to);
    const captured=pieceArt(move.captured,opposite(move.color));
    captured.classList.add("captured-echo");target.append(captured);
    playAnimation(captured,[{opacity:.72,transform:"none"},{opacity:0,transform:"translateY(-15px) scale(.65)"}],250,()=>captured.remove());
  }
  if(move.promotion||current().isCheck()){
    const target=move.promotion?square(move.to):board.querySelector(".checked");
    if(target)playAnimation(target,[{filter:"brightness(1)"},{filter:"brightness(1.34)"},{filter:"brightness(1)"}],390);
  }
}
function commit(candidate){
  const c=current();
  const move=c.move(moveInput(candidate));
  if(net?.connected && move.color===player)net.send(moveInput(move));
  if(mode==="learn"){
    const lesson=lessons[lessonIndex], exact=lesson.move.every((item,index)=>item===[move.from,move.to,move.promotion][index]);
    if(!(lesson.mate?c.isCheckmate():exact)){
      c.undo();
      selected=null;
      $("lessonFeedback").textContent="That’s a legal move. Try the goal above or use the hint.";
      render();
      return;
    }
    solved=true;
    $("lessonFeedback").textContent=lesson.done;
  }
  selected=null;hintShown=false;
  const hadFocus=board.contains(document.activeElement);
  for(const animation of moveAnimations)animation.cancel();
  render();focusSquare(move.to,hadFocus);animateMove(move);
  if(mode==="compete"){save();syncResult();scheduleOpponent()}
}
function pick(sq){
  focusSquare(sq);
  if(!playable()||promote.open)return;
  const c=current();
  if(selected===sq){selected=null;render();return}
  const moves=selected?c.moves({square:selected,verbose:true}).filter(move=>move.to===sq):[];
  if(moves.length===1){commit(moves[0]);return}
  if(moves.length>1){
    pendingPromotion=moves;
    $("promotionOptions").replaceChildren(...moves.map(move=>{
      const button=document.createElement("button");
      button.type="button";button.textContent=names[move.promotion];
      button.onclick=()=>{const chosen=pendingPromotion?.find(m=>m.promotion===move.promotion);pendingPromotion=null;promote.close();if(chosen)commit(chosen)};
      return button;
    }));
    promote.showModal();return;
  }
  selected=c.get(sq)?.color===c.turn()?sq:null;render();
}
$("cancelPromotion").onclick=()=>promote.close();
promote.addEventListener("close",()=>{
  pendingPromotion=null;
  focusSquare(focusedSquare,mode!=="online");
});
board.addEventListener("keydown",event=>{
  const steps={ArrowLeft:-1,ArrowRight:1,ArrowUp:-8,ArrowDown:8};
  if(!(event.key in steps))return;
  const index=[...board.children].indexOf(event.target);
  if(index<0)return;
  event.preventDefault();
  const dest=index+steps[event.key];
  if(dest<0||dest>63||Math.abs(steps[event.key])===1&&Math.floor(index/8)!==Math.floor(dest/8))return;
  focusSquare(board.children[dest].dataset.square);
});
function cancelOpponent(){
  jobId++;
  clearTimeout(opponentDue);clearTimeout(workerTimer);
  worker?.terminate();worker=null;
  thinking=false;pendingFen=null;
}
function acceptReply(id,move){
  if(id!==jobId||mode!=="compete"||game.fen()!==pendingFen)return;
  clearTimeout(workerTimer);
  thinking=false;pendingFen=null;
  const legal=game.moves({verbose:true});
  const valid=move&&legal.find(candidate=>candidate.from===move.from&&candidate.to===move.to&&candidate.promotion===move.promotion);
  if(valid){commit(valid);return}
  if(legal.length){
    const history=game.history({verbose:true}).slice(-100).map(entry=>entry.before);
    const fallback=chooseMove(game.fen(),matchLevel,undefined,history);
    if(fallback){commit(fallback);return}
  }
  render();
}
function scheduleOpponent(){
  if(net?.connected)return;
  if(mode!=="compete"||thinking||game.turn()===player||ended())return;
  thinking=true;pendingFen=game.fen();
  const id=++jobId;
  render();
  opponentDue=setTimeout(()=>{
    if(id!==jobId)return;
    try{
      if(!worker){
        worker=new Worker(new URL("./opponent.mjs",import.meta.url),{type:"module"});
        worker.onmessage=event=>acceptReply(event.data.id,event.data.move);
        worker.onerror=()=>{
          worker?.terminate();worker=null;
          acceptReply(jobId,null);
        };
      }
      const history=game.history({verbose:true}).slice(-100).map(move=>move.before);
      worker.postMessage({id,fen:pendingFen,level:matchLevel,history});
      workerTimer=setTimeout(()=>{worker?.terminate();worker=null;acceptReply(id,null)},levels[matchLevel].budget+1500);
    }catch{acceptReply(id,null)}
  },motionOK()?200:40);
}
function loadLesson(){
  const lesson=lessons[lessonIndex];
  learn=lesson.fen?new Chess(lesson.fen):new Chess();
  selected=null;solved=false;hintShown=false;
  $("lesson").value=String(lessonIndex);
  $("lessonTitle").textContent=lesson.name;
  $("lessonIntro").textContent=lesson.intro;
  $("lessonFeedback").textContent="Select a piece to see its legal moves.";
  save();render();
}
function changeMode(next){
  if(net?.connected)return;
  if(next==="online"){net.open();return;}
  if(mode===next)return;
  cancelOpponent();
  mode=next;selected=null;
  flipped=mode==="learn"?false:player==="b";
  document.querySelectorAll("[data-mode]").forEach(button=>button.setAttribute("aria-pressed",String(button.dataset.mode===mode)));
  $("play").hidden=mode==="online";$("online").hidden=mode!=="online";
  $("competeControls").hidden=mode!=="compete";$("learnControls").hidden=mode!=="learn";
  if(mode==="learn")loadLesson();
  if(mode==="compete"){render();scheduleOpponent()}
}
function newGame(){
  cancelOpponent();
  player=$("side").value;
  if(player==="random")player=Math.random()<.5?"w":"b";
  flipped=player==="b";game=new Chess();selected=null;
  matchLevel=level;resigned=false;ratingError=false;
  matchId=$("rated").checked ? createMatchId() : null;
  save();render();scheduleOpponent();
}

$("newGame").onclick=async()=>{
  if(ended()&&!(await syncResult()))return;
  if(game.history().length&&!ended()){
    const forfeit=matchId&&game.history({verbose:true}).some(move=>move.color===player);
    $("confirmCopy").textContent=forfeit?"Replacing this rated match counts as a resignation.":"Your current match will be replaced.";
    $("confirm").showModal();
  }
  else newGame();
};
$("cancelNew").onclick=()=>$("confirm").close();
$("confirmNew").onclick=async()=>{
  $("confirm").close();
  if(matchId&&!ended()&&game.history({verbose:true}).some(move=>move.color===player)){
    cancelOpponent();resigned=true;selected=null;save();render();
    if(!(await syncResult()))return;
  }
  newGame();
};
$("retryRating").onclick=()=>syncResult();
$("resign").onclick=()=>{if(matchId && !ended())$("resignDialog").showModal()};
$("cancelResign").onclick=()=>$("resignDialog").close();
$("confirmResign").onclick=()=>{
  $("resignDialog").close();
  if(!matchId||ended())return;
  cancelOpponent();resigned=true;selected=null;save();syncResult();render();
};
$("undo").onclick=()=>{
  if(matchId||!game.history({verbose:true}).some(move=>move.color===player))return;
  cancelOpponent();
  while(game.history().length){if(game.undo().color===player)break}
  selected=null;save();render();
};
$("copy").onclick=async()=>{
  try{await navigator.clipboard.writeText(game.pgn());announce("Game notation copied.")}
  catch{announce("Clipboard unavailable in this view. Open Chess directly to copy the game.")}
};
$("level").onchange=()=>{level=levelIndex(Number($("level").value));save()};
$("rated").onchange=save;
$("flip").onclick=()=>{flipped=!flipped;render()};
$("palette").onchange=()=>{appearance();save()};
$("lesson").onchange=()=>{lessonIndex=Number($("lesson").value);loadLesson()};
$("hint").onclick=()=>{hintShown=true;$("lessonFeedback").textContent=lessons[lessonIndex].hint;render()};
$("resetLesson").onclick=loadLesson;
$("nextLesson").onclick=()=>{if(solved&&lessons[lessonIndex+1]){lessonIndex++;loadLesson()}};
$("onlineBack").onclick=()=>changeMode("compete");
document.querySelectorAll("[data-mode]").forEach(button=>button.onclick=()=>changeMode(button.dataset.mode));
window.addEventListener("storage",event=>{
  if(event.key===prefsKey||event.key===null){
    appearance();
    if(!motionOK())for(const animation of moveAnimations)animation.cancel();
  }
  if(event.key===ratingKey||event.key===null){
    rating=readRating();
    if(matchId&&Object.hasOwn(rating.results,matchId))cancelOpponent();
    render();
  }
});
reduced.addEventListener("change",()=>{
  if(!motionOK())for(const animation of moveAnimations)animation.cancel();
});
if(!saved)save();
appearance();syncResult();render();scheduleOpponent();

net=room("chess",{
  start(){
    cancelOpponent();
    mode="compete";
    player=net.host?"w":"b";flipped=!net.host;game=new Chess();matchId=null;resigned=false;selected=null;
    $("play").hidden=false;
    $("learnControls").hidden=true;
    $("competeControls").hidden=true;
    document.querySelector(".modes").hidden=true;
    render();
  },
  receive(data){
    if(!data || ended() || game.turn()===player)return;
    const move=game.moves({verbose:true}).find(m=>m.from===data.from&&m.to===data.to&&m.promotion===data.promotion);
    if(move)commit(move);
  }
});
