export const sectors = [
  "Launch Deck", "Solar Gardens", "Glass Foundry", "Gravity Port",
  "Aurora Relay", "Storm Causeway", "Signal Rift", "Event Horizon",
];
export const levelsPerSector = 8;
export const totalLevels = sectors.length * levelsPerSector;
const maxFleet = 99999;
export const openingPace = 1.38;

export function applyGate(count, gate, shield = false) {
  let fleet = count;
  switch (gate.type) {
    case "add": fleet += gate.value; break;
    case "mul": fleet *= gate.value; break;
    case "sub": fleet -= gate.value; break;
    case "div": fleet = Math.floor(fleet / gate.value); break;
    case "wall": fleet -= Math.max(gate.value, Math.ceil(fleet * gate.share)); break;
    case "mixed": fleet = fleet * gate.value - gate.toll; break;
    case "shield": return {fleet, shield: true};
  }
  if (fleet < count && shield) return {fleet: count, shield: false};
  return {fleet: Math.max(0, Math.min(maxFleet, fleet)), shield};
}

export function gateLabel(gate, fleet) {
  if (gate.type === "wall") return "−" + Math.max(gate.value, Math.ceil(fleet * gate.share));
  if (gate.type === "shield") return "Shield";
  if (gate.type === "mixed") return "×" + gate.value + " −" + gate.toll;
  if (gate.type === "pass") return "Bypass";
  return {add:"+",mul:"×",sub:"−",div:"÷"}[gate.type] + gate.value.toLocaleString();
}

export function gateRole(gate) {
  if (gate.type === "shield" || gate.type === "pass") return "utility";
  if (gate.type === "wall") return "wall";
  if (gate.type === "mixed") return "mixed";
  return gate.type === "add" || gate.type === "mul" ? "gain" : "loss";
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
const mixed = (value,toll) => ({type:"mixed",value,toll});
const shieldGate = {type:"shield"};
const bypass = {type:"pass"};

function advance(best, choices) {
  const next = [0, 0];
  for (const [shield, count] of best.entries()) {
    if (!count) continue;
    for (const choice of choices) {
      const result = applyGate(count, choice, Boolean(shield));
      const slot = Number(result.shield);
      next[slot] = Math.max(next[slot], result.fleet);
    }
  }
  return next;
}

export function makeLevel(index) {
  const random = rng(87241 + index * 6700417);
  const tier = Math.floor((index - 1) / levelsPerSector);
  const start = 11 + (index - 1) % 4 * 2 + tier * 2;
  const total = 8 + Math.floor((index - 1) / 2) - Math.floor((index - 1) / 16);
  const progress = (index - 1) / (totalLevels - 1);
  const speed = openingPace + (index - 1) * .037 + 1.12 * progress ** 2;
  const ramp = .12 + progress * .42;
  const spacing = 3.7 - tier * .085;
  const gates = [];
  let best = [start, 0], previousLane = -1, at = 3;
  for (let i = 0; i < total; i++) {
    const peak = Math.max(...best);
    const amount = 5 + tier * 3 + Math.floor(random() * 8) + Math.floor(i * .9);
    const slalom = tier >= 3 && i % 7 >= 4;
    const hazard = i > 1 && (tier >= 1 ? i % 6 === 3 || i % 9 === 8 : i === 5);
    let choices;
    let name;
    if (tier && i % 6 === 2) {
      choices = [shieldGate, add(Math.round(peak * (.12 + tier * .021))), add(amount)];
      name = "Shield station";
    } else if (hazard) {
      const damage = Math.min(.56, .22 + tier * .045);
      choices = [wall(amount, damage), sub(Math.ceil(peak * (damage + .08))), div(tier >= 5 ? 3 : 2)];
      if (tier === 0) choices[2] = bypass;
      name = "Debris field";
    } else if (tier >= 2 && (i % 5 === 1 || slalom && i % 2 === 0)) {
      const factor = tier >= 5 ? 3 : 2;
      const toll = Math.round(peak * (factor - 1 - (.14 + random() * .44)));
      choices = [mixed(factor,toll), add(Math.round(peak * (.20 + random() * .26))), tier >= 4 ? wall(amount,.12) : bypass];
      name = "Toll gate";
    } else if (i % 5 === 1 && peak < 140 + tier * 40) {
      choices = [mul(2), add(amount*2), sub(amount)];
      name = "Multiplier";
    } else {
      const bonus = Math.round(peak * (.06 + tier * .012));
      choices = [add(amount + bonus), add(amount + Math.floor(bonus * .35)), sub(amount)];
      name = "Supply gate";
    }
    const gains = choices.map(gate => applyGate(peak, gate).fleet);
    const preferred = gains.indexOf(Math.max(...gains));
    let lane = Math.floor(random() * 3);
    if (slalom && lane === previousLane) lane = (lane + 1 + Math.floor(random() * 2)) % 3;
    [choices[lane], choices[preferred]] = [choices[preferred], choices[lane]];
    if (random() > .5) {
      const a = (lane + 1) % 3, b = (lane + 2) % 3;
      [choices[a], choices[b]] = [choices[b], choices[a]];
    }
    previousLane = lane;
    best = advance(best, choices);
    if (i) {
      // Keep late split lanes readable even at the fastest end of a level.
      const gap = slalom ? spacing * .77 : spacing + random() * .34;
      at += Math.max(gap, speed * (1 + ramp) * (slalom ? .57 : .70));
    }
    gates.push({at, choices, name, slalom});
  }
  const ideal = Math.max(...best);
  const fraction = .48 + .049 * tier + ((index - 1) % levelsPerSector) * .007;
  return {
    index, tier, start, speed, ramp, gates, ideal, target: Math.floor(ideal * fraction),
    sector: sectors[tier], finish: gates.at(-1).at + 2.2,
  };
}

// Use the same distance-based pace for the simulation and gate countdown.
export function paceAt(level, distance) {
  return level.speed * (1 + level.ramp * distance / level.finish);
}

export function gateTiming(level, distance, gateDistance) {
  const slope = level.ramp / level.finish;
  return Math.log1p(slope * Math.max(0, gateDistance - distance) / (1 + slope * distance)) / (level.speed * slope);
}

export function rating(level,count) {
  if (count < level.target) return 0;
  if (count >= Math.max(level.target, Math.floor(level.ideal * .96))) return 3;
  if (count >= level.target + (level.ideal - level.target) * .52) return 2;
  return 1;
}
