export const width=400, height=482, floor=466, wall=12, limitLine=83, dropY=39;
export const fruit=[
  {name:"Blueberry",r:13,light:"#9abaff",base:"#5661cc",shade:"#28256c",leaf:"#91b3ed",shape:"berry"},
  {name:"Cherry",r:18,light:"#ff999b",base:"#db344b",shade:"#771933",leaf:"#9ec662",shape:"cherry"},
  {name:"Lime",r:23,light:"#edfc9d",base:"#8fc641",shade:"#3d872a",leaf:"#a9d465",shape:"lime"},
  {name:"Apricot",r:29,light:"#ffe0a2",base:"#efa050",shade:"#b45239",leaf:"#a0ba52",shape:"apricot"},
  {name:"Mandarin",r:35,light:"#ffda87",base:"#f79236",shade:"#ae411e",leaf:"#81b85d",shape:"citrus"},
  {name:"Apple",r:42,light:"#ffa3a7",base:"#e55764",shade:"#84283f",leaf:"#7fb360",shape:"apple"},
  {name:"Pear",r:49,light:"#f3f4ad",base:"#bdc563",shade:"#6d903d",leaf:"#81a44a",shape:"pear"},
  {name:"Plum",r:56,light:"#e1aafe",base:"#a15bb6",shade:"#582761",leaf:"#b5bb67",shape:"plum"},
  {name:"Grapefruit",r:64,light:"#ffb6ac",base:"#e97b66",shade:"#b44756",leaf:"#98be5d",shape:"citrus"},
  {name:"Cantaloupe",r:72,light:"#f8e5a9",base:"#c5ae69",shade:"#8c8048",leaf:"#9aa35f",shape:"melon"},
  {name:"Moon melon",r:83,light:"#b3e596",base:"#65a866",shade:"#285d52",leaf:"#bdcf84",shape:"moon"},
];
export const clamp=(value,low,high)=>Math.max(low,Math.min(high,value));
export const stepTime=1/120;
export const topTier=fruit.length-1;
export const points=tier=>(tier+1)*(tier+2)/2*5;

