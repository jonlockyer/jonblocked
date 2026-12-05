export const totalLevels = 40;
export const sectors = ["Launch Deck","Solar Gardens","Glass Foundry","Gravity Port","Aurora Relay"];
export const maxFleet = 99999;

export function applyGate(count, gate) {
  let result;
  if (gate.type === "add") result = count + gate.value;
  if (gate.type === "mul") result = count * gate.value;
  if (gate.type === "sub") result = count - gate.value;
  if (gate.type === "div") result = Math.floor(count / gate.value);
  if (gate.type === "wall") result = count - Math.max(gate.value, Math.ceil(count * gate.share));
  return Math.max(0, Math.min(maxFleet, result));
}

function rng(seed) {
  return () => {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}
const add = value => ({type:"add",value});
const mul = value => ({type:"mul",value});
const sub = value => ({type:"sub",value});
const div = value => ({type:"div",value});
const wall = (value,share) => ({type:"wall",value,share});
export function makeLevel(index) {
  const random = rng(87241 + index * 6700417);
  const tier = Math.floor((index - 1) / 8);
  const start = 9 + (index % 4) * 2;
  const total = 6 + tier + Math.floor((index - 1) / 10);
  const speed = 1.30 + index * .026;
  const spacing = 4.1 - tier * .17;
  const gates = [];
  let ideal = start, lastLane = 1;
  for (let i = 0; i < total; i++) {
    const addition = 4 + Math.floor(index*.66 + random()*9) + i;
    let choices;
    if (i===0) choices = [add(addition+8),add(addition),sub(2+tier)];
    else if (i%4===2 && tier>0) {
      choices = [wall(6+tier*3,.15+tier*.055),sub(addition+3),div(2+tier%2)];
    } else if(i%3===1 && (tier<3 || i%5!==1)) {
      choices = [mul(tier>=3&&i%2===0?3:2),add(Math.floor(ideal*(.56+random()*.64))),tier>1?div(2):sub(addition)];
    } else {
      choices = [add(addition+3),add(addition*2+Math.floor(random()*6)),tier>2?wall(8+tier,.28):sub(addition)];
    }
    if(tier<2){
      for(let j=2;j>0;j--){
        const other=Math.floor(random()*(j+1));[choices[j],choices[other]]=[choices[other],choices[j]];
      }
    }else{
      const best = Math.max(...choices.map(gate=>applyGate(ideal,gate)));
      let lane=Math.floor(random()*3);
      if(i%2===1&&lane===lastLane)lane=(lane+1)%3;
      const pick=choices.findIndex(gate=>applyGate(ideal,gate)===best);
      [choices[lane],choices[pick]]=[choices[pick],choices[lane]];
      lastLane=lane;
    }
    ideal = Math.max(...choices.map(gate=>applyGate(ideal,gate)));
    gates.push({at:2.7+i*spacing,choices});
  }
  const target=Math.max(12,Math.floor(ideal*(.42+tier*.105+(index-1)%8*.011)));
  return {index,start,speed,gates,ideal,target,sector:sectors[tier], finish:gates.at(-1).at+2.1};
}
export function gateLabel(gate,fleet) {
  if(gate.type==="wall")return "−"+Math.max(gate.value,Math.ceil(fleet*gate.share));
  return {add:"+",mul:"×",sub:"−",div:"÷"}[gate.type]+gate.value.toLocaleString();
}
export function rating(level,count) {
  if(count<level.target)return 0;
  if(count>=Math.max(level.target,Math.floor(level.ideal*.94)))return 3;
  if(count>=level.target+(level.ideal-level.target)*.46)return 2;
  return 1;
}
