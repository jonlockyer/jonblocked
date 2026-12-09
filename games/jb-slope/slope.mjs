import {$,appearance,clamp} from "../arcade-studio.mjs";
import {createRun,modes,step,trialEnd} from "./track.mjs";
import {createScene} from "./scene.mjs";
import {readProfile,saveKey,selectSkin,skins,updateProfile} from "./profile.mjs";
import {worldAt} from "./worlds.mjs";

const theme=appearance(), field=$("course");
const race=$("race");
let profile=readProfile(), mode=profile.mode;
const gameSettings=$("gameSettings"), shop=$("shop");
$("sound").checked=profile.sound;
$("speedUnit").value=profile.unit;
const modeButtons=[...document.querySelectorAll("[data-mode]")];
const touchButtons=[...document.querySelectorAll("[data-steer]")];
const pressed=new Map();
let game=createRun(mode,2026),state="home",effects=[],drag=null,audio, pendingPurchase=false;
let last=0,carry=0,hudTick=0,noticeUntil=0,trailTick=0,lastPaint=0;
let scene;
try {scene=createScene(field,theme);} catch(error){console.warn("JB Slope graphics:",error.message);}
const distance = n=>Math.floor(n).toLocaleString()+" m";
const duration = time=>{
  const centiseconds=Math.floor(time*100);
  return Math.floor(centiseconds/6000)+":"+String(Math.floor(centiseconds/100)%60).padStart(2,"0")+"."+String(centiseconds%100).padStart(2,"0");
};
function wallet() {
  $("wallet").textContent=profile.balance.toLocaleString();
  $("shopBalance").textContent=profile.balance.toLocaleString()+(profile.balance===1?" crystal":" crystals");
}
async function persist(change) {
  const entry=await updateProfile(change);
  profile=entry.profile;
  wallet();
  hud();
  return entry.result;
}
function setState(value) {
  state=value;
  race.dataset.state=value;
}
function environment(world,animate=false) {
  race.style.setProperty("--world-sky",world.sky);
  race.style.setProperty("--world-glow",world.glow);
  race.style.setProperty("--world-light",world.lights);
  $("world").textContent=world.name;
  const label=$("worldHud");
  label.classList.remove("arrived");
  if(animate&&!theme.reduced) {
    void label.offsetWidth;
    label.classList.add("arrived");
  }
}
function clearBoost() {
  $("boostBanner").hidden=true;
  $("boostBanner").classList.remove("boost-enter");
  race.removeAttribute("data-boost");
}
function hud(){
  $("distance").textContent=distance(game.z);
  const metric=$("speedUnit").value==="kmh";
  $("speed").textContent=Math.round(game.speed*(metric?3.6:2.236936))+(metric?" KM/H":" MPH");
  $("crystals").textContent=game.orbCount;
  $("clock").textContent=duration(game.elapsed);
  $("trialProgress").querySelector("progress").value=game.z;
  if(state==="playing"&&!noticeUntil){
    const {part,s}=game.track.surface(game.z);
    const gap=part.gap;
    const text=gap&&gap.start-s>0&&gap.start-s<32?"Launch ramp ahead":"";
    if($("eventNote").textContent!==text)$("eventNote").textContent=text;
  }
}
function updateOverlay(title,caption,message,action){
  $("runTitle").textContent=title;
  $("runCaption").textContent=caption;
  $("runMessage").textContent=message;
  $("start").textContent=action;
  $("screen").hidden=false;
  $("pause").disabled=true;
  $("restart").hidden=state!=="paused";
  $("backHome").hidden=state==="home"||state==="unavailable";
  $("openShop").hidden=state==="paused";
  $("routeTeaser").hidden=state!=="home";
  $("modePicker").hidden=state==="paused"||state==="unavailable";
  $("modeDescription").hidden=state==="paused"||state==="unavailable";
  $("record").hidden=state==="paused"||state==="unavailable";
  $("start").disabled=state==="unavailable";
  touchButtons.forEach(button=>button.disabled=true);
}
function modeInfo(){
  for(const button of modeButtons) button.setAttribute("aria-pressed",String(button.dataset.mode===mode));
  $("modeDescription").textContent=modes[mode];
  const record=profile.best[mode];
  const headline=mode==="trial"?
    record.time?"Best time · "+duration(record.time):"Course length · "+distance(trialEnd):
    record.distance?"Best distance · "+distance(record.distance):"";
  $("record").textContent=headline+(record.crystals?" · Best crystals "+record.crystals:"");
  $("trialProgress").hidden=mode!=="trial";
}
function clearSteer(){
  pressed.clear();drag=null;
  for (const button of touchButtons) button.setAttribute("aria-pressed","false");
}
function home(){
  clearSteer();effects=[];noticeUntil=0;
  clearBoost();$("eventNote").textContent="";
  game=createRun(mode,2026);
  setState("home");
  environment(worldAt(0));
  updateOverlay("JB Slope","Downhill arcade","Roll through sky bridges, moving barriers, and five changing worlds.","Start run");
  modeInfo();hud();$("start").focus({preventScroll:true});
}
function begin(){
  if(!scene)return;
  clearSteer();effects=[];hudTick=noticeUntil=trailTick=carry=0;
  const seed=crypto.getRandomValues(new Uint32Array(1))[0];
  game=createRun(mode,seed);setState("playing");
  clearBoost();environment(worldAt(0));
  $("eventNote").textContent="";
  $("screen").hidden=true;$("pause").disabled=false;
  touchButtons.forEach(button=>button.disabled=false);
  modeInfo();hud();field.focus({preventScroll:true});
  $("announce").textContent="Run started.";
  if($("sound").checked) enableSound();
}
function pause(){
  if(state!=="playing")return;
  setState("paused");clearSteer();
  updateOverlay("Paused","JB Slope",distance(game.z)+" covered","Resume");
  $("start").focus({preventScroll:true});
}
function resume(){
  carry=0;setState("playing");$("screen").hidden=true;$("pause").disabled=false;
  touchButtons.forEach(button=>button.disabled=false);
  field.focus({preventScroll:true});
}
function finish(){
  const record=profile.best[game.mode];
  const finished=game.result==="finish";
  const newRecord=game.mode==="trial"?finished&&(!record.time||game.elapsed<record.time):game.z>=1&&game.z>record.distance;
  const completed=game;
  persist(data=>{
    const score=data.best[completed.mode];
    score.distance=Math.max(score.distance,Math.floor(completed.z));
    score.crystals=Math.max(score.crystals,completed.orbCount);
    if(finished&&(!score.time||completed.elapsed<score.time))score.time=completed.elapsed;
  }).then(modeInfo);
  clearSteer();hud();clearBoost();
  setState("finished");
  const title=finished?"Trial complete":game.result==="crash"?"Run ended":"Off the track";
  const message=(finished?duration(game.elapsed):distance(game.z))+" · "+game.orbCount+(game.orbCount===1?" crystal":" crystals");
  updateOverlay(title,newRecord?"New personal best":"JB Slope",message,"Run again");
  $("announce").textContent=title+". "+message;
  $("eventNote").textContent="";
  $("start").focus({preventScroll:true});
  tone(finished?620:112,.28,finished?"sine":"triangle");
}
function enableSound(){
  try {
    audio??=new (window.AudioContext||window.webkitAudioContext)();
    audio.resume().catch(()=>{});
  } catch {}
}
function tone(freq,length,type="sine"){
  if(!$("sound").checked||audio?.state!=="running")return;
  const osc=audio.createOscillator(),vol=audio.createGain(),now=audio.currentTime;
  osc.type=type;osc.frequency.setValueAtTime(freq,now);
  osc.frequency.exponentialRampToValueAtTime(freq*1.22,now+length);
  vol.gain.setValueAtTime(.075,now);vol.gain.exponentialRampToValueAtTime(.001,now+length);
  osc.connect(vol);vol.connect(audio.destination);osc.start();osc.stop(now+length);
}
function burst(color, count){
  if(theme.reduced)return;
  for(let i=0;i<count;i++){
    const max=.22+Math.random()*.40;
    effects.push({x:game.x,y:game.y,z:game.z,vx:(Math.random()-.5)*7,vy:Math.random()*4,
      vz:-2-Math.random()*8,life:max,max,color,size:.045+Math.random()*.08});
  }
}
function events(){
  let earned=0;
  for(const event of game.events){
    if(event.type==="orb"){earned++;burst("gold",8);tone(620+game.orbCount%5*75,.13);}
    if(event.type==="land"){burst("edge",12);tone(185,.14,"triangle");}
    if(event.type==="jump"){burst("gold",15);tone(290,.2,"triangle");}
    if(event.type==="boost"){
      burst("ocean",32);tone(360,.27,"triangle");
      $("eventNote").textContent="";
      $("boostBanner").hidden=false;
      $("boostBanner").classList.remove("boost-enter");
      void $("boostBanner").offsetWidth;
      if(!theme.reduced)$("boostBanner").classList.add("boost-enter");
      race.toggleAttribute("data-boost",!theme.reduced);
      noticeUntil=game.elapsed+.86;
    }
    if(event.type==="world"){
      environment(event.world,true);
      $("announce").textContent="Entering "+event.world.name+".";
      burst("edge",18);
    }
  }
  if(earned)persist(data=>{data.balance=Math.min(Number.MAX_SAFE_INTEGER,data.balance+earned);});
  game.events.length=0;
  if(noticeUntil&&game.elapsed>=noticeUntil){
    $("boostBanner").hidden=true;
    noticeUntil=0;
  }
  if(game.boostTime<=0)race.removeAttribute("data-boost");
}
function steering(){
  if(drag)return drag.amount;
  return clamp([...pressed.values()].reduce((sum,n)=>sum+n,0),-1,1);
}
function frame(now){
  const dt=Math.min(.064,(now-(last||now))/1000);
  last=now;
  if(state==="playing"){
    carry+=dt;
    while(carry>=1/120 && !game.result){
      step(game,1/120,steering());
      carry-=1/120;
    }
    events();
    if(game.result)finish();
    hudTick+=dt;trailTick+=dt;
    if(hudTick>.08){hud();hudTick=0;}
    if(trailTick>.053 && game.speed>12){burst(game.boostTime?"ocean":"edge",game.boostTime?3:1);trailTick=0;}
  }
  if(state!=="paused"){
    for(const p of effects){p.x+=p.vx*dt;p.y+=p.vy*dt;p.z+=p.vz*dt;p.vy-=7*dt;p.life-=dt;}
    effects=effects.filter(p=>p.life>0);
  }
  if (scene&&(state==="playing"||now-lastPaint>=90)){
    document.documentElement.dataset.slopeMotion=theme.reduced?"reduced":"full";
    scene.draw(game,dt,effects,profile.equipped);
    lastPaint=now;
  }
  requestAnimationFrame(frame);
}
function direction(code){return ["ArrowLeft","KeyA"].includes(code)?-1:["ArrowRight","KeyD"].includes(code)?1:0;}
document.addEventListener("keydown",event=>{
  if(gameSettings.open||shop.open||event.altKey||event.ctrlKey||event.metaKey)return;
  const amount=direction(event.code);
  if(amount&&state==="playing"){event.preventDefault();pressed.set(event.code,amount);}
  if(event.repeat)return;
  if(event.code==="KeyP"||event.code==="Escape"){
    if(state==="playing"){event.preventDefault();pause();}
    else if(state==="paused"){event.preventDefault();resume();}
  }
});
document.addEventListener("keyup",event=>pressed.delete(event.code));
for(const button of touchButtons){
  button.addEventListener("pointerdown",event=>{
    if(state!=="playing"||event.button!==0)return;
    event.preventDefault();button.setPointerCapture(event.pointerId);
    pressed.set(event.pointerId,Number(button.dataset.steer));button.setAttribute("aria-pressed","true");
  });
  for(const end of ["pointerup","pointercancel","lostpointercapture"])button.addEventListener(end,event=>{
    pressed.delete(event.pointerId);button.setAttribute("aria-pressed","false");
  });
}
field.addEventListener("pointerdown",event=>{
  if(state!=="playing"||event.button!==0||drag)return;
  field.setPointerCapture(event.pointerId);
  drag={id:event.pointerId,x:event.clientX,amount:0};
});
field.addEventListener("pointermove",event=>{
  if(drag?.id===event.pointerId)drag.amount=clamp((event.clientX-drag.x)/45,-1,1);
});
for(const end of ["pointerup","pointercancel","lostpointercapture"])field.addEventListener(end,event=>{
  if(drag?.id===event.pointerId)drag=null;
});
window.addEventListener("blur",clearSteer);
document.addEventListener("visibilitychange",()=>{if(document.hidden)pause();});
function renderShop(focusId) {
  wallet();
  const cards=Object.entries(skins).map(([id,skin])=>{
    const card=document.createElement("article");
    card.className="skin-card";
    card.toggleAttribute("data-equipped",profile.equipped===id);
    const swatch=document.createElement("div");
    swatch.className="skin-swatch";
    swatch.setAttribute("aria-hidden","true");
    swatch.style.setProperty("--skin-base",skin.base);
    swatch.style.setProperty("--skin-pattern",skin.pattern);
    const title=document.createElement("h3");
    title.textContent=skin.name;
    const description=document.createElement("p");
    description.textContent=skin.description;
    const button=document.createElement("button");
    button.type="button";
    button.dataset.skin=id;
    const owned=profile.owned.includes(id);
    const equipped=profile.equipped===id;
    button.textContent=equipped?"Equipped":owned?"Equip":"Unlock · "+skin.price+" ◆";
    button.setAttribute("aria-label",equipped?skin.name+" equipped":owned?"Equip "+skin.name:"Unlock "+skin.name+" for "+skin.price+" crystals");
    button.disabled=equipped;
    button.onclick=async()=>{
      if(pendingPurchase)return;
      pendingPurchase=true;
      try{
        const message=await persist(data=>selectSkin(data,id));
        $("shopStatus").textContent=message;
        renderShop(id);
      }finally{pendingPurchase=false;}
    };
    card.append(swatch,title,description,button);
    return card;
  });
  $("skins").replaceChildren(...cards);
  if(focusId){
    const button=$("skins").querySelector('[data-skin="'+CSS.escape(focusId)+'"]');
    (button?.disabled?$("closeShop"):button)?.focus({preventScroll:true});
  }
}
for(const button of modeButtons)button.onclick=()=>{
  mode=button.dataset.mode;
  const selected=mode;
  persist(data=>{data.mode=selected;});
  modeInfo();
};
$("pause").onclick=pause;
$("start").onclick=()=>state==="paused"?resume():begin();
$("restart").onclick=begin;
$("backHome").onclick=home;
$("openGameSettings").onclick=()=>gameSettings.showModal();
$("closeGameSettings").onclick=()=>gameSettings.close();
$("openShop").onclick=()=>{
  profile=readProfile();
  $("shopStatus").textContent="";
  renderShop();
  shop.showModal();
};
$("closeShop").onclick=()=>shop.close();
$("speedUnit").onchange=()=>{
  const unit=$("speedUnit").value;
  hud();persist(data=>{data.unit=unit;});
};
$("sound").onchange=()=>{
  const sound=$("sound").checked;
  persist(data=>{data.sound=sound;});
  if(sound)enableSound();
};
window.addEventListener("storage",event=>{
  if(event.key!==saveKey&&event.key!==null)return;
  profile=readProfile();wallet();
  if(shop.open&&!pendingPurchase)renderShop();
});
field.addEventListener("webglcontextlost",event=>{
  event.preventDefault();clearSteer();setState("unavailable");scene=null;
  updateOverlay("Graphics paused","JB Slope","Reload the game if the 3D view does not return.","Start run");
});
field.addEventListener("webglcontextrestored",()=>location.reload());
wallet();modeInfo();hud();touchButtons.forEach(button=>button.disabled=true);
if(scene)environment(worldAt(0));
else{
  setState("unavailable");
  updateOverlay("3D graphics unavailable","JB Slope","Open this game in a browser with WebGL enabled.","Start run");
}
requestAnimationFrame(frame);
