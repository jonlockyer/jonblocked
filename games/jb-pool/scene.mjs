import * as T from "./vendor/three.mjs";
import {pockets,radius,limit} from "./engine.mjs?v=club2";
import {ballSkin,cues,felt,finishes,guide,overhead,paint,playArea} from "./art.mjs?v=club2";

const V=T.Vector3, PI=Math.PI;
const basic=params=>new T.MeshBasicMaterial(params);
const enamel=(color,shininess=28,specular=0x444444,extra={})=>new T.MeshPhongMaterial({color,shininess,specular,...extra});
function texture(canvas){
  const map=new T.CanvasTexture(canvas);
  map.colorSpace=T.SRGBColorSpace;
  return map;
}
function mesh(parent,geometry,material,x,y,z){
  const m=new T.Mesh(geometry,material);
  m.position.set(x,y,z);parent.add(m);
  return m;
}
function panel(parent,x,y,z,w,h,d,material,r=0){
  const geo=r?new T.RoundedBoxGeometry(w,h,d,2,r):new T.BoxGeometry(w,h,d);
  return mesh(parent,geo,material,x,y,z);
}
function sheet(parent,x,y,z,w,h,material){
  const m=mesh(parent,new T.PlaneGeometry(w,h),material,x,y,z);
  m.rotation.x=-PI/2;
  return m;
}
function reflection(){
  // Six softbox images form a tiny studio environment around every ball.
  const cube=new T.CubeTexture(Array.from({length:6},(_,side)=>paint(256,256,c=>{
    c.fillStyle=side===2?"#274576":"#081529";c.fillRect(0,0,256,256);
    if(side===3)return;
    c.fillStyle="#83e2ff";
    c.fillRect(0,108,256,5);
    c.fillStyle="#ffffff";
    for(let i=0;i<3;i++)c.fillRect(17+i*77,side===2?68:36,68,side===2?40:19);
    if(side===2)c.fillRect(0,176,256,11);
  })));
  cube.colorSpace=T.SRGBColorSpace;cube.needsUpdate=true;
  return cube;
}
function floorMap({glow}){
  return texture(paint(1024,1024,(c,w)=>{
    c.fillStyle="#070911";c.fillRect(0,0,w,w);
    c.translate(w/2,w/2);c.rotate(PI/4);
    for(let i=-768;i<768;i+=64)for(let j=-768;j<768;j+=64){
      c.fillStyle=glow+((i+j)%128?"1c":"16");c.fillRect(i,j,62,62);
      c.fillStyle=glow+"21";c.fillRect(i,j,62,1);
    }
    const g=c.createRadialGradient(0,0,110,0,0,480);
    g.addColorStop(0,glow+"36");g.addColorStop(.47,glow+"11");g.addColorStop(1,"#000106dc");
    c.fillStyle=g;c.fillRect(-800,-800,1600,1600);
  }));
}
// A distant skyline and reflected lights beyond the perimeter glass.
function club(scene){
  const room=new T.Group();scene.add(room);
  const map=texture(paint(2048,768,(c,w,h)=>{
    let seed=493;
    const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
    const sky=c.createLinearGradient(0,0,0,620);
    sky.addColorStop(0,"#041331");sky.addColorStop(.53,"#284e9c");sky.addColorStop(.75,"#9b5c99");sky.addColorStop(1,"#181935");
    c.fillStyle=sky;c.fillRect(0,0,w,h);
    for(let layer=0;layer<3;layer++){
      for(let x=0;x<w;){
        const bw=28+Math.floor(rand()*82);
        const y=210+Math.floor(rand()*221)+layer*58;
        c.fillStyle=["#243873","#152857","#0a1631"][layer];c.fillRect(x,y,bw,620-y);
        if(rand()>.57){
          c.fillRect(x+5,y-13,bw-14,14);c.fillRect(x+16,y-43,3,41);
          c.fillStyle="#ff7e9b";c.fillRect(x+16,y-44,3,4);
        }
        c.fillStyle=["#ffa368","#52d7ff","#9c8bfd","#ffe2b6"][Math.floor(rand()*4)];
        for(let i=x+6;i<x+bw-6;i+=9)for(let j=y+7;j<619;j+=12){
          c.globalAlpha=rand()>.52 ? .03 : .25+rand()*.61;c.fillRect(i,j,5,5);
        }
        c.globalAlpha=1;x+=bw+3;
      }
    }
    for(let x=0;x<=w;x+=256){
      c.fillStyle="#040b1b";c.fillRect(x-10,0,20,768);
      c.fillStyle="#204576";c.fillRect(x-9,0,3,768);
    }
    c.fillStyle="#070e20";c.fillRect(0,587,w,181);
    c.fillStyle="#4fdbff";c.fillRect(0,592,w,4);c.fillRect(0,728,w,3);
    for(const y of [593,730]){
      const glow=c.createLinearGradient(0,y-41,0,y+41);
      glow.addColorStop(0,"#3184ff00");glow.addColorStop(.5,"#389cff80");glow.addColorStop(1,"#3184ff00");
      c.fillStyle=glow;c.fillRect(0,y-41,w,82);
    }
  }));
  const windows=basic({map});
  for(let i=0;i<4;i++){
    const a=i*PI/2;
    const wall=mesh(room,new T.PlaneGeometry(2600,975),windows,450-1299*Math.sin(a),357,240-1299*Math.cos(a));
    wall.rotation.y=a;
  }
  return room;
}

