import {worldAt} from "./worlds.mjs?v=bazaar";

const TAU = Math.PI * 2;
export const radius = .68;
export const span = 108;
export const trialEnd = span * 12;
export const desertEnd = span * 9;
export const rushSeconds = 45;
export const finishDistance = {trial:trialEnd,desert:desertEnd};
export const descentSpeedCap = 96; // meters per second
export const speedCap = mode => mode==="practice"?32:descentSpeedCap;
export const trialSpeedVersion = 2;
export const modes = {
  descent: "Build speed on a long descent with broken decks and tighter turns.",
  trial: "Race a fixed course and beat your best time.",
  practice: "A gentler route to practice steering, jumps, and speed pads.",
  desert: "A canyon sprint through Sirocco Basin. Cross the sand bridges and reach the finish.",
  rush: "Collect as many crystals as you can in 45 seconds. A clean route matters more than distance.",
  duel: "Two players, one course. A/D on the left, arrow keys on the right. Last ball rolling wins.",
};
const clamp = (n, min, max) => Math.min(max, Math.max(min, n));

function random(seed) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

export function makeTrack(mode, seed = 2026) {
  const next = random(mode==="trial"?230819:mode==="desert"?319807:seed);
  const chunks = [];
  const practice = mode === "practice";
  const intro = mode==="desert"?
    ["straight","curve","sweep","jump","gates","broken","jump","trench","curve"]:
    ["straight","gates","trench","jump","sweep","split","broken","curve"];
  const routes = ["curve","gates","jump","sweep","split","broken","trench","jump"];
  function chunk(index) {
    while (chunks.length <= index) {
      const i = chunks.length;
      const previous = chunks.at(-1);
      const kind = intro[i] ?? routes[(i - intro.length + Math.floor(next() * 3)) % routes.length];
      const sign = next() < .5 ? -1 : 1;
      const difficulty = clamp(i / 14, 0, 1);
      const half = i === 0 ? 6.2 : (practice ? 6 : 5.35) - difficulty * (practice ? .25 : 1.02);
      const bend = kind === "curve" || kind === "broken" ? sign * (practice ? 3.1 : 5.4 + difficulty * 2.8) :
        i === 0 || kind === "jump" ? 0 : sign * (2.1 + difficulty);
      const hazards = [];
      if (kind === "gates") {
        const triple = i >= 8 && !practice;
        hazards.push({at:triple?30:37,x:sign*2.7,w:2.5,h:2.45},
          {at:triple?60:73,x:-sign*2.65,w:2.55,h:2.6});
        if (triple) hazards.push({at:90,x:sign*2.0,w:2.6,h:2.85});
      }
      if (kind === "sweep") {
        hazards.push({at:55,x:0,w:2.6,h:2.65,shift:half-2.65,phase:next()*TAU});
        if (i >= 10 && !practice) hazards.push({at:83,x:sign*3.0,w:2.25,h:2.4});
      }
      if (kind === "split") {
        hazards.push({at:39,x:sign*2,w:half*.87,h:2.7}, {at:77,x:-sign*2,w:half*.87,h:2.7});
      }
      const gap = kind==="jump" ? {start:56,end:practice?65:70+difficulty*8} : null;
      const holes = [];
      if(!practice && kind==="trench"){
        holes.push({start:34,end:54+difficulty*7,left:-.32,right:.32});
        if(i>=8)holes.push({start:71,end:92,left:sign>0?-.9:-.16,right:sign>0?.16:.9});
      }
      if(!practice && kind==="broken"){
        holes.push({start:23,end:44,left:sign>0?-.96:-.20,right:sign>0?.20:.96},
          {start:62,end:86+difficulty*8,left:sign>0?-.19:-.96,right:sign>0?.96:.19});
      }
      const boosts = kind==="straight" ? [{at:34,x:0},{at:76,x:sign*2.1}] :
        kind==="curve" ? [{at:41,x:sign*1.9}] :
        kind==="jump" ? [{at:45,x:0}] :
        kind==="trench" ? [{at:45,x:sign*half*.68,edge:!practice}] :
        kind==="broken" ? [{at:31,x:sign*half*.67,edge:!practice},{at:76,x:-sign*half*.67,edge:!practice}] : [];
      if(!practice && kind==="gates" && i>1)boosts.push({at:48,x:sign*2.4,edge:true});
      const orbs = [];
      for (let n = 0; n < 4; n++) {
        const at = kind==="jump"?32+n*4.6:kind==="trench"?29+n*6:kind==="broken"?22+n*5:23+n*4.9;
        const x=kind==="trench"||kind==="broken" ? sign*half*.70 : kind==="split"?-sign*2.5:kind==="gates"?-sign*2:0;
        orbs.push({at,x});
      }
      if(mode==="rush"){
        const bonus=kind==="jump"?[77,81,85,89]:kind==="broken"?[52,56,94,98]:[94,97,100,103];
        bonus.forEach((at,n)=>orbs.push({at,x:sign*(n<2?-1.9:1.9)}));
      }
      chunks.push({i,kind,half,entry:previous?.exit ?? 0,exit:bend,gap,holes,hazards,orbs,boosts});
    }
    return chunks[index];
  }
  function surface(z) {
    const index = Math.max(0,Math.floor(z/span));
    const part = chunk(index);
    const s = z - part.i*span;
    const t = clamp(s/span,0,1);
    const blend=t*t*(3-2*t);
    const entryWidth = index ? chunk(index-1).half : part.half;
    const half = entryWidth + (part.half-entryWidth)*Math.min(1,t*7);
    const ramp = part.gap && s >= 46 && s <= part.gap.start ? ((s-46)/10)**2*1.5 : 0;
    return {
      part,s,half,
      center:part.entry+(part.exit-part.entry)*blend,
      bank:clamp((part.exit-part.entry)*.013,-.088,.088)*Math.sin(Math.PI*t)**2,
      height:-z*.105+Math.sin(z*.036)*.80+ramp,
      gap:Boolean(part.gap && s>=part.gap.start && s<part.gap.end),
      hole:part.holes.find(hole=>s>=hole.start && s<hole.end),
    };
  }
  return {chunk,surface};
}

