import {radio} from "../radio/player.mjs";
import {$,studio} from "../studio/studio.mjs";
import {drillAt,drillCount,limit} from "./engine.mjs?v=club2";
import {cues,finishes} from "./art.mjs?v=club2";

export const ui=studio("jonblocked.jb-pool.v1");
const old=ui.opened,levels=["club","pro","master"];
const modes={
  ai:["8-Ball vs JonAI","bot","Play a solo match at one of three levels."],
  local:["Local 2-player","people","Take turns on this device."],
  practice:["Shot School","target","Master six drills in as few shots as possible."],
  rush:["Time Rush","time","Pocket as many balls as you can in 90 seconds."],
};
const count=n=>Math.max(0,Number(n)|0);
const choose=(values,n)=>values.includes(n)?n:values[0];
const medals=Array.from({length:drillCount},(_,i)=>count(old.medals?.[i]));
const wins=Object.fromEntries(levels.map(l=>[l,count(old.wins?.[l])]));
const next=medals.indexOf(0);
let player;
const autoTable=finishes.length;
function updateTheme(){
  const css=getComputedStyle(document.documentElement);
  finishes[autoTable]={name:"Site theme",felt:css.getPropertyValue("--felt").trim(),glow:css.getPropertyValue("--accent").trim(),hue:parseInt(css.getPropertyValue("--hue"))};
}
updateTheme();
export const profile={
  medals,wins,mode:choose(Object.keys(modes),old.mode),difficulty:choose(levels,old.difficulty),
  drill:limit(count(old.drill),0,next<0?drillCount-1:next),
  xp:count(old.xp),pots:count(old.pots),best:count(old.best),racks:count(old.racks),
  table:old.syncTable===false?choose([autoTable,0,1,2,3],old.table):autoTable,syncTable:old.syncTable!==false,
  music:old.music===true,track:old.track,genre:old.genre,volume:old.volume,cue:choose([0,1,2,3],old.cue),
  guide:choose(["full","short","off"],old.guide),quality:choose([1,2,0],old.quality),
  sound:old.sound!==false,shadows:old.shadows!==false,motion:old.motion!==false,
  camera:choose(["table","top","cue"],old.camera),
};
export const reduced=()=>ui.theme.reduced||!profile.motion;
export const save=()=>!document.documentElement.dataset.room&&ui.save(profile);
let audio;
export function sound(hz,volume=.045,time=.09,type="sine"){
  if(!profile.sound||!window.AudioContext)return;
  audio??=new AudioContext();
  if(audio.state==="suspended")audio.resume().catch(()=>{});
  const osc=audio.createOscillator(),gain=audio.createGain(),now=audio.currentTime;
  osc.type=type;osc.frequency.setValueAtTime(hz,now);osc.frequency.exponentialRampToValueAtTime(hz*.61,now+time);
  gain.gain.setValueAtTime(volume,now);gain.gain.exponentialRampToValueAtTime(.0001,now+time);
  osc.connect(gain).connect(audio.destination);osc.start();osc.stop(now+time);
}
const sheet=$("sheet"),content=$("content");
const svg=id=>'<svg><use href="#'+id+'"/></svg>';
export const title=s=>s[0].toUpperCase()+s.slice(1);
const stat=(label,value)=>'<div class="stat">'+label+'<b>'+value+'</b></div>';
export function panel(name,html="",back=null){
  $("heading").textContent=name;
  content.innerHTML=html;
  $("close").onclick=back||(()=>sheet.close());
  sheet.oncancel=e=>{e.preventDefault();$("close").click();};
  sheet.showModal();sheet.scrollTop=0;
}
export function action(label,fn,primary=false){
  const button=document.createElement("button");
  button.className=primary?"cta":"item";button.textContent=label;
  button.onclick=fn;content.append(button);return button;
}
function item(label,detail,icon,pressed,fn){
  const button=action("",fn);
  button.innerHTML=icon+"<span>"+label+(detail?"<small>"+detail+"</small>":"")+"</span>"+(pressed?svg("check"):"");
  if(pressed!==null)button.setAttribute("aria-pressed",String(pressed));
  button.disabled=!fn;return button;
}
function refresh(){
  const {mode,difficulty,drill,table,xp}=profile;
  const [name,icon]=modes[mode];
  $("modeName").textContent=name;
  $("mode").querySelector("use").setAttribute("href","#"+icon);
  $("variant").hidden=!["ai","practice"].includes(mode);
  $("variant").querySelector("use").setAttribute("href",mode==="ai"?"#bars":"#target");
  $("choice").textContent=mode==="ai"?title(difficulty)+" difficulty":(drill+1)+". "+drillAt(drill).name;
  $("audio").querySelector("use").setAttribute("href",profile.sound?"#speaker":"#mute");
  $("audio").setAttribute("aria-pressed",String(profile.sound));
  $("venue").innerHTML=table===autoTable?"<small>Site theme</small><strong>"+title(document.documentElement.dataset.theme)+"</strong>":"<small>Table 0"+(table+1)+"</small><strong>"+finishes[table].name+"</strong>";
  $("hero").style.filter=table?"hue-rotate("+finishes[table].hue+"deg)":"";

  document.documentElement.toggleAttribute("data-studio-reduced",reduced());
  $("level").textContent=1+Math.floor(xp/250);
  $("rank").textContent=["Rookie","Regular","Ace","Pro","Master","Legend"][Math.min(5,Math.floor(xp/750))];
  $("xp").textContent=xp%250+" / 250 XP";
  $("progress").style.width=xp%250/2.5+"%";
}
function select(key,value){
  if(key==="table")profile.syncTable=value===autoTable;
  profile[key]=value;save();refresh();sound(620,.032,.08);
}
function modesPanel(){
  panel("Game mode");
  for(const [id,[label,icon,detail]] of Object.entries(modes)){
    item(label,detail,svg(icon),id===profile.mode,()=>{select("mode",id);sheet.close();});
  }
  item("Online play","Invite a friend to play 8-ball.",svg("people"),false,()=>{sheet.close();window.dispatchEvent(new Event("jb-room"));});
}
function variants(){
  if(profile.mode==="ai"){
    panel("JonAI difficulty");
    levels.forEach((level,i)=>item(title(level),["Learning the angles. More forgiving aim.","Reads open paths and cuts.","Precise placement and tight cuts."][i],svg("bars"),level===profile.difficulty,()=>{select("difficulty",level);sheet.close();}));
  }else{
    panel("Shot School");
    for(let i=0;i<medals.length;i++){
      const unlocked=!i||medals[i-1];
      item((i+1)+". "+drillAt(i).name,medals[i]?"Best in "+medals[i]+" shots":unlocked?"Ready":"Clear the previous drill",svg("target"),i===profile.drill,unlocked?()=>{select("drill",i);sheet.close();}:null);
    }
  }
}
function locker(){
  panel("Locker","<h3>Tables</h3>");
  finishes.forEach(({name,felt},i)=>item(name,"",'<i class="swatch" style="background:'+felt+'"></i>',i===profile.table,()=>{select("table",i);locker();}));
  content.insertAdjacentHTML("beforeend","<h3>Cues</h3>");
  cues.forEach(([name,a,b],i)=>item(name,"",'<i class="stick" style="background:linear-gradient(90deg,'+b+' 27%,'+a+' 28% 33%,'+b+' 34% 47%,'+a+' 48% 52%,#e0be91 53% 94%,#fff 94%)"></i>',i===profile.cue,()=>{const top=sheet.scrollTop;select("cue",i);locker();sheet.scrollTop=top;}));
}
function career(){
  panel("Career",stat("Level "+$("level").textContent+" · "+$("rank").textContent,profile.xp+" XP")+
    stat("Balls pocketed",profile.pots)+stat("Racks finished",profile.racks)+
    stat("Time Rush best",profile.best)+stat("Drills cleared",medals.filter(Boolean).length+" / "+medals.length)+
    "<h3>Wins against JonAI</h3>"+levels.map(level=>stat(title(level),wins[level])).join("")+
    "<p>Each ball you pocket earns 5 XP. Clear a drill for 25 XP or beat JonAI for 100 XP. Two-player games share a record on this device.</p>");
}
export function settings(back,flat=false){
  panel("Settings",flat?"<p>This browser is using the overhead renderer because WebGL 2 is unavailable.</p>":"",back);
  function option(name,key,options){
    const label=document.createElement("label"),input=document.createElement(options?"select":"input");
    label.textContent=name;label.append(input);content.append(label);input.id="set-"+key;
    if(options){
      for(const [value,text] of Object.entries(options))input.add(new Option(text,value));
      input.value=profile[key];
    }else{input.type="checkbox";input.checked=profile[key];}
    input.onchange=()=>select(key,options?key==="quality"?Number(input.value):input.value:input.checked);
  }
  if(!flat){
    option("Graphics","quality",["Performance","Balanced","Ultra"]);
    option("Ball shadows","shadows");
    option("Starting view","camera",{table:"Table",top:"Overhead",cue:"Cue level"});
  }
  option("Aim guide","guide",{full:"Full",short:"First contact",off:"Off"});
  option("Sound effects","sound");
  action("Radio & music volume",()=>player.open(()=>settings(back,flat)));
  option("Motion effects","motion");
  if(ui.theme.reduced)$("set-motion").disabled=true;
  content.insertAdjacentHTML("beforeend","<p>"+(ui.theme.reduced?"Motion is reduced by your device or Jonblocked settings. ":"")+(flat?"":"Ultra adds finer reflections and higher resolution. Performance reduces detail to keep shots smooth.")+"</p>");
  action("Done",()=>$("close").click(),true);
}
export function help(back){
  panel("How to play",`
    <h3>Line up a shot</h3>
    <p>Tap or drag on the felt to aim. Use the chevrons for fine adjustments. Set power and press <strong>Shoot</strong>. The white ring shows first contact. Red means a foul.</p>
    <p>Tap the camera to cycle views. Drag sideways in Cue view for precise aim. Right-drag in Table view to orbit. Pause to replay your last shot at three speeds. Use <strong>Spin</strong> above center to follow, below to draw back, or sideways to change cushion rebounds.</p>
    <h3>8-ball rules</h3>
    <p>Groups stay open on the break. Your first legal pot after that assigns solids or stripes. Hit your group first and pocket a ball or reach a cushion. A legal pot of your group keeps your turn.</p>
    <p>A foul gives the next player ball in hand. Tap a clear spot to place it. Clear your group, then sink the eight. An early eight or a foul while sinking it loses. The eight is respotted on the break.</p>
    <h3>Solo play</h3>
    <p>Clear Shot School drills in as few shots as possible. In Time Rush the clock starts with the break. Sink any ball for a point. Scratches cost five seconds. Clear the rack to get another.</p>
    <h3>Keyboard</h3>
    <p>Left and right aim. Hold Shift for fine aim. Up and down adjust power. When placing the cue ball, arrows move it. Space places or shoots. C changes views and Esc pauses.</p>`,back);
}
export function initMenu(start){
  player=radio({prefs:profile,save,panel,trigger:$("radio")});
  $("mode").onclick=modesPanel;$("variant").onclick=variants;
  $("start").onclick=()=>{sound(380);player.play();start();};
  $("help").onclick=()=>help();$("settings").onclick=()=>settings();
  $("locker").onclick=$("venue").onclick=locker;
  $("career").onclick=$("profile").onclick=career;
  $("playTab").onclick=()=>$("start").focus();
  $("audio").onclick=()=>select("sound",!profile.sound);
  $("prevTable").onclick=()=>select("table",(profile.table+finishes.length-1)%finishes.length);
  $("nextTable").onclick=()=>select("table",(profile.table+1)%finishes.length);
  const full=document.querySelector(".fullscreen");
  if(!document.fullscreenEnabled)full.hidden=true;
  full.onclick=async()=>{
    try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen();}
    catch{full.hidden=true;}
  };
  for(let i=0;i<26;i++){
    const mote=document.createElement("i");
    mote.style.cssText="left:"+Math.random()*95+"%;animation-delay:-"+Math.random()*15+"s;animation-duration:"+(6+Math.random()*10)+"s";
    $("motes").append(mote);
  }
  window.addEventListener("storage",e=>{if(!e.key||e.key==="jonblocked.preferences.v1"){updateTheme();refresh();}});
  refresh();
}
export function home(){
  refresh();$("match").hidden=true;$("lobby").hidden=false;sheet.close();$("start").focus({preventScroll:true});
}
