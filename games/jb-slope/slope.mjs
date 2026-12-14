import {$,appearance,clamp} from "../arcade-studio.mjs";
import {createRun,duelResult,modes,step,trialEnd} from "./track.mjs?v=quality";
import {createScene} from "./scene.mjs?v=quality";
import {createLobby} from "./lobby.mjs";
import {readProfile,saveKey,selectSkin,skins,updateProfile} from "./profile.mjs?v=quality";
import {worldAt} from "./worlds.mjs?v=backdrop";
import {drawBackdrop} from "../arcade-backdrop.mjs";
import {formatDistance,graphicsPresets} from "./visuals.mjs";

const theme=appearance(), race=$("race");
const gameSettings=$("gameSettings"), shop=$("shop");
const views=[
  {id:"left", root:$("leftView"), field:$("course"), world:$("world"), worldHud:$("worldHud"),
    note:$("eventNote"), banner:$("boostBanner"), distance:$("distance"), speed:$("speed"), crystals:$("crystals")},
  {id:"right", root:$("rightView"), field:$("rivalCourse"), world:$("rivalWorld"), worldHud:$("rivalWorldHud"),
    note:$("rivalEvent"), banner:$("rivalBoost"), distance:$("rivalDistance"), speed:$("rivalSpeed"), crystals:$("rivalCrystals")},
];
for(const view of views){
  view.buttons=[...view.root.querySelectorAll("[data-steer]")];
  view.pressed=new Map();
  view.sky=view.root.querySelector(".sky").getContext("2d");
}
const [left,right]=views;
let profile=readProfile(),mode=profile.mode,state="home",seed=2026;
let last=0,carry=0,hudTime=0,lastPaint=0,audio,pendingPurchase=false;
const displaySettings=["distanceUnit","speedUnit","graphicsQuality","textureQuality"];
const profileFields={distanceUnit:"distanceUnit",speedUnit:"unit",graphicsQuality:"graphics",textureQuality:"textures"};
function syncSettings(){
  for(const id of displaySettings)$(id).value=profile[profileFields[id]];
  $("sound").checked=profile.sound;
}
const visuals={
  get graphics(){return $("graphicsQuality").value;},
  get textures(){return $("textureQuality").value;},
};
syncSettings();
function sceneFor(view){
  try { return createScene(view.field,theme,false,visuals); } catch (error) { console.warn("JB Slope graphics:",error.message); return null; }
}
left.scene=sceneFor(left);
const ballCanvas=$("ballShowcase");
let showcase=sceneFor({field:ballCanvas});
const lobby=createLobby(theme,(skin,seconds,tilt)=>showcase?.showcase(skin,seconds,tilt),selected=>{
  mode=selected;
  $("lobbyStatus").hidden=true;
  modeInfo();
  persist(data=>{data.mode=selected;});
});
ballCanvas.hidden=!showcase;
$("sampleFallback").hidden=Boolean(showcase);
ballCanvas.addEventListener("webglcontextlost",event=>{
  event.preventDefault();showcase=null;
  ballCanvas.hidden=true;$("sampleFallback").hidden=false;
});
ballCanvas.addEventListener("webglcontextrestored",()=>{
  showcase=sceneFor({field:ballCanvas});
  ballCanvas.hidden=!showcase;$("sampleFallback").hidden=Boolean(showcase);
});
const activeViews=()=>right.root.hidden?[left]:views;
const distance=n=>formatDistance(n,$("distanceUnit").value);
const duration=time=>{
  const n=Math.floor(time*100);
  return Math.floor(n/6000)+":"+String(Math.floor(n/100)%60).padStart(2,"0")+"."+String(n%100).padStart(2,"0");
};

