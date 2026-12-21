export const width=900, height=480, radius=11;
export const rail={left:43,right:857,top:43,bottom:437};
export const pockets=[
  {x:50,y:49,r:23},{x:450,y:40,r:21},{x:850,y:49,r:23},
  {x:50,y:431,r:23},{x:450,y:440,r:21},{x:850,y:431,r:23},
];
const ball=(id,x,y)=>({id,x,y,vx:0,vy:0,pocket:-1});
export const group=id=>id>8?"stripes":id===8?"eight":"solids";
export const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
export const limit=(n,low,high)=>Math.max(low,Math.min(high,n));
export const active=balls=>balls.filter(b=>b.pocket<0);

export function rack(){
  const order=[1,10,3,11,8,4,5,12,6,14,2,13,7,9,15];
  const balls=[ball(0,247,240)];
  let index=0;
  for(let col=0;col<5;col++)for(let row=0;row<=col;row++){
    balls.push(ball(order[index++],628+col*19.55,240+(row-col/2)*22.35));
  }
  return balls;
}
export function validSpot(balls,point,id=0){
  return point.x>=rail.left+radius+3&&point.x<=rail.right-radius-3&&
    point.y>=rail.top+radius+3&&point.y<=rail.bottom-radius-3&&
    pockets.every(p=>distance(p,point)>p.r+7)&&active(balls).every(b=>b.id===id||distance(b,point)>radius*2+1);
}
export function spot(balls,id){
  for(let offset=0;offset<380;offset+=24){
    for(const x of [618-offset,618+offset]){
      const point={x,y:240};
      if(validSpot(balls,point,id))return point;
    }
  }
  for(let y=rail.top+30;y<rail.bottom-25;y+=22){
    for(let x=rail.left+30;x<rail.right-25;x+=22){
      const point={x,y};
      if(validSpot(balls,point,id))return point;
    }
  }
  return {x:247,y:210};
}
export function place(balls,id,point){
  if(!validSpot(balls,point,id))return false;
  Object.assign(balls.find(b=>b.id===id),{...point,pocket:-1,vx:0,vy:0});
  return true;
}

export function hit(balls,angle,power,spin={x:0,y:0}){
  const cue=balls[0], speed=90+power*12;
  cue.vx=Math.cos(angle)*speed;
  cue.vy=Math.sin(angle)*speed;
  return {first:null,rail:false,potted:[],english:spin.x,follow:-spin.y};
}
export function simulate(balls,shot,dt){
  // Rolling resistance brings slow balls to rest, even on a soft break.
  const friction=Math.exp(-.58*dt);
  shot.english*=Math.exp(-1.05*dt);
  shot.follow*=Math.exp(-1.25*dt);
  for(const b of active(balls)){
    b.x+=b.vx*dt; b.y+=b.vy*dt;
    const drag=friction*Math.max(0,1-38*dt/(Math.hypot(b.vx,b.vy)||1));
    b.vx*=drag; b.vy*=drag;
    if(Math.hypot(b.vx,b.vy)<6){b.vx=0;b.vy=0;}
    const i=pockets.findIndex(p=>distance(b,p)<p.r);
    if(i>=0){
      b.pocket=i; b.vx=0; b.vy=0; shot.potted.push(b.id);
      continue;
    }
    const x=limit(b.x,rail.left+radius,rail.right-radius);
    const y=limit(b.y,rail.top+radius,rail.bottom-radius);
    if(x!==b.x){
      if(!b.id){b.vy+=shot.english*b.vx*.39;shot.english*=.52;}
      b.x=x;b.vx*=-.78;if(shot.first!==null)shot.rail=true;
    }
    if(y!==b.y){
      if(!b.id){b.vx-=shot.english*b.vy*.39;shot.english*=.52;}
      b.y=y;b.vy*=-.78;if(shot.first!==null)shot.rail=true;
    }
  }
  const live=active(balls);
  for(let i=0;i<live.length;i++)for(let j=i+1;j<live.length;j++){
    const a=live[i], b=live[j], dx=b.x-a.x, dy=b.y-a.y, length=Math.hypot(dx,dy);
    if(length>=radius*2)continue;
    const nx=length?dx/length:1, ny=length?dy/length:0;
    const relative=(a.vx-b.vx)*nx+(a.vy-b.vy)*ny;
    const correction=(radius*2-length)/2;
    a.x-=nx*correction; a.y-=ny*correction; b.x+=nx*correction; b.y+=ny*correction;
    if(relative<=0)continue;
    if(a.id===0&&shot.first===null){
      shot.first=b.id;
      const kick=shot.follow*relative*.43;
      a.vx+=nx*kick; a.vy+=ny*kick;
    }
    shot.impact=Math.max(shot.impact||0,relative);
    const impulse=relative*.975;
    a.vx-=nx*impulse; a.vy-=ny*impulse; b.vx+=nx*impulse; b.vy+=ny*impulse;
  }
}
export const moving=balls=>balls.some(b=>b.vx||b.vy);

