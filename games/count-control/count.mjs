import {$, appearance, clamp, display, number, read, rounded, write} from "../arcade-studio.mjs";
import {applyGate, gateLabel, gateRole, gateTiming, levelsPerSector, makeLevel, openingPace, paceAt, rating, sectors, totalLevels} from "./levels.mjs?v=velocity";

const W=480,H=640,near=526,horizon=125;
const field=$("field"), stage=field.closest(".stage"), ctx=display(field,W,H), theme=appearance();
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
let bank=0, trails=[], crossed=null, lastHud="";
const laneButtons=[...document.querySelectorAll("[data-lane]")];
const skySeeds=Array.from({length:55},(_,i)=>[(i*157.89)%W,(i*39.17)%230,.46+(i%7)*.20]);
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
  $("paceStart").textContent = (current.speed / openingPace).toFixed(2)+"×";
  const parts = next?.choices.map((gate, index) => {
    const node = document.createElement("span");
    node.dataset.type = gateRole(gate);
    const operation = document.createElement("strong"), result = document.createElement("small");
    operation.textContent = gateLabel(gate, fleet);
    result.textContent = number(applyGate(fleet,gate,shield).fleet) + " drones";
    node.setAttribute("aria-label", ["Left", "Center", "Right"][index] + " " + operation.textContent + ", " + result.textContent);
    node.append(operation,result);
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
  const arrival = distance < current.finish ? gateTiming(current, distance, next).toFixed(1) + " s" : "";
  const speed = (paceAt(current, distance) / openingPace).toFixed(2);
  const signature = arrival+"/"+speed;
  if(signature!==lastHud) {
    $("arrival").textContent = arrival;
    $("pace").textContent = speed+"× track speed";
    lastHud = signature;
  }
}

function choose(value) {
  if(state==="clear"||state==="failed")return;
  lane=clamp(value,0,2);
  markLane();
  for(const button of laneButtons)button.setAttribute("aria-pressed",String(Number(button.dataset.lane)===lane));
}
function ready(index=current.index) {
  current=makeLevel(index);state="ready";distance=passed=time=0;fleet=current.start;
  stage.dataset.state = "ready";
  x=1;bank=0;shield=false;choose(1);particles=[];trails=[];flash=null;crossed=null;
  showOverlay("Level "+index,current.gates.length+" gates · "+(current.speed/openingPace).toFixed(2)+"× starting pace · Goal "+number(current.target)+".","Launch");
  refresh();save();
}
function launch(){
  state="playing";$("overlay").hidden=true;
  stage.dataset.state = "playing";
  field.focus({preventScroll:true});refresh();
}
function pause(){
  if(state==="playing"){
    state="paused";stage.dataset.state = "paused";showOverlay("Paused","Your fleet is holding position.","Resume");
  }else if(state==="paused")launch();
  refresh();
}
function finish() {
  const stars=rating(current,fleet);
  const record=scores[current.index-1];
  scores[current.index-1]={stars:Math.max(stars,record.stars),best:Math.max(record.best,fleet)};
  if(stars&&current.index<totalLevels)unlocked=Math.max(unlocked,current.index+1);
  state=stars?"clear":"failed";stage.dataset.state = state;save();refresh();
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
  if (!theme.reduced) for (let i = 0; i < 24; i++) {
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
  const offset = lane-x;
  x += offset * (1 - Math.exp(-dt * 18));
  bank += (clamp(offset,-1,1)-bank) * (1-Math.exp(-dt*12));
  if (theme.reduced) { x = lane; bank = 0; }
  else {
    trails.unshift(x);
    if(trails.length>9)trails.pop();
  }
  distance = Math.min(current.finish, distance + paceAt(current, distance) * dt);
  while (current.gates[passed] && distance >= current.gates[passed].at) {
    const line=current.gates[passed++];
    crossed={line,age:0};
    cross(line.choices[lane]);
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
function roadStrip(front,back,left,right,color) {
  ctx.fillStyle=color;
  ctx.beginPath();
  ctx.moveTo(W/2+front.width*left,front.y);
  ctx.lineTo(W/2+front.width*right,front.y);
  ctx.lineTo(W/2+back.width*right,back.y);
  ctx.lineTo(W/2+back.width*left,back.y);
  ctx.closePath();ctx.fill();
}
function road() {
  const far=projection(52),close=projection(-.5);
  const floor=ctx.createLinearGradient(0,far.y,0,close.y);
  floor.addColorStop(0,theme.deep);floor.addColorStop(1,theme.panel);
  roadStrip(close,far,-.50,.50,floor);
  for(const side of [-1,1]){
    const shoulder=Math.min(side*.54,side*.5), end=Math.max(side*.54,side*.5);
    roadStrip(close,far,shoulder,end,theme.glow);
    roadStrip(close,far,side*.5-.004,side*.5+.004,theme.accent);
  }
  roadStrip(close,far,(lane-1.5)/3+.009,(lane-.5)/3-.009,theme.edge);
  const slot=distance/.84;
  for(let i=48;i>=0;i--){
    const station=Math.floor(slot)+i;
    const z=(station-slot)*.84;
    const top=projection(z), bottom=projection(z-.76), seam=projection(z-.65);
    for(let laneIndex=0;laneIndex<3;laneIndex++){
      const left=(laneIndex-1.5)/3, right=left+1/3;
      ctx.globalAlpha=(station+laneIndex)%2===0?.27:.16;
      roadStrip(bottom,top,left+.007,right-.007,theme.glow);
      ctx.globalAlpha=.88;
      roadStrip(bottom,seam,left+.014,right-.014,theme.edge);
    }
    if(station%4===0){
      for(const divider of [-1/6,1/6])roadStrip(bottom,projection(z-.33),divider-.004,divider+.004,theme.muted);
      for(const side of [-1,1]){
        const x=W/2+side*top.width*.52, scale=top.scale;
        rounded(ctx,x-4*scale,top.y-5*scale,8*scale,6*scale,1,theme.deep);
        rounded(ctx,x-2.5*scale,top.y-3.7*scale,5*scale,2.6*scale,1,theme[sectorLights[current.tier]]);
      }
    }
  }
  ctx.globalAlpha=1;
  const center=laneX(lane);
  const wash=ctx.createLinearGradient(0,near-62,0,near+38);
  wash.addColorStop(0,theme.accent+"00");wash.addColorStop(1,theme.accent);
  ctx.globalAlpha=.19;
  rounded(ctx,center-53,near-62,106,88,9,wash);
  ctx.globalAlpha=1;
  for(let chevron=0;chevron<2;chevron++){
    const y=near+23+chevron*12;
    ctx.beginPath();ctx.moveTo(center-15,y+6);ctx.lineTo(center,y);ctx.lineTo(center+15,y+6);
    ctx.strokeStyle=theme.accent;ctx.lineWidth=2;ctx.stroke();
  }
}
function trackGate(gate,z,highlight,opacity=1) {
  const position=projection(z), scale=position.scale, each=position.width/3;
  const height=(gate.slalom?72:67)*scale, y=position.y-height;
  for(const [index,action] of gate.choices.entries()){
    const color=gateColor(action), left=(W-position.width)/2+index*each+2;
    const width=each-4, selected=highlight&&lane===index;
    const glass=ctx.createLinearGradient(0,y,0,position.y);
    glass.addColorStop(0,color);glass.addColorStop(.54,theme.deep);glass.addColorStop(1,theme.glow);
    ctx.globalAlpha=(selected?.70:highlight?.54:.24)*opacity;
    rounded(ctx,left,y,width,height,7*scale,glass);
    ctx.globalAlpha=(highlight?1:.70)*opacity;
    ctx.lineWidth=selected?2.4:Math.max(.8,scale*1.4);
    rounded(ctx,left,y,width,height,7*scale,null,color);
    rounded(ctx,left+1.5*scale,y+3*scale,4*scale,height-6*scale,2*scale,theme.panel);
    rounded(ctx,left+width-5.5*scale,y+3*scale,4*scale,height-6*scale,2*scale,theme.panel);
    ctx.fillStyle=color;
    ctx.fillRect(left+9*scale,y+5*scale,width-18*scale,2.2*scale);
    for(let mark=0;mark<3;mark++) {
      ctx.fillRect(left+8*scale+mark*5*scale,position.y-6*scale,3*scale,1.5*scale);
      ctx.fillRect(left+width-11*scale-mark*5*scale,position.y-6*scale,3*scale,1.5*scale);
    }
    if(highlight&&scale>.28) {
      ctx.fillStyle=theme.ink;ctx.font="850 "+clamp(each*.24,10,24)+"px system-ui";
      ctx.textAlign="center";ctx.textBaseline="middle";
      ctx.fillText(gateLabel(action,fleet),left+width/2,y+height*.56,width-15*scale);
    }
  }
  ctx.globalAlpha=1;
}

function drone(px,py,r,color,lead) {
  ctx.save();
  ctx.translate(px,py);
  ctx.rotate(bank*.23);
  const shell=ctx.createLinearGradient(0,-r,0,r);
  shell.addColorStop(0,theme.ink);shell.addColorStop(.38,color);shell.addColorStop(1,theme.glow);
  ctx.beginPath();
  ctx.moveTo(0,-r*1.12);ctx.lineTo(r*.44,-r*.55);ctx.lineTo(r*.97,r*.41);
  ctx.lineTo(r*.54,r*.67);ctx.lineTo(0,r*.40);ctx.lineTo(-r*.54,r*.67);
  ctx.lineTo(-r*.97,r*.41);ctx.lineTo(-r*.44,-r*.55);
  ctx.closePath();ctx.fillStyle=shell;ctx.fill();
  ctx.strokeStyle=theme.deep;ctx.lineWidth=lead?1.7:.8;ctx.stroke();
  rounded(ctx,-r*.25,-r*.42,r*.5,r*.57,r*.2,theme.deep);
  rounded(ctx,-r*.16,-r*.36,r*.32,r*.19,r*.1,theme.t8);
  for(const side of [-1,1]){
    const x=side*r*.60-r*.14;
    rounded(ctx,x,r*.04,r*.28,r*.32,r*.09,theme.deep);
    rounded(ctx,x+r*.06,r*.32,r*.16,r*.15,r*.06,color);
  }
  ctx.restore();
}
function drones() {
  const size=Math.min(34,fleet,Math.ceil(Math.sqrt(fleet)*2.7));
  const colors=[theme.t3,theme.t8,theme.t5,theme.accent], center=laneX(x);
  ctx.fillStyle="#0006";
  ctx.beginPath();ctx.ellipse(center+bank*7,near+2,51,19,0,0,Math.PI*2);ctx.fill();
  if(!theme.reduced&&state==="playing"){
    const trailsLength=Math.round(35+paceAt(current,distance)*6);
    for(const wing of [-1,0,1]){
      const line=ctx.createLinearGradient(0,near-22,0,near+trailsLength);
      line.addColorStop(0,colors[0]);line.addColorStop(1,colors[0]+"00");
      ctx.strokeStyle=line;ctx.lineWidth=wing?2:4;ctx.beginPath();
      for(const [index,previous] of trails.entries()){
        const atX=laneX(previous)+wing*(13+index*1.25), atY=near-20+index*trailsLength/9;
        if(index===0)ctx.moveTo(atX,atY);
        else ctx.lineTo(atX,atY);
      }
      ctx.stroke();
    }
  }
  for(let i=size-1;i>=0;i--){
    const ring=Math.sqrt(i)*8, dir=i*2.3999;
    const bob=theme.reduced?0:Math.sin(time*7+i*.67)*2.4;
    const px=center+Math.cos(dir)*ring, py=near+Math.sin(dir)*ring*.63+bob-14;
    drone(px,py,i===0?16:5.5+(i%4)*.72,colors[i%4],i===0);
  }
  if(shield){
    const scale=theme.reduced?1:1+Math.sin(time*6)*.035;
    ctx.beginPath();ctx.ellipse(center,near-15,58*scale,35*scale,0,0,Math.PI*2);
    ctx.strokeStyle=theme.t8;ctx.lineWidth=2;ctx.stroke();
    ctx.globalAlpha=.14;ctx.fillStyle=theme.t8;ctx.fill();ctx.globalAlpha=1;
  }
  ctx.font="900 18px system-ui";ctx.textAlign="center";ctx.textBaseline="middle";
  const label=number(fleet), width=Math.max(48,ctx.measureText(label).width+24);
  rounded(ctx,center-width/2,near+31,width,27,8,theme.deep,theme.accent);
  ctx.fillStyle=theme.ink;ctx.fillText(label,center,near+45);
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
  for(let layer=0;layer<2;layer++){
    ctx.globalAlpha=layer?.83:.49;
    for(let index=0;index<14;index++){
      const px=(index*(44+layer*7)+current.tier*9)%W;
      const h=26+(index*(24+current.tier)+layer*11)%(57+current.tier*6);
      const base=horizon+32+layer*23, w=13+(index%4)*5+layer*5;
      const wall=ctx.createLinearGradient(px,0,px+w,0);
      wall.addColorStop(0,theme.deep);wall.addColorStop(.73,theme.panel);wall.addColorStop(1,theme.glow);
      rounded(ctx,px,base-h,w,h,2,wall,theme.edge);
      ctx.fillStyle=light;ctx.fillRect(px+3,base-h+4,w-6,1);
      for(let window=0;window<4&&window*8<h-9;window++)ctx.fillRect(px+4,base-h+8+window*8,window===0?w*.47:2,1.3);
    }
  }
  for(let index=10;index>=0;index--){
    const z=index*3.8+2-distance%3.8, point=projection(z), scale=point.scale;
    for(const side of [-1,1]){
      const x=W/2+side*point.width*.71, width=21*scale;
      const y=point.y+18*scale, height=(48+current.tier*4)*scale;
      const face=ctx.createLinearGradient(x-width/2,0,x+width/2,0);
      face.addColorStop(0,theme.deep);face.addColorStop(.73,theme.panel);face.addColorStop(1,theme.glow);
      ctx.globalAlpha=clamp(.22+scale,.32,.96);
      rounded(ctx,x-width/2,y-height,width,height,3*scale,face,theme.edge);
      ctx.fillStyle=light;
      ctx.fillRect(x-width*.29,y-height+6*scale,width*.58,2.3*scale);
      ctx.fillRect(x-width*.29,y-height+12*scale,width*.23,height*.38);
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
  if(crossed && !theme.reduced){
    crossed.age+=dt;
    if(crossed.age<.19)trackGate(crossed.line,Math.max(-.72,crossed.line.at-distance),false,1-crossed.age/.19);
    else crossed=null;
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
      ctx.strokeStyle = flash.color;ctx.lineWidth = 2;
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
  const screenX=(event.clientX-rect.left)*W/rect.width;
  choose(Math.round((screenX-W/2)/120.5)+1);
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
