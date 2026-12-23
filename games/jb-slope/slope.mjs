import {room} from "../rooms/room.mjs";
import {$,appearance,clamp} from "../arcade-studio.mjs";
import {setupFullscreen} from "./fullscreen.mjs";
import {createRun,duelResult,finishDistance,modes,rushSeconds,speedCap,step,trialEnd} from "./track.mjs?v=race-hud";
import {createScene} from "./scene.mjs?v=bazaar";
import {createLobby} from "./lobby.mjs?v=bazaar";
import {backgrounds,readProfile,saveKey,selectCosmetic,skins,updateProfile} from "./profile.mjs?v=bazaar";
import {sceneryFor,worldAt,worlds} from "./worlds.mjs?v=bazaar";
import {drawBackdrop} from "../arcade-backdrop.mjs?v=bazaar";
import {createShop} from "./shop.mjs";
import {drawWeather,effectFor} from "./effects.mjs";
import {formatDistance,graphicsPresets} from "./visuals.mjs";

const theme=appearance(), race=$("race");
const gameSettings=$("gameSettings"), shop=$("shop");
const views=[
  {id:"left", root:$("leftView"), field:$("course"), note:$("eventNote"), banner:$("boostBanner"), keys:"A / D"},
  {id:"right", root:$("rightView"), field:$("rivalCourse"), note:$("rivalEvent"), banner:$("rivalBoost"), keys:"← / →"},
];
const modeNames=new Map([...$("gameModes").querySelectorAll("[data-mode]")].map(button=>[
  button.dataset.mode,button.querySelector("strong").textContent,
]));
for(const [i,view] of views.entries()){
  const dashboard=$("raceDashboard").content.firstElementChild.cloneNode(true);
  view.root.append(dashboard);
  view.dashboard=dashboard;
  view.readout=Object.fromEntries([
    "mode","keys","world","speed-value","unit","distance","crystals","target","clock","boost",
  ].map(name=>[name,dashboard.querySelector(".hud-"+name)]));
  view.worldHud=dashboard.querySelector(".world-hud");
  view.peak=dashboard.querySelector(".hud-peak strong");
  view.progress=dashboard.querySelector("progress");
  view.player="Player "+(i+1);
  view.readout.keys.textContent=view.keys;
  view.buttons=[...view.root.querySelectorAll("[data-steer]")];
  view.pressed=new Map();
  view.sky=view.root.querySelector(".sky").getContext("2d");
}
const [left,right]=views;
let profile=readProfile(),mode=profile.mode,state="home",seed=2026;
let last=0,carry=0,hudTime=0,lastPaint=0,audio;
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

const speedValue=n=>Math.round(n*($("speedUnit").value==="kmh"?3.6:2.236936));
const speedUnit=()=>$("speedUnit").value==="kmh"?"KM/H":"MPH";
function write(node,value){
  const text=String(value);
  if(node.textContent!==text)node.textContent=text;
}
function updateSummary(){
  const run=left.game;
  $("summaryDistance").textContent=distance(run.z);
  $("summarySpeed").textContent=speedValue(run.peakSpeed)+" "+speedUnit();
  $("summaryTime").textContent=duration(run.elapsed);
  $("summaryCrystals").textContent=run.orbCount.toLocaleString();
}

