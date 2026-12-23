import {room} from "../rooms/room.mjs";
import {$, appearance, clamp, display, number, read, rounded, write} from "../arcade-studio.mjs";
import {duel} from "./duel.mjs?v=rooms1";
import {miniature} from "./preview.mjs";
import {bag, blank, cols, fits, landing, lock, move, rotate, rows, shapes, spawn, surge} from "./rules.mjs";

const field = $("field");
const W = 330, H = 600, unit = 27, ox = (W - cols * unit) / 2, oy = (H - rows * unit) / 2;
const ctx = display(field, W, H), theme = appearance();
const versus=duel(theme);
const net=room("neon-drop",{
  start(seed){
    selectPlay(true);
    $("soloTab").parentElement.hidden=true;
    versus.online(net,seed);
  },
  receive(data){versus.receive(data);}
});
$("roomTab").onclick=net.open;
let multiplayer=false;
const prefs = "jonblocked.neon-drop.v1";
const saved = read(prefs, {});
const records = saved.records && typeof saved.records === "object" ? saved.records : {};
const defaults = {
  left:["ArrowLeft","KeyA"], right:["ArrowRight","KeyD"], down:["ArrowDown","KeyS"],
  cw:["ArrowUp","KeyX"], ccw:["KeyZ","KeyQ"], half:["KeyE"], drop:["Space"], hold:["KeyC","ShiftLeft","ShiftRight"],
  pause:["Escape","KeyP"], restart:["KeyR"],
};
const labels = {left:"Move left",right:"Move right",down:"Soft drop",cw:"Rotate clockwise",ccw:"Rotate counterclockwise",
  half:"Rotate 180°",drop:"Hard drop",hold:"Hold / swap",pause:"Pause / resume",restart:"New run"};
const overrides = saved.keys && typeof saved.keys === "object" ? saved.keys : {};
const modes = {
  marathon:"Gravity speeds up every six rows.",
  dash:"Clear 25 rows as fast as you can. The clock stops while paused.",
  surge:"New obstacle rows rise from below. Clear them before the stack reaches the top.",
  zen:"Slow, steady gravity. Take your time and build clean clears.",
};
let board = blank(), active = null, queue = [], held = null, usedHold = false;
let state = "ready", score = 0, cleared = 0, combo = -1, elapsed = 0;
let gravity = 0, ground = 0, resets = 0, nextSurge = 18000, frameTime = 0, fx = [], banner = null;
let edit = null, gesture = null;
const input = new Map();
const repeatable = ["left","right","down"];
const mode = () => $("mode").value;
const level = () => 1 + Math.floor(cleared / 6);
const clock = ms => (ms / 1000).toFixed(1) + "s";
const formatKey = code => code.replace("Arrow","").replace(/^Key/,"").replace(/^Digit/,"").replace("ShiftLeft","Left Shift").replace("ShiftRight","Right Shift");
$("mode").value = Object.hasOwn(modes, saved.mode) ? saved.mode : "marathon";

