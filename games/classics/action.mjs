import {clamp, rounded} from "../arcade-studio.mjs";

const twoPi=Math.PI*2;
const opposite={left:"right",right:"left",up:"down",down:"up"};
const vectors={left:[-1,0],up:[0,-1],down:[0,1],right:[1,0]};
function dot(ctx,x,y,r,tint) {
  ctx.fillStyle=tint;ctx.beginPath();ctx.arc(x,y,r,0,twoPi);ctx.fill();
}
function point(event,canvas,api) {
  const box=canvas.getBoundingClientRect();
  return [(event.clientX-box.left)*api.width/box.width,(event.clientY-box.top)*api.height/box.height];
}
function heading(ctx,text,x,y,tint,size=15) {
  ctx.fillStyle=tint;ctx.font="800 "+size+"px system-ui";ctx.textAlign="center";ctx.fillText(text,x,y);
}
function ballArt(ctx,x,y,r,tint,detail) {
  const shine=ctx.createRadialGradient(x-r*.32,y-r*.43,1,x,y,r);
  shine.addColorStop(0,"#ffffff");shine.addColorStop(.37,tint);shine.addColorStop(1,detail);
  dot(ctx,x,y,r,shine);
}

const breakerLayouts=[
  (row,col)=>true,
  (row,col)=>Math.abs(col-4)<=row+1,
  (row,col)=>row%2===0||col%3!==1,
  (row,col)=>Math.abs(col-4)+Math.abs(row-2)<=5,
  (row,col)=>row===0||row===4||col===0||col===8||col===4,
  (row,col)=>(row+col)%3!==2,
  (row,col)=>Math.abs(col-4)>=Math.abs(row-2)||col===4,
  (row,col)=>true,
];
export function brick(api) {
  const {canvas,context:ctx}=api.boardCanvas(), {width,height,theme}=api;
  const pressed=new Set();
  const top=48, paddleY=height-39, radius=8;
  let level, score, lives, bricks, paddle, ball, drops, wide, slow, served, goal, streak, trail;
  function report() {api.stats([["Score",score],["Level / Lives",(level+1)+" / "+lives]]);}
  function loadLevel() {
    bricks=[];
    const pattern=breakerLayouts[level], rows=level===0?4:5;
    for(let y=0;y<rows;y++)for(let x=0;x<9;x++){
      if(!pattern(y,x))continue;
      const hp=level>1&&(x+y*2+level)%4===0?2:1;
      bricks.push({x:23+x*66,y:top+y*29,w:62,h:23,hp,max:hp,row:y});
    }
    paddle=width/2;drops=[];wide=0;slow=0;goal=bricks.length;
    prepare();
  }
  function prepare(){
    ball={x:paddle,y:paddleY-radius-1,vx:0,vy:0};served=false;trail=[];streak=0;
    api.notice("Press Space or Launch to serve.");report();
  }
  function reset(){level=0;score=0;lives=api.mode()===1?5:3;pressed.clear();loadLevel();}
  function launch(){
    if(!api.runActive()||served)return;
    const speed=(api.mode()===1?230:api.mode()===2?345:282)+level*23;
    ball.vx=speed*.29*(paddle<width/2?1:-1);ball.vy=-speed;served=true;
    api.notice("Ricochet off the paddle to set your angle.");
  }
  function paddleWidth(){return (api.mode()===1?124:api.mode()===2?84:101)+(wide>0?57:0);}
  function move(x){const half=paddleWidth()/2;paddle=clamp(x,half+6,width-half-6);}
  function input(key,down) {
    if(key==="launch"&&down)launch();
    if(key==="left"||key==="right"){
      if(down)pressed.add(key);
      else pressed.delete(key);
    }
  }
  function step(dt) {
    wide=Math.max(0,wide-dt);slow=Math.max(0,slow-dt);
    move(paddle+(Number(pressed.has("right"))-Number(pressed.has("left")))*dt*440);
    if(!served){ball.x=paddle;return;}
    const steps=Math.ceil(dt/.006), t=dt/steps*(slow>0?.67:1);
    for(let i=0;i<steps;i++){
      const ox=ball.x, oy=ball.y;
      ball.x+=ball.vx*t;ball.y+=ball.vy*t;
      if(ball.x<radius||ball.x>width-radius){ball.x=clamp(ball.x,radius,width-radius);ball.vx*=-1;}
      if(ball.y<radius){ball.y=radius;ball.vy=Math.abs(ball.vy);}
      if(ball.vy>0&&oy+radius<=paddleY&&ball.y+radius>=paddleY&&Math.abs(ball.x-paddle)<paddleWidth()/2+radius*.6){
        const offset=clamp((ball.x-paddle)/(paddleWidth()/2),-1,1);
        const speed=Math.min(620,Math.hypot(ball.vx,ball.vy)+7);
        ball.vx=Math.sin(offset*1.12)*speed;
        if(Math.abs(ball.vx)<24)ball.vx=offset<0?-24:24;
        ball.vy=-Math.sqrt(speed*speed-ball.vx*ball.vx);ball.y=paddleY-radius-.4;
        streak=0;api.flash("t3",ball.x,paddleY,6);
      }
      const index=bricks.findIndex(b=>ball.x+radius>b.x&&ball.x-radius<b.x+b.w&&ball.y+radius>b.y&&ball.y-radius<b.y+b.h);
      if(index>=0){
        const b=bricks[index];
        if(ox<=b.x-radius||ox>=b.x+b.w+radius){ball.vx*=-1;ball.x=ox;}
        else{ball.vy*=-1;ball.y=oy;}
        b.hp--;
        if(!b.hp){
          bricks.splice(index,1);streak++;score+=100+Math.min(streak-1,5)*25;
          api.flash("t"+(b.row+1),ball.x,ball.y,14);
          if((goal-bricks.length)%8===0){
            const upgrade=(goal-bricks.length)/8+level;
            drops.push({x:b.x+b.w/2,y:b.y,kind:upgrade%6===0?"life":upgrade%2===0?"wide":"slow"});
          }
          api.record(score);report();
          if(!bricks.length){
            if(level===breakerLayouts.length-1)api.finish("Campaign cleared",score+" points · "+lives+" lives left.");
            else api.intermission("Wall "+(level+1)+" cleared",score+" points. Your remaining lives carry over.",()=>{level++;loadLevel();});
            return;
          }
        }else api.flash("t4",ball.x,ball.y,4);
      }
      if(ball.y>height+radius){
        lives--;report();
        if(!lives)api.finish("Out of lives",score+" points · Wall "+(level+1)+".");
        else prepare();
        return;
      }
    }
    if(!theme.reduced){trail.push([ball.x,ball.y]);if(trail.length>9)trail.shift();}
    for(let i=drops.length-1;i>=0;i--){
      const drop=drops[i];drop.y+=dt*126;
      if(Math.abs(drop.y-paddleY)<13&&Math.abs(drop.x-paddle)<paddleWidth()/2+7){
        if(drop.kind==="life"){lives++;report();}
        if(drop.kind==="wide")wide=14;
        if(drop.kind==="slow")slow=10;
        const names={life:"Extra life",wide:"Wide paddle · 14 seconds",slow:"Slow ball · 10 seconds"};
        api.notice(names[drop.kind],"good");api.flash("t4",drop.x,drop.y);drops.splice(i,1);
      }else if(drop.y>height+18)drops.splice(i,1);
    }
  }
  function draw(){
    api.backdrop(ctx,32);
    heading(ctx,"WALL "+(level+1),width/2,28,theme.accent,14);
    const palette=api.colors(), style=api.art();
    for(const b of bricks){
      const tint=palette[(b.row+style*2+level)%8];
      api.capsule(ctx,b.x,b.y,b.w,b.h,tint);
      if(b.hp>1){rounded(ctx,b.x+5,b.y+5,b.w-10,b.h-10,4,null,"#fff9");heading(ctx,"◆",b.x+b.w/2,b.y+17,"#fff",13);}
      else if(b.max>1){ctx.strokeStyle=theme.deep;ctx.beginPath();ctx.moveTo(b.x+31,b.y+1);ctx.lineTo(b.x+22,b.y+10);ctx.lineTo(b.x+40,b.y+b.h);ctx.stroke();}
      if(style===2)rounded(ctx,b.x+7,b.y+b.h-6,b.w-14,2,1,"#fff9");
    }
    if(!theme.reduced)for(const [i,[x,y]] of trail.entries()){
      ctx.globalAlpha=(i+1)/trail.length*.42;dot(ctx,x,y,3+i*.45,theme.t3);
    }
    ctx.globalAlpha=1;
    const w=paddleWidth();
    api.capsule(ctx,paddle-w/2,paddleY,w,16,palette[(2+style*2)%8]);
    for(const drop of drops){
      dot(ctx,drop.x,drop.y,13,drop.kind==="life"?theme.good:theme.t4);
      heading(ctx,drop.kind==="life"?"+":drop.kind==="wide"?"W":"S",drop.x,drop.y+5,theme.deep,15);
    }
    ballArt(ctx,ball.x,ball.y,radius,theme.accent,theme.t5);
  }
  return {canvas,context:ctx,intro:"Break eight walls with ricochets and power-ups.",controls:["left","launch","right"],action:"launch",
    pause:true,reset,step,draw,input,clear:()=>pressed.clear(),
    pointer(event,phase){if(phase==="down"||event.buttons||event.pointerType==="mouse")move(point(event,canvas,api)[0]);}};
}

