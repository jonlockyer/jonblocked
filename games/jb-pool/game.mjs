import {display} from "../arcade-studio.mjs";
import {$,studio} from "../studio/studio.mjs";
import {active,aimGuide,drillAt,drillCount,finish,group,height,hit,limit,moving,place,plan,pockets,radius,rack,rail,simulate,spot,targets,validSpot,width} from "./engine.mjs";

const ui=studio("jonblocked.jb-pool.v1");
const canvas=$("table"), ctx=display(canvas,width,height), field=$("field");
const mode=$("mode"), difficulty=$("difficulty"), power=$("power"), drill=$("drill");
const levels=["club","pro","master"];
const medals=Array.from({length:drillCount},(_,i)=>Math.max(0,Number(ui.opened?.medals?.[i])|0));
const wins=Object.fromEntries(levels.map(level=>[level,Math.max(0,Number(ui.opened?.wins?.[level])|0)]));
mode.value=["ai","practice","local"].includes(ui.opened?.mode)?ui.opened.mode:"ai";
difficulty.value=levels.includes(ui.opened?.difficulty)?ui.opened.difficulty:"club";
let balls, angle=0, turn=0, groups, shot=null, opening, rolling, inHand, done, shots, autoAt=0, aimFromPointer=null;
let last=0, carry=0;
const colors=["#fcf8e8","#e4b748","#447ff2","#e45657","#976bea","#f28a4a","#51b482","#9d4d58","#20232a","#e4b748","#447ff2","#e45657","#976bea","#f28a4a","#51b482","#9d4d58"];