export function deckHeight(road,x) {
  return road.height+clamp(x-road.center,-road.half,road.half)*road.bank;
}
export function hasDeck(road,x) {
  if(road.gap || Math.abs(x-road.center)>road.half+.12)return false;
  const lane=(x-road.center)/road.half;
  return !road.hole || lane<road.hole.left || lane>road.hole.right;
}
export function duelResult(left,right) {
  if(!left.result&&!right.result)return null;
  if(left.result&&right.result)return "tie";
  return left.result?"right":"left";
}
export function obstacleX(obstacle,time) {
  return obstacle.x + (obstacle.shift ?? 0)*Math.sin(time*1.6+(obstacle.phase ?? 0));
}
export function createRun(mode, seed) {
  return {
    world:worldAt(0,mode).id, mode,track:makeTrack(mode,seed),x:0,y:radius,z:0,vx:0,vy:0,speed:0,peakSpeed:0,elapsed:0,
    grounded:true,boostTime:0,boostPower:0,lastPadCue:-Infinity,orbChain:0,chainUntil:0,jumped:false,orbCount:0,collected:new Set(),events:[],result:null,
    courseVelocity:0,roll:0,sideRoll:0,impact:0,passedObstacles:new Set(),
  };
}
function boost(run, source, power, duration) {
  const practice = run.mode==="practice";
  const distanceScale = .32 + .68 * Math.min(1,run.z/1850);
  const strength = power * (practice ? .7 : distanceScale);
  run.boostPower = Math.max(strength,run.boostPower);
  run.boostTime = Math.max(run.boostTime,duration);
  // Small rewards keep their feedback without repeatedly taking over the screen.
  const strong=(source==="Speed pad"||source==="Edge pad") && run.elapsed-run.lastPadCue>2.2;
  if(strong)run.lastPadCue=run.elapsed;
  run.events.push({type:"boost",source,strong});
}
function speedTarget(run, road) {
  const practice = run.mode==="practice";
  const opening = 1-Math.exp(-run.z/280);
  const longRun = Math.min(1,run.z/4250);
  const grade = clamp((road.height-run.track.surface(run.z+4).height-.32)*3,-1.2,1.5);
  const cruise = practice ? 16+10*(1-Math.exp(-run.z/720)) : 20+12*opening+54*longRun;
  const boost = run.boostPower * Math.min(1,run.boostTime/.55);
  return Math.min(speedCap(run.mode),cruise+grade*(practice?.35:1)+boost);
}