const arenas=["Orchard","Crosswalk","Rail Yard","Garden Maze","Reactor"];
const arenaWalls=[
  ()=>[],
  n=>Array.from({length:8},(_,i)=>[i<4?6:15,i<4?3+i:n-7+i-4]),
  n=>Array.from({length:12},(_,i)=>[i<6?4+i:n-10+i-6,i<6?4:n-5]),
  n=>Array.from({length:16},(_,i)=>i<8?[4,2+i]:[n-5,n-10+i-8]),
  n=>Array.from({length:20},(_,i)=>i<10?[i+2,6]:[n-12+i-10,n-7]),
];
export function snake(api){
  const {canvas,context:ctx}=api.boardCanvas(),{width,height,theme}=api;
  const n=22, size=17, ox=(width-n*size)/2, oy=40;
  let level, walls, body, direction, queue, food, gold, goldTime, timer, score, eaten, age;
  function report(){api.stats([["Score",score],["Arena",api.mode()===0?level+1:"Endless"]]);}
  function place(){
    const occupied=new Set([...body,...walls].map(p=>p.join(",")));
    const open=Array.from({length:n*n},(_,i)=>[i%n,Math.floor(i/n)]).filter(p=>!occupied.has(p.join(",")));
    food=open.length?open[Math.floor(Math.random()*open.length)]:null;
    gold=(eaten+1)%5===0;goldTime=4;
  }
  function arena(){
    walls=api.mode()===0?arenaWalls[level](n):[];
    body=[[8,11],[7,11],[6,11]];direction="right";queue=[];timer=0;eaten=0;age=0;
    place();report();
    api.notice(api.mode()===0?"Arena "+(level+1)+" · "+arenas[level]+". Eat "+(7+level*2)+" fruit.":"Eat fruit and keep clear of your tail.");
  }
  function reset(){score=0;level=0;arena();}
  function input(key,down){
    if(!down||!vectors[key]||queue.length===2||key===(queue.at(-1)??direction)||key===opposite[queue.at(-1)??direction])return;
    queue.push(key);
  }
  function step(dt){
    age+=dt;timer+=dt;
    if(gold){goldTime-=dt;if(goldTime<=0)gold=false;}
    const interval=Math.max(.059,.151-level*.013-eaten*.003-(api.mode()===2?.018:0));
    if(timer<interval)return;
    timer-=interval;
    direction=queue.shift()??direction;
    const [dx,dy]=vectors[direction], next=[body[0][0]+dx,body[0][1]+dy];
    if(api.mode()===2){next[0]=(next[0]+n)%n;next[1]=(next[1]+n)%n;}
    const same=(a,b)=>a&&b&&a[0]===b[0]&&a[1]===b[1];
    const eat=same(next,food), scan=eat?body:body.slice(0,-1);
    if(next.some(x=>x<0||x>=n)||scan.some(p=>same(next,p))||walls.some(p=>same(next,p))){
      api.finish("Run over",score+" points · "+body.length+" segments.");return;
    }
    body.unshift(next);
    if(!eat){body.pop();return;}
    score+=gold?35:10;eaten++;
    api.record(score);report();
    api.flash(gold?"t4":"good",ox+food[0]*size,oy+food[1]*size);
    if(api.mode()===0&&eaten>=7+level*2){
      if(level===arenas.length-1)api.finish("All arenas cleared",score+" points.");
      else api.intermission(arenas[level]+" cleared",score+" points. Next up · "+arenas[level+1]+".",()=>{level++;arena();});
    }else {
      api.notice(gold?"Gold fruit · +35":"Fruit collected · +10","good");place();
      if(!food)api.finish("Board filled",score+" points.");
    }
  }
  function draw(){
    api.backdrop(ctx,32);
    const style=api.art(), palette=api.colors();
    rounded(ctx,ox-7,oy-7,n*size+14,n*size+14,12,theme.deep,theme.edge);
    for(let row=0;row<n;row++)for(let col=0;col<n;col++){
      if((row+col)%2===0)rounded(ctx,ox+col*size,oy+row*size,size-1,size-1,2,theme.panel);
    }
    for(const [x,y] of walls)api.capsule(ctx,ox+x*size+1,oy+y*size+1,size-2,size-2,theme.t1);
    for(let i=body.length-1;i>=0;i--){
      const [x,y]=body[i], color=palette[(style*2+(i===0?2:i%3))%8], atX=ox+x*size, atY=oy+y*size;
      if(style===2)api.capsule(ctx,atX+1,atY+1,size-1,size-1,color);
      else if(style===1){
        ctx.shadowColor=color;ctx.shadowBlur=7;rounded(ctx,atX+1,atY+1,size-1,size-1,6,color);ctx.shadowBlur=0;
      }else{
        rounded(ctx,atX+1,atY+1,size-1,size-1,6,color);
        rounded(ctx,atX+4,atY+3,size-8,3,2,"#ffffff80");
      }
      if(i===0){
        const [dx,dy]=vectors[direction];
        for(const side of [-1,1])dot(ctx,atX+size/2+dx*3+dy*side*3,atY+size/2+dy*3+dx*side*3,1.8,theme.deep);
      }
    }
    if(food){
      const r=theme.reduced?6.3:6.2+Math.sin(age*7)*.9;
      const x=ox+(food[0]+.5)*size,y=oy+(food[1]+.5)*size;
      ballArt(ctx,x,y,r,gold?theme.t4:theme.t1,theme.glow);
      rounded(ctx,x,y-8,5,3,1,theme.good);
    }
    heading(ctx,api.mode()===0?arenas[level]:api.mode()===2?"Wrap":"Classic",width/2,24,theme.accent,16);
  }
  return {canvas,context:ctx,intro:"Explore five arenas or chase a high score in Classic and Wrap.",
    controls:["left","up","down","right"],swipe:true,pause:true,reset,step,draw,input};
}