function furniture(scene){
  const trim=enamel("#5c7389",77,0xb0c3ed);
  const edge=enamel("#192439",65,0x606572);
  const slate=enamel("#0a0f1d",20,0x111526);
  const ivory=basic({color:"#fff8d9"});
  const cushion=enamel("#007fa5",18,0x10161b);
  const lit=basic({color:"#78eaff"});
  const field=sheet(scene,450,0,240,900,480,basic({}));
  const floor=sheet(scene,450,-130,240,2600,2600,basic({}));
  const aura=texture(paint(512,256,(c,w,h)=>{
    c.scale(1,.5);
    const g=c.createRadialGradient(256,256,50,256,256,256);
    g.addColorStop(0,"#fffe");g.addColorStop(.49,"#fffa");g.addColorStop(1,"#fff0");
    c.fillStyle=g;c.fillRect(0,0,w,h*2);
  }));
  const neon=basic({map:aura,transparent:true,opacity:.33,depthWrite:false});
  sheet(scene,450,-129,240,1620,960,neon);
  const dark=basic({map:aura,transparent:true,color:"#000000",depthWrite:false});
  sheet(scene,450,-128,240,1160,640,dark).renderOrder=1;
  panel(scene,450,-33,240,895,52,475,edge,16);
  panel(scene,450,-14,240,902,4,482,lit,2);
  panel(scene,450,-7,240,906,9,486,slate,4);
  panel(scene,450,-51,240,881,15,462,slate,7);
  for(const x of [76,824])for(const z of [76,404]){
    panel(scene,x,-91,z,76,78,76,edge,10);
    panel(scene,x,-115,z,78,5,78,trim,2);
  }
  for(const s of [-1,1]){
    const z=240+s*224,x=450+s*434;
    for(const d of [-1,1]){
      panel(scene,450+d*207,6,z,368,22,32,edge,5);
      panel(scene,450+d*207,17,z-s*11,368,1,1,trim);
      panel(scene,450+d*207,17,z+s*11,367,1.3,1.9,lit);
      panel(scene,450+d*430,6,240+s*220,39,20,39,edge,8);
      panel(scene,450+d*401,6,240+s*229,32,20,22,edge,5);
      panel(scene,450+d*439,6,240+s*194,22,20,43,edge,5);
    }
    panel(scene,x,6,240,32,22,355,edge,5);
    panel(scene,450,5,240+s*233,54,19,14,edge,4);
    panel(scene,450,14.6,240+s*234,43,1,2,trim);
    panel(scene,450,2,240+s*224,60,3,30,slate,1);

    panel(scene,x+s*11,17,240,1.9,1.3,351,lit);

    panel(scene,x-s*11,17,240,1,1,351,trim);
    for(const offset of [-1,1]){
      panel(scene,450+offset*200,7.6,240+s*204,357,15,14,cushion,4);
      for(let i=1;i<=3;i++)panel(scene,450+offset*i*101,17.2,z,5,1,5,ivory).rotation.y=PI/4;
    }
    panel(scene,450+s*414,7.6,240,14,15,337,cushion,4);
    for(const y of [140,240,340])panel(scene,x,17.2,y,5,1,5,ivory).rotation.y=PI/4;
  }
  for(const p of pockets){
    // Open on the felt side. The well is printed into the cloth beneath the lip.
    const middle=p.x===450;
    const dir=(p.y<240?PI:0)+(middle?0:Math.sign((p.x-450)*(p.y-240))*PI/4);
    const arc=middle?PI:PI*1.36;
    const start=dir-arc/2;
    const liner=new T.CylinderGeometry(p.r,p.r,17,48,1,true,start,arc);
    mesh(scene,liner,basic({color:0x080b19,side:T.DoubleSide}),p.x,8.5,p.y);
    for(const [r,thick,mat] of [[p.r+1,1.3,trim],[p.r-1,2.25,edge]]){
      const lip=mesh(scene,new T.TorusGeometry(r,thick,8,48,arc),mat,p.x,17,p.y);
      lip.rotation.set(-PI/2,0,start-PI/2);
    }
  }
  const logo=texture(paint(512,96,c=>{
    c.font="italic 900 72px Break,sans-serif";c.fillStyle="white";c.textAlign="center";c.fillText("JB   P O O L",256,75);
  }));
  for(const s of [-1,1]){
    const face=mesh(scene,new T.PlaneGeometry(117,22),basic({map:logo,transparent:true}),450,-33,240+s*238);
    if(s<0)face.rotation.y=PI;
  }
  return table=>{
    floor.material.map?.dispose();
    floor.material.map=floorMap(table);floor.material.needsUpdate=true;
    field.material.map?.dispose();
    field.material.map=texture(felt(table));field.material.map.anisotropy=4;
    field.material.needsUpdate=true;
    cushion.color.set(table.felt).multiplyScalar(.61);
    lit.color.set(table.glow);neon.color.copy(lit.color);
  };
}

