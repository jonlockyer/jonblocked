export const frequency = pitch => 440 * 2 ** ((pitch - 69) / 12);
export const createAudio = () => new (window.AudioContext || window.webkitAudioContext)();

export function voice(context, destination, {
  time, pitch, hz=frequency(pitch), type="sine", volume=.2,
  attack=.02, length=.15, release=.09, endHz=hz,
}){
  const signal=context.createOscillator(), envelope=context.createGain();
  signal.type=type;
  signal.frequency.value=hz;
  signal.frequency.setValueAtTime(hz,time);
  if(endHz!==hz)signal.frequency.exponentialRampToValueAtTime(endHz,time+length);
  envelope.gain.setValueAtTime(.0001,time);
  envelope.gain.exponentialRampToValueAtTime(volume,time+attack);
  envelope.gain.exponentialRampToValueAtTime(.0001,time+length+release);
  signal.connect(envelope).connect(destination);
  signal.start(time);
  signal.stop(time+length+release+.02);
  signal.onended=()=>{signal.disconnect();envelope.disconnect();};
  return signal;
}

const padTimers=new WeakMap();
export function lightPad(pad,duration=145){
  clearTimeout(padTimers.get(pad));
  pad.setAttribute("data-lit","");
  padTimers.set(pad,setTimeout(()=>{
    pad.removeAttribute("data-lit");
    padTimers.delete(pad);
  },duration));
}