const routes=["Horizon","Sunken Gardens","Cloud Towers","Afterglow","Upper Orbit"];
export function glide(api) {
  const {canvas,context:ctx}=api.boardCanvas(),{width,height,theme}=api;
  const pilot=145, finishAt=50;
  let flight, y, vy, time, distance, gates, nextGate, cleared, rings, score, combo, stage, tail;
  function report(){api.stats([["Gates",cleared+" / "+finishAt],["Score",score]]);}
  function reset(){
    flight=false;y=height*.47;vy=0;time=0;distance=0;gates=[];nextGate=0;
    cleared=0;rings=0;score=0;combo=0;stage=0;tail=[];
    addGate(445);addGate(710);report();
    api.notice("Tap, press Space, or use Lift to take off.");
  }
  function lift(){
    if(!api.runActive())return;
    flight=true;vy=api.mode()===1?-240:-265;
  }
  function addGate(x){
    const index=nextGate++;
    const tier=Math.min(Math.floor(index/10),routes.length-1);
    const size=(api.mode()===1?208:api.mode()===2?148:178)-tier*(api.mode()===1?8:api.mode()===2?12:11);
    const swing=(api.mode()===1?3:10)+tier*7;
    const center=height/2+Math.sin(index*1.61)*(41+tier*7)+(Math.random()-.5)*38;
    gates.push({x,size,center,index,swing,passed:false,reward:true});
  }
  function gateCenter(gate){
    return gate.center+Math.sin(time*(1.23+stage*.14)+gate.index)*gate.swing;
  }
  function step(dt){
    if(!flight)return;
    time+=dt;
    vy+=dt*(api.mode()===1?630:api.mode()===2?845:745);
    y+=vy*dt;
    const speed=(api.mode()===1?155:api.mode()===2?211:181)+stage*23;
    distance+=dt*speed;
    if(!theme.reduced){tail.push({y});if(tail.length>13)tail.shift();}
    for(const gate of gates){
      gate.x-=speed*dt;
      const center=gateCenter(gate), reach=Math.abs(y-center);
      if(Math.abs(gate.x-pilot)<34&&reach>gate.size/2-9){
        api.finish("Flight ended",score+" points · "+cleared+" gates · "+rings+" rings.");return;
      }
      if(gate.reward&&Math.hypot(gate.x-pilot,y-center)<25){
        gate.reward=false;rings++;score+=30;api.record(score);report();
        api.flash("t4",pilot,y,13);api.notice("Ring collected · +30","good");
      }
      if(!gate.passed&&gate.x<pilot-32){
        gate.passed=true;cleared++;
        combo=reach<gate.size*.22?combo+1:0;
        score+=10+Math.min(10,combo)*3;
        api.record(score);report();
        const nextStage=Math.floor(cleared/10);
        if(cleared>=finishAt){api.finish("Expedition complete",score+" points · "+rings+" rings.");return;}
        if(nextStage>stage){
          stage=nextStage;api.notice("Entering "+routes[stage]+" · gates are getting tighter.","good");api.flash("t5",pilot,y,24);
        }else if(combo>1)api.notice(combo+" clean gates in a row.","good");
      }
    }
    if(gates[0].x<-55){gates.shift();addGate(gates.at(-1).x+Math.max(217,267-stage*10));}
    if(y<11||y>height-17)api.finish("Flight ended",score+" points · "+cleared+" gates · "+rings+" rings.");
  }
  function draw(){
    api.backdrop(ctx,48);
    const palette=api.colors(), tint=palette[(stage+2)%8];
    const sunX=width*.76,sunY=height*.26;
    ctx.globalAlpha=.18;dot(ctx,sunX,sunY,48,tint);ctx.globalAlpha=1;
    for(let layer=0;layer<3;layer++){
      const offset=theme.reduced?0:distance*(layer+1)*.12;
      ctx.beginPath();ctx.moveTo(0,height);
      for(let x=0;x<=width;x+=4){
        const sample=x+offset;
        const wave=Math.sin(sample*.011+layer*1.7)*23+Math.sin(sample*.026)*11;
        const shape=stage===2||stage===4?Math.floor((wave+Math.sin(Math.floor(sample/35))*33)/10)*10:wave;
        ctx.lineTo(x,height-41-layer*45-shape);
      }
      ctx.lineTo(width,height);ctx.closePath();ctx.globalAlpha=.14+layer*.085;
      ctx.fillStyle=palette[(stage+layer)%8];ctx.fill();
    }
    ctx.globalAlpha=1;
    for(const gate of gates){
      const center=gateCenter(gate), low=center-gate.size/2, high=center+gate.size/2;
      for(const [at,length] of [[-9,low+9],[high,height-high+10]]){
        api.capsule(ctx,gate.x-25,at,50,length,tint);
        for(let yy=at+21;yy<at+length-10;yy+=24)rounded(ctx,gate.x-15,yy,30,3,1,theme.edge);
      }
      if(gate.reward){
        ctx.lineWidth=4;ctx.strokeStyle=theme.t4;ctx.beginPath();ctx.arc(gate.x,center,12,0,twoPi);ctx.stroke();ctx.lineWidth=1;
        dot(ctx,gate.x,center,3,"#fff7");
      }
    }
    if(!theme.reduced)for(const [index,p] of tail.entries()){
      ctx.globalAlpha=(index+1)/tail.length*.48;
      dot(ctx,pilot-(tail.length-index)*5,p.y,2+(index+1)*.25,theme.accent);
    }
    ctx.globalAlpha=1;
    ctx.save();ctx.translate(pilot,y);ctx.rotate(theme.reduced?0:clamp(vy*.0015,-.45,.57));
    const style=api.art(), hull=palette[(style*2+2)%8];
    ctx.fillStyle=hull;ctx.strokeStyle="#fff9";ctx.lineWidth=1.8;ctx.beginPath();
    if(style===0){ctx.moveTo(-28,-12);ctx.lineTo(22,-1);ctx.lineTo(-8,16);ctx.lineTo(-10,3);}
    if(style===1){ctx.moveTo(-24,0);ctx.lineTo(-7,-18);ctx.lineTo(21,0);ctx.lineTo(-7,16);}
    if(style===2){ctx.moveTo(-23,-6);ctx.lineTo(-5,-14);ctx.lineTo(24,0);ctx.lineTo(-5,14);ctx.lineTo(-23,6);}
    ctx.closePath();ctx.fill();ctx.stroke();dot(ctx,0,0,3.5,theme.deep);ctx.restore();
    heading(ctx,routes[stage],width/2,27,theme.accent,16);
  }
  return {canvas,context:ctx,intro:"Fly through five regions and 50 moving gates.",controls:["lift"],action:"lift",
    pause:true,reset,draw,step,input(key,down){if(down&&(key==="lift"||key==="up"))lift();},
    pointer(event,phase){if(phase==="down")lift();}};
}