function drawNext(run){
  run.seed=(Math.imul(run.seed,1664525)+1013904223)>>>0;
  const value=run.seed/4294967296;
  return value<.4?0:value<.69?1:value<.89?2:3;
}
export function newRun(seed){
  const run={seed:seed>>>0,items:[],queue:[],score:0,highest:0,drops:0,merges:0,bouquets:0,
    chain:0,chainTime:0,cooldown:0,danger:0,over:false,nextId:1};
  while(run.queue.length<3)run.queue.push(drawNext(run));
  return run;
}
function body(run,tier,x,y){
  return {id:run.nextId++,tier,x,y,vx:0,vy:0,angle:0,spin:0,age:0,lock:0};
}
export function drop(run,x){
  if(run.over||run.cooldown>0||run.items.length>=120)return false;
  const tier=run.queue[0], r=fruit[tier].r;
  const center=clamp(x,wall+r,width-wall-r);
  if(run.items.some(item=>Math.hypot(item.x-center,item.y-dropY)<fruit[item.tier].r+r-1))return false;
  run.queue.shift();
  run.queue.push(drawNext(run));
  const item=body(run,tier,center,dropY);
  item.vy=85;
  run.items.push(item);
  run.drops++;
  run.highest=Math.max(run.highest,tier);
  run.cooldown=.48;
  run.chain=0;
  run.chainTime=0;
  return true;
}
function bounds(item){
  const r=fruit[item.tier].r;
  const x=clamp(item.x,wall+r,width-wall-r);
  if(x!==item.x){item.x=x;item.vx*=-.1;item.spin*=.65;}
  if(item.y+r>=floor){
    item.y=floor-r;
    item.vy=item.vy>75?-item.vy*.15:Math.min(0,item.vy);
    item.vx*=.86;item.spin*=.91;
  }
}
function merge(run,a,b){
  const tier=a.tier+1, harvest=tier>topTier;
  const x=(a.x+b.x)/2, y=(a.y+b.y)/2;
  run.chain=run.chainTime>0?run.chain+1:1;
  run.chainTime=.94;
  const score=points(harvest?topTier:tier)*Math.min(4,run.chain)*(harvest?3:1);
  run.score+=score;
  run.merges++;
  run.highest=Math.max(run.highest,Math.min(tier,topTier));
  if(harvest){run.bouquets++;return {x,y,tier:topTier,score,chain:run.chain,harvest};}
  const next=body(run,tier,x,y);
  next.vx=(a.vx+b.vx)*.38;
  next.vy=Math.min(25,(a.vy+b.vy)*.36)-22;
  next.angle=(a.angle+b.angle)/2;
  next.spin=(a.spin+b.spin)*.45;
  next.lock=.115;
  next.age=.15;
  bounds(next);
  run.items.push(next);
  return {x:next.x,y:next.y,tier,score,chain:run.chain,harvest};
}
export function tick(run,dt=stepTime){
  if(run.over)return [];
  const events=[];
  run.cooldown=Math.max(0,run.cooldown-dt);
  run.chainTime=Math.max(0,run.chainTime-dt);
  for(const item of run.items){
    item.vy=Math.min(920,item.vy+1100*dt);
    item.vx*=.996;
    item.x+=item.vx*dt;item.y+=item.vy*dt;
    item.spin*=.985;
    item.angle+=item.spin*dt;
    item.age=Math.min(3,item.age+dt);
    item.lock=Math.max(0,item.lock-dt);
    bounds(item);
  }
  const removed=new Set();
  for(let pass=0;pass<5;pass++){
    const end=run.items.length;
    for(let i=0;i<end;i++){
      const a=run.items[i], ra=fruit[a.tier].r;
      if(removed.has(a))continue;
      for(let j=i+1;j<end;j++){
        const b=run.items[j];
        if(removed.has(b))continue;
        const rb=fruit[b.tier].r, span=ra+rb;
        const x=b.x-a.x,y=b.y-a.y;
        if(Math.abs(x)>=span||Math.abs(y)>=span)continue;
        const d=Math.hypot(x,y);
        if(d>=span)continue;
        if(a.tier===b.tier&&!a.lock&&!b.lock){
          removed.add(a);removed.add(b);
          events.push(merge(run,a,b));
          break;
        }
        const nx=d?x/d:1, ny=d?y/d:0;
        const ma=1/(ra*ra), mb=1/(rb*rb), overlap=(span-d-.04)/(ma+mb);
        a.x-=nx*overlap*ma;a.y-=ny*overlap*ma;
        b.x+=nx*overlap*mb;b.y+=ny*overlap*mb;
        const dx=b.vx-a.vx, dy=b.vy-a.vy, normal=dx*nx+dy*ny;
        if(normal<0){
          const impulse=-normal*(normal< -120?1.12:1)/(ma+mb);
          const slide=clamp((dx*ny-dy*nx)*.12/(ma+mb),-impulse*.27,impulse*.27);
          const fx=impulse*nx-slide*ny,fy=impulse*ny+slide*nx;
          a.vx-=fx*ma;a.vy-=fy*ma;b.vx+=fx*mb;b.vy+=fy*mb;
          a.spin=clamp(a.spin+slide*ma/ra,-4,4);
          b.spin=clamp(b.spin+slide*mb/rb,-4,4);
        }
      }
    }
    for(const item of run.items)if(!removed.has(item))bounds(item);
  }
  if(removed.size)run.items=run.items.filter(item=>!removed.has(item));
  const crowded=run.items.some(item=>item.age>.82&&item.y-fruit[item.tier].r<limitLine&&Math.abs(item.vy)<100);
  run.danger=clamp(run.danger+(crowded?dt:-dt*2),0,2.6);
  if(run.danger>=2.6||run.items.length>=120)run.over=true;
  return events;
}

export function restore(saved){
  const queue=saved?.queue, items=saved?.items;
  const natural=(n,max=Number.MAX_SAFE_INTEGER)=>Number.isSafeInteger(n)&&n>=0&&n<=max;
  if(!Array.isArray(queue)||queue.length!==3||!queue.every(tier=>natural(tier,3))||
    !Array.isArray(items)||items.length>120||!natural(saved.seed,4294967295))return null;
  const run=newRun(saved.seed);
  run.seed=saved.seed;
  run.queue=queue.slice();
  const ids=new Set();
  for(const value of items){
    if(!natural(value?.tier,topTier)||!natural(value.id,10000000)||ids.has(value.id)||
      !["x","y","vx","vy","angle","spin","age","lock"].every(key=>Number.isFinite(value[key])))return null;
    const item=body(run,value.tier,clamp(value.x,0,width),clamp(value.y,0,height));
    Object.assign(item,{id:value.id,vx:clamp(value.vx,-920,920),vy:clamp(value.vy,-920,920),angle:value.angle%(Math.PI*2),
      spin:clamp(value.spin,-8,8),age:clamp(value.age,0,3),lock:clamp(value.lock,0,.12)});
    bounds(item);ids.add(item.id);run.items.push(item);
  }
  run.nextId=Math.max(0,...ids)+1;
  for(const key of ["score","highest","drops","merges","bouquets","chain"])if(natural(saved[key]))run[key]=saved[key];
  run.highest=Math.max(...items.map(item=>item.tier),clamp(run.highest,0,topTier));
  run.danger=Number.isFinite(saved.danger)?clamp(saved.danger,0,2.6):0;
  run.cooldown=Number.isFinite(saved.cooldown)?clamp(saved.cooldown,0,.48):0;
  run.over=saved.over===true||run.danger>=2.6;
  return run;
}
