import {$,studio} from "../studio/studio.mjs";
import {count,phrase} from "./music.mjs";

const ui=studio("jonblocked.sound-memory.v1",count);
const field=$("field"), pads=[...document.querySelectorAll("[data-pad]")];
const noteTrack=$("notes"), listen=$("listen"), preview=$("preview"), mute=$("mute");
let current, step=0, phase="ready", failures=0, generation=0, muted=false, previewOfWin=false;
let audio, output;
const voices=new Set();

function audioReady(){
  if(muted)return;
  try{
    audio??=new (window.AudioContext||window.webkitAudioContext)();
    if(!output){output=audio.createGain();output.gain.value=.74;output.connect(audio.destination);}
    audio.resume().catch(()=>{});
  }catch{}
}
function tone(pitch,length,backing=false){
  if(!audio||muted)return;
  const time=audio.currentTime;
  for(const [harmonic,type,volume] of [[1,"sine",.24],[2,"sine",.062],[3,"triangle",.022]]){
    const signal=audio.createOscillator(), envelope=audio.createGain();
    signal.type=type;
    signal.frequency.value=440*2**((pitch-69)/12)*harmonic;
    signal.connect(envelope).connect(output);
    envelope.gain.setValueAtTime(.001,time);
    envelope.gain.exponentialRampToValueAtTime(volume*(backing?.22:1),time+.027);
    envelope.gain.exponentialRampToValueAtTime(.001,time+length+.11);
    voices.add(signal);
    signal.onended=()=>{voices.delete(signal);signal.disconnect();envelope.disconnect();};
    signal.start(); signal.stop(time+length+.13);
  }
}
function silence(){
  for(const voice of voices){try{voice.stop();}catch{}}
}
const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms));
function cleared(){pads.forEach(pad=>pad.removeAttribute("data-lit"));}
function cancel(){
  generation++;silence();cleared();
}
function dotTrack(){
  noteTrack.replaceChildren(...current.notes.map((_,i)=>{
    const marker=document.createElement("span");
    marker.toggleAttribute("data-hit",i<step);
    marker.toggleAttribute("data-next",i===step&&phase==="copy");
    return marker;
  }));
}
function paint(){
  field.toggleAttribute("data-won",phase==="won");
  field.dataset.phase=phase;
  $("boardNote").textContent=(phase==="preview"?"Tune preview":phase==="listen"?"Listen":phase==="copy"?"Your turn":"")+((phase==="listen"||phase==="copy"||phase==="preview")?" · ":"")+current.notes.length+" notes";
  listen.disabled=phase==="won";
  listen.textContent=phase==="listen"||phase==="preview"?"Stop playback":phase==="copy"||phase==="miss"?"Replay sequence":"Play sequence";
  preview.hidden=phase==="listen"||phase==="preview";
  for(const pad of pads)pad.setAttribute("aria-disabled",String(phase!=="copy"));
  dotTrack();
}
function start(level){
  cancel(); current=phrase(level); step=0; phase="ready"; failures=0; previewOfWin=false;
  $("boardTitle").textContent=current.song.title;
  ui.status("Play the sequence, then repeat it using the four pads.");
  paint();
}
async function play(fullSong){
  if(phase==="listen"||phase==="preview"){
    cancel(); phase=previewOfWin?"won":"ready"; step=previewOfWin?current.notes.length:0; paint(); ui.status("Playback stopped.");
    return;
  }
  if(phase==="won"&&!fullSong)return;
  cancel(); audioReady();
  const ticket=generation, finished=phase==="won";
  previewOfWin=finished;
  step=0; phase=fullSong?"preview":"listen";
  ui.status(fullSong?"Playing "+current.song.title+".":"Watch and listen.");
  paint();
  const {song,notes,interval}=current;
  const tune=fullSong?song.notes.map(([pitch,beat])=>({pitch,beat})):notes;
  for(const {pitch,beat,pad} of tune){
    if(ticket!==generation)return;
    const length=fullSong?song.beat*beat*1000:interval;
    if(!fullSong)pads[pad].setAttribute("data-lit","");
    tone(pitch,length*.00075);
    if(fullSong&&beat>=1)tone(pitch-12,length*.00058,true);
    await wait(length*.76);
    if(ticket!==generation)return;
    cleared();
    await wait(length*.24);
  }
  if(ticket!==generation)return;
  if(finished)step=notes.length;
  phase=fullSong?(finished?"won":"ready"):"copy";
  ui.status(fullSong?"Tune preview finished.":"Your turn. Repeat the sequence.");
  paint();
}
function playPad(index){
  if(phase!=="copy")return;
  audioReady();
  const expected=current.notes[step];
  cleared();
  const pad=pads[index];
  pad.setAttribute("data-lit","");
  const pulse=Number(pad.dataset.pulse||0)+1;
  pad.dataset.pulse=pulse;
  setTimeout(()=>{if(pad.dataset.pulse===String(pulse))pad.removeAttribute("data-lit");},145);
  if(expected.pad!==index){
    tone([60,64,67,69][index],.14);
    failures++;phase="miss";
    ui.status("Sequence ended at note "+(step+1)+". Replay it when you’re ready.");
  }else{
    tone(expected.pitch,.16);
    step++;
    if(step===current.notes.length){
      phase="won";ui.complete(failures+1);progress();
      ui.status(failures?"Sequence complete.":"Sequence complete on your first try.");
    }else ui.status(step+" of "+current.notes.length+" notes correct.");
  }
  paint();
}
pads.forEach((pad,i)=>{pad.onclick=()=>playPad(i);});
listen.onclick=()=>play(false);
preview.onclick=()=>play(true);
mute.onclick=()=>{
  muted=!muted;
  mute.setAttribute("aria-pressed",String(muted));mute.textContent=muted?"Unmute":"Mute";
  if(muted)silence();else audioReady();
};
document.addEventListener("keydown",event=>{
  if(event.repeat||$("levels").open||event.altKey||event.ctrlKey||event.metaKey)return;
  if(/^[1-4]$/.test(event.key)){event.preventDefault();playPad(Number(event.key)-1);}
});
document.addEventListener("visibilitychange",()=>{
  if(document.hidden&&(phase==="listen"||phase==="preview"))play(false);
});
const progress=ui.choose(start,Array.from({length:count},(_,i)=>phrase(i).song.title+" · phrase "+(i%4+1)));
