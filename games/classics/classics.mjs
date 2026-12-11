import {appearance, clamp, display, number, read, rounded, write} from "../arcade-studio.mjs";
import {merge, memory} from "./puzzles.mjs";
import {brick, snake, glide, tap} from "./action.mjs";

const configs = {
  merge: {game:merge, modes:[["Classic 4 × 4",4],["Compact 3 × 3",3],["Wide 5 × 5",5]], art:["Tiles","Glass","Paper"], help:"Use arrows, WASD, or swipe. Each matching pair merges once per slide. Undo restores the last board. Keep going after each tile milestone."},
  "memory-match": {game:memory, modes:[["Campaign",0],["Relaxed",1],["Perfect recall",2]], art:["Symbols","Space","Nature"], help:"Flip two cards to find a pair. Keyboard players can tab or use arrows between cards. Finish a board to unlock a larger one. Perfect recall scores streaks more heavily."},
  "brick-breaker": {game:brick, modes:[["Campaign",0],["Relaxed",1],["Turbo",2]], art:["Chrome","Glass","Laser"], help:"Move with ← / →, A / D, or drag. Press Space or Launch to serve. Hit with the ends of the paddle to change the angle. Catch W for a wider paddle, S to slow the ball, or + for an extra life."},
  snake: {game:snake, modes:[["Arenas",0],["Classic",1],["Wrap",2]], art:["Scales","Neon","Bot"], help:"Use arrows, WASD, or swipe. Eat fruit to grow and reach the next arena. Gold fruit gives bonus points. In Wrap, crossing an edge takes you to the opposite side."},
  glide: {game:glide, modes:[["Expedition",0],["Calm",1],["Hard",2]], art:["Glider","Kite","Starship"], help:"Tap the course, press Space, or use Lift to rise. Fly cleanly through a gate for a combo. Collect the ring for bonus points. Later gates are narrower and move."},
  "burgundy-tap": {game:tap, modes:[["Campaign",0],["Precision",1],["Blitz",2]], art:["Rings","Stars","Hexagons"], help:"Click or tap bright targets before they expire. Keyboard players can focus the board and use 1–9 for its zones. Gold targets give bonus points. Red decoys reset your streak and cost points."},
};

const id=document.body.dataset.game, config=configs[id];
const title=document.querySelector("h1").textContent;
const theme=appearance(), saveKey="jonblocked.classics.v1";
const save=read(saveKey, {})[id] ?? {};
const $ = id => document.getElementById(id);
const colors=()=>Array.from({length:8},(_,i)=>theme["t"+(i+1)]);
const directions={ArrowLeft:"left",KeyA:"left",ArrowRight:"right",KeyD:"right",ArrowUp:"up",KeyW:"up",ArrowDown:"down",KeyS:"down"};
const icons={left:"←",up:"↑",down:"↓",right:"→",launch:"Launch",lift:"Lift"};
const width=640,height=460;
let game, paused=false, started=false, finished=false, flashTimer;
let last=0, previousStats, scroller, records=save.records??{};
const effects=[];

$("cabinet").insertAdjacentHTML("beforeend",`
<div class="classic-layout">
  <section class="classic-stage stage" aria-label="${title} game">
    <div class="classic-field" id="field">
      <div id="boardMount"></div>
      <div class="overlay classic-overlay" id="cover" hidden>
        <h2 id="coverTitle"></h2><p id="coverCopy"></p><button class="primary" id="continue" type="button"></button>
      </div>
    </div>
    <div class="classic-controls" id="controls" aria-label="Game controls"></div>
  </section>
  <section class="panel classic-side" aria-label="Game settings and score">
    <dl class="stats" id="stats"></dl>
    <div class="classic-tools">
      <label>Mode<select id="mode"></select></label>
      <label>Appearance<select id="art"></select></label>
    </div>
    <div class="actions"><button class="primary" id="newRun" type="button">New game</button>
      <button id="pause" type="button" hidden>Pause</button><button id="extra" type="button" hidden></button></div>
    <p class="classic-banner" id="feedback" role="status"></p>
    <details><summary>How to play</summary><p>${config.help}</p></details>
  </section>
</div>`);
$("mode").replaceChildren(...config.modes.map(([name,value])=>new Option(name,value)));
$("mode").value=config.modes.some(([,value])=>value===save.mode)?save.mode:config.modes[0][1];
$("art").replaceChildren(...config.art.map((name,index)=>new Option(name,index)));
$("art").value=config.art[save.art]?save.art:0;

