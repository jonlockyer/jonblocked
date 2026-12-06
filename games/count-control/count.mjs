import {$, appearance, clamp, display, number, read, rounded, write} from "../arcade-studio.mjs";
import {applyGate, gateLabel, gateRole, gateTiming, levelsPerSector, makeLevel, paceAt, rating, sectors, totalLevels} from "./levels.mjs?v=relay";

const W=480,H=640,near=526,horizon=125;
const field=$("field"), ctx=display(field,W,H), theme=appearance();
const saveKey="jonblocked.count-control.v1", saved=read(saveKey,{});
const scores=Array.from({length:totalLevels},(_,i)=>{
  const record=saved.scores?.[i];
  return record&&Number.isSafeInteger(record.best)&&[0,1,2,3].includes(record.stars)?record:{best:0,stars:0};
});
let unlocked=1;
while(unlocked<totalLevels&&scores[unlocked-1].stars>0)unlocked++;
let current=makeLevel(clamp(Number.isInteger(saved.selected)?saved.selected:1,1,unlocked));
let state="ready", fleet=current.start, distance=0, passed=0, lane=1, x=1;
let flash=null, particles=[], frame=0, time=0, lastProgress=-1, drag=null, shield=false;
const laneButtons=[...document.querySelectorAll("[data-lane]")];
const skySeeds=Array.from({length:77},(_,i)=>[(i*157.89)%W,(i*39.17)%230,.46+(i%7)*.20]);
const sectorLights = ["t4","t6","t1","t5","t3","t8","t7","t2"];
const laneX = index => W / 2 + (index - 1) * 120.5;

function save(){write(saveKey,{scores,selected:current.index});}
function showOverlay(title,message,action,stars=null,retry=false){
  $("headline").textContent=title;$("message").textContent=message;
  $("overlayAction").textContent=action;
  $("medals").hidden=stars===null;
  if(stars!==null){
    $("medals").textContent="★".repeat(stars)+"☆".repeat(3-stars);
    $("medals").setAttribute("aria-label",stars+" out of 3 stars");
  }
  $("retry").hidden=!retry;
  $("overlay").hidden=false;
}
function refresh() {
  $("count").textContent=number(fleet);$("goal").textContent=number(current.target);
  $("level").textContent=current.index;$("sector").textContent=current.sector;
  $("gateNumber").textContent="Gate "+passed+" / "+current.gates.length;
  $("pause").disabled=!(state==="playing"||state==="paused");
  $("pause").textContent=state==="paused"?"Resume":"Pause";
  $("shield").hidden = !shield;
  const next = current.gates[passed], following = current.gates[passed + 1];
  $("gateTitle").textContent = next?.name ?? "Finish";
  const parts = next?.choices.map((gate, index) => {
    const node = document.createElement("span");
    node.dataset.type = gateRole(gate);
    node.textContent = gateLabel(gate, fleet);
    node.setAttribute("aria-label", ["Left", "Center", "Right"][index] + " " + node.textContent);
    return node;
  }) ?? [];
  $("forecast").replaceChildren(...parts);
  $("ahead").hidden = !following;
  if (following) {
    $("ahead").textContent = "Then " + (following.slalom ? "a quick " : "") +
      following.name.toLowerCase();
  }
  markLane();
  progress();
}
function markLane() {
  for (const [index, choice] of [...$("forecast").children].entries()) {
    choice.toggleAttribute("data-selected", index === lane);
  }
}
function progress() {
  const percent = Math.floor(distance / current.finish * 100);
  if (percent !== lastProgress) {
    $("progress").value = clamp(percent, 0, 100);
    lastProgress = percent;
  }
  const next = current.gates[passed]?.at ?? current.finish;
  $("arrival").textContent = distance < current.finish ? gateTiming(current, distance, next).toFixed(1) + " s" : "";
  $("pace").textContent = (paceAt(current, distance) / 1.43).toFixed(2) + "× track speed";
}

