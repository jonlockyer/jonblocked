import {$,studio} from "../studio/studio.mjs";
import {lightPad} from "../studio/audio.mjs";
import {createMixer} from "./mixer.mjs?v=visible-tracks";
import {drills,effects,recordCues,sections,stems,stepsPerBar,totalSteps,tracks} from "./tracks.mjs?v=visible-tracks";

const ui=studio("jonblocked.dj-booth.v1",drills.length);
const mixer=createMixer();
const crossfade=$("crossfade"), volume=$("masterVolume");
const deckNames=["A","B"];
let task=null, lastPaint=0, transportVersion=0;
let complete=false, synced=false, passedCenter=false, bassReady=false, loopSince=null, dropQueued=false;
const busy=new Map();
const crate=$("crate"), search=$("trackSearch"), collection=$("recordFilter");
const touchpad=$("touchpad");
let crateDeck=0, previewId=null, previewRequest=0, touchTone=0;

function buttons(container,labels,action){
  const nodes=labels.map((label,i)=>{
    const button=document.createElement("button");
    button.type="button";
    button.textContent=label;
    button.onclick=()=>action(i,button);
    return button;
  });
  container.replaceChildren(...nodes);
  return nodes;
}
const decks=deckNames.map((name,i)=>{
  const node=$("deck").content.firstElementChild.cloneNode(true);
  node.dataset.deck=name;
  node.setAttribute("aria-label","Deck "+name);
  const find=key=>node.querySelector("."+key);
  const browse=find("browse-track"), play=find("play"), sync=find("sync"), loop=find("loop");
  const gain=find("gain"), filter=find("filter"), tempo=find("tempo"), wave=find("waveform");
  const ctx=wave.getContext("2d");
  find("deck-letter").textContent=name;
  browse.setAttribute("aria-label","Browse tracks for Deck "+name);
  browse.onclick=()=>openCrate(i);
  const cues=buttons(find("pad-bank"),sections,(section,button)=>{
    if(i===0&&section===3&&mixer.decks[0].playing)dropQueued=true;
    mixer.cue(i,section);
    lightPad(button,200);
    render(i);
  });
  const parts=buttons(find("stem-bank"),stems,part=>{
    const state=mixer.decks[i];
    state.stems[part]=!state.stems[part];
    render(i);verify();
  });
  play.onclick=()=>toggle(i);
  sync.onclick=()=>align(i);
  loop.onclick=()=>{mixer.loop(i);render(i);verify();};
  gain.oninput=()=>{mixer.setGain(i,Number(gain.value)/100);render(i);};
  filter.oninput=()=>{mixer.sweep(mixer.decks[i],Number(filter.value)/100);render(i);};
  tempo.oninput=()=>{
    if(!mixer.decks[i].track.file){setTempo();return;}
    find("tempo-value").value=tempo.value+" BPM";
  };
  tempo.onchange=setTempo;
  function setTempo(){
    mixer.tempo(i,Number(tempo.value));render(i);verify();
  }
  $("booth").insertBefore(node,$("booth").lastElementChild);
  return {node,find,browse,play,sync,loop,gain,filter,tempo,ctx,cues,parts};
});
const fx=buttons($("effects"),effects,fire);
fx.forEach((button,i)=>{
  const key=document.createElement("span");
  key.textContent="QWER"[i];
  key.setAttribute("aria-hidden","true");
  button.append(key);
  button.style.setProperty("--pad","var(--c"+i+")");
});

