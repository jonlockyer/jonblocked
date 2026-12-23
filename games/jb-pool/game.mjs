import {room} from "../rooms/room.mjs";
import {$} from "../arcade-studio.mjs";
import {active,drillAt,drillCount,finish,hit,limit,moving,place,plan,rack,rail,radius,simulate,spot,targets,validSpot} from "./engine.mjs?v=club2";
import {ballColor} from "./art.mjs?v=club2";
import {action,home,initMenu,panel,profile as prefs,reduced,save,settings,help,sound,title} from "./menu.mjs?v=rooms1";
import {makeScene} from "./scene.mjs?v=club2";

const canvas=$("table"),sheet=$("sheet"),power=$("power"),status=text=>$("status").textContent=text;
const views={table:"Table",top:"Overhead",cue:"Cue"};
const emptySpin=()=>({x:0,y:0});
let scene,round=0,dirty=true,last=0,rollTime=0;
let balls,angle,turn,groups,opening,shots,shot,phase,cursor,spin,view,orbit,autoTime,windup,clock,score;
let pointer,held,flashTimer,recording,replay;
const practice=()=>prefs.mode==="practice";
const rush=()=>prefs.mode==="rush";
const solo=()=>practice()||rush();
const bot=()=>prefs.mode==="ai"&&turn===1;
const player=i=>prefs.mode==="ai"?(i?"JonAI":"You"):"Player "+(i+1);
const legal=()=> (solo()?active(balls).filter(b=>b.id):targets(balls,groups[turn])).map(b=>b.id);
const mine=()=>!net.connected||turn===(net.host?0:1);
const inbox=[];
const net=room("jb-pool",{
  start(){prefs.mode="local";start();},
  receive(m){if(m&&inbox.length<8)inbox.push(m);}
});
function remoteShot(){
  if(!inbox.length||!["aim","hand"].includes(phase))return;
  const m=inbox.shift();
  if(mine()||m.shots!==shots)return;
  const {x,y}=m;
  if(![x,y].every(Number.isFinite))return;
  if(phase==="hand"&&m.place)setCue({x,y});
  else if(phase==="aim"&&!m.place&&Math.hypot(x,y)<=1.001&&Number.isFinite(m.angle)&&m.power>=8&&m.power<=100&&Number.isInteger(m.power)){
    angle=m.angle;power.value=m.power;spin={x,y};windUp();
  }
}
const human=()=>mine()&&!bot()&&phase==="aim";
const canPlace=()=>mine()&&!bot()&&phase==="hand";