function stick(scene){
  const cue=new T.Group();scene.add(cue);
  const grip=enamel("#13243a",63),accent=enamel("#affaff",70),wood=enamel("#e4b87c"),metal=enamel("#e3edf6",85);
  for(const [start,end,tip,butt,mat] of [[0,3,2,2,enamel("#3b7aaa")],[3,12,2,2.1,metal],[12,161,2.1,4,wood],
    [161,165,4,4,metal],[165,212,4,4.6,grip],[212,221,4.6,4.6,accent],[221,318,4.6,5,grip],[318,326,5,5,accent],
    [326,332,5,5,grip]]){
    mesh(cue,new T.CylinderGeometry(tip,butt,end-start,18),mat,-(start+end)/2,0,0).rotation.z=-PI/2;
  }
  for(let i=0;i<7;i++)mesh(cue,new T.CylinderGeometry(4.45,4.45,2,16),accent,-170-i*4,0,0).rotation.z=-PI/2;
  return state=>{
    cue.visible=state.aiming&&!state.hand;
    if(!cue.visible)return;
    const {x,y}=state.balls[0],d=radius+state.pull;
    cue.position.set(x-Math.cos(state.angle)*d,12+d*.09,y-Math.sin(state.angle)*d);
    cue.rotation.set(0,-state.angle,-.09,"YXZ");
    const [,a,b]=cues[state.settings.cue];
    accent.color.set(a);grip.color.set(b);
  };
}