function render(i){
  const deck=decks[i], state=mixer.decks[i];
  const {track}=state;
  deck.node.style.setProperty("--deck",track.hue);
  deck.find("track-title").textContent=track.title;
  deck.find("genre").textContent=track.artist?track.artist+" · "+track.genre:track.genre;
  deck.find("bpm").textContent=state.bpm+" BPM";
  deck.find("gain-value").value=Math.round(state.gain*100)+"%";
  deck.find("filter-value").value=state.filter===0?"Flat":state.filter<0?"Low pass":"High pass";
  deck.find("tempo-value").value=state.bpm+" BPM";
  deck.tempo.value=state.bpm;
  const pending=busy.has(i);
  deck.play.disabled=pending;
  deck.sync.disabled=pending;
  deck.play.textContent=pending?"Loading…":state.playing?"Pause":"Play";
  deck.play.setAttribute("aria-label",(pending?"Loading":state.playing?"Pause":"Play")+" Deck "+deckNames[i]);
  deck.loop.setAttribute("aria-pressed",String(state.loops));
  deck.find("stem-bank").hidden=Boolean(track.file);
  deck.cues.forEach((btn,section)=>{btn.textContent=(track.file?recordCues:sections)[section];});
  deck.parts.forEach((btn,part)=>btn.setAttribute("aria-pressed",String(state.stems[part])));
  renderPosition(i);
}
function renderPosition(i){
  const deck=decks[i], state=mixer.decks[i], position=mixer.position(i);
  const sectionLength=4*stepsPerBar, current=Math.floor(position/sectionLength);
  const labels=state.track.file?recordCues:sections;
  const caption=state.queued?"→ "+labels[state.queued.step/sectionLength]:
    labels[current]+" · Bar "+(1+Math.floor(position/stepsPerBar));
  const label=deck.find("section-caption");
  if(label.textContent!==caption)label.textContent=caption;
  deck.cues.forEach((button,index)=>{
    button.classList.toggle("current-cue",index===current);
    button.setAttribute("aria-current",String(index===current));
  });
}
function load(i,index){
  busy.delete(i);
  mixer.load(i,tracks[index]);

  render(i);
}
function openCrate(i){
  crateDeck=i;
  $("crateDeck").value=i;
  search.value="";
  collection.value="all";
  renderCrate();
  crate.showModal();
}
function loadTrack(deck,index){
  load(deck,index);
  if(task&&task.tracks[deck]!==index)free();
  ui.status(tracks[index].title+" loaded into Deck "+deckNames[deck]+". Press Play to start.");
}
function cancelPreview(){
  previewRequest++;
  previewId=null;
  mixer.stopPreview();
}
function previewLabels(){
  for(const button of $("trackList").querySelectorAll("[data-preview]")){
    const index=Number(button.dataset.preview), active=previewId===index;
    button.textContent=active?"Stop":"Preview";
    button.setAttribute("aria-label",(active?"Stop preview of ":"Preview ")+tracks[index].title);
  }
}
function renderCrate(){
  const query=search.value.trim().toLowerCase();
  const options=tracks.map((track,index)=>({track,index})).filter(({track})=>{
    const all=[track.title,track.artist??"Jonblocked",track.genre,track.bpm].join(" ").toLowerCase();
    return all.includes(query)&&(collection.value==="all"||Boolean(track.file)===(collection.value==="recordings"));
  });
  $("trackList").replaceChildren(...options.map(({track,index})=>{
    const row=document.createElement("div"), loadButton=document.createElement("button");
    const badge=document.createElement("span"), label=document.createElement("span"), detail=document.createElement("small");
    row.className="crate-record";
    loadButton.type="button";
    loadButton.className="crate-load";
    badge.className="crate-disc";badge.style.setProperty("--disc",track.hue);badge.setAttribute("aria-hidden","true");
    label.textContent=track.title;
    detail.textContent=(track.artist??"Jonblocked")+" · "+track.genre+" · "+track.bpm+" BPM";
    label.append(detail);
    loadButton.append(badge,label);
    loadButton.onclick=()=>{
      loadTrack(crateDeck,index);
      crate.close();
    };
    row.append(loadButton);
    if(track.file){
      const listen=document.createElement("button");
      listen.type="button";
      listen.dataset.preview=index;
      listen.onclick=async ()=>{
        const wasPlaying=previewId===index;
        cancelPreview();
        if(wasPlaying){previewLabels();return;}
        previewId=index;
        previewLabels();
        const ticket=previewRequest;
        try{
          if(!await mixer.ready())throw Error();
          const record=await mixer.recording(track);
          if(ticket!==previewRequest||!crate.open)return;
          mixer.previewRecord(record,track,()=>{previewId=null;previewLabels();});
        }catch{
          if(ticket!==previewRequest)return;
          previewId=null;
          previewLabels();
          listen.textContent="Retry";
          listen.setAttribute("aria-label","Retry preview of "+track.title);
        }
      };
      row.append(listen);
    }
    return row;
  }));
  previewLabels();
  if(!options.length){
    const empty=document.createElement("p");
    empty.className="crate-empty";
    empty.textContent="No tracks match this search.";
    $("trackList").append(empty);
  }
}
$("crateDeck").onchange=event=>{crateDeck=Number(event.target.value);};
$("allTracks").onclick=()=>openCrate(0);
const recordings=tracks.flatMap((track,index)=>track.file?[{track,index}]:[]);
$("recordings").replaceChildren(...recordings.map(({track,index})=>{
  const record=document.createElement("div");
  const title=document.createElement("strong");
  const actions=document.createElement("div");
  record.className="quick-record";
  record.style.setProperty("--record",track.hue);
  title.textContent=track.title;
  buttons(actions,["Load A","Load B"],deck=>loadTrack(deck,index)).forEach((button,deck)=>{
    button.setAttribute("aria-label","Load "+track.title+" into Deck "+deckNames[deck]);
  });
  record.append(title,actions);
  return record;
}));
search.oninput=renderCrate;
collection.onchange=renderCrate;
$("closeCrate").onclick=()=>crate.close();
crate.addEventListener("close",cancelPreview);

