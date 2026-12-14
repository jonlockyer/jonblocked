import {createAudio,voice} from "../studio/audio.mjs";
import {mod,stepsPerBar,totalSteps} from "./tracks.mjs?v=visible-tracks";

const sectionSteps=4*stepsPerBar;
const secondsPerStep=bpm=>15/bpm;
const nowPosition=(deck,time)=>Math.max(0,deck.anchorStep+(time-deck.anchorTime)/secondsPerStep(deck.bpm));

export function createMixer(){
  let audio, master, toneLow, toneHigh, noise, interval, volume=.66, fade=0, preview;
  const records=new Map();
  const decks=Array.from({length:2},()=>({
    track:null,bpm:124,playing:false,loops:false,stems:[true,true,true,true],sources:new Set(),
    anchorStep:0,anchorTime:0,next:0,queued:null,filter:0,gain:1,segment:null,
  }));
  const fx={sources:new Set()};

  function stopVoices(deck){
    for(const source of deck.sources){try{source.stop();}catch{}}
    deck.sources.clear();
    deck.segment=null;
  }
  function remember(deck,source){
    deck.sources.add(source);
    source.addEventListener("ended",()=>deck.sources.delete(source),{once:true});
  }
  function init(){
    audio=createAudio();
    master=audio.createGain();
    master.gain.value=volume;
    const limiter=audio.createDynamicsCompressor();
    limiter.threshold.value=-12;
    limiter.ratio.value=5;
    limiter.attack.value=.006;
    toneLow=audio.createBiquadFilter(); toneLow.type="lowpass"; toneLow.frequency.value=20000;
    toneHigh=audio.createBiquadFilter(); toneHigh.type="highpass"; toneHigh.frequency.value=20;
    toneLow.connect(toneHigh).connect(master);
    master.connect(limiter).connect(audio.destination);
    noise=audio.createBuffer(1,Math.ceil(audio.sampleRate*1.45),audio.sampleRate);
    const samples=noise.getChannelData(0);
    for(let i=0;i<samples.length;i++)samples[i]=Math.random()*2-1;

    for(const deck of decks){
      deck.low=audio.createBiquadFilter();
      deck.low.type="lowpass";
      deck.low.Q.value=.4;
      deck.high=audio.createBiquadFilter();
      deck.high.type="highpass";
      deck.high.Q.value=.4;
      deck.output=audio.createGain();
      deck.meter=audio.createAnalyser();
      deck.meter.fftSize=256;
      deck.samples=new Float32Array(deck.meter.fftSize);
      deck.input=deck.low;
      deck.low.connect(deck.high).connect(deck.output).connect(deck.meter).connect(toneLow);
      sweep(deck,deck.filter);
    }
    updateGains();
    interval=setInterval(schedule,23);
  }
  async function ready(){
    if(!audio)init();
    await audio.resume();
    return audio.state==="running";
  }
  async function recording(track){
    if(!track.file)return null;
    if(!records.has(track.file)){
      const pending=(async()=>{
        const url=document.querySelector('[data-dj-audio="'+track.file+'"]').href;
        let bytes;
        if(url.startsWith("data:")){
          bytes=Uint8Array.from(atob(url.slice(url.indexOf(",")+1)),char=>char.charCodeAt(0)).buffer;
        }else{
          const response=await fetch(url);
          if(!response.ok)throw new Error("Recording unavailable");
          bytes=await response.arrayBuffer();
        }
        const buffer=await audio.decodeAudioData(bytes);
        const channel=buffer.getChannelData(0), stride=Math.floor(channel.length/64);
        const peaks=Array.from({length:64},(_,i)=>{
          let max=0;
          for(let j=0;j<stride;j+=20)max=Math.max(max,Math.abs(channel[i*stride+j]));
          return max;
        });
        return {buffer,peaks};
      })();
      records.set(track.file,pending);
      pending.catch(()=>{if(records.get(track.file)===pending)records.delete(track.file);});
    }
    return records.get(track.file);
  }
  function stopPreview(){
    if(!preview)return;
    preview.stop();
    preview=null;
  }
  function previewRecord(record,track,onEnd){
    stopPreview();
    const source=audio.createBufferSource();
    const level=audio.createGain();
    level.gain.value=.7;
    source.buffer=record.buffer;
    source.connect(level).connect(master);
    source.onended=()=>{
      source.disconnect();level.disconnect();
      if(preview===source){preview=null;onEnd();}
    };
    preview=source;
    source.start(audio.currentTime,Math.min(960/track.bpm,record.buffer.duration/2),6);
  }
  function recordSegment(deck,time,step){
    const index=indexAt(deck,step);
    const source=audio.createBufferSource();
    const level=audio.createGain();
    const unit=secondsPerStep(deck.track.bpm);
    const count=deck.queued&&deck.queued.at>step?Math.min(sectionSteps-index%sectionSteps,deck.queued.at-step):
      sectionSteps-index%sectionSteps;
    const end=Math.min(deck.record.buffer.duration,(index+count)*unit);
    const offset=Math.min(end-.001,index*unit);
    const length=Math.max(.001,end-offset);
    const rate=deck.bpm/deck.track.bpm;
    const duration=length/rate;
    const ramp=Math.min(.004,duration/2);
    source.buffer=deck.record.buffer;
    source.playbackRate.value=rate;
    level.gain.setValueAtTime(0,time);
    level.gain.linearRampToValueAtTime(.66,time+ramp);
    level.gain.setValueAtTime(.66,time+duration-ramp);
    level.gain.linearRampToValueAtTime(0,time+duration);
    source.connect(level).connect(deck.input);
    source.start(time,offset,length);
    deck.segment={source,level,start:time,end:time+duration};
    source.addEventListener("ended",()=>{source.disconnect();level.disconnect();},{once:true});
    remember(deck,source);
  }
  function trimSegment(deck,when){
    const segment=deck.segment;
    if(!segment||segment.end<=when)return;
    const release=Math.max(segment.start,when-.008);
    const gain=segment.level.gain;
    gain.cancelScheduledValues(release);
    gain.setValueAtTime(.66,release);
    gain.linearRampToValueAtTime(0,when);
    segment.source.stop(when);
    segment.end=when;
  }
  function scheduleRecord(deck,time){
    const span=secondsPerStep(deck.bpm);
    const boundary=deck.queued?Math.min(deck.next,deck.queued.at):deck.next;
    const when=deck.anchorTime+(boundary-deck.anchorStep)*span;
    if(when>time+.08)return;
    const now=Math.max(time+.004,when);
    if(deck.queued&&boundary===deck.queued.at){
      trimSegment(deck,now);
      deck.anchorTime=now;
      deck.anchorStep=deck.queued.step;
      if(deck.loops)deck.loopBase=deck.anchorStep;
      deck.next=deck.anchorStep;
      deck.queued=null;
    }
    const step=Math.max(deck.next,nowPosition(deck,now));
    recordSegment(deck,now,step);
    deck.next=(Math.floor(step/sectionSteps)+1)*sectionSteps;
  }
  function synth(deck,time,options){
    remember(deck,voice(audio,deck.input??master,{time,...options}));
  }
  function splash(deck,time,{length=.11,volume=.12,hz=6600,type="highpass",endHz=hz,attack=.004}={}){
    const source=audio.createBufferSource(), filter=audio.createBiquadFilter(), gain=audio.createGain();
    source.buffer=noise;
    filter.type=type;
    filter.frequency.setValueAtTime(hz,time);
    if(endHz!==hz)filter.frequency.exponentialRampToValueAtTime(endHz,time+length);
    gain.gain.setValueAtTime(.0001,time);
    gain.gain.exponentialRampToValueAtTime(volume,time+attack);
    gain.gain.exponentialRampToValueAtTime(.0001,time+length);
    source.connect(filter).connect(gain).connect(deck.input??master);
    source.start(time);
    source.stop(time+length+.01);
    source.addEventListener("ended",()=>{source.disconnect();filter.disconnect();gain.disconnect();},{once:true});
    remember(deck,source);
  }
  function indexAt(deck,step){
    const index=mod(step,totalSteps);
    return deck.loops?deck.loopBase+mod(index-deck.loopBase,4*stepsPerBar):index;
  }
  function sequence(deck,tick,time){
    const track=deck.track, step=indexAt(deck,tick);
    const bar=Math.floor(step/16), beatStep=step%16, part=Math.floor(bar/4);
    const chord=track.root+track.prog[bar%track.prog.length], third=track.major?4:3;
    const drop=part===3, broken=part===2, intro=part===0;
    const note=time+(beatStep%2?secondsPerStep(deck.bpm)*(track.swing??0):0);
    const subHeavy=["bass","electro","tech"].includes(track.kind);
    if(deck.stems[0]){
      if(beatStep%4===0&&(!broken||beatStep===0)){
        synth(deck,note,{hz:121,endHz:43,attack:.004,length:.14,release:.09,volume:drop?.41:.34});
      }
      if(beatStep%4===2)splash(deck,note,{length:broken?.07:.103,volume:.084});
      if(!broken&&(beatStep===4||beatStep===12)){
        splash(deck,note,{type:"bandpass",hz:1600,length:.13,volume:.28});
        splash(deck,note+.022,{type:"highpass",hz:2400,length:.11,volume:.12});
      }
      if(!intro&&!broken&&(beatStep===7||beatStep===15)){
        splash(deck,note,{length:.049,volume:.062,hz:8700});
      }
    }
    const bassHit=track.kind==="garage"?[0,3,6,10,13].includes(beatStep):
      subHeavy?[0,3,6,8,11,14].includes(beatStep):beatStep%4===2;
    if(deck.stems[1]&&!broken&&(!intro||bar>=2)&&bassHit){
      const pitch=chord-(chord>=48?12:0)+(subHeavy&&beatStep===14?7:0);
      synth(deck,note,{pitch,type:subHeavy?"triangle":"sine",length:subHeavy?.115:.15,volume:.19,attack:.009});
      synth(deck,note,{pitch:pitch+12,type:subHeavy?"sawtooth":"triangle",length:.072,volume:subHeavy?.057:.029,attack:.013});
    }
    const stab=track.kind==="piano"||track.kind==="tech"||track.kind==="future";
    const chordHit=broken?beatStep===0:stab?[2,7,10,14].includes(beatStep):beatStep===0||beatStep===8;
    if(deck.stems[2]&&chordHit&&(!intro||bar>0)){
      for(const semitone of [12,12+third,19,22]){
        synth(deck,note,{pitch:chord+semitone,type:track.kind==="piano"?"triangle":"sine",
          length:stab?.15:broken?.81:.42,attack:stab?.009:.064,volume:stab?.077:.043});
      }
    }
    const busy=track.kind==="trance"||track.kind==="progressive";
    if(deck.stems[3]&&!intro&&(beatStep%(busy&&drop?1:2)===0)&&(!subHeavy||drop||beatStep%4===0)){
      const pitch=chord+24+track.riff[(busy&&drop?beatStep:beatStep/2)%track.riff.length];
      synth(deck,note,{pitch,type:drop&&busy?"sawtooth":"triangle",volume:drop?.078:.052,length:drop?.1:.135,attack:.011});
      if(drop&&["festival","trance","techno"].includes(track.kind)){
        synth(deck,note,{pitch:pitch-12,type:"sawtooth",volume:.026,length:.12});
      }
    }
  }
  function schedule(){
    if(audio?.state!=="running")return;
    const time=audio.currentTime;
    for(const deck of decks){
      if(!deck.playing)continue;
      if(deck.record){scheduleRecord(deck,time);continue;}
      const span=secondsPerStep(deck.bpm);
      if(deck.next<Math.floor(nowPosition(deck,time))-1)deck.next=Math.ceil(nowPosition(deck,time));
      while(deck.anchorTime+(deck.next-deck.anchorStep)*span<time+.11){
        const at=deck.anchorTime+(deck.next-deck.anchorStep)*span;
        if(deck.queued&&deck.next>=deck.queued.at){
          deck.anchorTime=at;
          deck.anchorStep=deck.next=deck.queued.step;
          if(deck.loops)deck.loopBase=deck.queued.step;
          deck.queued=null;
        }
        sequence(deck,deck.next,Math.max(at,time+.003));
        deck.next++;
      }
    }
  }
  function start(i,step=decks[i].anchorStep){
    const deck=decks[i];
    deck.anchorTime=audio.currentTime+.045;
    deck.anchorStep=step;
    deck.next=deck.record?step:Math.ceil(step);
    deck.playing=true;
    schedule();
  }
  function stop(i){
    const deck=decks[i];
    if(deck.playing){
      deck.anchorStep=indexAt(deck,Math.floor(nowPosition(deck,audio.currentTime)));
    }
    deck.playing=false;
    deck.queued=null;
    stopVoices(deck);
  }
  function load(i,track){
    const deck=decks[i];
    stop(i);
    Object.assign(deck,{track,bpm:track.bpm,anchorStep:0,next:0,loops:false,loopBase:0,record:null});
  }
  function rebuildRecording(deck){
    if(!deck.playing||!deck.record)return;
    stopVoices(deck);
    deck.next=nowPosition(deck,audio.currentTime+.009);
    schedule();
  }
  function tempo(i,bpm){
    const deck=decks[i];
    if(deck.playing){
      deck.anchorStep=nowPosition(deck,audio.currentTime);
      deck.anchorTime=audio.currentTime;
    }
    deck.bpm=bpm;
    rebuildRecording(deck);
  }
  function sync(i){
    const deck=decks[i], other=decks[1-i];
    if(!other.playing){tempo(i,other.bpm);return;}
    const time=audio.currentTime+.075;
    const leader=nowPosition(other,time);
    const old=deck.playing?nowPosition(deck,time):deck.anchorStep;
    stopVoices(deck);
    deck.anchorTime=time;
    deck.anchorStep=Math.floor(old/stepsPerBar)*stepsPerBar+mod(leader,stepsPerBar);
    deck.next=deck.record?deck.anchorStep:Math.ceil(deck.anchorStep);
    deck.queued=null;
    deck.bpm=other.bpm;
    deck.playing=true;
    schedule();
  }
  function cue(i,section){
    const deck=decks[i], step=section*4*stepsPerBar;
    if(deck.playing){
      const future=nowPosition(deck,audio.currentTime+.12);
      deck.queued={step,at:Math.ceil(future/stepsPerBar)*stepsPerBar};
    }else{
      deck.anchorStep=step;
      if(deck.loops)deck.loopBase=step;
    }
  }
  function loop(i){
    const deck=decks[i];
    const positionInTrack=position(i);
    if(!deck.loops)deck.loopBase=Math.floor(positionInTrack/sectionSteps)*sectionSteps;
    deck.loops=!deck.loops;
    if(deck.record&&deck.playing&&!deck.loops){
      // Continue with the phrase after the one that was looping.
      const next=nowPosition(deck,audio.currentTime);
      const offset=mod(deck.loopBase-Math.floor(mod(next,totalSteps)/sectionSteps)*sectionSteps,totalSteps);
      deck.anchorStep+=offset;
      deck.next+=offset;
      if(deck.queued)deck.queued.at+=offset;
    }
  }
  function position(i){
    const deck=decks[i];
    return indexAt(deck,Math.floor(deck.playing?nowPosition(deck,audio.currentTime):deck.anchorStep));
  }
  function sweep(deck,value){
    deck.filter=value;
    if(!audio)return;
    deck.low.frequency.setTargetAtTime(value<0?20000*(.012**(-value)):20000,audio.currentTime,.022);
    deck.high.frequency.setTargetAtTime(value>0?25*(240**value):20,audio.currentTime,.022);
  }
  function tone(value){
    if(!audio)return;
    toneLow.frequency.setTargetAtTime(value<0?20000*(.025**(-value)):20000,audio.currentTime,.035);
    toneHigh.frequency.setTargetAtTime(value>0?20*(130**value):20,audio.currentTime,.035);
  }
  function updateGains(){
    if(!audio)return;
    const position=(fade+1)*Math.PI/4;
    for(const [i,deck] of decks.entries()){
      deck.output.gain.setTargetAtTime(deck.gain*(i?Math.sin(position):Math.cos(position)),audio.currentTime,.024);
    }
  }
  function setVolume(value){
    volume=value;
    if(audio)master.gain.setTargetAtTime(value,audio.currentTime,.027);
  }
  function setFade(value){fade=value;updateGains();}
  function setGain(i,value){decks[i].gain=value;updateGains();}
  function meter(i){
    const {meter,samples}=decks[i];
    if(!meter)return 0;
    meter.getFloatTimeDomainData(samples);
    return Math.min(1,Math.sqrt(samples.reduce((sum,value)=>sum+value*value,0)/samples.length)*5);
  }
  function effect(index){
    const time=audio.currentTime+.019;
    if(index===0){
      for(const [j,pitch] of [63,63,75].entries())synth(fx,time+j*.12,{pitch,type:"sawtooth",attack:.009,length:.12,volume:.115});
    }else if(index===1){
      splash(fx,time,{length:1.15,hz:390,endHz:10800,volume:.21,attack:.49,type:"bandpass"});
    }else if(index===2){
      for(let j=0;j<5;j++)splash(fx,time+j*.105,{length:.12,hz:1950,volume:.28,type:"bandpass"});
    }else{
      synth(fx,time,{hz:118,endHz:31,length:.43,volume:.34,attack:.018});
    }
  }
  window.addEventListener("pagehide",event=>{
    if(!event.persisted){clearInterval(interval);audio?.close().catch(()=>{});}
  });
  return {decks,ready,recording,previewRecord,stopPreview,tone,start,stop,load,tempo,sync,cue,loop,position,sweep,setVolume,setFade,setGain,meter,effect,stopEffects:()=>stopVoices(fx)};
}