function save() { write(prefs,{records,mode:mode(),keys:overrides}); }
function hud() {
  $("score").textContent = number(score);
  $("rows").textContent = cleared;
  $("thirdLabel").textContent = mode() === "dash" ? "Time" : mode() === "surge" ? "Rise in" : "Level";
  $("third").textContent = mode() === "dash" ? clock(elapsed) : mode() === "surge" ? clock(Math.max(0,nextSurge-elapsed)) : mode() === "zen" ? "1" : level();
  $("modeInfo").textContent = modes[mode()];
  const record = records[mode()];
  $("best").textContent = record ? (mode() === "dash" ? "Best time " + clock(record) : "Best score " + number(record)) : "No record yet";
  $("pause").disabled = !["playing","paused"].includes(state);
  $("pause").textContent = state === "paused" ? "Resume" : "Pause";
}
function previews() {
  $("held").replaceChildren(held === null ? document.createTextNode("Empty") : miniature(held));
  $("next").replaceChildren(...queue.slice(0,3).map(miniature));
  $("holdButton").disabled = state !== "playing" || usedHold;
}
function refill() { if (queue.length < 4) queue.push(...bag()); }
function enter(id) {
  active = spawn(id);
  gravity = ground = resets = 0;
  if (!fits(board, active)) { end(false); return false; }
  return true;
}
function nextPiece() { refill(); return enter(queue.shift()); }
function overlay(title, message, action) {
  $("headline").textContent=title; $("message").textContent=message;
  $("overlayAction").textContent=action; $("overlay").hidden=false;
}
function ready() {
  state = "ready"; board=blank(); queue=[]; held=null; active=null;
  usedHold=false; fx=[]; banner=null; score=cleared=elapsed=0; nextSurge=18000; input.clear();
  overlay("Tetris",modes[mode()],"Start");
  hud(); previews();
}
function start() {
  ready(); state="playing"; combo=-1; nextPiece();
  $("overlay").hidden=true; $("mode").disabled=true; $("field").focus({preventScroll:true});
  hud(); previews();
}
function end(success) {
  state = "ended"; input.clear();
  const name=mode();
  if (name==="dash" ? success && (!records.dash || elapsed<records.dash) : score>(records[name]||0)) {
    records[name] = name==="dash" ? elapsed : score;
  }
  save(); $("mode").disabled=false; active=null;
  overlay(success?"Dash complete":"Stack reached the top",success?"25 rows in "+clock(elapsed):number(score)+" points · "+cleared+" rows","Play again");
  hud(); previews();
}
function pause() {
  if (state==="playing") {
    state="paused"; input.clear(); overlay("Paused","Your run is on hold.","Resume");
  } else if (state==="paused") {
    state="playing"; $("overlay").hidden=true; field.focus({preventScroll:true});
  }
  hud(); previews();
}
function publish(text) { $("status").textContent=text; }
function particles(indices, filled) {
  if(theme.reduced)return;
  for (const y of indices) {
    fx.push({type:"beam",y:oy+y*unit+unit/2,life:420,max:420});
    for(let x=0;x<cols;x++){
      for(let i=0;i<3;i++)fx.push({type:"dot",x:ox+x*unit+unit/2,y:oy+y*unit+unit/2,
        color:theme["t"+((filled[y][x]-1)%8+1)],dx:(Math.random()-.5)*.45,dy:(Math.random()-.8)*.33,life:490,max:490});
    }
  }
}
function settle(dropPoints=0) {
  const result=lock(board,active);
  if(!result){end(false);return;}
  board=result.board;
  const amount=result.clears.length;
  cleared+=amount; score+=dropPoints;
  combo=amount?combo+1:-1;
  if(amount){
    const points=65*amount*amount+20*combo+10*level();
    score+=points;
    particles(result.clears,result.filled);
    banner={text:amount+(amount===1?" ROW":" ROWS")+(combo>0?" · CHAIN "+(combo+1):""),until:elapsed+900};
    publish(amount+" rows cleared. "+points+" points.");
  }
  if(mode()==="dash"&&cleared>=25){end(true);return;}
  usedHold=false; nextPiece(); previews(); hud();
}
function adjust(next) {
  if(!next||next===active)return;
  const grounded=!move(board,active,0,1);
  active=next;
  if(grounded&&resets<12){ground=0;resets++;}
}
function perform(action) {
  if(action==="pause"){pause();return;}
  if(action==="restart"){$("restart").click();return;}
  if(state!=="playing"||!active)return;
  if(action==="left"||action==="right")adjust(move(board,active,action==="left"?-1:1,0));
  if(action==="cw"||action==="ccw")adjust(rotate(board,active,action==="cw"?1:-1));
  if(action==="half"){
    adjust(rotate(board,active,2));
  }
  if(action==="down"){
    const down=move(board,active,0,1);
    if(down){active=down;score++;gravity=0;ground=0;hud();}
  }
  if(action==="drop"){
    const before=active.y;
    active=landing(board,active);
    if(!theme.reduced && active.y>before)for(const [x,y] of active.cells) {
      const bottom=oy+(active.y+y+.5)*unit;
      fx.push({type:"trail",x:ox+(active.x+x+.5)*unit,y:bottom,top:Math.max(oy,bottom-(active.y-before)*unit),life:260,max:260,color:theme.accent});
    }
    settle((active.y-before)*2);
  }
  if(action==="hold"&&!usedHold){
    const id=active.id;
    usedHold=true;
    if(held===null)nextPiece();
    else enter(held);
    held=id;previews();
    publish("Shape held.");
  }
}
function beginInput(key,action) {
  if(input.has(key))return;
  perform(action);
  if(repeatable.includes(action)&&state==="playing")input.set(key,{action,next:performance.now()+(action==="down"?90:135)});
}
function stopInput(key) { input.delete(key); }
function rise() {
  const hole=Math.floor(Math.random()*cols);
  const next=surge(board,[hole,(hole+1)%cols]);
  if(!next){end(false);return;}
  board=next;
  if(!fits(board,active)){
    const lifted=move(board,active,0,-1);
    if(!lifted){end(false);return;}
    active=lifted;
  }
  nextSurge+=Math.max(5200,18000-Math.floor(elapsed/18000)*1150);
  banner={text:"SURGE ROW",until:elapsed+750};
  if(!theme.reduced)fx.push({type:"beam",y:oy+(rows-.5)*unit,life:420,max:420});
}
function simulate(dt,now) {
  elapsed+=dt;gravity+=dt;
  for(const item of input.values())if(now>=item.next){
    perform(item.action);item.next=now+(item.action==="down"?42:34);
  }
  if(state!=="playing")return;
  if(mode()==="surge"&&elapsed>=nextSurge)rise();
  if(state!=="playing")return;
  const interval=mode()==="zen"?1120:Math.max(85,850-(level()-1)*65);
  if(gravity>=interval){
    gravity-=interval;
    const down=move(board,active,0,1);
    if(down){active=down;ground=0;}
  }
  if(move(board,active,0,1))ground=0;
  else {
    ground+=dt;
    if(ground>=505)settle();
  }
  if ((mode()==="dash"||mode()==="surge") && Math.floor(elapsed/100)!==Math.floor((elapsed-dt)/100)) hud();
}