export function makeScene(canvas){
  const gl=canvas.getContext("webgl2",{alpha:false,antialias:true,powerPreference:"high-performance"});
  if(!gl)return overhead(canvas);
  const renderer=new T.WebGLRenderer({canvas,context:gl,antialias:true});
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(30,1,8,90000);
  scene.background=new T.Color("#060f22");
  const sky=new T.HemisphereLight(0xedf6ff,0x759ebd,1.36);
  scene.add(sky);
  for(const [x,y,z,color,strength] of [[-360,500,150,0xfff2de,1.70],[600,450,-450,0xa6d8ff,.98]]){
    const light=new T.DirectionalLight(color,strength);
    light.position.set(x,y,z);scene.add(light);
  }
  const room=club(scene),setTable=furniture(scene),drawStick=stick(scene),env=reflection();
  const ballGeos=[16,32,48].map(n=>new T.SphereGeometry(radius,n,n*.75));
  const shadowMap=texture(paint(128,128,c=>{
    const g=c.createRadialGradient(64,64,9,64,64,64);
    g.addColorStop(0,"#000514ee");g.addColorStop(.36,"#010920b6");g.addColorStop(.7,"#01183335");g.addColorStop(1,"#0000");
    c.fillStyle=g;c.fillRect(0,0,128,128);
  }));
  const shadowMat=basic({map:shadowMap,transparent:true,depthWrite:false});
  const pieces=Array.from({length:16},(_,id)=>{
    const ball=mesh(scene,ballGeos[1],enamel(0xffffff,100,0x696969,{map:texture(ballSkin(id)),envMap:env,combine:T.AddOperation,reflectivity:.31}),0,0,0);
    const shadow=sheet(scene,0,.24,0,42,42,shadowMat);
    return {ball,shadow};
  });
  const overlay=paint(1800,960,()=>{}),ctx=overlay.getContext("2d"),marks=texture(overlay);
  marks.generateMipmaps=false;
  const guideLayer=sheet(scene,450,10.95,240,900,480,basic({map:marks,transparent:true,depthWrite:false}));
  const ray=new T.Raycaster(),plane=new T.Plane(new V(0,1,0),-radius);
  let w=0,h=0,quality=-1,table=-1,guideKey,from,transition=0,lastView="";
  const eye=new V(),gaze=new V(),looking=new V(),axis=new V();
  function point(event){
    ray.setFromCamera(new T.Vector2(2*event.clientX/w-1,1-2*event.clientY/h),camera);
    const at=ray.ray.intersectPlane(plane,new V());
    return at?{x:at.x,y:at.z}:null;
  }
  function cameraPose(state){
    const {balls,angle,hand,view,orbit,dt,reduced}=state;
    const area=playArea(w,h),a=w/h;
    const cam=hand?"table":view;
    const close=cam==="cue",high=cam==="top";
    const yaw=area.vertical?-PI/2:0;
    room.visible=close||transition>0;
    const elevation=high?PI/2-.0001:area.vertical?1.25:.98;
    let fov=high?6:26;
    gaze.set(450,3,240);
    if(close){
      const d=area.vertical?375:238;
      fov=area.vertical?60:52;
      const x=balls[0].x,y=balls[0].y;
      eye.set(x-d*Math.cos(angle),area.vertical?244:140,y-d*Math.sin(angle));
      gaze.set(x+100*Math.cos(angle),16,y+100*Math.sin(angle));
    }else{
      const sin=Math.sin(yaw+orbit),cos=Math.cos(yaw+orbit);
      const halfW=460*Math.abs(cos)+249*Math.abs(sin),halfD=249*Math.abs(cos)+460*Math.abs(sin);
      const tan=Math.tan(fov*PI/360);
      const d=halfD*Math.cos(elevation)+Math.max(halfW/a,(halfD*Math.sin(elevation)+14)*h/area.h)/tan;
      eye.set(sin*Math.cos(elevation),Math.sin(elevation),cos*Math.cos(elevation)).multiplyScalar(d).add(gaze);
    }
    const key=cam+"/"+area.vertical;
    if(key!==lastView){
      transition=lastView&&!reduced ? .36 : 0;
      from={pos:camera.position.clone(),at:looking.clone(),fov:camera.fov};
      lastView=key;
    }
    transition=Math.max(0,transition-dt);
    if(transition){
      const t=(transition/.36)**2;
      eye.lerp(from.pos,t);gaze.lerp(from.at,t);fov+=(from.fov-fov)*t;
    }
    camera.position.copy(eye);looking.copy(gaze);
    camera.fov=fov;
    camera.setViewOffset(w,h,0,h/2-area.cy,w,h);
    camera.lookAt(gaze);
  }
  function draw(state){
    const {settings,balls,hand,dt}=state;
    if(w!==canvas.clientWidth||h!==canvas.clientHeight||quality!==settings.quality){
      quality=settings.quality;
      w=canvas.clientWidth;h=canvas.clientHeight;
      const density=[.8,Math.min(1.35,devicePixelRatio),Math.min(2,Math.max(1.45,devicePixelRatio))][quality];
      renderer.setPixelRatio(Math.min(density,Math.sqrt(4400000/(w*h))));
      renderer.setSize(w,h,false);
      for(const {ball} of pieces){
        ball.geometry=ballGeos[quality];
        ball.material.envMap=quality?env:null;ball.material.needsUpdate=true;
      }
    }
    if(table!==finishes[settings.table]){table=finishes[settings.table];setTable(table);scene.background.set(getComputedStyle(document.documentElement).getPropertyValue("--bg").trim());}
    cameraPose(state);
    let animating=transition>0;
    for(const p of pieces)p.ball.visible=p.shadow.visible=false;
    for(const b of balls){
      const p=pieces[b.id],{ball,shadow}=p;
      if(p.source!==b){
        p.source=b;p.x=b.x;p.y=b.y;
        ball.quaternion.copy(camera.quaternion);
        p.sink=b.pocket<0?0:1;
      }
      if(!b.id&&hand)continue;
      if(b.pocket>=0){
        if(p.sink>=1||state.reduced)continue;
        p.sink=limit(p.sink+dt*4.7,0,1);
        const k=p.sink,hole=pockets[b.pocket];
        ball.position.set(b.x+(hole.x-b.x)*k,radius*(1-k*k),b.y+(hole.y-b.y)*k);
        ball.scale.setScalar(1-k*k);ball.visible=true;animating=true;
        continue;
      }
      p.sink=0;
      ball.visible=true;ball.scale.setScalar(1);
      const dx=b.x-p.x,dz=b.y-p.y,travel=Math.hypot(dx,dz);
      if(travel&&state.rolling)ball.rotateOnWorldAxis(axis.set(dz,0,-dx).normalize(),travel/radius);
      if(!state.rolling&&b.id){
        // Turn the printed number toward the player between shots.
        if(state.reduced)ball.quaternion.copy(camera.quaternion);
        else if(ball.quaternion.angleTo(camera.quaternion)>.002){
          ball.quaternion.rotateTowards(camera.quaternion,dt*9);
          animating=true;
        }
      }
      p.x=b.x;p.y=b.y;
      ball.position.set(b.x,radius,b.y);
      shadow.visible=settings.shadows;
      shadow.position.set(b.x+1.6,.22,b.y+.65);
    }
    guideLayer.visible=Boolean(state.aiming||hand&&state.cursor);
    if(guideLayer.visible){
      const key=[state.angle,state.cursor?.x,state.cursor?.y,hand,settings.guide,state.shots,balls[0].x,balls[0].y,state.round].join("/");
      if(key!==guideKey){
        guideKey=key;ctx.setTransform(2,0,0,2,0,0);ctx.clearRect(0,0,900,480);
        guide(ctx,state);marks.needsUpdate=true;
      }
    }
    drawStick(state);
    renderer.render(scene,camera);
    return animating;
  }
  return {draw,point,flat:false};
}