async function sound(action){
  try{
    if(!await mixer.ready()){ui.status("Audio is paused. Try Play again.");return;}
    await action();
  }catch{ui.status("Audio couldn’t start in this browser.");}
}
async function runDeck(i,action){
  if(busy.has(i))return;
  const ticket=Symbol();
  busy.set(i,ticket);
  render(i);
  const track=mixer.decks[i].track;
  try{
    if(!await mixer.ready())throw new Error("Audio paused");
    const record=await mixer.recording(track);
    if(busy.get(i)!==ticket)return;
    mixer.decks[i].record=record;
    mixer.tone(touchTone);
    action(track);
    verify();
  }catch{
    if(busy.get(i)===ticket)ui.status(track.file?"Couldn’t load "+track.title+". Press Play to retry.":"Audio couldn’t start in this browser.");
  }finally{
    if(busy.get(i)===ticket){
      busy.delete(i);
      render(i);
    }
  }
}
function toggle(i){
  if(busy.has(i))return;
  if(mixer.decks[i].playing){mixer.stop(i);render(i);verify();return;}
  return runDeck(i,track=>{
    mixer.start(i);
    if(!task)ui.status("Deck "+deckNames[i]+" playing "+track.title+".");
  });
}
function align(i){
  return runDeck(i,()=>{
    const otherPlaying=mixer.decks[1-i].playing;
    mixer.sync(i);
    if(i===1&&otherPlaying)synced=true;
    if(!complete)ui.status(otherPlaying?"Deck "+deckNames[i]+" aligned with Deck "+deckNames[1-i]+".":"Tempo matched. Play the other deck to sync the beat.");
  });
}
async function fire(i){
  const ticket=transportVersion;
  await sound(()=>{
    if(ticket!==transportVersion)return;
    mixer.effect(i);
    lightPad(fx[i],i===1?480:240);
    if(task?.kind==="cue"&&dropQueued&&mixer.decks[0].playing&&mixer.position(0)>=192)clearDrill();
  });
}
function fade(value){
  crossfade.value=value;
  mixer.setFade(Number(crossfade.value)/100);
  const current=Number(crossfade.value);
  $("mixValue").value=current===0?"Centered":Math.abs(current)+"% toward "+(current<0?"A":"B");
  touchpad.style.setProperty("--pad-x",(current+100)/2+"%");
  document.querySelectorAll("[data-mix]").forEach(button=>button.setAttribute("aria-pressed",String(Number(button.dataset.mix)===current)));
  verify();
}
function setTone(value){
  touchTone=Math.max(-1,Math.min(1,value));
  touchpad.style.setProperty("--pad-y",(1-touchTone)*50+"%");
  mixer.tone(touchTone);
}
function touchMove(event){
  const box=touchpad.getBoundingClientRect();
  fade(Math.round(200*(event.clientX-box.left)/box.width-100));
  setTone(1-2*(event.clientY-box.top)/box.height);
}
touchpad.addEventListener("pointerdown",event=>{
  if(event.button!==0||!event.isPrimary)return;
  touchpad.setPointerCapture(event.pointerId);
  touchMove(event);
});
touchpad.addEventListener("pointermove",event=>{
  if(touchpad.hasPointerCapture(event.pointerId))touchMove(event);
});
touchpad.addEventListener("keydown",event=>{
  const direction={ArrowLeft:[-10,0],ArrowRight:[10,0],ArrowDown:[0,-.1],ArrowUp:[0,.1]}[event.key];
  if(!direction)return;
  event.preventDefault();
  fade(Number(crossfade.value)+direction[0]);
  setTone(touchTone+direction[1]);
});
$("resetPad").onclick=()=>setTone(0);
document.querySelectorAll("[data-mix]").forEach(button=>button.onclick=()=>fade(Number(button.dataset.mix)));
crossfade.oninput=()=>fade(Number(crossfade.value));
volume.oninput=()=>{
  $("masterValue").value=volume.value+"%";
  mixer.setVolume(Number(volume.value)/100);
};
function stopAll(){
  transportVersion++;
  busy.clear();
  for(const i of [0,1]){mixer.stop(i);render(i);}
  mixer.stopEffects();
  cancelPreview();
  loopSince=null;
}
$("panic").onclick=()=>{stopAll();ui.status("Playback stopped.");};
document.addEventListener("visibilitychange",()=>{if(document.hidden)stopAll();});