function drawTile(x,y,tone,ghost=false) {
  if(y<0)return;
  const px=ox+x*unit+1.1, py=oy+y*unit+1.1, s=unit-2.2;
  const color=tone===10?theme.muted:theme["t"+((tone-1)%8+1)];
  if(ghost){
    ctx.globalAlpha=.34;
    rounded(ctx,px+1,py+1,s-2,s-2,4,null,color);
    ctx.globalAlpha=1;
    return;
  }
  const paint=ctx.createLinearGradient(px,py,px+s*.65,py+s);
  paint.addColorStop(0,color);paint.addColorStop(.64,color);paint.addColorStop(1,theme.panel);
  rounded(ctx,px,py,s,s,5,paint,"#ffffff64");
  rounded(ctx,px+3,py+3,s-6,s-6,3,null,"#ffffff33");
  ctx.beginPath();ctx.moveTo(px+4,py+s*.55);ctx.lineTo(px+s*.48,py+3);ctx.lineTo(px+s*.74,py+3);ctx.lineTo(px+4,py+s*.8);
  ctx.fillStyle="#ffffff25";ctx.fill();
  if(tone===10){
    ctx.strokeStyle=theme.deep;ctx.beginPath();ctx.moveTo(px+5,py+s-5);ctx.lineTo(px+s-5,py+5);ctx.stroke();
  }
}
function draw(dt) {
  ctx.fillStyle=theme.deep;ctx.fillRect(0,0,W,H);
  const light=ctx.createRadialGradient(W*.5,H*.4,20,W*.5,H*.4,330);
  light.addColorStop(0,theme.panel);light.addColorStop(1,theme.deep);ctx.fillStyle=light;ctx.fillRect(0,0,W,H);
  rounded(ctx,ox-3,oy-3,unit*cols+6,unit*rows+6,10,null,theme.edge);
  ctx.strokeStyle="#ffffff0b";ctx.beginPath();
  for(let x=0;x<=cols;x++){ctx.moveTo(ox+x*unit,oy);ctx.lineTo(ox+x*unit,oy+rows*unit);}
  for(let y=0;y<=rows;y++){ctx.moveTo(ox,oy+y*unit);ctx.lineTo(ox+cols*unit,oy+y*unit);}
  ctx.stroke();
  for(let y=0;y<rows;y++)for(let x=0;x<cols;x++)if(board[y][x])drawTile(x,y,board[y][x]);
  if(state==="ready"){
    for(const [id,x,y] of [[1,1,17],[3,7,16],[6,4,12],[5,6,4],[4,1,8],[2,4,18]]) {
      for(const [dx,dy] of shapes[id])drawTile(x+dx,y+dy,id+1);
    }
  }
  if(active){
    const bottom=landing(board,active);
    if(bottom.y>active.y)for(const [x,y] of active.cells)drawTile(bottom.x+x,bottom.y+y,active.id+1,true);
    for(const [x,y] of active.cells)drawTile(active.x+x,active.y+y,active.id+1);
  }
  if(theme.reduced)fx=[];
  for(const item of fx){
    item.life-=dt;
    if(item.life<=0)continue;
    ctx.globalAlpha=item.life/item.max;
    if(item.type==="beam"){
      const sheen=ctx.createLinearGradient(ox,0,W-ox,0);
      sheen.addColorStop(0,theme.deep);sheen.addColorStop(.26,theme.accent);sheen.addColorStop(.74,"#ffffff");sheen.addColorStop(1,theme.deep);
      ctx.shadowColor=theme.accent;ctx.shadowBlur=15;
      rounded(ctx,ox,item.y-2,W-ox*2,5,2,sheen);ctx.shadowBlur=0;
    }else if(item.type==="trail"){
      ctx.globalAlpha*=.25;
      const trail=ctx.createLinearGradient(0,item.top,0,item.y+1);
      trail.addColorStop(0,theme.deep);trail.addColorStop(1,theme.accent);
      ctx.fillStyle=trail;ctx.fillRect(item.x-5,item.top,10,item.y-item.top+1);
    }else{
      item.x+=item.dx*dt;item.y+=item.dy*dt;item.dy+=.0009*dt;
      ctx.fillStyle=item.color;ctx.fillRect(item.x,item.y,4,4);
    }
  }
  ctx.globalAlpha=1;
  fx=fx.filter(item=>item.life>0);
  if(banner&&elapsed<banner.until&&state==="playing"){
    ctx.font="800 15px system-ui";ctx.textAlign="center";
    const width=ctx.measureText(banner.text).width+28;
    rounded(ctx,(W-width)/2,oy+12,width,28,10,theme.deep,theme.edge);
    ctx.fillStyle=theme.accent;ctx.fillText(banner.text,W/2,oy+31);
  }
}
function loop(now) {
  const dt=Math.min(65,now-(frameTime||now));frameTime=now;
  if(multiplayer)versus.frame(now);
  else{
    if(state==="playing")simulate(dt,now);
    draw(dt);
  }
  requestAnimationFrame(loop);
}
function keyRows() {
  $("keyList").replaceChildren(...Object.entries(labels).map(([action,label])=>{
    const button=document.createElement("button");button.type="button";button.dataset.binding=action;
    const hint=document.createElement("span");
    hint.textContent=(overrides[action]?[overrides[action]]:defaults[action]).map(formatKey).join(" / ");
    button.append(label,hint);
    button.onclick=()=>{edit=action;$("keyMessage").textContent="Press a new key for "+label.toLowerCase()+". Escape cancels.";};
    return button;
  }));
}
function keyAction(code) {
  return Object.keys(defaults).find(action=>(overrides[action]?[overrides[action]]:defaults[action]).includes(code));
}
document.addEventListener("keydown",event=>{
  if(event.target.closest(".jb-room"))return;
  if(multiplayer){versus.key(event);return;}
  if(event.metaKey||event.ctrlKey||event.altKey)return;
  if($("keys").open){
    if(!edit||event.repeat)return;
    event.preventDefault();
    const existing=keyAction(event.code);
    if(event.code==="Escape")$("keyMessage").textContent="Binding cancelled.";
    else if(existing&&existing!==edit)$("keyMessage").textContent="That key is already bound to "+labels[existing].toLowerCase()+".";
    else {overrides[edit]=event.code;save();keyRows();$("keyMessage").textContent="Binding saved.";}
    edit=null;return;
  }
  if($("confirm").open||event.target instanceof HTMLSelectElement)return;
  if(event.code==="Space"&&event.target instanceof HTMLButtonElement)return;
  const action=keyAction(event.code);
  if(!action)return;
  if(state==="ready"&&!["restart","pause"].includes(action))return;
  event.preventDefault();
  if(!event.repeat)beginInput(event.code,action);
});
document.addEventListener("keyup",event=>{stopInput(event.code);versus.release(event.code);});
for(const button of document.querySelectorAll("[data-action]")){
  button.addEventListener("pointerdown",event=>{
    if(event.button!==0)return;
    event.preventDefault();button.setPointerCapture(event.pointerId);
    beginInput(event.pointerId,button.dataset.action);
  });
  for(const type of ["pointerup","pointercancel","lostpointercapture"])button.addEventListener(type,event=>stopInput(event.pointerId));
  button.addEventListener("click",event=>{if(event.detail===0)perform(button.dataset.action);});
}
field.addEventListener("pointerdown",event=>{
  if(event.button!==0||state!=="playing"||gesture)return;
  field.setPointerCapture(event.pointerId);
  gesture={id:event.pointerId,x:event.clientX,y:event.clientY,startY:event.clientY,moved:false};
});
field.addEventListener("pointermove",event=>{
  if(!gesture||gesture.id!==event.pointerId)return;
  const dx=event.clientX-gesture.x, dy=event.clientY-gesture.y;
  const step=Math.max(15,field.getBoundingClientRect().width*unit/W);
  if(Math.abs(dx)>=step){
    const count=Math.floor(Math.abs(dx)/step);
    for(let i=0;i<count;i++)perform(dx>0?"right":"left");
    gesture.x+=Math.sign(dx)*count*step;gesture.moved=true;
  }
  if(dy>=step){
    const count=Math.floor(dy/step);
    for(let i=0;i<count;i++)perform("down");
    gesture.y+=count*step;gesture.moved=true;
  }
});
field.addEventListener("pointerup",event=>{
  if(gesture?.id!==event.pointerId)return;
  if(event.clientY-gesture.startY < -32)perform("drop");
  else if(!gesture.moved)perform("cw");
  gesture=null;
});
field.addEventListener("lostpointercapture",()=>{gesture=null;});
field.addEventListener("pointercancel",()=>{gesture=null;});
$("mode").onchange=()=>{save();ready();};
$("overlayAction").onclick=()=>state==="paused"?pause():start();
$("holdButton").onclick=()=>perform("hold");
$("pause").onclick=pause;
let resumeAfterConfirm=false;
$("restart").onclick=()=>{
  if(state==="playing"||state==="paused"){
    resumeAfterConfirm=state==="playing";
    if(resumeAfterConfirm)pause();
    $("confirm").returnValue="";
    $("confirm").showModal();
  }else start();
};
$("confirm").addEventListener("close",()=>{
  if($("confirm").returnValue==="start")start();
  else if(resumeAfterConfirm&&state==="paused")pause();
});
$("openKeys").onclick=()=>{
  if(state==="playing")pause();
  edit=null;$("keyMessage").textContent="";keyRows();$("keys").showModal();
};
$("keys").addEventListener("close",()=>{edit=null;});
$("doneKeys").onclick=()=>$("keys").close();
for(const button of $("confirm").querySelectorAll("button"))button.onclick=()=>$("confirm").close(button.value);
$("restoreKeys").onclick=()=>{
  for(const key of Object.keys(overrides))delete overrides[key];
  edit=null;save();keyRows();$("keyMessage").textContent="Default bindings restored.";
};
function selectPlay(twoPlayers){
  if(multiplayer===twoPlayers)return;
  if(twoPlayers&&state==="playing")pause();
  input.clear();gesture=null;multiplayer=twoPlayers;
  $("solo").hidden=twoPlayers;
  $("openKeys").hidden=twoPlayers;
  $("soloTab").setAttribute("aria-pressed",String(!twoPlayers));
  $("duelTab").setAttribute("aria-pressed",String(twoPlayers));
  versus.show(twoPlayers);
}
$("soloTab").onclick=()=>selectPlay(false);
$("duelTab").onclick=()=>selectPlay(true);
window.addEventListener("blur",()=>{input.clear();gesture=null;versus.clear();});
document.addEventListener("visibilitychange",()=>{
  if(!document.hidden)return;
  if(multiplayer)versus.suspend();
  else if(state==="playing")pause();
});
ready();requestAnimationFrame(loop);