function wallet(){
  $("wallet").textContent=profile.balance.toLocaleString();
  const skin=skins[profile.equipped];
  $("equippedName").textContent=skin.name;
  $("equippedBackdrop").textContent=backgrounds[profile.background].name;
  lobby.mode(mode,profile.background);
  $("sampleFallback").style.setProperty("--skin-base",skin.base);
  $("sampleFallback").style.setProperty("--skin-pattern",skin.pattern);
  $("shopBalance").textContent=profile.balance.toLocaleString()+(profile.balance===1?" crystal":" crystals");
}
async function persist(change,options){
  const entry=await updateProfile(change,options);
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
  view.backdrop=sceneryFor(world);
  view.previousBackdrop=animate?old:null;
  view.readout.world.textContent=world.name;
  view.nextWorld=worlds[worlds.indexOf(world)+1];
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
  view.readout.mode.textContent=run.mode==="duel"?view.player:modeNames.get(run.mode);
  view.readout.keys.hidden=run.mode!=="duel";
  view.dashboard.setAttribute("aria-label",run.mode==="duel"?view.player+" dashboard":"Run dashboard");
  view.boostSpan=0;
  view.effects=[];
  view.noticeUntil=0;
  view.trailTime=0;
  view.note.textContent="";
  view.note.classList.remove("close-call");
  view.banner.hidden=true;
  view.banner.classList.remove("boost-enter");
  view.root.removeAttribute("data-boost");
  environment(view,worldAt(0,run.mode));
}
function hud(){
  for(const view of activeViews()){
    const run=view.game, readout=view.readout;
    write(readout.distance,distance(run.z));
    write(readout["speed-value"],speedValue(run.speed));
    write(readout.unit,speedUnit());
    write(view.peak,speedValue(run.peakSpeed));
    write(readout.crystals,run.orbCount.toLocaleString());
    view.dashboard.style.setProperty("--speed-fill",clamp(run.speed/speedCap(run.mode),0,1).toFixed(4));

    const courseLength=finishDistance[run.mode], countdown=run.mode==="rush";
    const untilNext=view.nextWorld?view.nextWorld.start-run.z:0;
    const target=countdown?"Time left":courseLength?distance(Math.max(0,courseLength-run.z))+" to finish":
      untilNext>0?"Next biome · "+distance(untilNext):"Run time";
    write(readout.target,target);
    write(readout.clock,countdown?Math.max(0,rushSeconds-run.elapsed).toFixed(1)+" s":duration(run.elapsed));
    view.progress.hidden=!countdown&&!courseLength;
    if(!view.progress.hidden){
      view.progress.max=countdown?rushSeconds:courseLength;
      view.progress.value=countdown?Math.max(0,rushSeconds-run.elapsed):run.z;
      view.progress.setAttribute("aria-label",countdown?"Time remaining":"Course progress");
    }
    view.dashboard.toggleAttribute("data-low-time",countdown&&rushSeconds-run.elapsed<=10);
    readout.boost.hidden=run.boostTime<=0||Boolean(run.result);
    view.boostSpan=run.boostTime>0?Math.max(view.boostSpan,run.boostTime):0;
    if(!readout.boost.hidden){
      readout.boost.style.setProperty("--boost-left",(100*run.boostTime/view.boostSpan).toFixed(0)+"%");
      write(readout.boost.lastElementChild,run.boostTime.toFixed(1)+" s");
    }

    if(state==="playing"&&!view.noticeUntil){
      const {part,s}=run.track.surface(run.z),gap=part.gap;
      write(view.note,gap&&gap.start-s>0&&gap.start-s<32?"Launch ramp ahead":"");
    }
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
  $("pauseSettings").hidden=state!=="paused";
  $("backHome").hidden=state==="unavailable";
  $("duelResult").hidden=state!=="finished"||right.root.hidden;
  $("runSummary").hidden=!right.root.hidden||state==="unavailable";
  if(!$("runSummary").hidden)updateSummary();
  $("start").disabled=state==="unavailable";
  views.forEach(view=>view.buttons.forEach(button=>button.disabled=true));
}
function modeInfo(){
  lobby.mode(mode,profile.background);
  $("modeDescription").textContent=modes[mode];
  const record=profile.best[mode];
  const courseLength=finishDistance[mode];
  const headline=mode==="duel"?"Both players earn crystals for the shared wallet.":courseLength?
    record.time?"Best time · "+duration(record.time):"Course length · "+distance(courseLength):
    mode!=="rush"&&record.distance?"Best distance · "+distance(record.distance):"";
  const oldBest=mode==="trial"&&record.previousTime?"Previous tuning "+duration(record.previousTime):"";
  const parts=[headline,oldBest,record.crystals?"Best crystals "+record.crystals:""].filter(Boolean);
  $("record").textContent=parts.join(" · ");
  $("record").hidden=!$("record").textContent;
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
let remoteSteer=0,sentSteer=0;
const net=room("jb-slope",{
  start(sharedSeed){
    mode="duel";seed=sharedSeed;
    begin(true);$("pause").hidden=true;$("restart").hidden=true;
  },
  receive(data){
    if(state!=="playing")return;
    if(net.host){
      if(Number.isFinite(data))remoteSteer=clamp(data,-1,1);
    }else if(Array.isArray(data)&&data.length===3&&data.every(Number.isFinite)&&Number.isInteger(data[0])&&data[0]>=1&&data[0]<=9){
      advance(views,data[0],data.slice(1).map(x=>clamp(x,-1,1)));
    }
  }
});
$("roomTab").onclick=()=>{$("gameModes").close();net.open();};
function pause(){
  if(net.connected){clearSteer();return;}
  if(state!=="playing")return;
  setState("paused");clearSteer();hud();
  const text=right.root.hidden?"Resume when you’re ready.":"Both players are paused.";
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
      $(view.id+"Result").textContent=duration(view.game.elapsed)+" · "+distance(view.game.z)+" · "+speedValue(view.game.peakSpeed)+" "+speedUnit();
    }
  }else{
    const record=profile.best[run.mode],finished=run.result==="finish";
    const newRecord=finishDistance[run.mode]?finished&&(!record.time||run.elapsed<record.time):
      run.mode==="rush"?run.orbCount>record.crystals:run.z>=1&&run.z>record.distance;
    persist(data=>{
      const score=data.best[run.mode];
      score.distance=Math.max(score.distance,Math.floor(run.z));
      score.crystals=Math.max(score.crystals,run.orbCount);
      if(finished&&(!score.time||run.elapsed<score.time))score.time=run.elapsed;
    }).then(modeInfo);
    title=finished?(run.mode==="desert"?"Dune Rally complete":"Trial complete"):run.result==="time"?"Time’s up":run.result==="crash"?"Run ended":run.result==="hole"?"Fell through the track":"Off the track";
    caption=newRecord?"New personal best":"JB Slope";
    message=modeNames.get(run.mode);
  }
  clearSteer();hud();setState("finished");
  for(const view of activeViews()){
    view.note.textContent="";view.banner.hidden=true;view.root.removeAttribute("data-boost");
    if(view.game.result==="crash")burst(view,"hazard",27);
  }
  updateOverlay(title,caption,message,net.connected?"Leave room":winner?"Rematch":"Run again");
  $("announce").textContent=winner?title+". "+message:
    title+". "+distance(run.z)+", "+run.orbCount+(run.orbCount===1?" crystal.":" crystals.");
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
  const remaining=previousBackdrop?1-clamp((game.z-worldAt(game.z,game.mode).start)/53,0,1):0;
  const shift=game.x*1.05;
  const {width,height,clientWidth,clientHeight}=sky.canvas;
  const aspect=clientHeight?clientWidth/clientHeight:width/height;
  drawBackdrop(sky,width,height,theme,remaining>0?previousBackdrop:backdrop,shift,1,aspect);
  if(remaining>0)drawBackdrop(sky,width,height,theme,backdrop,shift,1-remaining,aspect);
  else view.previousBackdrop=null;
  drawWeather(sky,backdrop.id,game.elapsed,theme.reduced,1-remaining,graphicsPresets[visuals.graphics].particles);
}
function advance(visible,count,inputs){
  let winner=null;
  while(count-->0&&!left.game.result&&!winner){
    visible.forEach((view,index)=>step(view.game,1/120,inputs[index]));
    if(visible.length===2)winner=duelResult(left.game,right.game);
  }
  const earned=visible.reduce((amount,view)=>amount+events(view),0);
  if(earned&&!net.connected)persist(data=>{data.balance=Math.min(Number.MAX_SAFE_INTEGER,data.balance+earned);});
  if(winner||left.game.result)finish(winner);
}
function frame(now){
  const dt=Math.min(.064,(now-(last||now))/1000);
  last=now;
  const visible=activeViews();
  if(state==="playing"){
    const inputs=visible.map(steering);
    if(net.connected&&!net.host){
      const own=inputs[1]||inputs[0];
      if(own!==sentSteer){sentSteer=own;net.send(own);}
    }else{
      carry+=dt;
      const count=Math.floor(carry*120);
      carry-=count/120;
      if(net.connected){
        inputs[0]||=inputs[1];inputs[1]=remoteSteer;
        if(count)net.send([count,...inputs]);
      }
      if(count)advance(visible,count,inputs);
    }
    hudTime+=dt;
    if(hudTime>.08){hud();hudTime=0;}
    if(state==="playing")for(const view of visible){
      view.trailTime+=dt;
      if(view.trailTime>.053&&view.game.speed>12){
        const boost=view.game.boostTime>0, effect=effectFor(view===left?profile.equipped:"pearl");
        const from=view.effects.length;
        burst(view,"edge",boost?3:effect.count>=8?2:1);
        for(let i=from;i<view.effects.length;i++){
          const particle=view.effects[i], hex=i%2?effect.color:effect.accent;
          particle.tint=hex.slice(1).match(/../g).map(channel=>parseInt(channel,16)/255);
          particle.stretch=effect.shape==="dash"||effect.shape==="shard"?2.3:effect.shape==="ring"? .48:1;
          particle.vy*=effect.shape==="ember"?1.5:.65;
        }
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
    if(state==="home"){
      const density=graphicsPresets[visuals.graphics].particles;
      if(shop.open)store.draw(now,density);
      else lobby.draw(now,profile.equipped,density);
    }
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
const fullscreenKey=setupFullscreen($("slopeFullscreen"),clearSteer);
document.addEventListener("keydown",event=>{
  if(gameSettings.open||shop.open||$("gameModes").open||event.altKey||event.ctrlKey||event.metaKey)return;
  if(fullscreenKey(event))return;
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
    if(url){
      if(thumbnails.size>=72)thumbnails.delete(thumbnails.keys().next().value);
      thumbnails.set(key,url);
    }
    return url;
  }catch{
    return null;
  }
}
const store=createShop(theme,previewSkin,()=>profile,(category,id)=>persist(data=>selectCosmetic(data,category,id),{requireSave:true}));
$("playRun").onclick=()=>begin();
$("pause").onclick=pause;
$("start").onclick=()=>{
  if(net.connected)return net.leave();
  if(state==="paused")enter();
  else begin(state==="finished"&&mode==="duel"&&!right.root.hidden);
};
$("restart").onclick=()=>begin(!right.root.hidden);
$("backHome").onclick=()=>net.connected?net.leave():home();
$("openGameSettings").onclick=()=>gameSettings.showModal();
$("closeGameSettings").onclick=()=>gameSettings.close();
$("openShop").onclick=()=>{
  profile=readProfile();wallet();store.open();
};
$("pauseSettings").onclick=()=>gameSettings.showModal();
function refreshDisplay(){
  hud();modeInfo();
  if(!$("runSummary").hidden&&state!=="home")updateSummary();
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
  if(shop.open)store.update();
});
reset(left,createRun(mode,2026));
wallet();modeInfo();hud();views.forEach(view=>view.buttons.forEach(button=>button.disabled=true));
if(!left.scene){
  $("playRun").disabled=true;
  $("lobbyStatus").textContent="This browser needs WebGL to start a run.";
  $("lobbyStatus").hidden=false;
}
requestAnimationFrame(frame);