function wallet(){
  $("wallet").textContent=profile.balance.toLocaleString();
  const skin=skins[profile.equipped];
  $("equippedName").textContent=skin.name;
  $("sampleFallback").style.setProperty("--skin-base",skin.base);
  $("sampleFallback").style.setProperty("--skin-pattern",skin.pattern);
  $("shopBalance").textContent=profile.balance.toLocaleString()+(profile.balance===1?" crystal":" crystals");
}
async function persist(change){
  const entry=await updateProfile(change);
  profile=entry.profile;
  wallet();hud();
  return entry.result;
}
function setState(value){
  state=value;
  race.dataset.state=value;
  $("lobby").hidden=value!=="home";
  $("raceViews").hidden=value==="home";
  $("pause").hidden=value==="home";
  if(value==="home"){
    $("screen").hidden=true;
    $("lobbyStatus").hidden=true;
  }
}
function environment(view,world,animate=false){
  view.root.style.setProperty("--world-sky",world.sky);
  view.root.style.setProperty("--world-glow",world.glow);
  view.root.style.setProperty("--world-light",world.lights);
  const old=view.backdrop;
  view.backdrop={id:world.id,style:world.scenery,tint:world.lights,atmosphere:world.glow};
  view.previousBackdrop=animate?old:null;
  view.world.textContent=world.name;
  view.root.dataset.world=world.id;
  const label=view.worldHud;
  label.classList.remove("arrived");
  if(animate&&!theme.reduced){
    void label.offsetWidth;
    label.classList.add("arrived");
  }
}
function reset(view,run){
  view.game=run;
  view.effects=[];
  view.noticeUntil=0;
  view.trailTime=0;
  view.note.textContent="";
  view.note.classList.remove("close-call");
  view.banner.hidden=true;
  view.banner.classList.remove("boost-enter");
  view.root.removeAttribute("data-boost");
  environment(view,worldAt(0));
}
function hud(){
  for(const view of activeViews()){
    const run=view.game;
    const metric=$("speedUnit").value==="kmh";
    view.distance.textContent=distance(run.z);
    view.speed.textContent=Math.round(run.speed*(metric?3.6:2.236936))+(metric?" KM/H":" MPH");
    view.crystals.textContent=run.orbCount;
    if(state==="playing"&&!view.noticeUntil){
      const {part,s}=run.track.surface(run.z),gap=part.gap;
      const text=gap&&gap.start-s>0&&gap.start-s<32?"Launch ramp ahead":"";
      if(view.note.textContent!==text)view.note.textContent=text;
    }
  }
  $("clock").textContent=duration(left.game.elapsed);
  $("trialProgress").querySelector("progress").value=left.game.z;
}
function updateOverlay(title,caption,message,action){
  $("runTitle").textContent=title;
  $("runCaption").textContent=caption;
  $("runMessage").textContent=message;
  $("start").textContent=action;
  $("screen").hidden=false;
  $("pause").disabled=true;
  $("restart").hidden=state!=="paused";
  $("pauseSettings").hidden=state!=="paused";
  $("backHome").hidden=state==="unavailable";
  $("duelResult").hidden=state!=="finished"||right.root.hidden;
  $("start").disabled=state==="unavailable";
  views.forEach(view=>view.buttons.forEach(button=>button.disabled=true));
}
function modeInfo(){
  lobby.mode(mode);
  $("modeDescription").textContent=modes[mode];
  const record=profile.best[mode];
  const headline=mode==="duel"?"Both players earn crystals for the shared wallet.":mode==="trial"?
    record.time?"Best time · "+duration(record.time):"Course length · "+distance(trialEnd):
    record.distance?"Best distance · "+distance(record.distance):"";
  const oldBest=mode==="trial"&&record.previousTime?" · Previous tuning "+duration(record.previousTime):"";
  $("record").textContent=headline+oldBest+(record?.crystals?" · Best crystals "+record.crystals:"");
  $("record").hidden=!$("record").textContent;
  $("trialProgress").hidden=mode!=="trial";
  $("trialCourseLength").textContent=distance(trialEnd);
}
function clearSteer(){
  for(const view of views){
    view.pressed.clear();
    view.drag=null;
    for(const button of view.buttons)button.setAttribute("aria-pressed","false");
  }
}
function showDuel(show){
  race.toggleAttribute("data-duel",show);
  right.root.hidden=!show;
  $("leftPilot").hidden=!show;
  left.field.setAttribute("aria-label",show?"Player 1 course. Use A and D to steer.":"3D course. Use A and D or the arrow keys to steer.");
}
function home(){
  clearSteer();showDuel(false);
  reset(left,createRun(mode,2026));
  setState("home");
  modeInfo();hud();$("playRun").focus({preventScroll:true});
}
function enter(){
  carry=0;setState("playing");$("screen").hidden=true;$("pause").disabled=false;
  for(const view of activeViews())view.buttons.forEach(button=>button.disabled=false);
  fieldFocus();
}
function fieldFocus(){left.field.focus({preventScroll:true});}
function begin(rematch=false){
  if(!left.scene)return;
  if(mode==="duel"&&!right.scene)right.scene=sceneFor(right);
  if(mode==="duel"&&!right.scene){
    home();
    $("lobbyStatus").textContent="A second 3D view couldn’t open. Choose a solo mode to play.";
    $("lobbyStatus").hidden=false;
    return;
  }
  if(!rematch)seed=crypto.getRandomValues(new Uint32Array(1))[0];
  clearSteer();
  showDuel(mode==="duel");
  for(const view of activeViews())reset(view,createRun(mode,seed));
  enter();modeInfo();hud();
  $("announce").textContent=mode==="duel"?"Duel started. Player 1 uses A and D. Player 2 uses the arrow keys.":"Run started.";
  if($("sound").checked)enableSound();
}
function pause(){
  if(state!=="playing")return;
  setState("paused");clearSteer();
  const text=right.root.hidden?distance(left.game.z)+" covered":"Both players are paused.";
  updateOverlay("Paused","JB Slope",text,"Resume");
  $("start").focus({preventScroll:true});
}
function finish(winner){
  let title,message,caption;
  const run=left.game;
  if(winner){
    title=winner==="tie"?"It’s a tie":winner==="left"?"Player 1 wins":"Player 2 wins";
    caption="2 Players";
    message=winner==="tie"?"Both runs ended together.":"Last ball rolling wins.";
    for(const view of views){
      $(view.id+"Result").textContent=duration(view.game.elapsed)+" · "+distance(view.game.z);
    }
  }else{
    const record=profile.best[run.mode],finished=run.result==="finish";
    const newRecord=run.mode==="trial"?finished&&(!record.time||run.elapsed<record.time):run.z>=1&&run.z>record.distance;
    persist(data=>{
      const score=data.best[run.mode];
      score.distance=Math.max(score.distance,Math.floor(run.z));
      score.crystals=Math.max(score.crystals,run.orbCount);
      if(finished&&(!score.time||run.elapsed<score.time))score.time=run.elapsed;
    }).then(modeInfo);
    title=finished?"Trial complete":run.result==="crash"?"Run ended":run.result==="hole"?"Fell through the track":"Off the track";
    caption=newRecord?"New personal best":"JB Slope";
    message=(finished?duration(run.elapsed):distance(run.z))+" · "+run.orbCount+(run.orbCount===1?" crystal":" crystals");
  }
  clearSteer();hud();setState("finished");
  for(const view of activeViews()){
    view.note.textContent="";view.banner.hidden=true;view.root.removeAttribute("data-boost");
    if(view.game.result==="crash")burst(view,"hazard",27);
  }
  updateOverlay(title,caption,message,winner?"Rematch":"Run again");
  $("announce").textContent=title+". "+message;
  $("start").focus({preventScroll:true});
  tone(winner||run.result==="finish"?550:112,.26,"triangle");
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
function burst(view,color,count,kind="spark"){
  if(theme.reduced)return;
  count=Math.max(1,Math.round(count*graphicsPresets[visuals.graphics].particles));
  const run=view.game;
  for(let i=0;i<count;i++){
    const max=.22+Math.random()*.40;
    const angle=i/count*Math.PI*2;
    const ring=kind==="ring";
    view.effects.push({
      x:run.x,y:run.y-(ring?.45:0),z:run.z,vx:ring?Math.cos(angle)*8:(Math.random()-.5)*7,
      vy:ring?0:Math.random()*4,vz:ring?Math.sin(angle)*8:-2-Math.random()*8,
      life:max,max,color,size:.045+Math.random()*.08,ring,
    });
  }
}
function callout(view,word){
  view.note.textContent=word;
  view.note.classList.remove("close-call");
  if(!theme.reduced){void view.note.offsetWidth;view.note.classList.add("close-call");}
  view.noticeUntil=view.game.elapsed+.64;
}
function events(view){
  const run=view.game;
  let earned=0;
  for(const event of run.events){
    if(event.type==="orb"){earned++;burst(view,"gold",8);tone(620+run.orbCount%5*75,.13);}
    if(event.type==="land"){burst(view,"edge",19,"ring");tone(185,.14,"triangle");}
    if(event.type==="jump"){burst(view,"gold",17);tone(290,.2,"triangle");}
    if(event.type==="near"){callout(view,"Close call");burst(view,"gold",10);}
    if(event.type==="boost"&&!event.strong){
      if(view.banner.hidden)callout(view,event.source);
      burst(view,"ocean",7);
    }
    if(event.type==="boost"&&event.strong){
      burst(view,"ocean",16);burst(view,"edge",8,"ring");tone(360,.20,"triangle");
      view.note.textContent="";view.banner.hidden=false;
      view.banner.querySelector("span").textContent=event.source;
      view.banner.classList.remove("boost-enter");
      void view.banner.offsetWidth;
      if(!theme.reduced)view.banner.classList.add("boost-enter");
      view.root.toggleAttribute("data-boost",!theme.reduced);
      view.noticeUntil=run.elapsed+.73;
    }
    if(event.type==="world"){
      environment(view,event.world,true);
      $("announce").textContent=(right.root.hidden?"":view.id==="left"?"Player 1: ":"Player 2: ")+"Entering "+event.world.name+".";
      burst(view,"edge",20,"ring");
    }
  }
  run.events.length=0;
  if(view.noticeUntil&&run.elapsed>=view.noticeUntil){
    view.banner.hidden=true;view.note.textContent="";view.note.classList.remove("close-call");view.noticeUntil=0;
  }
  if(run.boostTime<=0)view.root.removeAttribute("data-boost");
  return earned;
}
function steering(view){
  if(view.drag)return view.drag.amount;
  return clamp([...view.pressed.values()].reduce((sum,n)=>sum+n,0),-1,1);
}
function paintSky(view) {
  if(!view.sky)return;
  const {game,sky,backdrop,previousBackdrop}=view;
  const remaining=previousBackdrop?1-clamp((game.z-worldAt(game.z).start)/53,0,1):0;
  const shift=game.x*1.05;
  const {width,height,clientWidth,clientHeight}=sky.canvas;
  const aspect=clientHeight?clientWidth/clientHeight:width/height;
  drawBackdrop(sky,width,height,theme,remaining>0?previousBackdrop:backdrop,shift,1,aspect);
  if(remaining>0)drawBackdrop(sky,width,height,theme,backdrop,shift,1-remaining,aspect);
  else view.previousBackdrop=null;
}
function frame(now){
  const dt=Math.min(.064,(now-(last||now))/1000);
  last=now;
  const visible=activeViews();
  if(state==="playing"){
    carry+=dt;let winner=null;
    const inputs=visible.map(steering);
    while(carry>=1/120&&!left.game.result&&!winner){
      visible.forEach((view,index)=>step(view.game,1/120,inputs[index]));
      if(visible.length===2)winner=duelResult(left.game,right.game);
      carry-=1/120;
    }
    const earned=visible.reduce((amount,view)=>amount+events(view),0);
    if(earned)persist(data=>{data.balance=Math.min(Number.MAX_SAFE_INTEGER,data.balance+earned);});
    if(winner||left.game.result)finish(winner);
    hudTime+=dt;
    if(hudTime>.08){hud();hudTime=0;}
    if(state==="playing")for(const view of visible){
      view.trailTime+=dt;
      if(view.trailTime>.053&&view.game.speed>12){
        const boost=view.game.boostTime>0;
        burst(view,boost?"ocean":"edge",boost?2:1);
        view.trailTime=0;
      }
    }
  }
  if(state!=="paused")for(const view of visible){
    for(const p of view.effects){
      p.x+=p.vx*dt;p.y+=p.vy*dt;p.z+=p.vz*dt;p.life-=dt;
      if(!p.ring)p.vy-=7*dt;
    }
    view.effects=view.effects.filter(p=>p.life>0);
  }
  const paintInterval=state==="home"?(theme.reduced?150:visuals.graphics==="performance"?64:32):80;
  if(!document.hidden&&(state==="playing"||now-lastPaint>=paintInterval)){
    document.documentElement.dataset.slopeMotion=theme.reduced?"reduced":"full";
    if(state==="home")lobby.draw(now,profile.equipped);
    else for(const view of visible){
      paintSky(view);
      view.scene?.draw(view.game,dt,view.effects,view===left?profile.equipped:"pearl");
    }
    lastPaint=now;
  }
  requestAnimationFrame(frame);
}
function keyInput(code){
  if(code==="KeyA"||code==="KeyD")return [left,code==="KeyA"?-1:1];
  if(code==="ArrowLeft"||code==="ArrowRight")return [right.root.hidden?left:right,code==="ArrowLeft"?-1:1];
  return null;
}
document.addEventListener("keydown",event=>{
  if(gameSettings.open||shop.open||event.altKey||event.ctrlKey||event.metaKey)return;
  const input=keyInput(event.code);
  if(input&&state==="playing"){event.preventDefault();input[0].pressed.set(event.code,input[1]);}
  if(event.repeat)return;
  if(event.code==="KeyP"||event.code==="Escape"){
    if(state==="playing"){event.preventDefault();pause();}
    else if(state==="paused"){event.preventDefault();enter();}
  }
});
document.addEventListener("keyup",event=>views.forEach(view=>view.pressed.delete(event.code)));
for(const view of views){
  for(const button of view.buttons){
    button.addEventListener("pointerdown",event=>{
      if(state!=="playing"||event.button!==0)return;
      event.preventDefault();button.setPointerCapture(event.pointerId);
      view.pressed.set(event.pointerId,Number(button.dataset.steer));button.setAttribute("aria-pressed","true");
    });
    for(const end of ["pointerup","pointercancel","lostpointercapture"])button.addEventListener(end,event=>{
      view.pressed.delete(event.pointerId);button.setAttribute("aria-pressed","false");
    });
  }
  view.field.addEventListener("pointerdown",event=>{
    if(state!=="playing"||event.button!==0||view.drag)return;
    view.field.setPointerCapture(event.pointerId);
    view.drag={id:event.pointerId,x:event.clientX,amount:0};
  });
  view.field.addEventListener("pointermove",event=>{
    if(view.drag?.id===event.pointerId)view.drag.amount=clamp((event.clientX-view.drag.x)/45,-1,1);
  });
  for(const end of ["pointerup","pointercancel","lostpointercapture"])view.field.addEventListener(end,event=>{
    if(view.drag?.id===event.pointerId)view.drag=null;
  });
  view.field.addEventListener("webglcontextlost",event=>{
    event.preventDefault();view.scene=null;
    if(view===right&&right.root.hidden)return;
    if(state==="home"){
      $("playRun").disabled=true;
      $("lobbyStatus").textContent="WebGL is unavailable. Try reloading the game.";
      $("lobbyStatus").hidden=false;
      return;
    }
    clearSteer();setState("unavailable");
    updateOverlay("Graphics paused","JB Slope","Reload the game if the 3D view does not return.","Start run");
  });
  view.field.addEventListener("webglcontextrestored",()=>location.reload());
}
window.addEventListener("blur",clearSteer);
document.addEventListener("visibilitychange",()=>{if(document.hidden)pause();});
let thumbnailScene;
const thumbnails=new Map();
function previewSkin(id){
  const palette=id==="pearl"?theme.panel+theme.t3+theme.accent:"";
  const key=[id,palette,visuals.textures,visuals.graphics].join(":");
  if(thumbnails.has(key))return thumbnails.get(key);
  try{
    thumbnailScene??=createScene(document.createElement("canvas"),theme,true,visuals);
    const url=thumbnailScene?.thumbnail(id);
    if(url)thumbnails.set(key,url);
    return url;
  }catch{
    return null;
  }
}
function renderShop(focusId) {
  wallet();
  const cards=Object.entries(skins).map(([id,skin])=>{
    const card=document.createElement("article");
    card.className="skin-card";
    card.toggleAttribute("data-equipped",profile.equipped===id);
    const swatch=document.createElement("div");
    swatch.className="skin-swatch";
    swatch.dataset.texture=id;
    swatch.setAttribute("aria-hidden","true");
    swatch.style.setProperty("--skin-base",skin.base);
    swatch.style.setProperty("--skin-pattern",skin.pattern);
    const url=previewSkin(id);
    if(url){
      const preview=new Image();
      preview.src=url;
      preview.alt="";
      swatch.append(preview);
    }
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
$("playRun").onclick=()=>begin();
$("pause").onclick=pause;
$("start").onclick=()=>{
  if(state==="paused")enter();
  else begin(state==="finished"&&mode==="duel"&&!right.root.hidden);
};
$("restart").onclick=()=>begin(!right.root.hidden);
$("backHome").onclick=home;
$("openGameSettings").onclick=()=>gameSettings.showModal();
$("closeGameSettings").onclick=()=>gameSettings.close();
$("openShop").onclick=()=>{
  profile=readProfile();$("shopStatus").textContent="";renderShop();shop.showModal();
};
$("closeShop").onclick=()=>shop.close();
$("pauseSettings").onclick=()=>gameSettings.showModal();
function refreshDisplay(){
  hud();modeInfo();
  if(state==="paused"&&right.root.hidden)$("runMessage").textContent=distance(left.game.z)+" covered";
}
for(const id of displaySettings)$(id).onchange=()=>{
  const value=$(id).value;
  refreshDisplay();
  persist(data=>{data[profileFields[id]]=value;});
};
$("sound").onchange=()=>{
  const sound=$("sound").checked;
  persist(data=>{data.sound=sound;});
  if(sound)enableSound();
};
window.addEventListener("storage",event=>{
  if(event.key!==saveKey&&event.key!==null)return;
  profile=readProfile();syncSettings();wallet();refreshDisplay();
  if(shop.open&&!pendingPurchase)renderShop();
});
reset(left,createRun(mode,2026));
wallet();modeInfo();hud();views.forEach(view=>view.buttons.forEach(button=>button.disabled=true));
if(!left.scene){
  $("playRun").disabled=true;
  $("lobbyStatus").textContent="This browser needs WebGL to start a run.";
  $("lobbyStatus").hidden=false;
}
requestAnimationFrame(frame);