const mode=()=>Number($("mode").value);
const art=()=>Number($("art").value);
const best=()=>Number(records[mode()] || 0);
function patch(change) {
  const all=read(saveKey,{});
  const own=all[id]??{};
  all[id]={...own,mode:mode(),art:art(),...change(own)};
  write(saveKey,all);
}
function record(score) {
  if(!Number.isSafeInteger(score)||score<=best())return;
  patch(own=>{
    records={...own.records,[mode()]:Math.max(score,Number(own.records?.[mode()])||0)};
    return {records};
  });
}
function stats(items) {
  const withBest=[...items,["Best",best()]];
  const signature=JSON.stringify(withBest);
  if(signature===previousStats)return;
  previousStats=signature;
  $("stats").replaceChildren(...withBest.map(([label,value])=>{
    const item=document.createElement("div"), dt=document.createElement("dt"), dd=document.createElement("dd");
    dt.textContent=label;
    dd.textContent=typeof value==="number"?number(value):value;
    item.append(dt,dd);
    return item;
  }));
}
function notice(text,tone="") {
  if($("feedback").textContent!==text)$("feedback").textContent=text;
  $("feedback").dataset.tone=tone;
}
function flash(tint, x=width/2, y=height/2, count=16) {
  if(theme.reduced)return;
  clearTimeout(flashTimer);
  $("field").removeAttribute("data-flash");
  void $("field").offsetWidth;
  $("field").setAttribute("data-flash","");
  flashTimer=setTimeout(()=>$("field").removeAttribute("data-flash"),450);
  for(let i=0;i<count&&effects.length<100;i++){
    const a=Math.random()*Math.PI*2, speed=32+Math.random()*180;
    effects.push({x,y,vx:Math.cos(a)*speed,vy:Math.sin(a)*speed,time:.28+Math.random()*.43,tint});
  }
}
function overlay(head,text,button,action) {
  $("coverTitle").textContent=head;$("coverCopy").textContent=text;$("continue").textContent=button;
  $("continue").onclick=action;$("cover").hidden=false;
}
function finish(head,text) {
  finished=true;
  overlay(head,text,"Play again",start);
  $("pause").disabled=true;
  notice(text,"good");
  if(document.activeElement===$("canvas"))$("continue").focus({preventScroll:true});
}
function intermission(head,text,next) {
  paused=true;
  overlay(head,text,"Next level",()=>{
    paused=false;$("cover").hidden=true;next();
    focusBoard();
  });
}
function focusBoard() {
  ($("canvas")??$("boardMount").querySelector("button:not(:disabled)")??$("boardMount").firstElementChild)?.focus({preventScroll:true});
}
function start() {
  paused=false;started=true;finished=false;
  effects.length=0;scroller=null;
  $("pause").disabled=false;$("pause").textContent="Pause";$("cover").hidden=true;
  game.reset(true);focusBoard();
}
function pause() {
  if(!started||finished||paused&&!$("cover").hidden&&$("continue").textContent!=="Resume")return;
  game.clear?.();
  paused=!paused;
  $("pause").textContent=paused?"Resume":"Pause";
  if(paused)overlay("Paused","Your run is on hold.","Resume",pause);
  else{$("cover").hidden=true;focusBoard();}
}
function nextPaint(now) {
  const dt=Math.min(.034,(now-(last||now))/1000);
  last=now;
  if(game?.draw){
    if(started&&!paused&&!finished)game.step?.(dt);
    game.draw(now);
    const ctx=game.context;
    if(!theme.reduced)for(const p of effects){
      if(!paused){p.time-=dt;p.x+=p.vx*dt;p.y+=p.vy*dt;p.vy+=85*dt;}
      ctx.globalAlpha=clamp(p.time*2.2,0,1);
      ctx.fillStyle=theme[p.tint]??theme.accent;
      ctx.fillRect(p.x,p.y,3.5,3.5);
    }
    ctx.globalAlpha=1;
    for(let index=effects.length-1;index>=0;index--)if(effects[index].time<=0)effects.splice(index,1);
  }
  requestAnimationFrame(nextPaint);
}