function choose(value) {
  if(state==="clear"||state==="failed")return;
  lane=clamp(value,0,2);
  markLane();
  for(const button of laneButtons)button.setAttribute("aria-pressed",String(Number(button.dataset.lane)===lane));
}
function ready(index=current.index) {
  current=makeLevel(index);state="ready";distance=passed=time=0;fleet=current.start;
  x=1;shield=false;choose(1);particles=[];flash=null;
  showOverlay("Level "+index,current.gates.length+" gates · Finish with "+number(current.target)+" drones.","Launch");
  refresh();progress();save();
}
function launch(){
  state="playing";$("overlay").hidden=true;
  field.focus({preventScroll:true});refresh();
}
function pause(){
  if(state==="playing"){
    state="paused";showOverlay("Paused","Your fleet is holding position.","Resume");
  }else if(state==="paused")launch();
  refresh();
}
function finish() {
  const stars=rating(current,fleet);
  const record=scores[current.index-1];
  scores[current.index-1]={stars:Math.max(stars,record.stars),best:Math.max(record.best,fleet)};
  if(stars&&current.index<totalLevels)unlocked=Math.max(unlocked,current.index+1);
  state=stars?"clear":"failed";save();refresh();
  if(!stars)showOverlay(fleet?"Goal missed":"Fleet depleted",
    number(fleet)+" of "+number(current.target)+" drones. Try a different route.","Retry level",0);
  else showOverlay(current.index===totalLevels?"Campaign complete":"Level cleared",
    number(fleet)+" drones reached the relay.",current.index===totalLevels?"Choose a level":"Next level",stars,true);
  $("status").textContent=stars?"Level complete. "+stars+" stars.":"Level incomplete.";
}
function gateColor(gate) {
  return {wall:theme.accent, gain:theme.good, loss:theme.bad, mixed:theme.t7, utility:theme.t8}[gateRole(gate)];
}
function cross(gate) {
  const before = fleet, wasShielded = shield;
  ({fleet, shield} = applyGate(fleet, gate, shield));
  const amount = fleet - before;
  const absorbed = wasShielded && !shield;
  const text = absorbed ? "Shield absorbed impact" : gate.type === "shield" ? "Shield ready" :
    gate.type === "pass" ? "Bypass" : (amount >= 0 ? "+" : "−") + number(Math.abs(amount));
  const color = absorbed ? theme.t8 : gateColor(gate);
  const center = laneX(lane);
  flash = {text, color, age:0, center};
  if (!theme.reduced) for (let i = 0; i < 32; i++) {
    const angle = Math.random() * Math.PI * 2, force = 40 + Math.random() * 175;
    particles.push({
      x:center + (Math.random() - .5) * 46, y:near - 18 + Math.random() * 32,
      vx:Math.cos(angle) * force, vy:Math.sin(angle) * force - 65,
      life:.32 + Math.random() * .34, color,
    });
  }
  $("status").textContent = text + ". " + number(fleet) + " drones.";
}
function tick(dt) {
  time += dt;
  x += (lane - x) * (1 - Math.exp(-dt * 21));
  if (theme.reduced) x = lane;
  distance = Math.min(current.finish, distance + paceAt(current, distance) * dt);
  while (current.gates[passed] && distance >= current.gates[passed].at) {
    cross(current.gates[passed++].choices[lane]);
    refresh();
    if (!fleet) { finish(); break; }
  }
  if (Math.floor(time * 10) !== Math.floor((time - dt) * 10) || distance === current.finish) progress();
  if (state === "playing" && distance >= current.finish) finish();
}
function projection(z){
  const scale=1/(1+Math.max(-.8,z)*.45);
  return {scale,y:horizon+(near-horizon)*scale,width:362*scale};
}
function ribbon(y,w,height,color){
  ctx.fillStyle=color;ctx.fillRect((W-w)/2,y,w,height);
}
function road(){
  const far=projection(55), close=projection(-.65);
  const floor=ctx.createLinearGradient(0,far.y,0,H);
  floor.addColorStop(0,theme.bg);floor.addColorStop(1,theme.panel);
  ctx.fillStyle=floor;
  ctx.beginPath();ctx.moveTo((W-far.width)/2,far.y);ctx.lineTo((W+far.width)/2,far.y);
  ctx.lineTo((W+close.width)/2,H);ctx.lineTo((W-close.width)/2,H);ctx.closePath();ctx.fill();
  for(const edge of [-.5,-1/6,1/6,.5]){
    ctx.beginPath();ctx.moveTo(W/2+far.width*edge,far.y);ctx.lineTo(W/2+close.width*edge,H);
    ctx.strokeStyle=Math.abs(edge)>.3?theme.accent:theme.edge;ctx.lineWidth=Math.abs(edge)>.3?2:1.2;ctx.stroke();
  }
  for(let i=24;i>=0;i--){
    const p=projection(i*1.1-(distance%1.1));
    ribbon(p.y,p.width,Math.max(1,p.scale*2),theme.edge);
  }
  const p = projection(0), width = p.width / 3;
  const center = laneX(lane);
  const laneWash = ctx.createLinearGradient(0,near - 80,0,near + 24);
  laneWash.addColorStop(0,"#0000");laneWash.addColorStop(1,theme.edge);
  ctx.fillStyle = laneWash;
  ctx.beginPath();ctx.moveTo(W/2+(center-W/2-width/2)*.72,near-80);
  ctx.lineTo(W/2+(center-W/2+width/2)*.72,near-80);
  ctx.lineTo(center+width/2,near+24);ctx.lineTo(center-width/2,near+24);ctx.closePath();ctx.fill();
  ctx.fillStyle = theme.accent;ctx.fillRect(center-width/3,near+16,width*2/3,2);
}
function trackGate(gate,z,highlight) {
  const position = projection(z), scale = position.scale, each = position.width / 3;
  const height = (gate.slalom ? 61 : 55) * scale, y = position.y - height;
  for (const [index, action] of gate.choices.entries()) {
    const color = gateColor(action), left = (W-position.width)/2 + index*each + 2;
    const width = each - 4, selected = highlight && lane === index;
    const glass = ctx.createLinearGradient(0,y,0,position.y);
    glass.addColorStop(0,color);glass.addColorStop(.6,theme.deep);glass.addColorStop(1,color);
    ctx.globalAlpha = selected ? .40 : highlight ? .27 : .16;
    rounded(ctx,left,y,width,height,6*scale,glass);
    ctx.globalAlpha = highlight ? 1 : .68;
    ctx.lineWidth = selected ? 2.6 : Math.max(1,1.6*scale);
    rounded(ctx,left,y,width,height,6*scale,null,color);
    ctx.fillStyle=color;
    for (const corner of [left,left+width-6*scale]) {
      ctx.fillRect(corner,y+height*.25,6*scale,height*.5);
    }
    if (scale>.22) {
      ctx.font="850 "+clamp(each*.22,9,24)+"px system-ui";
      ctx.textAlign="center";ctx.textBaseline="middle";
      ctx.fillText(gateLabel(action,fleet),left+width/2,y+height*.54,width-13*scale);
    }
  }
  ctx.globalAlpha=1;
}

