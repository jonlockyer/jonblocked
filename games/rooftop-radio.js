"use strict";

const gear = [
  {name:"Broadcast desk", mark:"◈", max:30, base:55, growth:1.32, note:"Each level adds 16 units of listener capacity."},
  {name:"Transmitter", mark:"↟", max:30, base:75, growth:1.34, note:"Each level adds 24 units of signal capacity."},
  {name:"Sales office", mark:"◎", max:25, base:95, growth:1.35, note:"Each level adds 9¢ in ad revenue per listener per second."},
  {name:"Automation", mark:"⌁", max:20, base:150, growth:1.4, note:"Lowers station overhead and charges your mic boost while online."}
];
const shows = [
  {name:"Vinyl Sunrise", genre:"Music", cost:0, power:1, note:"Warm records and easy first hours."},
  {name:"Street Notes", genre:"Local", cost:75, power:1.18, note:"Local stories, interviews, and neighborhood events."},
  {name:"Club Circuit", genre:"Music", cost:220, power:1.31, note:"Fast mixes for the evening crowd."},
  {name:"Under the Headphones", genre:"Talk", cost:530, power:1.53, note:"Long-form interviews and listener questions."},
  {name:"Green Line Sessions", genre:"Local", cost:1300, power:1.82, note:"Live acts from the city's smallest venues."},
  {name:"After Midnight", genre:"Talk", cost:3100, power:2.12, note:"Late-night callers and unexpected stories."},
  {name:"Open Air Festival", genre:"Music", cost:7200, power:2.52, note:"A full stage broadcast, mixed live from the rooftop."}
];
const districts = [
  {name:"Brick Row", cost:0, reach:24, signal:0, genre:"Music", note:"First signal from the apartment rooftop."},
  {name:"Market Square", cost:165, reach:43, signal:1, genre:"Local", note:"Small shops and a busy public plaza."},
  {name:"Glass Harbor", cost:560, reach:69, signal:2, genre:"Talk", note:"Ferry riders and waterfront studios."},
  {name:"Juniper Heights", cost:1550, reach:105, signal:4, genre:"Music", note:"A hillside repeater reaches the upper streets."},
  {name:"Central Loop", cost:3900, reach:160, signal:6, genre:"Local", note:"The downtown line and three busy transit stops."},
  {name:"Outer Boroughs", cost:9700, reach:235, signal:9, genre:"Talk", note:"A relay serves the towns beyond the city."}
];
const deals = [
  {name:"Corner Record Shop", cost:70, need:16, bonus:.09},
  {name:"Morning Market", cost:235, need:34, bonus:.12},
  {name:"Ferry & Co.", cost:750, need:70, bonus:.17},
  {name:"Paper Lantern Books", cost:1700, need:115, bonus:.22},
  {name:"City Arts Week", cost:4800, need:175, bonus:.3},
  {name:"Metro Sound Network", cost:11000, need:265, bonus:.42}
];
const trophies = [
  {name:"First relay", reward:45, note:"Connect Market Square.", met:s=>s.coverage.includes(1)},
  {name:"Full programming", reward:115, note:"Run three different shows in the schedule.", met:s=>new Set(s.schedule).size===3},
  {name:"Prime time", reward:275, note:"Reach 100 listeners at once.", met:s=>s.peak>=100},
  {name:"Business hour", reward:500, note:"Sign three sponsors.", met:s=>s.deals.length>=3},
  {name:"Citywide", reward:1200, note:"Connect all six districts.", met:s=>s.coverage.length===6},
  {name:"Broadcast landmark", reward:2000, note:"Reach 300 listeners at once.", met:s=>s.peak>=300}
];
const slots = ["Morning","Drive time","Late night"];
const slotBonus = ["Music","Local","Talk"];
const key="jonblocked.rooftop-radio.v1";
const maxValue=1e15;
const episode=42;
const callers=["Nora from the corner record shop","Jules on the green line","Remy out by the ferry","Casey at the night market"];
const get=id=>document.getElementById(id);
const format=new Intl.NumberFormat("en",{notation:"compact",maximumFractionDigits:1});
const cash=n=>"$"+format.format(n);
const moneyRate=n=>"$"+n.toFixed(2)+"/s";
const limit=(n,max)=>Math.max(0,Math.min(max,n));
const integer=(n,max)=>Number.isInteger(n)&&n>=0&&n<=max;
const arrayIds=(values,limit,fallback=[])=>Array.isArray(values)?[...new Set(values.filter(n=>integer(n,limit-1)))]:fallback;
function fresh(now){
 return {version:1,cash:55,total:0,level:[0,0,0,0],shows:[0],schedule:[0,0,0],coverage:[0],deals:[],claimed:[],peak:0,taps:0,hype:0,boostUntil:0,stars:0,restarts:0,airtime:0,requestAt:now+25000,calls:0,savedAt:now};
}
function restore(raw,now){
 if(!raw||raw.version!==1||!Array.isArray(raw.level)||raw.level.length!==gear.length||!raw.level.every((n,i)=>integer(n,gear[i].max))||!Number.isFinite(raw.cash)||raw.cash<0)throw Error("Invalid save");
 const out={...fresh(now),level:raw.level.slice()};
 for(const name of ["cash","total","peak","taps","hype","boostUntil","stars","restarts","airtime","savedAt","requestAt","calls"]){
  if(Number.isFinite(raw[name]))out[name]=limit(raw[name],maxValue);
 }
 out.hype=limit(out.hype,20);
 for(const name of ["peak","taps","stars","restarts","calls"])out[name]=Math.floor(out[name]);
 out.shows=[...new Set([0,...arrayIds(raw.shows,shows.length)])];
 const connected=arrayIds(raw.coverage,districts.length);
 for(let i=1;i<districts.length&&connected.includes(i);i++)out.coverage.push(i);
 out.deals=arrayIds(raw.deals,deals.length);
 out.claimed=arrayIds(raw.claimed,trophies.length);
 out.schedule=slots.map((_,i)=>out.shows.includes(raw.schedule?.[i])?raw.schedule[i]:0);
 if(out.savedAt>now)out.savedAt=now;
 out.boostUntil=Math.min(out.boostUntil,now+20000);
 out.requestAt=Math.min(out.requestAt,now+36000);
 return out;
}
function slotAt(airtime){return Math.floor(airtime/episode)%slots.length}
function figures(s,slot=slotAt(s.airtime)){
 const show=shows[s.schedule[slot]];
 const demand=s.coverage.reduce((sum,id)=>{
  const d=districts[id];
  return sum+d.reach*(d.genre===show.genre?1.34:.96);
 },0)*show.power*(show.genre===slotBonus[slot]?1.12:1);
 const desk=15+s.level[0]*16,signal=18+s.level[1]*24;
 const listeners=Math.max(1,Math.floor(Math.min(demand,desk,signal)));
 const ads=.21+s.level[2]*.09+s.deals.reduce((sum,id)=>sum+deals[id].bonus,0);
 const staffing=(.32+s.coverage.length*.14+s.level[0]*.03)/(1+s.level[3]*.18);
 const reputation=1+.15*s.stars;
 const rate=Math.max(.1,listeners*ads*reputation-staffing);
 return {listeners,rate,desk,signal,demand,staffing,show};
}
function credit(s,amount){
 s.cash=Math.min(maxValue,s.cash+amount);
 s.total=Math.min(maxValue,s.total+amount);
}
function settle(s,now,offline=false){
 const elapsed=Math.max(0,(now-s.savedAt)/1000);
 const seconds=elapsed;
 if(!seconds)return 0;
 let remaining=seconds, earned=0, clock=s.savedAt;
 const period=episode*slots.length;
 // Whole cycles earn each scheduled show's rate for exactly one slot.
 {
  const boostSeconds=offline?0:Math.min(seconds,Math.max(0,(s.boostUntil-clock)/1000));
  const cycles=Math.floor((remaining-boostSeconds)/period);
  if(cycles){
   for(let i=0;i<slots.length;i++){
    const f=figures(s,i);
    earned+=f.rate*episode*cycles;
    s.peak=Math.max(s.peak,f.listeners);
   }
   const used=cycles*period;
   s.airtime=(s.airtime+used)%period;
   remaining-=used;
   // Remaining time begins at the original slot, including any active boost.
  }
 }
 while(remaining>1e-7){
  const chunk=Math.min(remaining,episode-s.airtime%episode);
  const f=figures(s);
  const boost=offline?0:Math.min(chunk,Math.max(0,(s.boostUntil-clock)/1000));
  earned+=f.rate*(chunk+boost);
  s.peak=Math.max(s.peak,f.listeners);
  s.airtime=(s.airtime+chunk)%period;
  remaining-=chunk;
  clock+=chunk*1000;
 }
 if(!offline&&s.boostUntil<=now){
  const chargeTime=Math.min(seconds,Math.max(0,(now-s.boostUntil)/1000));
  s.hype=Math.min(20,s.hype+chargeTime*s.level[3]*.028);
 }
 if(offline)s.boostUntil=0;
 s.savedAt=now;
 credit(s,earned);
 return earned;
}
const now=Date.now();
let state=fresh(now), badSave=false;
try{
 const found=localStorage.getItem(key);
 if(found)state=restore(JSON.parse(found),now);
}catch{badSave=true}
let tab="studio", quantity=1, readyForImport=false;
let audio, sound=false, saveAvailable=true;
let preserveBadSave=badSave, mounted=false;
const reduce=matchMedia("(prefers-reduced-motion: reduce)");
const offline=settle(state,now,true);
function notice(message){get("notice").textContent=message}
if(offline>=1)notice("Your station earned "+cash(offline)+" while you were away.");
else if(badSave)notice("The saved station couldn’t be read. You can import a backup in Saves.");
if(window.top===window.self)get("siteHome").hidden=false;
function save(){
 if(preserveBadSave)return false;
 try{localStorage.setItem(key,JSON.stringify(state));saveAvailable=true}
 catch{saveAvailable=false}
 return saveAvailable;
}
function unlockBackup(){preserveBadSave=false}
if(!badSave)save();
function beep(freq=420){
 if(!sound||audio?.state!=="running")return;
 const osc=audio.createOscillator(), gain=audio.createGain(), time=audio.currentTime;
 osc.type="triangle";
 osc.frequency.setValueAtTime(freq,time);
 osc.frequency.exponentialRampToValueAtTime(freq*1.25,time+.09);
 gain.gain.setValueAtTime(.04,time);
 gain.gain.exponentialRampToValueAtTime(.001,time+.15);
 osc.connect(gain).connect(audio.destination);osc.start(time);osc.stop(time+.16);
}
function upgradeQuote(index){
 const item=gear[index], level=state.level[index];
 const count=Math.min(quantity,item.max-level);
 let cost=0;
 for(let i=0;i<count;i++)cost+=Math.round(item.base*item.growth**(level+i));
 return {count,cost};
}
function canDistrict(index){
 const district=districts[index];
 return state.coverage.includes(index-1)&&state.level[1]>=district.signal;
}
function listenersPeak(){
 return Math.max(state.peak,figures(state).listeners);
}
function studioSite(){
 if(state.coverage.length>=6)return "Citywide broadcast tower";
 if(state.coverage.length>=4)return "Harbor broadcast floor";
 if(state.coverage.length>=2)return "Market Square studio";
 return "Brick Row • rooftop booth";
}
function prestigeReward(){return state.coverage.length>=6?Math.floor(Math.sqrt(state.total/24000)):0}
function tile(title,mark,note,status,control){
 return '<article class="tile"><div class="line"><div><div class="tile-title"><span class="mark" aria-hidden="true">'+mark+'</span><h3>'+title+'</h3></div><small>'+note+'</small><p class="effect">'+status+'</p></div>'+control+'</div></article>';
}
function button(action,id){
 return '<button type="button" class="buy" data-action="'+action+'" data-id="'+id+'"></button>';
}
function panel(){
 let copy, title, body="", before="";
 const f=figures(state);
 if(tab==="studio"){
  title="Build your station";
  copy="Upgrade the desk to lift your listener cap and open the request line. Improve the transmitter, sales office and automation as you grow.";
  before='<div class="line"><span id="bottleneck" class="status"></span><div class="actions" aria-label="Upgrade quantity"><button data-qty="1" aria-pressed="'+(quantity===1)+'">×1</button><button data-qty="5" aria-pressed="'+(quantity===5)+'">×5</button><button data-qty="10" aria-pressed="'+(quantity===10)+'">×10</button></div></div>';
  body=gear.map((g,i)=>tile(g.name,g.mark,g.note,"Level "+state.level[i]+" / "+g.max,button("gear",i))).join("");
 }else if(tab==="shows"){
  title="Program the station";
  copy="Each slot runs for 42 seconds. Match a show's genre to a district's taste or the slot's audience for extra demand.";
  before='<div class="slots">'+slots.map((slot,i)=>'<label><span>'+slot+'<br><small>'+slotBonus[i]+' bonus</small></span><select aria-label="'+slot+' show" data-slot="'+i+'">'+state.shows.map(id=>'<option value="'+id+'" '+(state.schedule[i]===id?"selected":"")+'>'+shows[id].name+'</option>').join("")+'</select></label>').join("")+'</div>';
  body=shows.map((g,i)=>tile(g.name,"♫",g.note,g.genre+" · "+g.power.toFixed(2)+"× audience demand",button("show",i))).join("");
 }else if(tab==="map"){
  title="Connect the city";
  copy="Build relays in order. Each district expands your audience and favors a different genre.";
  body=districts.map((g,i)=>tile(g.name,"⌖",g.note,g.genre+" · "+g.reach+" base demand"+(g.signal?" · transmitter L"+g.signal:""),button("district",i))).join("");
 }else{
  title="Deals & milestones";
  copy="Unlock long-term sponsors by growing your peak audience. Claim milestones and eventually launch a new network.";
  body=deals.map((g,i)=>tile(g.name,"◇","Requires "+g.need+" peak listeners.","+"+cash(g.bonus)+" per listener/s",button("deal",i))).join("");
  body+='<h3>Station milestones</h3>'+trophies.map((g,i)=>tile(g.name,"✦",g.note,cash(g.reward)+" reward",button("reward",i))).join("");
  body+=tile("New network","↻","Resets cash, gear, shows, relays and deals when you have all six districts and $24K in career earnings. Each signal star adds a permanent 15% income bonus.",state.stars+" signal stars · "+state.restarts+" launches",button("restart",0));
 }
 get("panel").innerHTML='<h2>'+title+'</h2><p class="panel-copy">'+copy+'</p>'+before+'<div class="cards">'+body+'</div>';
 mounted=true;
 sync(f);
}
function changeTab(next){
 tab=next;
 for(const item of document.querySelectorAll("[data-tab]"))item.setAttribute("aria-pressed",String(item.dataset.tab===tab));
 panel();
 const region=get("panel");
 region.classList.remove("tab-enter");
 requestAnimationFrame(()=>region.classList.add("tab-enter"));
}
function selectOffer(action,id){
 if(action==="gear"){
  const {count,cost}=upgradeQuote(id);
  return {label:count?cash(cost):"Maxed",disabled:!count||state.cash<cost,cost};
 }
 if(action==="show"||action==="district"||action==="deal"){
  const row=(action==="show"?shows:action==="district"?districts:deals)[id];
  const owned=(action==="show"?state.shows:action==="district"?state.coverage:state.deals).includes(id);
  const locked=action==="district"&&!canDistrict(id)||action==="deal"&&listenersPeak()<row.need;
  return {label:owned?(action==="district"?"On air":action==="deal"?"Signed":"Owned"):locked?"Locked":cash(row.cost),disabled:owned||locked||state.cash<row.cost,cost:row.cost};
 }
 if(action==="reward"){
  const claimed=state.claimed.includes(id);
  return {label:claimed?"Claimed":"Claim",disabled:claimed||!trophies[id].met(state)};
 }
 const reward=prestigeReward();
 return {label:reward?"Start · +"+reward:"Locked",disabled:!reward};
}
function sync(f=figures(state)){
 const boosted=state.boostUntil>Date.now();
 const requestSeconds=Math.max(0,Math.ceil((state.requestAt-Date.now())/1000));
 get("cash").textContent=cash(state.cash);
 get("listeners").textContent=format.format(f.listeners);
 get("income").textContent=moneyRate(f.rate*(boosted?2:1));
 get("nowPlaying").textContent=f.show.name;
 get("daypart").textContent=slots[slotAt(state.airtime)]+" · "+Math.ceil(episode-state.airtime%episode)+"s";
 get("sceneLocation").textContent=studioSite();
 get("frequency").textContent=(88.3+(state.restarts%18)*.4).toFixed(1)+" FM";
 get("hype").value=state.hype;
 get("requestRow").hidden=state.level[0]===0;
 get("request").disabled=requestSeconds>0;
 get("requestCopy").textContent=requestSeconds?"The next call will wait for you.":callers[state.calls%callers.length]+" · "+cash(requestValue(f))+" when aired. Take it anytime.";
 get("boost").disabled=state.hype<20||boosted;
 get("boostStatus").textContent=boosted?"2× on-air income · "+Math.ceil((state.boostUntil-Date.now())/1000)+"s":state.hype>=20?"Live boost ready. Use it whenever you like.":Math.floor(state.hype)+" / 20 hype · Earn "+cash(tapValue(f))+" per check";
 const bottleneck=get("bottleneck");
 if(bottleneck)bottleneck.textContent=f.desk<=Math.min(f.signal,f.demand)?"Limited by desk capacity":f.signal<=f.demand?"Limited by transmitter":"Limited by audience demand";
 if(!mounted)return;
 for(const element of document.querySelectorAll("[data-action]")){
  const result=selectOffer(element.dataset.action,Number(element.dataset.id));
  if(element.textContent!==result.label)element.textContent=result.label;
  element.disabled=result.disabled;
 }
}
function requestValue(f){return Math.max(12,Math.ceil(f.rate*7))}
function tapValue(f){return 1+state.level[0]*.25+f.listeners*.022}
function act(action,id){
 settle(state,Date.now());
 const offer=selectOffer(action,id);
 if(offer.disabled){sync();return}
 if(action==="restart"){
  const gain=prestigeReward();
  if(!window.confirm("Start a new station and keep "+gain+" additional signal star"+(gain===1?"":"s")+"?"))return;
  const {stars,restarts}=state;
  state={...fresh(Date.now()),stars:stars+gain,restarts:restarts+1,cash:80};
  notice("A new station is on air with "+state.stars+" signal stars.");
 }else if(action==="reward"){
  state.claimed.push(id);
  credit(state,trophies[id].reward);
  notice("Milestone claimed · "+trophies[id].name);
 }else{
  state.cash-=offer.cost;
  if(action==="gear"){state.level[id]+=upgradeQuote(id).count;notice(gear[id].name+" upgraded.")}
  if(action==="show"){state.shows.push(id);notice(shows[id].name+" is ready to schedule.")}
  if(action==="district"){state.coverage.push(id);notice(districts[id].name+" is receiving the broadcast.")}
  if(action==="deal"){state.deals.push(id);notice("Sponsor signed · "+deals[id].name);}
 }
 unlockBackup();
 beep(370);
 save();panel();
 get("panel").querySelector('[data-action="'+action+'"][data-id="'+id+'"]:not(:disabled)')?.focus({preventScroll:true});
}
for(const item of document.querySelectorAll("[data-tab]"))item.onclick=()=>changeTab(item.dataset.tab);
get("panel").onclick=event=>{
 const b=event.target.closest("button");
 if(!b)return;
 if(b.dataset.qty){
  quantity=Number(b.dataset.qty);
  panel();
  get("panel").querySelector('[data-qty="'+quantity+'"]').focus({preventScroll:true});
 }else if(b.dataset.action)act(b.dataset.action,Number(b.dataset.id));
};
get("panel").onchange=event=>{
 const select=event.target;
 if(!select.matches("[data-slot]"))return;
 settle(state,Date.now());
 const id=Number(select.value);
 if(!state.shows.includes(id))return;
 state.schedule[Number(select.dataset.slot)]=id;
 unlockBackup();
 notice("Schedule updated.");beep(480);save();sync();
};
get("tap").onclick=()=>{
 const time=Date.now();settle(state,time);
 const value=tapValue(figures(state));
 credit(state,value);state.taps++;
 if(state.boostUntil<=time)state.hype=Math.min(20,state.hype+1);
 unlockBackup();beep(510);sync();
 if(!reduce.matches)get("boostStatus").animate([{opacity:.5},{opacity:1}],{duration:200});
};
get("boost").onclick=()=>{
 const time=Date.now();settle(state,time);
 if(state.hype<20||state.boostUntil>time)return;
 state.hype=0;state.boostUntil=time+20000;
 notice("Live special · Double on-air income for 20 seconds.");
 unlockBackup();beep(660);save();sync();
};
get("request").onclick=()=>{
 const time=Date.now();
 if(state.level[0]===0||state.requestAt>time)return;
 settle(state,time);
 const payout=requestValue(figures(state));
 credit(state,payout);state.calls++;state.requestAt=time+36000;
 if(state.boostUntil<=time)state.hype=Math.min(20,state.hype+3);
 unlockBackup();notice("Request aired · "+cash(payout)+" and live boost charge.");beep(575);save();sync();
};
get("audio").onclick=async()=>{
 if(!sound){
  try{audio??=new AudioContext();await audio.resume()}
  catch{notice("Sound is unavailable in this browser.");return}
 }
 sound=!sound;
 get("audio").textContent=sound?"Sound on":"Sound off";
 get("audio").setAttribute("aria-pressed",String(sound));
 beep();
};
get("openSave").onclick=()=>{
 readyForImport=false;
 get("saveStatus").textContent=saveAvailable?"Progress saves in this browser.":"Browser storage is unavailable. Export a backup code.";
 get("saves").showModal();
};
get("closeSave").onclick=()=>get("saves").close();
get("saveAndExit").onclick=()=>{
 settle(state,Date.now());
 if(save())returnToGames();
 else{
  readyForImport=false;
  get("saveStatus").textContent="Couldn’t save. Export a backup code before you leave.";
  get("saves").showModal();
 }
};
get("saveNow").onclick=()=>{
 settle(state,Date.now());unlockBackup();
 get("saveStatus").textContent=save()?"Saved.":"Couldn’t save in this browser. Export a backup code.";
};
get("export").onclick=()=>{
 settle(state,Date.now());
 const field=get("backup");
 field.value=JSON.stringify(state);
 field.focus();field.select();
 get("saveStatus").textContent="Copy the selected code to keep a backup.";
};
get("backup").oninput=()=>{readyForImport=false};
get("import").onclick=()=>{
 let next;const time=Date.now();
 try{
  const code=get("backup").value.trim();
  if(code.length>16000)throw Error("Code is too long");
  next=restore(JSON.parse(code),time);
 }catch{get("saveStatus").textContent="That save code is invalid.";return}
 if(!readyForImport){
  get("saveStatus").textContent="Press Import code again to replace the current station.";
  readyForImport=true;return;
 }
 readyForImport=false;state=next;settle(state,time,true);unlockBackup();
 get("saveStatus").textContent=save()?"Station imported.":"Imported for this visit. Browser storage is unavailable.";
 panel();
};
document.addEventListener("visibilitychange",()=>{
 settle(state,Date.now(),document.hidden===false&&Date.now()-state.savedAt>30000);
 if(document.hidden)save();else sync();
});
window.addEventListener("pagehide",()=>{settle(state,Date.now());save()});
setInterval(()=>{if(!document.hidden){settle(state,Date.now());sync()}},250);
setInterval(()=>{if(!document.hidden)save()},5000);
panel();
const draw=window.createRooftopScene(get("studioCanvas"));
let lastPaint=-Infinity;
function paintFrame(time){
 if(!document.hidden&&time-lastPaint>=(reduce.matches?250:34)){
  lastPaint=time;
  draw(reduce.matches?0:time/1000,{
   tier:state.coverage.length>=6?3:state.coverage.length>=4?2:state.coverage.length>=2?1:0,
   slot:slotAt(state.airtime), live:state.boostUntil>Date.now(), gear:state.level, tab, districts:state.coverage,
   stamp:state.taps
  });
 }
 requestAnimationFrame(paintFrame);
}
requestAnimationFrame(paintFrame);