export function step(run,dt,steer) {
  if (run.result) return;
  const old = run.track.surface(run.z), oldZ = run.z, oldX = run.x, oldY = run.y;
  run.elapsed += dt;
  run.boostTime = Math.max(0,run.boostTime-dt);
  if(!run.boostTime)run.boostPower=0;
  if(run.elapsed>run.chainUntil)run.orbChain=0;
  run.impact = Math.max(0,run.impact-dt*3.7);
  const practice = run.mode==="practice";
  const target = speedTarget(run,old);
  const acceleration = run.z<108 ? 10 : 14;
  run.speed += clamp((target-run.speed)*(1-Math.exp(-dt*3.8)),-8*dt,acceleration*dt);
  run.peakSpeed = Math.max(run.peakSpeed,run.speed);
  run.z += run.speed*dt;
  const ground = run.track.surface(run.z);
  const world = worldAt(run.z,run.mode);
  if (world.id !== run.world) {
    run.world=world.id;
    run.events.push({type:"world",world});
  }
  const roadShift=ground.center-old.center;
  if(run.grounded)run.courseVelocity=roadShift/dt;
  const steeringSpeed=practice?12.8:14.9+Math.min(10.9,run.speed*.134);
  const traction=run.grounded?(steer?9.8:12.5):4.9;
  run.vx+=(steer*steeringSpeed-run.vx)*Math.min(1,dt*traction);
  // Lane displacement stays relative to the banked road while in contact.
  // In the air the ball carries its takeoff direction and can still steer.
  run.x+=(run.grounded?roadShift:run.courseVelocity*dt)+run.vx*dt;
  run.roll+=(run.z-oldZ)/radius;
  run.sideRoll+=(run.x-oldX)/radius;
  const floor=deckHeight(ground,run.x)+radius;
  const inside=Math.abs(run.x-ground.center)<ground.half+.12;
  const supported=hasDeck(ground,run.x);
  const overLip = old.part.gap && old.part===ground.part && old.s<old.part.gap.start && ground.s>=old.part.gap.start;
  if (run.grounded && overLip && inside) {
    run.grounded=false;
    if(practice) {
      run.vy=9.4;
      run.airGravity=22;
    } else {
      // Keep the landing on the same deck as late-game speed keeps increasing.
      const range=old.part.gap.end-old.part.gap.start+10;
      const flightTime=range/Math.max(17,run.speed);
      run.vy=6.2/flightTime;
      run.airGravity=20/(flightTime*flightTime);
    }
    run.jumped=true;
    run.events.push({type:"jump"});
  }
  if (run.grounded && !supported) {
    run.grounded=false;
    run.vy=0;
    run.fellThrough=Boolean(inside&&ground.hole);
  }
  if (run.grounded) run.y=floor;
  else {
    run.vy-=(run.jumped?run.airGravity:practice?22:43)*dt;
    run.y+=run.vy*dt;
    if (supported && run.vy<0 && oldY>=floor && run.y<=floor) {
      run.grounded=true;
      run.y=floor;
      run.vy=0;
      run.impact=1;
      run.events.push({type:"land"});
      if(run.jumped && !practice && Math.abs(run.x-ground.center)<ground.half*.42)boost(run,"Clean landing",4,1.1);
      run.jumped=false;
      run.fellThrough=false;
    }
  }
  if (run.y < ground.height-8) run.result=run.fellThrough?"hole":"fall";
  const part=ground.part;
  for (const [index,obstacle] of part.hazards.entries()) {
    const z=part.i*span+obstacle.at, ahead=z-run.z;
    if(Math.abs(ahead)>2.5)continue;
    const road=run.track.surface(z);
    const x=road.center+obstacleX(obstacle,run.elapsed);
    const clearance=Math.max(0,Math.abs(run.x-x)-obstacle.w/2);
    const longitudinal=Math.max(0,Math.abs(ahead)-1.05);
    const elevated=run.y-radius>=deckHeight(road,x)+obstacle.h || run.y+radius<=deckHeight(road,x);
    if(!elevated && Math.hypot(clearance,longitudinal)<radius*.92) {
      run.result="crash";
      return;
    }
    const id=part.i*4+index;
    if(!elevated && ahead< -1.75 && clearance<radius+.45 && !run.passedObstacles.has(id)){
      run.passedObstacles.add(id);
      run.events.push({type:"near"});
      if(!practice && run.grounded)boost(run,"Close call",5,1.2);
    }
  }
  if(run.result)return;
  for (const [index,orb] of part.orbs.entries()) {
    const id=part.i*8+index, z=part.i*span+orb.at;
    if (run.collected.has(id) || Math.abs(z-run.z)>1.35) continue;
    const road=run.track.surface(z);
    if (Math.abs(run.x-road.center-orb.x)<1.45 && Math.abs(run.y-deckHeight(road,road.center+orb.x)-1.2)<1.55) {
      run.collected.add(id);
      run.orbCount++;
      run.events.push({type:"orb"});
      run.orbChain++;
      run.chainUntil=run.elapsed+1.1;
      if(run.orbChain===4){
        run.orbChain=0;
        if(!practice)boost(run,"Crystal streak",6,1.35);
      }
    }
  }
  if(run.grounded) for(const pad of part.boosts){
    const z=part.i*span+pad.at;
    if(oldZ<z && run.z>=z && Math.abs((oldX+run.x)/2-run.track.surface(z).center-pad.x)<(pad.edge?1.08:1.52)){
      boost(run,pad.edge?"Edge pad":"Speed pad",practice?5:pad.edge?15:10,pad.edge?2.1:1.65);
    }
  }
  if(!run.result&&run.z>=finishDistance[run.mode])run.result="finish";
  if(!run.result&&run.mode==="rush"&&run.elapsed>=rushSeconds)run.result="time";
}
