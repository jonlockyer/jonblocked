import {$,studio} from "../studio/studio.mjs";
import {createAudio,voice} from "../studio/audio.mjs";
import {drawFruit,sprites} from "./art.mjs";
import {clamp,drop,dropY,floor,fruit,height,limitLine,newRun,restore,stepTime,tick,wall,width} from "./orchard.mjs";

const ui=studio("jonblocked.fruit-merge.v1");
const image=sprites();
const canvas=$("crate"), c=canvas.getContext("2d");
const screens=$("runOverlay"), modal=$("confirm");
const pointer={id:null,aim:width/2};
const pixels=Math.min(window.devicePixelRatio||1,2);
canvas.width=Math.round(width*pixels);canvas.height=Math.round(height*pixels);
c.setTransform(canvas.width/width,0,0,canvas.height/height,0,0);
const today=new Date().toISOString().slice(0,10);
const dailySeed=Number(today.replaceAll("-",""))^0x98c4ea53;
const previous=ui.opened;
const runs={classic:restore(previous?.runs?.classic),daily:previous?.day===today?restore(previous?.runs?.daily):null};
const best={classic:Math.max(runs.classic?.score??0,validScore(previous?.best?.classic)),
  daily:previous?.day===today?Math.max(runs.daily?.score??0,validScore(previous?.best?.daily)):0};
let discovered=clamp(Math.max(runs.classic?.highest??0,runs.daily?.highest??0,validScore(previous?.discovered)),0,fruit.length-1);
let mode=previous?.mode==="daily"?"daily":"classic";
let run;
let muted=previous?.muted===true;
let paused=false,last=0,carry=0,sinceSave=0,wasBusy=false;
let motes=[],rings=[],labels=[];
let audio,bus;
const noteFormat=new Intl.NumberFormat();
const guide=fruit.map((f,i)=>{
  const li=document.createElement("li"), tag=document.createElement("span");
  tag.textContent=f.name;
  li.append(icon(i),tag);
  $("guide").append(li);
  return li;
});