function prepare(i){
  stopAll();
  task=drills[i];complete=false;synced=false;passedCenter=false;bassReady=false;dropQueued=false;
  task.tracks.forEach((track,deck)=>{
    const state=mixer.decks[deck];
    state.stems.fill(true);
    mixer.sweep(state,0);mixer.setGain(deck,1);
    decks[deck].filter.value=0;decks[deck].gain.value=100;
    decks[deck].find("deck-controls").open=task.kind==="bass";
    load(deck,track);
  });
  setTone(0);
  fade(-100);
  $("task").textContent=task.title+" · "+task.description;
  $("restart").textContent="Restart drill";
  $("free").hidden=false;
  ui.status("Drill loaded. Press Play when you’re ready.");
}
function free(){
  task=null;complete=false;
  $("task").textContent="Choose a drill to practice. All controls are available in free mix.";
  $("restart").textContent="Start drill";
  $("free").hidden=true;
  $("next").hidden=true;
  ui.status("Free mix.");
}
function clearDrill(){
  if(complete||!task)return;
  complete=true;
  ui.complete(1);progress();
  ui.status(task.title+" complete. Progress saved.");
}
function verify(time=performance.now()){
  if(!task||complete)return;
  const [a,b]=mixer.decks;
  const both=a.playing&&b.playing;
  const fader=Number(crossfade.value), centered=Math.abs(fader)<=12;
  if(task.kind==="blend"&&both&&synced&&a.bpm===b.bpm){
    if(centered)passedCenter=true;
    if(passedCenter&&fader>=90)clearDrill();
  }
  if(task.kind==="bass"&&both&&centered){
    if(a.stems[1]&&!b.stems[1])bassReady=true;
    if(bassReady&&!a.stems[1]&&b.stems[1])clearDrill();
  }
  if(task.kind==="loop"){
    if(both&&centered&&synced&&a.bpm===b.bpm&&b.loops){
      loopSince??=time;
      if(time-loopSince>=240000/b.bpm)clearDrill();
    }else loopSince=null;
  }
}

function wave(i){
  const deck=decks[i], state=mixer.decks[i], ctx=deck.ctx;
  const {width,height}=ctx.canvas, position=mixer.position(i);
  const center=height*.58, groove=width/64;
  const hue=state.track.hue;
  ctx.clearRect(0,0,width,height);
  ctx.fillStyle="#0e131d";ctx.fillRect(0,0,width,height);
  ctx.fillStyle="#ffffff13";ctx.fillRect(0,center,width,1);
  const level=ui.theme.reduced?0:mixer.meter(i);
  for(let bar=0;bar<64;bar++){
    const intro=bar<16, quiet=bar>=32&&bar<48;
    const amp=state.record?5+state.record.peaks[bar]*59:8+Math.abs(Math.sin((state.track.root??state.track.bpm)+bar*2.17))*(quiet?15:intro?27:42);
    const h=amp*(bar%4? .7:1.13);
    ctx.fillStyle=hue;
    ctx.globalAlpha=bar<=position/4?.82:.29;
    ctx.fillRect(bar*groove+1,center-h/2,Math.max(1,groove-2),h);
    if(bar%16===0){
      ctx.globalAlpha=.25;ctx.fillRect(bar*groove,0,1,height);
    }
  }
  ctx.globalAlpha=1;
  const cursor=Math.min(width-2,position/totalSteps*width);
  ctx.fillStyle=hue;ctx.fillRect(cursor,0,2,height);
  ctx.fillRect(0,height-3,width*level,3);
  renderPosition(i);
}
function frame(time){
  if(time-lastPaint>=65){
    lastPaint=time;
    wave(0);wave(1);verify(time);
  }
  requestAnimationFrame(frame);
}
document.addEventListener("keydown",event=>{
  if(event.repeat||$("levels").open||crate.open||event.altKey||event.ctrlKey||event.metaKey||
    event.target.matches("input, select, textarea"))return;
  const key=event.key.toLowerCase(), pad="qwer".indexOf(key);
  if(key==="1"||key==="2"){event.preventDefault();toggle(Number(key)-1);}
  else if(key==="["||key==="]"){event.preventDefault();fade(Number(crossfade.value)+(key==="["?-10:10));}
  else if(key.length===1&&pad>=0){event.preventDefault();fire(pad);}
});

load(0,0);load(1,2);fade(0);
ui.status("Press Play on a deck to start.");
let initializing=true;
const progress=ui.choose(i=>{if(!initializing)prepare(i);},drills.map(drill=>drill.title));
initializing=false;
$("next").hidden=true;
$("free").onclick=free;
requestAnimationFrame(frame);
