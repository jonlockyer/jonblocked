import {worldAt} from "./worlds.mjs";

const TAU = Math.PI * 2;
export const radius = .68;
export const span = 108;
export const trialEnd = span * 12;
export const modes = {
  descent: "An endless route with faster sections and tighter turns.",
  trial: "Race the same 1,296-meter course and beat your best time.",
  practice: "A gentler version of the endless route. Learn the jumps and turns.",
};
const clamp = (n, min, max) => Math.min(max, Math.max(min, n));

function random(seed) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

export function makeTrack(mode, seed = 2026) {
  const next = random(mode === "trial" ? 230819 : seed);
  const chunks = [];
  const practice = mode === "practice";
  const intro = ["straight","gates","curve","jump","sweep","split","curve","gates"];
  const routes = ["curve","gates","jump","sweep","split","curve","gates","jump"];
  function chunk(index) {
    while (chunks.length <= index) {
      const i = chunks.length;
      const previous = chunks.at(-1);
      const kind = intro[i] ?? routes[(i - intro.length + Math.floor(next() * 3)) % routes.length];
      const sign = next() < .5 ? -1 : 1;
      const difficulty = clamp(i / 20, 0, 1);
      const half = i === 0 ? 6.2 : (practice ? 6 : 5.55) - difficulty * (practice ? .25 : .82);
      const bend = kind === "curve" ? sign * (practice ? 3.1 : 5.15 + difficulty * 2.1) :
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
      const gap = kind === "jump" ? {start:56,end:65+(practice ? 0 : difficulty*4)} : null;
      const boost = kind === "straight" || kind === "curve" ? {at:39,x:kind==="straight"?0:sign*1.7} : null;
      const orbs = [];
      for (let n = 0; n < 4; n++) {
        const at = kind === "jump" ? 32+n*4.6 : 23+n*4.9;
        orbs.push({at,x:kind==="split"?-sign*2.5:kind==="gates"?-sign*2:0});
      }
      chunks.push({i,kind,half,entry:previous?.exit ?? 0,exit:bend,gap,hazards,orbs,boost});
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
      height:-z*.105+Math.sin(z*.036)*.80+ramp,
      gap:Boolean(part.gap && s>=part.gap.start && s<part.gap.end),
    };
  }
  return {chunk,surface};
}

export function obstacleX(obstacle,time) {
  return obstacle.x + (obstacle.shift ?? 0)*Math.sin(time*1.6+(obstacle.phase ?? 0));
}
export function createRun(mode, seed) {
  return {
    world:worldAt(0).id, mode,track:makeTrack(mode,seed),x:0,y:radius,z:0,vx:0,vy:0,speed:0,elapsed:0,
    grounded:true,boostTime:0,orbCount:0,collected:new Set(),events:[],result:null,
  };
}
export function step(run,dt,steer) {
  if (run.result) return;
  const old = run.track.surface(run.z), oldZ = run.z, oldX = run.x, oldY = run.y;
  run.elapsed += dt;
  run.boostTime = Math.max(0,run.boostTime-dt);
  const practice = run.mode==="practice";
  const target = (practice ? 17 : 22) + Math.min(practice ? 11 : 23,run.z/(practice ? 180 : 83)) + (run.boostTime>0 ? 8 : 0);
  run.speed += clamp(target-run.speed,-21*dt,26*dt);
  run.z += run.speed*dt;
  const ground = run.track.surface(run.z);
  const world = worldAt(run.z);
  if (world.id !== run.world) {
    run.world=world.id;
    run.events.push({type:"world",world});
  }
  run.vx += (steer*(practice ? 13.6 : 16.3)-run.vx)*Math.min(1,dt*(run.grounded?8.6:5.9));
  run.x += run.vx*dt;
  const inside = Math.abs(run.x-ground.center) < ground.half+.12;
  const overLip = old.part.gap && old.part===ground.part && old.s<old.part.gap.start && ground.s>=old.part.gap.start;
  if (run.grounded && overLip && inside) {
    run.grounded=false;
    run.vy=10.4;
    run.events.push({type:"jump"});
  }
  if (run.grounded && (!inside || ground.gap)) {
    run.grounded=false;
    run.vy=0;
  }
  if (run.grounded) run.y=ground.height+radius;
  else {
    run.vy-=22*dt;
    run.y+=run.vy*dt;
    const floor=ground.height+radius;
    if (inside && !ground.gap && run.vy<0 && oldY>=floor && run.y<=floor) {
      run.grounded=true;
      run.y=floor;
      run.events.push({type:"land"});
    }
  }
  if (run.y < ground.height-8) run.result="fall";
  const part=ground.part;
  for (const obstacle of part.hazards) {
    const z=part.i*span+obstacle.at;
    if (Math.abs(run.z-z)>1.72) continue;
    const road=run.track.surface(z);
    if (Math.abs(run.x-road.center-obstacleX(obstacle,run.elapsed))<obstacle.w/2+radius*.75 &&
        run.y+radius>road.height && run.y-radius<road.height+obstacle.h) run.result="crash";
  }
  for (const [index,orb] of part.orbs.entries()) {
    const id=part.i*4+index, z=part.i*span+orb.at;
    if (run.collected.has(id) || Math.abs(z-run.z)>1.35) continue;
    const road=run.track.surface(z);
    if (Math.abs(run.x-road.center-orb.x)<1.45 && Math.abs(run.y-road.height-1.2)<1.55) {
      run.collected.add(id);
      run.orbCount++;
      run.events.push({type:"orb"});
    }
  }
  if (part.boost && run.grounded) {
    const z=part.i*span+part.boost.at;
    if (oldZ<z && run.z>=z && Math.abs((oldX+run.x)/2-run.track.surface(z).center-part.boost.x)<1.65) {
      run.boostTime=1.75;
      run.events.push({type:"boost"});
    }
  }
  if (!run.result && run.mode==="trial" && run.z>=trialEnd) run.result="finish";
}