const zones=Array.from({length:9},(_,i)=>[114+i%3*206,86+Math.floor(i/3)*143]);
export function tap(api){
  const {canvas,context:ctx}=api.boardCanvas(),{width,height,theme}=api;
  let started, level, time, score, streak, hits, goal, targets, spawnIn, correct, shots;
  function report(){api.stats([["Score",score],["Time / Hits",Math.max(0,Math.ceil(time))+"s / "+hits+"/"+goal]]);}
  function reset(run){started=run;level=0;score=0;correct=0;shots=0;wave();}
  function wave(){
    time=api.mode()===2?18:24;
    streak=0;hits=0;goal=12+level*4;targets=[];spawnIn=0;
    if(started)spawn();
    report();api.notice("Wave "+(level+1)+" · hit "+goal+" targets.");
  }
  function spawn(){
    const open=zones.flatMap((_,i)=>targets.some(t=>t.zone===i)?[]:[i]);
    if(!open.length)return;
    const zone=open[Math.floor(Math.random()*open.length)];
    const roll=Math.random(),life=(api.mode()===2?1.44:2.0)-level*.14;
    const gold=Math.random()>.77;
    targets.push({zone,life,max:life,age:0,phase:Math.random()*twoPi,
      kind:roll<.20&&targets.some(t=>t.kind!=="decoy")?"decoy":gold?"gold":"normal"});
  }
  function targetPosition(t){
    const [x,y]=zones[t.zone];
    const amount=theme.reduced?0:12+level*5;
    return [x+Math.sin(t.age*(3+level*.45)+t.phase)*amount,y+Math.cos(t.age*2.5+t.phase)*amount*.65];
  }
  function hit(index){
    shots++;
    const target=targets[index];
    if(!target||target.kind==="decoy"){
      streak=0;
      score=Math.max(0,score-(api.mode()===1?20:target?12:4));
      if(target)targets.splice(index,1);
      api.notice(target?"Decoy hit · streak lost.":"Miss · streak lost.","bad");report();return;
    }
    targets.splice(index,1);streak++;hits++;correct++;
    const [x,y]=targetPosition(target), points=(target.kind==="gold"?34:12)+Math.min(streak-1,12)*3;
    score+=points;api.record(score);report();
    api.flash(target.kind==="gold"?"t4":"t3",x,y,16);
    api.notice((streak>1?streak+" hit streak · ":"")+"+"+points+" points","good");
    if(hits<goal)return;
    const accuracy=Math.round(correct/shots*100);
    if(level===5)api.finish("All waves cleared",score+" points · "+accuracy+"% accuracy.");
    else api.intermission("Wave "+(level+1)+" cleared",score+" points · "+accuracy+"% accuracy.",()=>{level++;wave();});
  }
  function step(dt){
    time-=dt;spawnIn-=dt;
    for(const t of targets)t.age+=dt;
    targets=targets.filter(t=>t.age<t.life);
    if(spawnIn<=0&&targets.length<2+Math.floor(level/2)){
      spawn();spawnIn=Math.max(.21,(api.mode()===2?.48:.67)-level*.065);
    }
    if(time<=0){api.finish("Time’s up",score+" points · Wave "+(level+1)+".");return;}
    report();
  }
  function draw(){
    api.backdrop(ctx,36);
    const style=api.art(), size=37-level*2;
    for(const [i,[x,y]] of zones.entries()){
      rounded(ctx,x-66,y-56,132,112,15,theme.panel,theme.edge);
      heading(ctx,String(i+1),x-50,y-33,theme.muted,13);
    }
    for(const t of targets){
      const [x,y]=targetPosition(t), color=t.kind==="decoy"?theme.bad:t.kind==="gold"?theme.t4:theme.t3;
      ctx.lineWidth=3;ctx.strokeStyle=color;
      ctx.beginPath();ctx.arc(x,y,size+6,-Math.PI/2,-Math.PI/2+(1-t.age/t.max)*twoPi);ctx.stroke();
      ctx.fillStyle=color;ctx.beginPath();
      if(style===0)ctx.arc(x,y,size-4,0,twoPi);
      else{
        const count=style===1?10:6;
        for(let i=0;i<count;i++){
          const a=i*twoPi/count-Math.PI/2,r=style===1&&i%2?size*.53:size;
          ctx.lineTo(x+Math.cos(a)*r,y+Math.sin(a)*r);
        }
        ctx.closePath();
      }
      ctx.fill();
      dot(ctx,x,y,style===0?size*.53:size*.36,theme.deep);
      if(t.kind==="normal")dot(ctx,x,y,7,color);
      else heading(ctx,t.kind==="gold"?"★":"×",x,y+8,color,25);
    }
  }
  return {canvas,context:ctx,intro:"Clear six waves of fast targets and avoid red decoys.",pause:true,reset,draw,step,
    key(event){
      const zone=Number(event.key)-1;
      if(!Number.isInteger(zone)||zone<0||zone>8||event.repeat)return false;
      hit(targets.findIndex(t=>t.zone===zone));return true;
    },
    pointer(event,phase){
      if(phase!=="down")return;
      const [x,y]=point(event,canvas,api);
      hit(targets.findIndex(t=>{const [tx,ty]=targetPosition(t);return Math.hypot(x-tx,y-ty)<41-level*2;}));
    }};
}