function markSpin(){
  $("pool").style.setProperty("--x",50+spin.x*36+"%");
  $("pool").style.setProperty("--y",50+spin.y*36+"%");
  const pad=$("spinPad");
  if(pad){pad.style.setProperty("--x",50+spin.x*36+"%");pad.style.setProperty("--y",50+spin.y*36+"%");}
}
function readPower(){
  $("powerValue").value=power.value+"%";
  dirty=true;
}
function hud(){
  $("vs").textContent=solo()?"·":"VS";
  const side=(name,info)=>name+"<div><small>"+info+"</small></div>";
  if(practice()){
    $("p1").innerHTML=side("Shot School","Drill "+(prefs.drill+1)+" of "+drillCount);
    $("p2").innerHTML=side(shots+(shots===1?" shot":" shots"),"Best · "+(prefs.medals[prefs.drill]||"—"));
  }else if(rush()){
    $("p1").innerHTML=side(score+" potted","Best · "+prefs.best);
    $("p2").innerHTML=side(Math.ceil(clock)+"s","Time Rush");
  }else{
    for(let i=0;i<2;i++){
      const group=groups[i];
      if(!group){$("p"+(i+1)).innerHTML=side(player(i),opening?"Break":"Open table");continue;}
      const ids=Array.from({length:7},(_,n)=>n+(group==="solids"?1:9));
      const remaining=targets(balls,group);
      const eight=remaining[0]?.id===8;
      const dots=(eight?[8]:ids).map(id=>{
        const gone=!remaining.some(b=>b.id===id);
        return '<b aria-label="Ball '+id+(gone?' potted':'')+'" data-id="'+id+'" class="'+(id>8?"stripe ":"")+(gone?"gone":"")+'" style="--color:'+ballColor(id)+'"></b>';
      }).join("");
      $("p"+(i+1)).innerHTML=player(i)+" · "+(eight?"Eight":title(group))+"<div>"+dots+"</div>";
    }
  }
  $("p1").classList.toggle("on",!turn);
  $("p2").classList.toggle("on",!!turn);
  $("cameraView").hidden=scene.flat;
  $("cameraView").querySelector("span").textContent=views[view];
  $("shoot").textContent=canPlace()?"Place":"Shoot";
  $("shoot").disabled=!human()&&!canPlace();
  for(const id of ["spin","power","aimLeft","aimRight"])$(id).disabled=!human();
  readPower();markSpin();
}
function flash(text){
  clearTimeout(flashTimer);
  const el=$("callout");el.hidden=false;el.textContent=text;
  for(const a of el.getAnimations()){a.cancel();a.play();}
  flashTimer=setTimeout(()=>el.hidden=true,1360);
}
function start(){
  sheet.close();
  $("lobby").hidden=true;$("match").hidden=false;$("callout").hidden=true;
  scene??=makeScene(canvas);
  round++;
  balls=practice()?drillAt(prefs.drill).balls:rack();
  angle=turn=shots=score=rollTime=orbit=autoTime=0;
  pointer=held=cursor=recording=replay=null;
  spin=emptySpin();groups=[null,null];shot=null;
  phase="aim";opening=!practice();clock=90;
  view=scene.flat?"top":prefs.camera;
  power.value=opening?88:55;
  status(practice()?drillAt(prefs.drill).name:rush()?"Break to start the 90-second clock.":"Aim at the rack and break.");
  hud();canvas.focus({preventScroll:true});
}
function aimForNext(){
  cursor=null;phase="aim";
  const cue=balls[0];
  const ids=legal();
  const nearest=active(balls).filter(b=>ids.includes(b.id))
    .sort((a,b)=>Math.hypot(a.x-cue.x,a.y-cue.y)-Math.hypot(b.x-cue.x,b.y-cue.y))[0];
  if(nearest)angle=Math.atan2(nearest.y-cue.y,nearest.x-cue.x);
}
function setCue(point){
  if(!point||!place(balls,0,point)){status("Choose a clear spot inside the cushions.");return;}
  if(mine())net.send({shots,place:true,x:point.x,y:point.y});
  aimForNext();status("Cue ball placed. Aim your shot.");hud();
}
function shoot(){
  if(sheet.open||replay)return;
  if(canPlace()){setCue(cursor);return;}
  if(!human())return;
  net.send({shots,angle,power:Number(power.value),...spin});
  windUp();
}
function windUp(){
  windup=reduced()?0:.23;phase="windup";pointer=held=null;
  hud();canvas.focus({preventScroll:true});
}
function strike(){
  const force=Number(power.value)*(opening?1.52:1);
  recording={balls:balls.map(b=>({...b})),angle,force,spin};
  shot=hit(balls,angle,force,spin);
  shot.legal=legal();
  phase="rolling";shots++;rollTime=0;
  sound(285,.17,.13,"triangle");sound(1180,.055,.04);
  spin=emptySpin();status("Shot in motion");hud();
}
function complete(heading,detail,next=false){
  phase="done";save();hud();
  if(net.connected){panel(heading,"<p>"+detail+"</p>",net.leave);action("Leave room",net.leave,true);return;}
  panel(heading,"<p>"+detail+"</p>",home);
  if(next)action("Next drill",()=>{prefs.drill++;save();start();},true);
  action(practice()?"Retry drill":"Play again",start,!next);
  if(recording)action("Replay last shot",watchReplay);
  action("Back to lobby",home);
  sound(700,.05,.27);
}
function endRush(){
  prefs.best=Math.max(prefs.best,score);
  complete("Time’s up",score+" balls pocketed in "+shots+" shots. Personal best is "+prefs.best+".");
}
function finishShot(){
  const scratch=shot.potted.includes(0),pots=shot.potted.length-Number(scratch);
  if(!bot()){
    prefs.pots+=pots;prefs.xp+=pots*5;save();
  }
  if(solo()){
    const empty=active(balls).length<=Number(!scratch);
    if(rush()){
      score+=pots;
      if(scratch)clock=Math.max(0,clock-5);
      if(clock<=0)return endRush();
      opening=empty;
      if(empty){balls=rack();round++;flash("Fresh rack");}
    }else if(empty){
      const i=prefs.drill;
      if(scratch)return complete("Scratch","The cue ball went in with your last ball. Try the drill again.");
      prefs.medals[i]=Math.min(prefs.medals[i]||shots,shots);prefs.xp+=25;
      return complete("Drill cleared",drillAt(i).name+" in "+shots+(shots===1?" shot.":" shots.")+" Best so far is "+prefs.medals[i]+".",i+1<drillCount);
    }
    if(scratch&&!empty){phase="hand";status(rush()?"Scratch · −5s. Place the cue ball.":"Scratch. Place the cue ball.");}
    else{aimForNext();status(empty?"Break the new rack.":practice()?drillAt(prefs.drill).name:"Line up your next shot.");}
  }else{
    const result=finish(shot,{opening,groups,turn,legal:shot.legal});
    opening=false;
    if(result.respotted)place(balls,8,spot(balls,8));
    if(result.winner!==null){
      turn=result.winner;
      prefs.racks++;
      if(prefs.mode==="ai"&&turn===0){prefs.wins[prefs.difficulty]++;prefs.xp+=100;}
      const label=prefs.mode==="ai"&&!turn?"You win":player(turn)+" wins";
      return complete(label,result.foul?result.foul+" on the eight.":shot.legal.includes(8)?"The eight goes down to finish the rack.":"The eight was pocketed early.");
    }
    if(!result.again)turn=1-turn;
    if(result.foul)phase="hand";else aimForNext();
    status(result.foul?result.foul+". "+(bot()?"JonAI has ball in hand.":"Place the cue ball."):
      (bot()?"JonAI is lining up a shot.":player(turn)+" to shoot.")+(result.respotted?" Eight respotted.":""));
    if(bot())autoTime=.83;
  }
  if(phase==="hand")cursor=spot(balls,0);
  power.value=opening?88:55;hud();
}
function auto(){
  if(phase==="hand")place(balls,0,cursor);
  const next=plan(balls,targets(balls,groups[turn]),prefs.difficulty);
  angle=next.angle;power.value=Math.round(next.power);
  windup=.62;phase="windup";cursor=null;hud();
}
// Replay a snapshot on separate bodies so the clock, turn and records stay frozen.
function watchReplay(){
  const copy=recording.balls.map(b=>({...b}));
  const data=hit(copy,recording.angle,recording.force,recording.spin);
  replay={balls:copy,shot:data,rate:.5,carry:0,rest:0};
  $("rate").textContent="0.5×";
  $("bottom").hidden=$("hud").hidden=$("callout").hidden=true;
  $("replay").hidden=false;canvas.inert=true;
  sheet.close();$("exitReplay").focus();
}
function stopReplay(){
  replay=null;dirty=true;
  $("bottom").hidden=$("hud").hidden=false;
  $("replay").hidden=true;canvas.inert=false;
  sheet.showModal();
}
$("exitReplay").onclick=stopReplay;
$("rate").onclick=()=>{
  replay.rate=replay.rate===.5?1:replay.rate===1 ? .25 : .5;
  $("rate").textContent=replay.rate+"×";
};
function runReplay(dt){
  replay.carry+=dt*1.34*replay.rate;
  while(replay.carry>=1/240){
    simulate(replay.balls,replay.shot,1/240);replay.carry-=1/240;
  }
  scene.draw({balls:replay.balls,angle:recording.angle,settings:prefs,dt,rolling:true,
    orbit:0,view:view==="cue"?"table":view,reduced:reduced()});
  if(!moving(replay.balls))replay.rest+=dt;
  if(replay.rest>.5)stopReplay();
}
function pause(){
  if(replay){stopReplay();return;}
  if(!phase||phase==="done"||$("match").hidden)return;
  held=pointer=null;
  panel("Paused");
  action("Resume",()=>sheet.close(),true);
  if(recording)action("Replay last shot",watchReplay);
  action("Settings",()=>settings(pause,scene.flat));
  action("How to play",()=>help(pause));
  if(net.connected){action("Leave room",net.leave);return;}
  action("Restart",()=>confirm("Restart?",start));
  action("Back to lobby",()=>confirm("Leave game?",home));
}
function confirm(label,fn){
  panel(label,"<p>This round will end. Your career records will stay saved.</p>",pause);
  action("Continue",fn,true);action("Cancel",pause);
}
$("pauseGame").onclick=pause;
sheet.addEventListener("close",()=>{last=performance.now();dirty=true;});
$("shoot").onclick=shoot;power.oninput=readPower;
$("cameraView").onclick=()=>{
  view=({table:"top",top:"cue",cue:"table"})[view];orbit=0;
  hud();canvas.focus({preventScroll:true});
  if(view==="cue"&&human())status("Drag left or right to fine-tune your aim.");
  else if(human())status("Tap the felt to aim.");
};
$("spin").onclick=()=>{
  panel("Cue spin",'<p>Move the spot above center to follow or below to draw. Left and right change cushion rebounds.</p><button id="spinPad" aria-label="Spin position. Use arrow keys to adjust."></button>');
  const pad=$("spinPad");
  function update(x,y){
    const len=Math.max(1,Math.hypot(x,y));
    spin={x:x/len,y:y/len};markSpin();
  }
  function drag(e){
    const rect=pad.getBoundingClientRect();
    update(((e.clientX-rect.left)/rect.width-.5)/.36,((e.clientY-rect.top)/rect.height-.5)/.36);
  }
  pad.onpointerdown=e=>{pad.setPointerCapture(e.pointerId);drag(e);};
  pad.onpointermove=e=>{if(pad.hasPointerCapture(e.pointerId))drag(e);};
  pad.onkeydown=e=>{
    const d=arrows[e.key];if(!d)return;
    e.preventDefault();update(spin.x+d[0]*.1,spin.y+d[1]*.1);
  };
  action("Center",()=>update(0,0));action("Done",()=>sheet.close(),true);
  markSpin();
};
canvas.oncontextmenu=e=>e.preventDefault();
function aim(e){
  if(!pointer||!human())return;
  const dx=e.clientX-pointer.x;
  if(pointer.orbit){orbit=pointer.angle+dx*.008;}
  else if(view==="cue"){angle=pointer.angle+dx*.0032;}
  else{
    const at=scene.point(e);if(!at)return;
    const x=at.x-balls[0].x,y=at.y-balls[0].y;
    if(Math.hypot(x,y)>2)angle=Math.atan2(y,x);
  }
  dirty=true;
}
canvas.onpointerdown=e=>{
  if(!e.isPrimary||sheet.open)return;
  canvas.focus({preventScroll:true});
  if(canPlace()){setCue(scene.point(e));return;}
  if(!human())return;
  const rotate=e.button===2&&view==="table";
  if(!rotate&&e.button!==0)return;
  pointer={x:e.clientX,angle:rotate?orbit:angle,orbit:rotate};
  canvas.setPointerCapture(e.pointerId);aim(e);
};
canvas.onpointermove=e=>{
  if(canPlace()){cursor=scene.point(e);dirty=true;}
  else if(canvas.hasPointerCapture(e.pointerId))aim(e);
};
canvas.onlostpointercapture=()=>pointer=null;
for(const [id,sign] of [["aimLeft",-1],["aimRight",1]]){
  const button=$(id);
  button.onpointerdown=e=>{
    if(!human())return;
    button.setPointerCapture(e.pointerId);held={sign,time:0};
    angle+=sign*.004;dirty=true;
  };
  button.onlostpointercapture=()=>held=null;
  button.onclick=e=>{if(!e.detail&&human()){angle+=sign*.004;dirty=true;}};
}
const arrows={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]};
window.addEventListener("keydown",e=>{
  if(sheet.open||$("match").hidden)return;
  if(replay){if(e.key==="Escape"){e.preventDefault();stopReplay();}return;}
  if(e.key==="Escape"){e.preventDefault();pause();return;}
  if(e.code==="KeyC"&&!scene.flat&&!e.repeat){$("cameraView").click();return;}
  if(e.code==="Space"&&!e.target.closest("button")){
    e.preventDefault();if(!e.repeat)shoot();return;
  }
  const d=arrows[e.key];
  if(!d||e.target===power)return;
  e.preventDefault();
  if(canPlace()){
    cursor??=spot(balls,0);
    const step=e.shiftKey?3:14;
    cursor.x=limit(cursor.x+d[0]*step,rail.left+radius+3,rail.right-radius-3);
    cursor.y=limit(cursor.y+d[1]*step,rail.top+radius+3,rail.bottom-radius-3);
  }else if(human()){
    angle+=d[0]*(e.shiftKey ? .003 : .019);
    power.value=Number(power.value)-d[1]*(e.shiftKey?1:3);readPower();
  }
  dirty=true;
});
window.addEventListener("resize",()=>dirty=true);
document.addEventListener("visibilitychange",()=>{if(document.hidden&&!sheet.open)pause();});
canvas.addEventListener("webglcontextlost",e=>{e.preventDefault();pause();});
canvas.addEventListener("webglcontextrestored",()=>dirty=true);