function save(){ui.save({mode:mode.value,difficulty:difficulty.value,wins,medals});}
function populateDrills(){
  const next=medals.indexOf(0), current=drill.value;
  drill.replaceChildren(...medals.map((score,i)=>{
    const option=document.createElement("option");
    option.textContent=(i+1)+". "+drillAt(i).name+(score?" · "+score+" shots":"");
    option.value=i; option.disabled=next!==-1&&i>next; return option;
  }));
  drill.value=current||String(next<0?drillCount-1:next);
}
populateDrills();
function opponent(){return mode.value==="ai"&&turn===1;}
function player(i){return mode.value==="ai"?(i?"JonAI":"You"):"Player "+(i+1);}
function modeState(){
  const practice=mode.value==="practice";
  $("drillLabel").hidden=drill.hidden=!practice;
  $("difficultyLabel").hidden=difficulty.hidden=mode.value!=="ai";
}
function readouts(){
  const practice=mode.value==="practice";
  const shooting=!rolling&&!inHand&&!done&&!opponent();
  $("shoot").disabled=!shooting;
  $("aimLeft").disabled=$("aimRight").disabled=!shooting;
  power.disabled=!shooting;
  $("powerValue").value=power.value+"%";
  $("wins").textContent=Object.values(wins).reduce((a,b)=>a+b,0);
  $("cleared").textContent=medals.filter(Boolean).length+" / "+drillCount;
  $("boardTitle").textContent=practice?drillAt(Number(drill.value)).name:done?"Rack complete":player(turn)+(rolling?" shooting":" to shoot");
  $("boardNote").textContent=practice?shots+(shots===1?" shot":" shots"):opening?"Break shot":groups[turn]?groups[turn]+" · "+targets(balls,groups[turn]).length+" on table":"Open table";
  field.toggleAttribute("data-won",done&&(practice||turn===0));
}
function start(){
  modeState(); save();
  balls=mode.value==="practice"?drillAt(Number(drill.value)).balls:rack();
  angle=0;turn=0;groups=[null,null];shot=null;opening=mode.value!=="practice";
  rolling=false; inHand=false; done=false; shots=0; autoAt=0; aimFromPointer=null;
  power.value=opening?88:55;
  ui.status(opening?"Aim at the rack and break.": "Use the guide to line up a shot.");
  readouts(); draw();
}
function fire(powerLevel=Number(power.value)){
  if(rolling||inHand||done)return;
  const legal=mode.value==="practice"?active(balls).filter(ball=>ball.id):targets(balls,groups[turn]);
  shot=hit(balls,angle,powerLevel);
  shot.legal=legal.map(b=>b.id);
  rolling=true; shots++; carry=0; autoAt=0;
  ui.status("Shot in motion.");
  readouts();
}
function endShot(){
  rolling=false;
  if(mode.value==="practice"){
    if(shot.potted.includes(0)){
      if(!active(balls).some(b=>b.id)){start();ui.status("Scratch on the final ball. Try the drill again.");return;}
      inHand=true;
      ui.status("Scratch. Tap a clear spot for the cue ball.");
    }else if(!active(balls).some(b=>b.id)){
      done=true;
      const i=Number(drill.value);
      medals[i]=medals[i]?Math.min(medals[i],shots):shots;
      populateDrills();save();
      ui.status("Drill cleared in "+shots+(shots===1?" shot.":" shots.")+" Best: "+medals[i]+".");
    }else ui.status(shot.potted.length?"Ball pocketed. Line up the next shot.":"No ball pocketed. Adjust the aim or power.");
  }else{
    const result=finish(shot,{opening,groups,turn,legal:shot.legal});
    opening=false;
    if(result.respotted)place(balls,8,spot(balls,8));
    if(result.winner!==null){
      done=true;turn=result.winner;
      if(!turn&&mode.value==="ai"){wins[difficulty.value]++;save();}
      const winner=mode.value==="ai"&&!turn?"You win":player(turn)+" wins";
      ui.status(winner+". "+(result.foul?result.foul+" on the eight.":shot.legal.includes(8)?"Eight ball pocketed.":"Eight ball pocketed early."));
    }else{
      if(!result.again)turn=1-turn;
      inHand=Boolean(result.foul);
      ui.status(result.foul?result.foul+". "+(opponent()?"JonAI has ball in hand.":"Place the cue ball on the felt."):
        result.again?"Ball pocketed. "+player(turn)+" stays at the table.":player(turn)+" to shoot."+ (result.respotted?" The eight was respotted.":""));
      if(opponent())autoAt=performance.now()+640;
    }
  }
  readouts();
}
function auto(){
  if(inHand){place(balls,0,spot(balls,0));inHand=false;}
  const next=plan(balls,targets(balls,groups[turn]),difficulty.value);
  angle=next.angle;power.value=next.power;
  fire(next.power);
}
function rotate(amount){
  if($("shoot").disabled)return;
  angle+=amount;
  draw();
}
function point(event){
  const bounds=canvas.getBoundingClientRect();
  return {x:(event.clientX-bounds.left)*width/bounds.width,y:(event.clientY-bounds.top)*height/bounds.height};
}
function aim(target){
  if(rolling||done||opponent())return;
  if(inHand){aimFromPointer=target;draw();return;}
  const cue=balls[0];
  angle=Math.atan2(target.y-cue.y,target.x-cue.x);
  draw();
}
function setCue(point){
  if(!place(balls,0,point)){
    ui.status("Choose a clear spot inside the cushions.");
    return;
  }
  inHand=false;aimFromPointer=null;
  ui.status("Cue ball placed. Aim your shot.");
  readouts();draw();
}
canvas.addEventListener("pointerdown",event=>{
  if(event.button!==0||!event.isPrimary)return;
  canvas.focus({preventScroll:true});
  if(inHand&&!opponent()){setCue(point(event));return;}
  canvas.setPointerCapture(event.pointerId);
  aim(point(event));
});
canvas.addEventListener("pointermove",event=>{
  if(inHand||canvas.hasPointerCapture(event.pointerId))aim(point(event));
});
canvas.addEventListener("pointerleave",()=>{if(inHand){aimFromPointer=null;draw();}});
canvas.addEventListener("keydown",event=>{
  const offset={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[event.key];
  if(offset){
    event.preventDefault();
    if(inHand&&!opponent()){
      const cursor=aimFromPointer??spot(balls,0);
      const step=event.shiftKey?5:15;
      aim({x:limit(cursor.x+offset[0]*step,rail.left+radius+3,rail.right-radius-3),
        y:limit(cursor.y+offset[1]*step,rail.top+radius+3,rail.bottom-radius-3)});
    }else rotate(offset[0]*(event.shiftKey?.012:.035));
  }
  if(event.code==="Space"&&!event.repeat){
    event.preventDefault();
    if(inHand&&!opponent())setCue(aimFromPointer??spot(balls,0));
    else if(!$("shoot").disabled)fire();
  }
});
$("aimLeft").onclick=()=>rotate(-.025);
$("aimRight").onclick=()=>rotate(.025);
$("shoot").onclick=()=>{if(!$("shoot").disabled)fire();};
power.oninput=readouts;
$("newRack").onclick=start;
mode.onchange=start;
difficulty.onchange=save;
drill.onchange=start;

let tableTexture,tableTheme;
function tableSurface(){
  const tone=ui.theme.t3;
  if(tableTexture&&tableTheme===tone)return tableTexture;
  tableTheme=tone;
  tableTexture=document.createElement("canvas");
  tableTexture.width=width; tableTexture.height=height;
  const c=tableTexture.getContext("2d");
  c.fillStyle="#10131c"; c.fillRect(0,0,width,height);
  const wood=c.createLinearGradient(0,0,0,height);
  wood.addColorStop(0,"#746252");wood.addColorStop(.13,"#463833");wood.addColorStop(.46,"#322a2a");wood.addColorStop(.87,"#46342c");wood.addColorStop(1,"#786351");
  c.beginPath();c.roundRect(8,8,width-16,height-16,39);c.fillStyle=wood;c.fill();
  c.strokeStyle="#e8bc8b";c.lineWidth=2;c.stroke();
  c.beginPath();c.roundRect(29,29,width-58,height-58,29);c.fillStyle="#172e2b";c.fill();
  const felt=c.createRadialGradient(420,173,40,455,246,480);
  felt.addColorStop(0,"#356f5d");felt.addColorStop(.64,"#255343");felt.addColorStop(1,"#153b35");
  c.fillStyle=felt;c.fillRect(rail.left,rail.top,rail.right-rail.left,rail.bottom-rail.top);
  c.strokeStyle="#7ecbb569";c.lineWidth=2;c.strokeRect(rail.left,rail.top,rail.right-rail.left,rail.bottom-rail.top);
  c.fillStyle="#ffffff12";
  for(let y=rail.top+3;y<rail.bottom;y+=4)for(let x=rail.left+2+(y%6);x<rail.right;x+=7)c.fillRect(x,y,1,1);
  c.strokeStyle="#80cdbb31";c.setLineDash([3,6]);c.beginPath();c.moveTo(247,rail.top+5);c.lineTo(247,rail.bottom-5);c.stroke();c.setLineDash([]);
  for(const x of [147,247,349,552,655,755])for(const y of [20,460]){
    c.fillStyle="#e5d5bb";c.beginPath();c.arc(x,y,2.6,0,Math.PI*2);c.fill();
  }
  for(const p of pockets){
    const sink=c.createRadialGradient(p.x,p.y,2,p.x,p.y,p.r+6);
    sink.addColorStop(0,"#07090e");sink.addColorStop(.72,"#101017");sink.addColorStop(.88,"#25202a");sink.addColorStop(1,"#71604d");
    c.fillStyle=sink;c.beginPath();c.arc(p.x,p.y,p.r+3,0,Math.PI*2);c.fill();
  }
  return tableTexture;
}
function sphere(c,b){
  c.save();
  c.translate(b.x,b.y);
  c.fillStyle="#03141076";c.beginPath();c.ellipse(2,6,13,8,0,0,Math.PI*2);c.fill();
  c.beginPath();c.arc(0,0,radius,0,Math.PI*2);c.clip();
  c.fillStyle=b.id>8?"#f7ecdb":colors[b.id];c.fillRect(-radius,-radius,22,22);
  if(b.id>8){c.fillStyle=colors[b.id];c.fillRect(-radius,-6,22,12);}
  const sheen=c.createRadialGradient(-4,-5,0,0,0,13);
  sheen.addColorStop(0,"#ffffff99");sheen.addColorStop(.28,"#ffffff19");sheen.addColorStop(.64,"#0000000a");sheen.addColorStop(1,"#0000009e");
  c.fillStyle=sheen;c.fillRect(-radius,-radius,22,22);
  if(b.id){
    c.fillStyle="#fff6ea";c.beginPath();c.arc(0,0,5,0,Math.PI*2);c.fill();
    c.fillStyle="#171923";c.font="bold 7px system-ui";c.textAlign="center";c.textBaseline="middle";c.fillText(b.id,0,.2);
  }
  c.restore();
}
function guide(){
  const cue=balls[0], {end,target}=aimGuide(balls,angle);
  ctx.save();
  ctx.strokeStyle="#efffedb8";ctx.lineWidth=1.7;ctx.setLineDash([5,7]);
  ctx.beginPath();ctx.moveTo(cue.x,cue.y);ctx.lineTo(end.x,end.y);ctx.stroke();
  ctx.setLineDash([]);
  if(target){
    ctx.beginPath();ctx.arc(end.x,end.y,radius,0,Math.PI*2);ctx.stroke();
    const theta=Math.atan2(target.y-end.y,target.x-end.x);
    ctx.strokeStyle="#efffed80";ctx.setLineDash([3,6]);
    ctx.beginPath();ctx.moveTo(target.x,target.y);ctx.lineTo(target.x+Math.cos(theta)*45,target.y+Math.sin(theta)*45);ctx.stroke();ctx.setLineDash([]);
  }
  ctx.translate(cue.x,cue.y);ctx.rotate(angle);
  const rest=limit(cue.x<190&&Math.cos(angle)>0?cue.x-32:149,32,149);
  ctx.strokeStyle="#14222c99";ctx.lineWidth=8;ctx.beginPath();ctx.moveTo(-27,3);ctx.lineTo(-rest,3);ctx.stroke();
  const handle=ctx.createLinearGradient(-rest,0,-27,0);
  handle.addColorStop(0,"#56382f");handle.addColorStop(.32,"#bb885d");handle.addColorStop(.87,"#e1c090");handle.addColorStop(1,"#d8fcfc");
  ctx.strokeStyle=handle;ctx.lineWidth=5;ctx.lineCap="round";
  ctx.beginPath();ctx.moveTo(-27,0);ctx.lineTo(-rest,0);ctx.stroke();
  ctx.restore();
}
function draw(){
  ctx.drawImage(tableSurface(),0,0);
  if(!rolling&&!done&&!inHand&&!opponent()&&balls[0].pocket<0)guide();
  for(const b of active(balls)){
    if(b.id||!inHand)sphere(ctx,b);
  }
  if(inHand&&!opponent()&&aimFromPointer){
    ctx.globalAlpha=.55;
    if(validSpot(balls,aimFromPointer))sphere(ctx,{...aimFromPointer,id:0});
    else {
      ctx.strokeStyle="#ff8b94";ctx.lineWidth=2;
      ctx.beginPath();ctx.arc(aimFromPointer.x,aimFromPointer.y,radius,0,Math.PI*2);ctx.stroke();
    }
    ctx.globalAlpha=1;
  }
}
function frame(now){
  const dt=Math.min(.05,(now-(last||now))/1000);
  last=now;
  if(rolling){
    carry+=dt;
    while(carry>=1/240){
      simulate(balls,shot,1/240);carry-=1/240;
    }
    if(!moving(balls))endShot();
    draw();
  }else if(autoAt&&now>=autoAt)auto();
  requestAnimationFrame(frame);
}
window.addEventListener("resize",draw);
window.addEventListener("storage",draw);
start();
requestAnimationFrame(frame);
