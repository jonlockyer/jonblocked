import {deckHeight, obstacleX, radius, span, trialEnd} from "./track.mjs";
import {worldAt} from "./worlds.mjs";
import {skins} from "./profile.mjs";

const vertex = `
attribute vec3 aPoint;
attribute vec3 aColor;
attribute float aMaterial;
attribute vec3 aLocal;
uniform vec3 uCamera;
uniform vec2 uView;
uniform vec2 uLens;
uniform float uBank;
varying vec3 vColor;
varying vec3 vWorld;
varying vec3 vLocal;
varying float vMaterial;
varying float vDepth;
void main() {
  vec3 relative = aPoint - uCamera;
  float depth = relative.z * 0.985 - relative.y * 0.173;
  float up = relative.y * 0.985 + relative.z * 0.173;
  vec2 screen = vec2(relative.x * uView.x, up * uView.y);
  screen = mat2(1.0, -uBank, uBank, 1.0) * screen;
  gl_Position = vec4(screen + uLens * depth, depth * 1.002 - 0.401, depth);
  vColor = aColor;
  vWorld = aPoint;
  vLocal = aLocal;
  vMaterial = aMaterial;
  vDepth = depth;
}`;
const fragment = `
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
varying vec3 vColor;
varying vec3 vWorld;
varying vec3 vLocal;
varying float vMaterial;
varying float vDepth;
uniform vec3 uFog;
uniform vec3 uSkin;
uniform vec3 uPattern;
uniform float uSkinId;
uniform float uRoll;
uniform float uSideRoll;
uniform float uTime;
float grain(vec2 coord) {
  vec3 p = fract(vec3(coord.xyx) * vec3(.1031,.1113,.1379));
  p += dot(p,p.yzx+19.19);
  return fract((p.x+p.y)*p.z);
}
float stripe(float field,float width) {
  return 1.0-smoothstep(width,width+.028,abs(fract(field)-.5));
}
void main() {
  vec3 color=vColor;
  vec3 p=vWorld;
  if(vMaterial>.5 && vMaterial<1.5){
    float fade=1.0-smoothstep(13.0,56.0,vDepth);
    float seams=max(stripe(p.z*.34,.018),stripe(p.x*.19,.014));
    float aggregate=grain(floor(vec2(p.x,p.z)*51.0));
    float tread=grain(floor(vec2(p.x,p.z)*8.0));
    color*=1.0+.15*(aggregate-.5)*fade+.16*(tread-.5)*fade-.28*seams;
    color+=vec3(.055,.048,.061)*stripe(p.z*.34+.026,.012);
  }else if(vMaterial>=1.5 && vMaterial<2.5){
    float veins=sin(p.y*1.27+sin(p.z*.58+p.x*.64)*2.6);
    float cells=grain(floor(vec2(p.x+p.z*.55,p.y)*8.0));
    color*=.88+.14*veins+.17*cells;
    color+=vec3(.13,.10,.17)*smoothstep(.84,1.0,veins);
  }else if(vMaterial>=2.5 && vMaterial<3.5){
    float col=fract((p.x+p.z*.83)*.64),floorLine=fract(p.y*.72);
    float pane=step(.12,col)*step(col,.89)*step(.19,floorLine)*step(floorLine,.78);
    float window=step(.58,grain(floor(vec2((p.x+p.z*.83)*.64,p.y*.72))));
    color*=.83+pane*.28;
    color+=pane*window*mix(vec3(.10,.135,.22),uFog,.30);
  }else if(vMaterial>=3.5 && vMaterial<4.5){
    float bevel=stripe(p.y*.81,.025);
    float paint=grain(floor(vec2(p.x+p.z,p.y)*33.0));
    color*=.88+.19*paint;
    color+=bevel*.13;
    color*=.92+.08*sin((p.x+p.z)*13.4);
  }else if(vMaterial>=4.5 && vMaterial<5.5){
    color*=.80+.22*sin(uTime*9.0+p.z*1.6);
    color+=vec3(.16,.13,.15);
  }else if(vMaterial>=5.5){
    vec3 n=normalize(vLocal);
    vec3 spin=n;
    spin.yz=mat2(cos(uRoll),-sin(uRoll),sin(uRoll),cos(uRoll))*spin.yz;
    spin.xy=mat2(cos(uSideRoll),-sin(uSideRoll),sin(uSideRoll),cos(uSideRoll))*spin.xy;
    float bands=sin(spin.y*16.0+sin(spin.z*7.0)*1.9);
    float seam=stripe(spin.y*3.1,.047);
    float flecks=grain(floor(spin.xz*78.0)+floor(spin.y*73.0));
    float pattern=seam*.72+bands*.13+.08;
    if(uSkinId>.5 && uSkinId<1.5){
      float grid=max(stripe(spin.y*4.0,.056),stripe(atan(spin.z,spin.x)*2.22,.052));
      pattern=grid*.89+stripe(spin.y*8.0,.014)*.19;
      pattern+=step(.84,flecks)*.15;
    }else if(uSkinId>=1.5 && uSkinId<2.5){
      float crack=abs(sin(spin.x*17.4+sin(spin.y*11.1)*1.6+spin.z*9.8));
      pattern=1.0-smoothstep(.05,.23,crack);
      pattern+=max(0.0,bands)*.27+flecks*.13;
    }else if(uSkinId>=2.5 && uSkinId<3.5){
      pattern=stripe((spin.y+spin.x*.28)*3.2,.07)*.92+step(.96,flecks)*.63;
    }else if(uSkinId>=3.5){
      pattern=smoothstep(-.65,.85,bands)*.60+stripe(spin.y*3.7+sin(spin.x*10.0)*.24,.034)*.35;
    }
    float diffuse=.59+.42*max(0.0,dot(n,normalize(vec3(-.5,.77,-.43))));
    float specular=pow(max(0.0,dot(n,normalize(vec3(-.37,.58,-.73)))),24.0);
    float fresnel=pow(1.0-max(0.0,-n.z),3.0);
    color=mix(uSkin,uPattern,clamp(pattern,0.0,1.0))*diffuse;
    color+=vec3(1.0,.95,.92)*specular*.69+uPattern*fresnel*.12;
  }
  float fog = smoothstep(48.0,191.0,vDepth);
  gl_FragColor = vec4(mix(color,uFog,fog),1.0);
}`;