function animate(now){
  requestAnimationFrame(animate);
  const frameTime=Math.max(0,(now-(last||now))/1000),dt=Math.min(.12,frameTime);
  last=now;
  if($("match").hidden||sheet.open)return;
  if(replay){runReplay(dt);return;}
  if(net.connected)remoteShot();
  if(rush()&&shots&&phase!=="done"){
    const prev=Math.ceil(clock);
    clock=Math.max(0,clock-frameTime);
    if(Math.ceil(clock)!==prev)hud();
    if(!clock&&phase!=="rolling"){endRush();return;}
  }
  if(held&&human()){
    held.time+=dt;
    if(held.time>.23){angle+=held.sign*dt*Math.min(1.6,held.time*.76);dirty=true;}
  }
  if(bot()&&(phase==="hand"||phase==="aim")){
    autoTime-=dt;
    if(autoTime<=0)auto();
  }
  if(phase==="windup"){
    windup-=dt;dirty=true;
    if(windup<=0)strike();
  }
  if(phase==="rolling"){
    rollTime+=dt*1.34;dirty=true;
    const count=shot.potted.length;
    while(rollTime>=1/240&&(!net.connected||moving(balls))){
      simulate(balls,shot,1/240);rollTime-=1/240;
    }
    if(shot.impact>26){
      sound(790,Math.min(.13,shot.impact*.00024),.058,"triangle");
      sound(1510,.025,.022);shot.impact=0;
    }
    if(shot.potted.length>count){
      const id=shot.potted.at(-1);
      sound(167,.13,.21,"triangle");
      flash(id?"Ball "+id+" in":"Scratch");hud();
    }
    if(!moving(balls))finishShot();
  }
  if(!dirty)return;
  const rolling=phase==="rolling";
  const pull=phase==="windup"?Math.min(1,windup/.09)*(13+Number(power.value)*.8):11+Number(power.value)*.25;
  dirty=scene.draw({
    balls,angle,dt,round,shots,settings:prefs,rolling,orbit,view:rolling&&view==="cue"?"table":view,
    reduced:reduced(),hand:phase==="hand",cursor,valid:cursor&&validSpot(balls,cursor),
    aiming:human()||phase==="windup",pull,legal:legal(),
  });
}
initMenu(start);
window.addEventListener("storage",()=>{dirty=true;});
requestAnimationFrame(animate);