const api={theme, width, height, art, mode, colors, stats, notice, flash, record, finish, intermission,
  mount:$("boardMount"),
  saveBoard(board){patch(own=>({boards:{...own.boards,[mode()]:board}}));},
  loadBoard(){return read(saveKey,{})[id]?.boards?.[mode()];},
  runActive:()=>started&&!finished&&!paused,
  extra(label,action) {
    const btn=$("extra");
    btn.hidden=!label;btn.textContent=label||"";btn.onclick=action??null;
    return btn;
  },
  boardCanvas() {
    const canvas=document.createElement("canvas");canvas.id="canvas";canvas.tabIndex=0;canvas.setAttribute("aria-label",title+" board");
    $("boardMount").append(canvas);
    return {canvas,context:display(canvas,width,height)};
  },
  backdrop(ctx, line=24) {
    const background=ctx.createLinearGradient(0,0,width,height);
    background.addColorStop(0,theme.panel);background.addColorStop(.60,theme.deep);background.addColorStop(1,theme.bg);
    ctx.fillStyle=background;ctx.fillRect(0,0,width,height);
    ctx.strokeStyle=theme.edge;ctx.lineWidth=.65;ctx.beginPath();
    for(let x=line;x<width;x+=line){ctx.moveTo(x,0);ctx.lineTo(x,height);}
    for(let y=line;y<height;y+=line){ctx.moveTo(0,y);ctx.lineTo(width,y);}
    ctx.stroke();
  },
  capsule(ctx,x,y,w,h,tint) {
    const grad=ctx.createLinearGradient(0,y,0,y+h);
    grad.addColorStop(0,tint);grad.addColorStop(1,theme.glow);
    rounded(ctx,x,y,w,h,Math.min(9,h/2),grad,tint);
    rounded(ctx,x+3,y+2,Math.max(1,w-6),Math.min(3,h/4),2,"#ffffff8a");
  },
};

game=config.game(api);
$("pause").hidden=!game.pause;
$("pause").onclick=pause;
$("newRun").onclick=start;
$("mode").onchange=()=>{
  patch(()=>({}));
  started=false;paused=false;finished=false;
  if(game.resume?.()){started=true;$("cover").hidden=true;focusBoard();}
  else{game.reset(false);showStart();}
};
$("art").onchange=()=>{
  patch(()=>({}));game.reskin?.();
};
for(const name of game.controls??[]){
  const button=document.createElement("button");
  button.type="button";button.textContent=icons[name];button.setAttribute("aria-label",name);
  button.onpointerdown=event=>{
    if(!api.runActive())return;
    event.preventDefault();
    button.setPointerCapture(event.pointerId);game.input?.(name,true);
  };
  button.onpointerup=button.onpointercancel=button.onlostpointercapture=()=>game.input?.(name,false);
  button.onclick=event=>{if(event.detail===0&&api.runActive()){game.input?.(name,true);game.input?.(name,false);}};
  $("controls").append(button);
}
$("controls").hidden=!$("controls").childElementCount;
function showStart(){
  $("pause").disabled=true;
  overlay(title,game.intro,"Play",start);
}
window.addEventListener("keydown", event=>{
  if(event.altKey||event.ctrlKey||event.metaKey)return;
  if((event.code==="Escape"||event.code==="KeyP")&&game.pause){event.preventDefault();pause();return;}
  if(!api.runActive()||event.target.closest("select,input,summary")||event.target.closest("button")&&!api.mount.contains(event.target))return;
  const key=directions[event.code]??(event.code==="Space"?game.action:undefined);
  if(key&&game.input){event.preventDefault();if(!event.repeat)game.input(key,true);}
  else if(game.key?.(event))event.preventDefault();
});
window.addEventListener("keyup", event=>game.input?.(directions[event.code]??(event.code==="Space"?game.action:undefined),false));
window.addEventListener("blur",()=>game.clear?.());
document.addEventListener("visibilitychange",()=>{if(document.hidden&&api.runActive()&&game.pause)pause();});
$("boardMount").addEventListener("pointerdown",event=>{
  if(!api.runActive())return;
  if(game.swipe){
    scroller={x:event.clientX,y:event.clientY,id:event.pointerId};
    $("boardMount").setPointerCapture(event.pointerId);
  }
  game.pointer?.(event,"down");
});
$("boardMount").addEventListener("pointermove",event=>{if(api.runActive())game.pointer?.(event,"move");});
$("boardMount").addEventListener("pointerup",event=>{
  if(!scroller||scroller.id!==event.pointerId)return;
  const dx=event.clientX-scroller.x,dy=event.clientY-scroller.y;
  scroller=null;
  if(Math.max(Math.abs(dx),Math.abs(dy))>18&&api.runActive()){
    game.input(Math.abs(dx)>Math.abs(dy)?dx<0?"left":"right":dy<0?"up":"down",true);
  }
});
$("boardMount").addEventListener("pointercancel",()=>{scroller=null;});
if(game.resume?.()){started=true;$("cover").hidden=true;}
else{game.reset(false);showStart();}
function sync(){
  document.documentElement.dataset.motion=theme.reduced?"reduced":"full";
  game.reskin?.();
}
sync();
window.addEventListener("storage",event=>{
  if(event.key===saveKey||event.key===null)records=read(saveKey,{})[id]?.records??{};
  if(event.key==="jonblocked.preferences.v1"||event.key===null)sync();
});
matchMedia("(prefers-reduced-motion: reduce)").addEventListener("change",sync);
if(game.draw)requestAnimationFrame(nextPaint);