const rgb = hex => {
  const m = hex.match(/^#([\da-f]{6})/i);
  return m ? (m[1].match(/../g).map(n=>parseInt(n,16)/255)) : [.22,.16,.26];
};
const mix = (a,b,t) => a.map((n,i)=>n+(b[i]-n)*t);
const light = (a,f) => a.map(c=>Math.min(1,c*f));
const skinOrder=Object.keys(skins);
const sphere=[],rings=16,segments=28;
for (let i=0;i<rings;i++) for (let j=0;j<segments;j++) {
  const point = (row,col) => {
    const a=Math.PI*row/rings, b=2*Math.PI*col/segments;
    return [Math.cos(b)*Math.sin(a),Math.cos(a),Math.sin(b)*Math.sin(a)];
  };
  const a=point(i,j),b=point(i+1,j),c=point(i+1,j+1),d=point(i,j+1);
  sphere.push(a,b,c,a,c,d);
}

export function createScene(canvas, theme) {
  const gl=canvas.getContext("webgl",{alpha:true,antialias:true,depth:true,powerPreference:"low-power"});
  if(!gl) return null;
  function compile(type,code){
    const shader=gl.createShader(type);
    gl.shaderSource(shader,code);
    gl.compileShader(shader);
    if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(shader));
    return shader;
  }
  const program=gl.createProgram();
  gl.attachShader(program,compile(gl.VERTEX_SHADER,vertex));
  gl.attachShader(program,compile(gl.FRAGMENT_SHADER,fragment));
  gl.linkProgram(program);
  if(!gl.getProgramParameter(program,gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(program));
  gl.useProgram(program);
  const buffer=gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
  for(const [name,offset,components] of [["aPoint",0,3],["aColor",12,3],["aMaterial",24,1],["aLocal",28,3]]){
    const index=gl.getAttribLocation(program,name);
    gl.enableVertexAttribArray(index);
    gl.vertexAttribPointer(index,components,gl.FLOAT,false,40,offset);
  }
  const uniforms=Object.fromEntries(["uCamera","uView","uLens","uBank","uFog","uSkin","uPattern","uSkinId","uRoll","uSideRoll","uTime"].map(name=>[name,gl.getUniformLocation(program,name)]));
  gl.enable(gl.DEPTH_TEST);
  gl.clearColor(0,0,0,0);
  let data=new Float32Array(120000),cursor=0;
  const camera={x:0,y:0,z:0};
  let zoom=0,bank=0;
  let prevRun;
  let paletteKey="",colors;
  function palette(){
    const key=theme.bg+theme.panel+theme.accent+theme.t2+theme.t3+theme.t4+theme.bad;
    if(key===paletteKey)return colors;
    paletteKey=key;
    const fog=mix(rgb(theme.bg),rgb(theme.glow),.38);
    const edge=rgb(theme.accent), ocean=rgb(theme.t3), gold=rgb(theme.t4);
    const panel=rgb(theme.panel), base=rgb(theme.deep);
    colors={fog,edge,ocean,gold,panel,base,orchid:rgb(theme.t2), hazard:rgb(theme.bad)};
    return colors;
  }
  function put(point,tone,material=0,local=point){
    if(cursor+10>data.length){const larger=new Float32Array(data.length*2);larger.set(data);data=larger;}
    data[cursor++]=point[0];data[cursor++]=point[1];data[cursor++]=point[2];
    data[cursor++]=tone[0];data[cursor++]=tone[1];data[cursor++]=tone[2];
    data[cursor++]=material;
    data[cursor++]=local[0];data[cursor++]=local[1];data[cursor++]=local[2];
  }
  function tri(a,b,c,tone,material){put(a,tone,material);put(b,tone,material);put(c,tone,material);}
  function quad(a,b,c,d,tone,material){tri(a,b,c,tone,material);tri(a,c,d,tone,material);}
  function box(x,y,z,w,h,d,tone,material=0){
    const a=[x-w/2,y,z-d/2],b=[x+w/2,y,z-d/2],c=[x+w/2,y,z+d/2],e=[x-w/2,y,z+d/2];
    const top = p=>[p[0],p[1]+h,p[2]];
    quad(a,b,top(b),top(a),light(tone,.80),material);
    quad(b,c,top(c),top(b),light(tone,.61),material);
    quad(e,a,top(a),top(e),light(tone,.68),material);
    quad(c,e,top(e),top(c),light(tone,.61),material);
    quad(top(a),top(b),top(c),top(e),light(tone,1.17),material);
  }
  function prism(x,y,z,r,tone,angle=0,scale=1){
    const p=Array.from({length:4},(_,i)=>[x+Math.cos(angle+i*Math.PI/2)*r,y,z+Math.sin(angle+i*Math.PI/2)*r]);
    for(let i=0;i<4;i++){
      const j=(i+1)%4;
      tri(p[i],p[j],[x,y+r*1.5*scale,z],light(tone,[1.25,.93,.75,1.08][i]),2);
      tri(p[i],p[j],[x,y-r*1.5*scale,z],light(tone,[.67,.84,1,.8][i]),2);
    }
  }
  function ribbon(a,b,za,zb,left,right,tone,raise=.025,material=0){
    const vertex=(road,z,fraction)=>{
      const x=road.center+road.half*fraction;
      return [x,deckHeight(road,x)+raise,z];
    };
    quad(vertex(a,za,left),vertex(a,za,right),vertex(b,zb,right),vertex(b,zb,left),tone,material);
  }
  function towers(x,y,z,n,c,tone) {
    const height=13+n*.94, width=4+n%4;
    box(x,y-13,z,width,height+13,6,mix(c.panel,tone,.28),3);
    box(x,y+height-1.4,z,width*.75,1.55,5.6,mix(c.base,tone,.67));
    for(let j=0;j<6;j++){
      const floor=y-1+j*(height+2)/6;
      box(x,floor,z-3.04,width*.84,.17,.09,mix(c.panel,tone,j%3===0?.87:.54));
      box(x+width*.51,floor,z,.08,.17,4.9,mix(c.panel,tone,.49));
    }
    if(n%3===0)box(x,y+height,z,.17,3,.2,tone);
  }
  function landscape(run,c){
    const unit=23,start=Math.floor((run.z-23)/unit);
    for(let i=start;i<start+11;i++){
      const z=i*unit, deck=run.track.surface(z), world=worldAt(z);
      const tint=rgb(world.lights);
      for(const sign of [-1,1]){
        const n=Math.abs((i*133+(sign+1)*71)%27);
        const x=sign*(24+n*.78),y=deck.height-10-n*.2;
        if(world.id==="city") {
          towers(sign*(14+n*.45),deck.height-7,z,n,c,tint);
          towers(x+sign*14,deck.height-7,z+8,26-n,c,c.orchid);
          box(sign*19,deck.height-6,z,14,.34,2,mix(c.panel,tint,.40));
        } else if(world.id==="grotto") {
          prism(x-sign*7,y+1,z,6+n*.14,mix(c.panel,tint,.48),i*.22,2.1);
          prism(x+sign*8,y+9,z+7,3+n*.12,mix(c.ocean,tint,.5),i*.27,2.15);
          prism(x-sign*9,y+9,z+14,1.9,mix(c.edge,tint,.52),i*.71,1.6);
        } else if(world.id==="aurora") {
          const arch=x-sign*5,base=y+16;
          for(let j=0;j<8;j++){
            const a=j*Math.PI/8,b=(j+1)*Math.PI/8;
            const point=(angle,r)=>[arch+Math.cos(angle)*r,base+Math.sin(angle)*r,z+Math.sin(angle)*4];
            quad(point(a,7.5),point(b,7.5),point(b,8.2),point(a,8.2),mix(c.panel,tint,.6+j*.03));
          }
          prism(x+sign*13,y+2,z+9,6,mix(c.panel,tint,.46),i*.19,1.8);
        } else if(world.id==="sun") {
          const column=x-sign*9, base=y-4, h=15+n*.42;
          box(column,base,z,3,h,3,mix(c.panel,tint,.50));
          box(column,base+h-.7,z,4.9,.62,4,mix(c.edge,tint,.66));
          if(i%2===0){
            box(column+sign*9,base,z,3,h,3,mix(c.panel,tint,.48));
            box(column+sign*4.5,base+h,z,12,1.5,4,mix(c.panel,tint,.65));
          }
          prism(x+sign*15,base+1,z+15,10,mix(c.panel,tint,.28),.8,1.2);
        } else {
          prism(x,y,z,7+n*.15,mix(c.fog,c.panel,.63),i*.23,1.4);
          if(i%2===0){
            prism(x+sign*17,y+7,z+10,5+n*.14,mix(c.fog,c.orchid,.18),i*.6,1.8);
            prism(x+sign*4,y+18+n*.20,z+13,1.8,mix(c.fog,c.ocean,.53),i*.22);
          }
          if(i%5===1){
            const base=deck.height-26, column=x+sign*7, height=27+n*.52;
            box(column,base,z,2.7,height,2.9,mix(c.fog,c.panel,.80));
            prism(column,base+height+1.75,z,1.8,mix(c.edge,c.fog,.32),i*.3);
          }
        }
      }
    }
  }
  function drawTrack(run,c){
    const first=Math.max(-1,Math.floor((run.z-22)/span)),last=Math.floor((run.z+188)/span);
    for(let i=first;i<=last;i++){
      const start=i*span, part=run.track.chunk(Math.max(0,i));
      const limits=i<0 ? [-24,0] : part.gap ? [0,part.gap.start,part.gap.end,span] : [0,span];
      for(let j=0;j<limits.length;j+=2){
        const from=limits[j],to=limits[j+1];
        for(let s=from;s<to;s+=3){
          const za=i<0?s:start+s,zb=i<0?Math.min(to,s+3):start+Math.min(to,s+3);
          if(zb<run.z-23 || za>run.z+190)continue;
          const a=run.track.surface(za),b=run.track.surface(zb-1e-5);
          const zone=worldAt(za),laneTint=rgb(zone.lights);
          const trim=mix(c.edge,laneTint,.42);
          const base= Math.floor(za/6)%2 === 0 ? mix(c.panel,laneTint,.15) : mix(c.panel,c.base,.17);
          ribbon(a,b,za,zb,-1,1,base,0,1);
          ribbon(a,b,za,zb,-1,-.955,trim);
          ribbon(a,b,za,zb,.955,1,trim);
          ribbon(a,b,za,zb,-.95,-.85,mix(base,c.edge,.28));
          ribbon(a,b,za,zb,.85,.95,mix(base,c.edge,.28));
          if(Math.floor(za/3)%4<2)ribbon(a,b,za,zb,-.014,.014,mix(c.edge,c.panel,.36));
          for(const sign of [-1,1]){
            const ax=a.center+sign*a.half,bx=b.center+sign*b.half;
            const ah=deckHeight(a,ax),bh=deckHeight(b,bx);
            quad([ax,ah,za],[bx,bh,zb],[bx,bh-1.05,zb],[ax,ah-1.05,za],light(c.panel,.65),4);
          }
          if(i>=0 && Math.round(s)%18===0 && (!part.gap||Math.abs(s-part.gap.end)>3)){
            for(const sign of [-1,1]){
              const x=a.center+sign*(a.half+.24);
              box(x,deckHeight(a,x)-.23,za,.28,.51,.30,mix(c.panel,c.edge,.60));
              box(x,deckHeight(a,x)+.25,za,.32,.16,.36,c.edge);
            }
          }
        }
      }
      if(i<0)continue;
      if(part.gap){
        for(const [at,tint] of [[part.gap.start-.38,c.gold],[part.gap.end+.08,c.ocean]]){
          const z=start+at,a=run.track.surface(z),b=run.track.surface(z+.27);
          ribbon(a,b,z,z+.27,-1,1,tint,.055);
        }
        for(const sign of [-1,1]){
          const za=start+part.gap.start-1.2,a=run.track.surface(za);
          prism(a.center+sign*(a.half+.34),a.height+.55,za,.51,c.gold,run.elapsed*.7);
        }
      }
      if(part.boost){
        const z=start+part.boost.at,road=run.track.surface(z),x=road.center+part.boost.x;
        for(let p=-1;p<=1;p++){
          const zz=z+p*1.35;
          const mark=(xx,zAt)=>[xx,deckHeight(run.track.surface(zAt),xx)+.062,zAt];
          quad(mark(x-1.55,zz-.65),mark(x,zz+.05),mark(x+1.55,zz-.65),mark(x,zz+.88),c.ocean,5);
        }
      }
      for(const hazard of part.hazards){
        const z=start+hazard.at;
        if(z<run.z-19 || z>run.z+168)continue;
        const road=run.track.surface(z),x=road.center+obstacleX(hazard,run.elapsed);
        const y=deckHeight(road,x);
        box(x,y-.07,z,hazard.w,hazard.h,2.1,c.hazard,4);
        box(x,y+.40,z-1.06,hazard.w*.86,.16,.06,c.gold,5);
        box(x,y+hazard.h*.74,z-1.06,hazard.w*.86,.16,.06,light(c.hazard,1.45),5);
      }
      for(const [index,orb] of part.orbs.entries()){
        const z=start+orb.at;
        if(z<run.z-8 || z>run.z+120 || run.collected.has(i*4+index))continue;
        const road=run.track.surface(z),y=deckHeight(road,road.center+orb.x)+1.19+(theme.reduced?0:Math.sin(run.elapsed*4+index)*.14);
        prism(road.center+orb.x,y,z,.37,c.gold,theme.reduced?0:run.elapsed*3);
      }
    }
    if(run.mode==="trial" && Math.abs(trialEnd-run.z)<150){
      const road=run.track.surface(trialEnd);
      for(const sign of [-1,1])box(road.center+sign*(road.half-.32),road.height,trialEnd,.57,5.7,.62,c.ocean);
      box(road.center,road.height+5.2,trialEnd,road.half*2,.55,.65,c.ocean);
    }
  }
  function ball(run,c,skinId){
    const road=run.track.surface(run.z);
    const surface=deckHeight(road,run.x);
    if(!road.gap&&run.y>=surface&&Math.abs(run.x-road.center)<road.half){
      const contact=[run.x,surface+.057,run.z];
      for(let i=0;i<16;i++){
        const point=j=>{
          const x=run.x+Math.cos(j*Math.PI/8)*.82,z=run.z+Math.sin(j*Math.PI/8)*.98;
          return [x,deckHeight(run.track.surface(z),x)+.057,z];
        };
        tri(contact,point(i),point(i+1),light(c.base,.51));
      }
    }
    const skin=skins[skinId]??skins.pearl;
    const material=skinId==="pearl"?mix(c.ocean,c.panel,.35):rgb(skin.base);
    const pattern=skinId==="pearl"?mix(c.ocean,c.edge,.81):rgb(skin.pattern);
    gl.uniform3fv(uniforms.uSkin,material);
    gl.uniform3fv(uniforms.uPattern,pattern);
    gl.uniform1f(uniforms.uSkinId,Math.max(0,skinOrder.indexOf(skinId)));
    gl.uniform1f(uniforms.uRoll,theme.reduced?0:(run.roll??0)%(2*Math.PI));
    gl.uniform1f(uniforms.uSideRoll,theme.reduced?0:(run.sideRoll??0)%(2*Math.PI));
    const squash=theme.reduced?0:(run.impact??0)*.16;
    for(const normal of sphere){
      const [x,y,z]=normal;
      put([run.x+x*radius*(1+squash*.46),run.y+y*radius*(1-squash)-radius*squash,
        run.z+z*radius*(1+squash*.46)],material,6,normal);
    }
  }

  function draw(run,dt,particles=[],skinId="pearl"){
    const gameWidth=canvas.clientWidth,gameHeight=canvas.clientHeight;
    if(!gameWidth||!gameHeight)return;
    const pixel=Math.min(1.6,window.devicePixelRatio||1,1440/gameWidth);
    const w=Math.round(gameWidth*pixel),h=Math.round(gameHeight*pixel);
    if(w!==canvas.width||h!==canvas.height){canvas.width=w;canvas.height=h;}
    gl.viewport(0,0,w,h);
    gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
    const c=palette(),road=run.track.surface(run.z);
    const factor=prevRun!==run?1:Math.min(1,dt*7);
    const followX=road.center+(run.x-road.center)*(theme.reduced?.54:.76);
    camera.x+=(followX-camera.x)*factor;
    camera.y+=(road.height+4.15+Math.max(0,run.y-road.height-radius)*(theme.reduced?.18:.34)-camera.y)*factor;
    camera.z=run.z-(gameWidth/gameHeight<.95?12.9:11.1);
    prevRun=run;
    const aspect=w/h;
    zoom+=((!theme.reduced&&run.boostTime>0?1:0)-zoom)*Math.min(1,dt*6);
    const lens=Math.min(aspect*2.28,aspect<.85?1.29:1.62)-zoom*.10;
    const targetBank=theme.reduced?0:road.bank*.23-run.vx*.0017;
    bank+=(targetBank-bank)*Math.min(1,dt*7);
    gl.uniform3f(uniforms.uCamera,camera.x,camera.y,camera.z);
    gl.uniform2f(uniforms.uView,lens/aspect,lens);
    gl.uniform2f(uniforms.uLens,0,-.19);
    gl.uniform1f(uniforms.uBank,bank);
    gl.uniform1f(uniforms.uTime,theme.reduced?0:run.elapsed%60);
    const world=worldAt(run.z),previous=worldAt(world.start-1);
    const fade=Math.max(0,Math.min(1,(run.z-world.start)/70));
    const fog=mix(c.fog,mix(rgb(previous.glow),rgb(world.glow),fade),.50);
    gl.uniform3fv(uniforms.uFog,fog);
    cursor=0;
    landscape(run,c);
    drawTrack(run,c);
    if(!theme.reduced)for(const p of particles)prism(p.x,p.y,p.z,p.size,mix(c.fog,c[p.color],p.life/p.max),p.life*7);
    ball(run,c,skinId);
    gl.bufferData(gl.ARRAY_BUFFER,data.subarray(0,cursor),gl.DYNAMIC_DRAW);
    gl.drawArrays(gl.TRIANGLES,0,cursor/10);
  }
  return {draw};
}