function validScore(value){return Number.isSafeInteger(value)&&value>=0?value:0;}
function icon(tier){
  const sprite=document.createElement("canvas");
  sprite.width=sprite.height=60;
  sprite.getContext("2d").drawImage(image[tier],0,0,60,60);
  sprite.setAttribute("aria-hidden","true");
  return sprite;
}
function store(){
  ui.save({mode,runs,day:today,best,muted,discovered});
}
function update(){
  $("score").textContent=noteFormat.format(run.score);
  $("best").textContent=noteFormat.format(best[mode]);
  $("queue").replaceChildren(...run.queue.map((tier,i)=>{
    const block=document.createElement("span");
    block.className="queue-fruit";
    block.title=(i?"Next":"Now")+": "+fruit[tier].name;
    block.append(icon(tier));
    return block;
  }));
  $("queue").setAttribute("aria-label","Now "+run.queue.map(tier=>fruit[tier].name).join(", then "));
  $("discovery").textContent=(discovered+1)+" / "+fruit.length;
  guide.forEach((li,i)=>{
    li.toggleAttribute("data-locked",i>discovered);
    li.toggleAttribute("data-current",i===run.highest);
  });
}
function soundSetting(){
  $("sound").textContent=muted?"Sound off":"Sound on";
  $("sound").setAttribute("aria-pressed",String(!muted));
}
function sound(tone=0,harvest=false){
  if(muted)return;
  try{
    audio??=createAudio();
    if(!bus){bus=audio.createGain();bus.gain.value=.55;bus.connect(audio.destination);}
    audio.resume().catch(()=>{});
    if(tone===-1){
      voice(audio,bus,{time:audio.currentTime+.012,hz:160,endHz:100,volume:.075,length:.08,attack:.007});
      return;
    }
    const pitch=[60,62,64,67,69,72,74,76,79,81,84][tone];
    for(const [i,offset] of (harvest?[0,4,7,12]:[0,7]).entries()){
      voice(audio,bus,{time:audio.currentTime+i*.048+.015,pitch:pitch+offset,type:"sine",volume:i?.055:.13,length:.15,attack:.014});
    }
  }catch{}
}
function setOverlay(){
  screens.hidden=!paused&&!run.over;
  $("pause").disabled=run.over;
  $("pause").textContent=paused?"Resume":"Pause";
  $("resume").hidden=run.over;
  $("retry").hidden=!run.over;
  $("runHeading").textContent=run.over?"Crate full":"Paused";
  $("runResult").textContent=run.over?noteFormat.format(run.score)+" points · "+fruit[run.highest].name+" reached":"Your fruit will be here when you resume.";
}
function select(next,reset=false){
  mode=next;
  runs[mode]=run=(!reset&&runs[mode])||(newRun(mode==="daily"?dailySeed:crypto.getRandomValues(new Uint32Array(1))[0]));
  paused=false;carry=0;sinceSave=0;pointer.aim=width/2;wasBusy=false;
  motes=[];rings=[];labels=[];
  $("drop").removeAttribute("data-wait");
  $("classic").setAttribute("aria-pressed",String(mode==="classic"));
  $("daily").setAttribute("aria-pressed",String(mode==="daily"));
  $("modeNote").textContent=mode==="daily"?"Shared fruit order · "+today+" UTC":"Random fruit order for each new run.";
  ui.status(run.over?"Start another run to fill a fresh crate.":run.drops?"Run restored. Aim and drop the next fruit.":"Aim across the crate and drop your first fruit.");
  setOverlay();update();store();
}
function useDrop(){
  if(paused||run.over||run.cooldown>0||modal.open)return;
  if(!drop(run,pointer.aim)){
    ui.status("That spot is blocked. Aim for an open lane.");
    return;
  }
  discovered=Math.max(discovered,run.highest);
  sound(-1);
  ui.status(fruit[run.queue[0]].name+" is ready next.");
  update();store();
}
function togglePause(focus=true){
  if(run.over)return;
  paused=!paused;
  carry=0;
  setOverlay();store();
  if(focus)(paused?$("resume"):canvas).focus({preventScroll:true});
}
function splash(e){
  if(ui.theme.reduced)return;
  const f=fruit[e.tier];
  const total=e.harvest?32:18;
  rings.push({...e,life:.42,max:.42});
  labels.push({...e,life:.95,max:.95});
  for(let i=0;i<total;i++){
    const a=i/total*2*Math.PI+.21*Math.random();
    const v=44+Math.random()*110;
    motes.push({x:e.x,y:e.y,vx:Math.cos(a)*v,vy:Math.sin(a)*v-35,
      angle:a,r:1.9+Math.random()*3.4,life:.33+Math.random()*.35,color:i%2?f.light:f.leaf});
  }
  motes=motes.slice(-170);
}
function advance(dt){
  carry+=dt;
  let changed=false;
  while(carry>=stepTime){
    for(const e of tick(run)){
      best[mode]=Math.max(best[mode],run.score);
      discovered=Math.max(discovered,e.tier);
      splash(e);sound(e.tier,e.harvest);
      ui.status(e.harvest?"Moon melon harvest! +"+noteFormat.format(e.score):
        fruit[e.tier].name+" merged · +"+e.score+(e.chain>1?" · "+e.chain+" in a chain":""));
      changed=true;
    }
    carry-=stepTime;
    if(run.over){setOverlay();ui.status("Crate full. Final score "+noteFormat.format(run.score)+".");changed=true;break;}
  }
  const busy=run.cooldown>0||run.over;
  if(busy!==wasBusy){$("drop").toggleAttribute("data-wait",busy);wasBusy=busy;}
  if(changed){update();store();}
  sinceSave+=dt;
  if(run.drops&&sinceSave>3){sinceSave=0;store();}
}
function fx(dt){
  for(const p of motes){p.x+=p.vx*dt;p.y+=p.vy*dt;p.vy+=140*dt;p.life-=dt;p.angle+=dt*3;}
  motes=motes.filter(p=>p.life>0);
  for(const p of [...rings,...labels])p.life-=dt;
  rings=rings.filter(p=>p.life>0);
  labels=labels.filter(p=>p.life>0);
}
function paint(dt){
  const palette=ui.theme;
  c.clearRect(0,0,width,height);
  const sky=c.createLinearGradient(0,0,0,height);
  sky.addColorStop(0,palette.deep);
  sky.addColorStop(.63,palette.panel);
  sky.addColorStop(1,palette.deep);
  c.fillStyle=sky;c.fillRect(0,0,width,height);
  const glow=c.createRadialGradient(width/2,60,20,width/2,130,340);
  glow.addColorStop(0,palette.t3+"31");glow.addColorStop(1,"#0000");
  c.fillStyle=glow;c.fillRect(0,0,width,height);
  c.fillStyle="#ffffff11";
  for(let x=26;x<width-15;x+=23)for(let y=105;y<floor;y+=22)c.fillRect(x,y,1,1);
  c.fillStyle="#ffffff0d";c.fillRect(1,0,wall-1,floor);c.fillRect(width-wall,0,wall-1,floor);
  c.fillStyle=palette.accent+"58";c.fillRect(wall-2,0,2,floor);c.fillRect(width-wall,0,2,floor);
  c.fillStyle="#0005";c.fillRect(0,floor,width,height-floor);
  c.fillStyle="#ffffff37";c.fillRect(wall,floor,width-2*wall,1);
  c.strokeStyle=run.danger?palette.bad:palette.muted+"80";
  c.setLineDash([5,6]);c.beginPath();c.moveTo(wall,limitLine);c.lineTo(width-wall,limitLine);c.stroke();c.setLineDash([]);
  if(run.danger){
    c.fillStyle=palette.bad+"3d";c.fillRect(wall,limitLine-3,(width-2*wall)*run.danger/2.6,6);
  }
  if(!run.over&&!paused){
    const tier=run.queue[0],r=fruit[tier].r;
    const pos=clamp(pointer.aim,wall+r,width-wall-r);
    c.strokeStyle=palette.accent+"85";c.setLineDash([3,7]);
    c.beginPath();c.moveTo(pos,dropY+15);c.lineTo(pos,floor);c.stroke();
    c.setLineDash([]);
    c.globalAlpha=run.cooldown?.38:1;
    drawFruit(c,image[tier],pos,dropY,r*.77,0);
    c.globalAlpha=1;
  }
  for(const item of run.items){
    const r=fruit[item.tier].r;
    const bounce=ui.theme.reduced?0:Math.max(0,item.lock)*1.6;
    c.save();
    c.fillStyle="#0004";c.beginPath();c.ellipse(item.x+2,item.y+r*.61,r*.8,r*.34,0,0,Math.PI*2);c.fill();
    c.restore();
    drawFruit(c,image[item.tier],item.x,item.y,r,item.angle,1+bounce);
  }
  fx(dt);
  if(ui.theme.reduced)return;
  for(const e of rings){
    c.globalAlpha=e.life/e.max;
    c.strokeStyle=fruit[e.tier].light;c.lineWidth=2;
    c.beginPath();c.arc(e.x,e.y,8+(1-e.life/e.max)*(fruit[e.tier].r+29),0,Math.PI*2);c.stroke();
  }
  for(const p of motes){
    c.save();c.globalAlpha=Math.min(1,p.life*3);c.translate(p.x,p.y);c.rotate(p.angle);
    c.fillStyle=p.color;c.beginPath();c.ellipse(0,0,p.r*1.55,p.r,.4,0,Math.PI*2);c.fill();c.restore();
  }
  for(const e of labels){
    c.globalAlpha=Math.min(1,e.life*3);
    c.font="bold 14px system-ui";c.textAlign="center";c.lineWidth=3;
    const text="+"+e.score+(e.chain>1?" · ×"+Math.min(4,e.chain):"");
    const x=clamp(e.x,45,width-45), y=e.y-15-(1-e.life/e.max)*34;
    c.strokeStyle="#172221";c.strokeText(text,x,y);
    c.fillStyle=fruit[e.tier].light;c.fillText(text,x,y);
  }
  c.globalAlpha=1;
}
function frame(now){
  const dt=last?Math.min(.065,(now-last)/1000):0;
  last=now;
  if(!paused&&!modal.open&&!run.over&&!document.hidden)advance(dt);
  paint(document.hidden?0:dt);
  requestAnimationFrame(frame);
}
function aim(event){
  const box=canvas.getBoundingClientRect();
  const artWidth=Math.min(box.width,box.height*width/height);
  pointer.aim=clamp((event.clientX-box.left-(box.width-artWidth)/2)*width/artWidth,0,width);
}
canvas.addEventListener("pointermove",event=>{if(event.pointerType==="mouse"||event.pointerId===pointer.id)aim(event);});
canvas.addEventListener("pointerdown",event=>{
  if(!event.isPrimary||event.button!==0||paused||run.over)return;
  pointer.id=event.pointerId;
  canvas.setPointerCapture(event.pointerId);
  aim(event);
  canvas.focus({preventScroll:true});
});
canvas.addEventListener("pointerup",event=>{
  if(pointer.id!==event.pointerId)return;
  pointer.id=null;
  aim(event);useDrop();
});
canvas.addEventListener("lostpointercapture",()=>{pointer.id=null;});
function nudge(delta){pointer.aim=clamp(pointer.aim+delta,0,width);}
document.addEventListener("keydown",event=>{
  if(modal.open||event.altKey||event.ctrlKey||event.metaKey)return;
  if(event.key.toLowerCase()==="p"&&!event.repeat){event.preventDefault();togglePause();return;}
  if(event.target.closest("button,summary")||paused||run.over)return;
  if(event.key==="ArrowLeft"||event.key==="ArrowRight"){
    event.preventDefault();
    nudge((event.shiftKey?8:27)*(event.key==="ArrowLeft"?-1:1));
  }
  if(event.code==="Space"&&!event.repeat){event.preventDefault();useDrop();}
});
$("drop").onclick=useDrop;
$("left").onclick=()=>nudge(-27);
$("right").onclick=()=>nudge(27);
$("pause").onclick=()=>togglePause();
$("resume").onclick=()=>togglePause();
$("retry").onclick=()=>{select(mode,true);canvas.focus({preventScroll:true});};
$("sound").onclick=()=>{muted=!muted;soundSetting();store();};
$("classic").onclick=()=>{if(mode!=="classic")select("classic");};
$("daily").onclick=()=>{if(mode!=="daily")select("daily");};
$("restart").onclick=()=>{
  if(run.drops&&!run.over)modal.showModal();
  else select(mode,true);
};
$("cancelRestart").onclick=()=>modal.close();
$("confirmRestart").onclick=()=>{modal.close();select(mode,true);canvas.focus({preventScroll:true});};
window.addEventListener("pagehide",store);
document.addEventListener("visibilitychange",()=>{if(document.hidden)store();});
soundSetting();select(mode);
requestAnimationFrame(frame);