function drones(){
  const size=Math.min(42,fleet,Math.ceil(Math.sqrt(fleet)*3));
  const colors=[theme.t3,theme.t8,theme.t5,theme.accent];
  const center = laneX(x);
  if (shield) {
    ctx.strokeStyle = theme.t8;
    ctx.lineWidth = 2;
    ctx.globalAlpha = .8;
    ctx.beginPath();ctx.ellipse(center,near-14,54,28,0,0,Math.PI*2);ctx.stroke();
    ctx.globalAlpha = .21;
    ctx.fillStyle = theme.t8;ctx.fill();
    ctx.globalAlpha = 1;
  }
  for(let i=size-1;i>=0;i--){
    const ring=Math.sqrt(i)*7.1, dir=i*2.3999;
    const bob=theme.reduced?0:Math.sin(time*7+i*.67)*2.2;
    const px=center+Math.cos(dir)*ring, py=near+Math.sin(dir)*ring*.56+bob-14;
    const r=i===0?10:5+(i%4)*.65, color=colors[i%4];
    if (!theme.reduced && state === "playing") {
      ctx.fillStyle = color;
      ctx.globalAlpha = .29;
      ctx.beginPath();ctx.moveTo(px-r*.25,py+3);ctx.lineTo(px+r*.25,py+3);
      ctx.lineTo(px,py+7+paceAt(current,distance)*2.9);ctx.closePath();ctx.fill();
      ctx.globalAlpha = 1;
    }
    ctx.fillStyle="#0005";ctx.beginPath();ctx.ellipse(px,py+r*.90,r*1.2,r*.42,0,0,Math.PI*2);ctx.fill();
    ctx.beginPath();ctx.moveTo(px-r,py+1);ctx.lineTo(px-r*.39,py-r*.8);ctx.lineTo(px+r*.39,py-r*.8);
    ctx.lineTo(px+r,py+1);ctx.lineTo(px,py+r*.69);ctx.closePath();ctx.fillStyle=color;ctx.fill();
    ctx.fillStyle=theme.panel;ctx.fillRect(px-r*.34,py-1,r*.68,2);
    ctx.fillStyle="#ffffffb0";ctx.fillRect(px-r*.18,py-r*.49,r*.50,1.5);
  }
  ctx.font="900 18px system-ui";ctx.textAlign="center";
  const label=number(fleet), width=Math.max(42,ctx.measureText(label).width+18);
  rounded(ctx,center-width/2,near+24,width,27,12,theme.deep,theme.edge);
  ctx.fillStyle=theme.ink;ctx.textBaseline="middle";ctx.fillText(label,center,near+38);
}
function backdrop() {
  const light = theme[sectorLights[current.tier]];
  const sky = ctx.createLinearGradient(0,0,0,H);
  sky.addColorStop(0,theme.deep);sky.addColorStop(.32,theme.glow);sky.addColorStop(1,theme.deep);
  ctx.fillStyle=sky;ctx.fillRect(0,0,W,H);
  const sun = ctx.createRadialGradient(W*.5,horizon-24,4,W*.5,horizon-24,128);
  sun.addColorStop(0,light);sun.addColorStop(.38,theme.glow);sun.addColorStop(1,theme.deep+"00");
  ctx.fillStyle=sun;ctx.fillRect(W/2-132,0,264,235);
  for (const [px,py,r] of skySeeds) {
    ctx.globalAlpha=theme.reduced?.55:.47+Math.sin(time*.8+px)*.18;
    ctx.fillStyle=theme.ink;ctx.fillRect(px,py,r,r);
  }
  ctx.globalAlpha=1;
  ctx.save();
  ctx.translate(W/2,horizon-27);
  ctx.strokeStyle=light;
  ctx.globalAlpha=.28;
  for (let ring = 0; ring < 2 + current.tier % 3; ring++) {
    ctx.beginPath();
    ctx.ellipse(0,0,48 + ring * 14,12 + ring * 13, -.19 + current.tier * .055,0,Math.PI*2);
    ctx.stroke();
  }
  ctx.restore();
  for (let layer = 0; layer < 2; layer++) {
    for (let index = 0; index < 18; index++) {
      const px = (index * (44 + layer * 7) + current.tier * 9) % W;
      const height = 20 + (index * (24 + current.tier) + layer * 11) % (45 + current.tier * 4);
      const base = horizon + 30 + layer * 20;
      const width = 13 + (index % 4) * 5 + layer * 5;
      ctx.globalAlpha = layer ? .91 : .53;
      rounded(ctx,px,base-height,width,height,2,theme.bg,theme.edge);
      ctx.fillStyle = light;
      for (let window = 0; window < 3 && window * 8 < height - 9; window++) {
        ctx.globalAlpha = .48 - window * .08;
        ctx.fillRect(px+4,base-height+5+window*8,window === 0 ? width*.42 : 2,2);
      }
    }
  }
  ctx.globalAlpha=1;
}
function render(dt){
  backdrop();
  road();
  const end=projection(current.finish-distance);
  if(current.finish-distance<16){
    ribbon(end.y-2,end.width,Math.max(3,7*end.scale),theme.accent);
    ctx.lineWidth = Math.max(2,4*end.scale);
    rounded(ctx,(W-end.width)/2,end.y-67*end.scale,end.width,67*end.scale,14*end.scale,null,theme.accent);
    ctx.fillStyle=theme.ink;ctx.textAlign="center";ctx.font="800 "+Math.max(10,20*end.scale)+"px system-ui";
    ctx.fillText("FINISH",W/2,end.y-10);
  }
  for(let i=Math.min(current.gates.length-1,passed+6);i>=passed;i--){
    const gate=current.gates[i], z=gate.at-distance;
    if(z<=13)trackGate(gate,z,i===passed);
  }
  if(fleet)drones();
  if(theme.reduced)particles=[];
  for(const p of particles){
    p.life-=dt;
    if(p.life<=0)continue;
    p.x+=p.vx*dt;p.y+=p.vy*dt;p.vy+=193*dt;
    ctx.globalAlpha=Math.min(1,p.life*2);ctx.fillStyle=p.color;ctx.fillRect(p.x,p.y,4,4);
  }
  ctx.globalAlpha=1;particles=particles.filter(p=>p.life>0);
  if(flash&&flash.age<.72){
    flash.age+=dt;
    if (!theme.reduced) {
      ctx.strokeStyle = flash.color;ctx.lineWidth = 3;
      ctx.globalAlpha = Math.max(0,1-flash.age*2.7) * .72;
      ctx.beginPath();ctx.ellipse(flash.center,near-14,18+flash.age*121,7+flash.age*56,0,0,Math.PI*2);ctx.stroke();
    }
    const y=near-65-(theme.reduced?0:flash.age*33);
    ctx.globalAlpha=theme.reduced?1:Math.max(0,Math.min(1,(.72-flash.age)*3));
    ctx.font="900 27px system-ui";ctx.textAlign="center";ctx.textBaseline="middle";
    const width=ctx.measureText(flash.text).width+20;
    rounded(ctx,(W-width)/2,y-16,width,33,12,theme.deep,flash.color);
    ctx.fillStyle=flash.color;ctx.fillText(flash.text,W/2,y);ctx.globalAlpha=1;
  }
}
function update(now) {
  const dt=Math.min(.055,(now-(frame||now))/1000);frame=now;
  if(state==="playing")tick(dt);
  render(state==="paused"?0:dt);
  requestAnimationFrame(update);
}
function levelPicker(){
  if(state==="playing")pause();
  const stars=scores.reduce((sum,row)=>sum+row.stars,0);
  $("levelSummary").textContent=unlocked+" / "+totalLevels+" levels unlocked · "+stars+" / "+totalLevels*3+" stars";
  $("levelMap").replaceChildren(...sectors.map((sector,index)=>{
    const block=document.createElement("section"), title=document.createElement("h3"), grid=document.createElement("div");
    title.textContent=sector;grid.className="level-grid";
    for(let i=index*levelsPerSector+1;i<=(index+1)*levelsPerSector;i++){
      const button=document.createElement("button"), medal=document.createElement("small");
      button.type="button";button.textContent=i;button.disabled=i>unlocked;
      button.setAttribute("aria-label","Level "+i+(i>unlocked?", locked":", "+scores[i-1].stars+" stars"));
      if(i===current.index)button.setAttribute("aria-current","true");
      if(scores[i-1].stars)medal.textContent="★".repeat(scores[i-1].stars);
      button.append(medal);grid.append(button);
      button.onclick=()=>{$("levels").close();ready(i);};
    }
    block.append(title,grid);return block;
  }));
  $("levels").showModal();
}
for(const button of laneButtons)button.onclick=()=>choose(Number(button.dataset.lane));
function pointerLane(event){
  const rect=field.getBoundingClientRect();
  choose(clamp(Math.floor((event.clientX-rect.left)/rect.width*3),0,2));
}
field.addEventListener("pointerdown",event=>{
  if(event.button!==0||state!=="playing"||drag!==null)return;
  drag=event.pointerId;field.setPointerCapture(drag);pointerLane(event);
});
field.addEventListener("pointermove",event=>{if(event.pointerId===drag&&state==="playing")pointerLane(event);});
for(const type of ["pointerup","pointercancel","lostpointercapture"])field.addEventListener(type,event=>{if(event.pointerId===drag)drag=null;});
document.addEventListener("keydown",event=>{
  if($("levels").open||event.ctrlKey||event.metaKey||event.altKey)return;
  const key=event.key.toLowerCase();
  if(["arrowleft","arrowright","a","d","1","2","3"].includes(key)){
    event.preventDefault();
    choose(/^[1-3]$/.test(key)?Number(key)-1:lane+(["arrowleft","a"].includes(key)?-1:1));
  }
  if((key==="p"||key==="escape")&&!event.repeat&&(state==="playing"||state==="paused")){
    event.preventDefault();pause();
  }
});
$("pause").onclick=pause;$("openLevels").onclick=levelPicker;
$("closeLevels").onclick=()=>$("levels").close();
$("retry").onclick=()=>{ready();launch();};
$("overlayAction").onclick=()=>{
  if(state==="ready"||state==="paused")launch();
  else if(state==="failed"){ready();launch();}
  else if(current.index<totalLevels)ready(current.index+1);
  else levelPicker();
};
document.addEventListener("visibilitychange",()=>{if(document.hidden&&state==="playing")pause();});
ready();requestAnimationFrame(update);