export function targets(balls,assigned){
  const objects=active(balls).filter(b=>b.id);
  if(!assigned)return objects.filter(b=>b.id!==8);
  const same=objects.filter(b=>group(b.id)===assigned);
  return same.length?same:objects.filter(b=>b.id===8);
}
export function finish(shot,{opening,groups,turn,legal}){
  const goals=shot.potted.filter(id=>id!==0&&id!==8);
  let foul="";
  if(shot.potted.includes(0))foul="Scratch";
  else if(!legal.includes(shot.first))foul=shot.first===null?"No object ball hit":"Wrong ball first";
  else if(!shot.potted.length&&!shot.rail)foul="No ball reached a cushion";
  if(shot.potted.includes(8)&&!opening){
    return {winner:!foul&&legal.includes(8)?turn:1-turn,foul,eight:true,again:false};
  }
  if(!opening&&!foul&&!groups[turn]&&goals.length){
    groups[turn]=group(goals[0]);
    groups[1-turn]=groups[turn]==="solids"?"stripes":"solids";
  }
  const again=!foul&&goals.some(id=>!groups[turn]||group(id)===groups[turn]);
  return {winner:null,foul,again,respotted:opening&&shot.potted.includes(8)};
}

function clearance(balls,a,b,ignore,required=radius*2+.75){
  const dx=b.x-a.x,dy=b.y-a.y,len=dx*dx+dy*dy;
  return active(balls).filter(ball=>!ignore.includes(ball.id)).every(ball=>{
    const t=len?limit(((ball.x-a.x)*dx+(ball.y-a.y)*dy)/len,0,1):0;
    return Math.hypot(ball.x-a.x-dx*t,ball.y-a.y-dy*t)>required;
  });
}
export function aimGuide(balls,angle){
  const cue=balls[0], x=Math.cos(angle), y=Math.sin(angle);
  const rails=[x>0?(rail.right-radius-cue.x)/x:(rail.left+radius-cue.x)/x,
    y>0?(rail.bottom-radius-cue.y)/y:(rail.top+radius-cue.y)/y].filter(n=>n>=0&&Number.isFinite(n));
  let length=Math.min(...rails);
  let target=null;
  for(const b of active(balls).slice(1)){
    const dx=b.x-cue.x, dy=b.y-cue.y, forward=dx*x+dy*y, perpendicular=dx*y-dy*x;
    if(forward<=0||Math.abs(perpendicular)>=radius*2)continue;
    const t=forward-Math.sqrt((radius*2)**2-perpendicular**2);
    if(t>-.05&&t<length){length=Math.max(0,t);target=b;}
  }
  return {end:{x:cue.x+x*length,y:cue.y+y*length},target};
}
export function plan(balls,legal,difficulty,rng=Math.random){
  const cue=balls[0], options=[];
  for(const target of legal)for(const pocket of pockets){
    const length=distance(target,pocket), nx=(pocket.x-target.x)/length, ny=(pocket.y-target.y)/length;
    const ghost={x:target.x-nx*radius*2,y:target.y-ny*radius*2};
    if(ghost.x<rail.left+radius||ghost.x>rail.right-radius||ghost.y<rail.top+radius||ghost.y>rail.bottom-radius)continue;
    const travel=distance(cue,ghost);
    if(travel<2)continue;
    const cut=((ghost.x-cue.x)*nx+(ghost.y-cue.y)*ny)/travel;
    if(cut<.28||!clearance(balls,cue,ghost,[0,target.id])||!clearance(balls,target,pocket,[0,target.id]))continue;
    const power=limit(Math.ceil((140+travel*.75+length*.94/cut-90)/12),32,85);
    options.push({angle:Math.atan2(ghost.y-cue.y,ghost.x-cue.x),power,score:cut*210-travel*.12-length*.29});
  }
  options.sort((a,b)=>b.score-a.score);
  const error={club:.076,pro:.035,master:.012}[difficulty];
  if(options.length){
    const shot=options[Math.min(options.length-1,Math.floor(rng()*(difficulty==="club"?3:1)))];
    return {...shot,angle:shot.angle+(rng()-.5)*error};
  }
  const direct=legal.map(target=>({
    distance:distance(target,cue),angle:Math.atan2(target.y-cue.y,target.x-cue.x),target,
  })).sort((a,b)=>a.distance-b.distance);
  const shot=direct.find(s=>aimGuide(balls,s.angle).target===s.target)||direct[0];
  return {angle:(shot?.angle??0)+(rng()-.5)*error,power:shot?limit(37+shot.distance*.07,42,78):58};
}
const drills=[
  {name:"Straight to the corner",cue:[283,281],objects:[[1,620,386]]},
  {name:"Side pocket",cue:[456,324],objects:[[2,453,163]]},
  {name:"Short cut",cue:[378,251],objects:[[3,538,325]]},
  {name:"Long diagonal",cue:[697,314],objects:[[4,461,217]]},
  {name:"Two-ball position",cue:[328,274],objects:[[5,580,376],[6,491,134]]},
  {name:"Three-ball clearance",cue:[313,253],objects:[[7,641,361],[9,515,124],[10,198,157]]},
];
export function drillAt(index){
  const drill=drills[index];
  return {name:drill.name,balls:[ball(0,...drill.cue),...drill.objects.map(values=>ball(...values))]};
}
export const drillCount=drills.length;
