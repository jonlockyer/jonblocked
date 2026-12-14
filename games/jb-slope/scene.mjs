import {deckHeight, hasDeck, obstacleX, radius, span, finishDistance} from "./track.mjs?v=bazaar";
import {worldAt} from "./worlds.mjs?v=bazaar";
import {skins} from "./profile.mjs?v=bazaar";
import {graphicsPresets,texturePresets} from "./visuals.mjs";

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
uniform float uDetail;
uniform float uFinishTime;
float grain(vec2 coord) {
  vec3 p = fract(vec3(coord.xyx) * vec3(.1031,.1113,.1379));
  p += dot(p,p.yzx+19.19);
  return fract((p.x+p.y)*p.z);
}
float stripe(float field,float width) {
  return 1.0-smoothstep(width,width+.028,abs(fract(field)-.5));
}
float noise(vec2 p) {
  vec2 cell=floor(p), blend=fract(p);
  blend=blend*blend*(3.0-2.0*blend);
  return mix(mix(grain(cell),grain(cell+vec2(1,0)),blend.x),
    mix(grain(cell+vec2(0,1)),grain(cell+1.0),blend.x),blend.y);
}
vec3 ballFinish(vec3 n,vec3 spin) {
  vec2 uv=vec2(atan(spin.z,spin.x)/6.2831853, asin(clamp(spin.y,-1.0,1.0))/3.1415927);
  vec2 xy=spin.xy+spin.z*vec2(.23,.31);
  float cloud=noise(xy*5.0);
  if(uDetail>.5)cloud=cloud*.72+noise(xy*19.0)*.28;
  float fine=uDetail>.5?grain(floor(xy*92.0)):.5;
  float pattern=0.0, gloss=.43, emissive=0.0, relief=0.0;
  vec3 low=uSkin, high=uPattern;
  if(uSkinId<.5){
    float flow=spin.y*3.6+spin.x*.54+sin(spin.z*6.0)*.34+cloud*.37;
    pattern=stripe(flow,.066)*.63+noise(xy*12.0)*.30;
    high=mix(high,vec3(.95,.70,.82),smoothstep(.60,.95,cloud)*.28);
    gloss=.72;
  }else if(uSkinId<1.5){
    vec2 board=uv*vec2(18.0,9.0);
    float mesh=max(stripe(board.x,.027),stripe(board.y,.047));
    float pin=1.0-smoothstep(.061,.12,length(fract(board)-.5));
    float panels=stripe(board.x+board.y*.5,.015)*.25;
    pattern=mesh*.64+pin*.65+panels;
    emissive=.27*pattern;
    gloss=.64;
  }else if(uSkinId<2.5){
    float split=abs(sin(spin.x*15.6+spin.z*9.0+spin.y*6.0+cloud*8.0));
    float thread=1.0-smoothstep(.048,.23,split);
    pattern=thread*.91+(1.0-smoothstep(.14,.55,split))*.15;
    relief=fine*.22+cloud*.24;
    emissive=thread*.36;
    gloss=.16;
  }else if(uSkinId<3.5){
    float tilt=(spin.y+spin.x*.48)*3.3+sin(spin.z*5.0)*.14;
    float rings=stripe(tilt,.046)*.86+stripe(tilt+.16,.018)*.44;
    float stars=step(.965,grain(floor(uv*vec2(126.0,67.0))));
    pattern=rings+stars*.49+cloud*.23;
    low=mix(low,vec3(.44,.19,.54),cloud*.57);
    emissive=.10*rings;
    gloss=.59;
  }else if(uSkinId<4.5){
    float flow=spin.y*4.8+sin(spin.z*6.9)*.87+cloud*.43;
    float ribbon=stripe(flow,.09);
    pattern=ribbon*.51+stripe(flow+.21,.04)*.42+cloud*.22;
    low=mix(low,vec3(.15,.31,.61),cloud*.72);
    emissive=.19*ribbon;
    gloss=.67;
  }else if(uSkinId<5.5){
    vec2 weave=uv*vec2(46.0,24.0);
    float tile=mod(floor(weave.x)+floor(weave.y),2.0);
    float fibre=mix(fract(weave.x),fract(weave.y),tile);
    pattern=.12+sin(fibre*25.13274)*.07+tile*.16;
    relief=.17*max(stripe(weave.x,.022),stripe(weave.y,.022));
    gloss=.37;
  }else if(uSkinId<6.5){
    float seam=stripe(spin.y*2.0,.09);
    float rivet=seam*(1.0-smoothstep(.07,.16,length(fract(uv*vec2(22.0,6.0))-.5)));
    float brushed=stripe(spin.y*43.0+cloud*.34,.11);
    pattern=cloud*.45+seam*.33+rivet*.43+brushed*.11;
    relief=noise(xy*32.0)*.15;
    gloss=.90;
  }else if(uSkinId<7.5){
    vec2 cut=(uv+vec2(cloud*.04,0))*vec2(13.0,7.0);
    float shard=step(1.0,fract(cut.x)+fract(cut.y));
    float facet=grain(floor(cut)+shard*37.0);
    float edge=max(stripe(cut.x,.018),stripe(cut.x+cut.y,.027));
    pattern=facet*.58+edge*.47+cloud*.17;
    relief=fine*.07;
    gloss=.83;
  }else if(uSkinId<8.5){
    float curl=length(spin.xy-vec2(.33,-.22))*8.2+cloud*1.29+sin(spin.z*5.0)*.75;
    pattern=stripe(curl,.10)*.61+stripe(curl+.21,.048)*.28+cloud*.23;
    gloss=.79;
  }else if(uSkinId<9.5){
    float split=abs(sin(spin.y*10.0+spin.x*5.7+cloud*7.5));
    pattern=cloud*.69+(1.0-smoothstep(.018,.13,split))*.47+fine*.09;
    low=mix(low,vec3(.42,.18,.40),noise(xy*9.0)*.64);
    gloss=.75;
  }else if(uSkinId<10.5){
    float pits=smoothstep(.47,.77,noise(xy*37.0))*.55+smoothstep(.60,.91,noise(xy*12.0))*.41;
    float hot=stripe(spin.y*3.9+spin.x*.5+cloud*.95,.039);
    pattern=hot*.66+step(.89,fine)*.36;
    relief=pits;
    emissive=.13*hot;
    gloss=.24;
  }else if(uSkinId<11.5){
    float wave=spin.y*3.2+spin.x*.68+cloud*.36;
    high=.58+.39*cos(6.2831853*(wave+vec3(.08,.43,.75)-n.z*.32));
    float etch=stripe(wave*6.0,.045);
    pattern=.46+stripe(wave,.09)*.32+etch*.14;
    emissive=.11*etch;
    gloss=.93;
  }else if(uSkinId<12.5){
    vec2 waffle=uv*vec2(19.0,13.0);
    float diamonds=max(stripe(waffle.x+waffle.y,.03),stripe(waffle.x-waffle.y,.03));
    pattern=diamonds*.7+fine*.23;
    relief=1.0-diamonds;gloss=.53;
  }else if(uSkinId<13.5){
    float marble=spin.y*2.8+sin(spin.z*8.0+cloud*6.0)*.37+cloud*.64;
    float seams=stripe(marble,.023)+stripe(marble+.16,.023)*.35;
    pattern=seams*.84+cloud*.26;relief=1.0-cloud;gloss=.86;
  }else if(uSkinId<14.5){
    vec2 enamel=uv*vec2(14.0,7.0);
    float cracks=max(stripe(enamel.x+enamel.y*.43,.021),stripe(enamel.y,.032));
    pattern=cracks*.64+grain(floor(enamel))*.44;gloss=.70;
  }else if(uSkinId<15.5){
    vec2 cells=uv*vec2(23.0,12.0);
    float rings=stripe(length(fract(cells)-.5)*2.0,.045);
    pattern=rings*.76+cloud*.23;emissive=rings*.23;gloss=.48;
  }else if(uSkinId<16.5){
    float wood=spin.y*11.0+cloud*5.0+sin(spin.z*7.0)*.4;
    pattern=stripe(wood,.11)*.61+cloud*.35;relief=fine*.3;gloss=.35;
  }else{
    float bolts=stripe(uv.x*9.0+floor(uv.y*6.0)*.5,.036);
    float bands=stripe(uv.y*6.0,.078);
    pattern=bolts*bands*.72+bands*.35+fine*.11;emissive=bolts*bands*.17;gloss=.91;
  }
  vec3 albedo=mix(low,high,clamp(pattern,0.0,1.0));
  if(uDetail>.5){
    float pulse=.5+.5*sin(uFinishTime*(1.15+mod(uSkinId,5.0)*.28)+uv.x*15.0+uv.y*(9.0+uSkinId));
    float sweep=pow(pulse,5.0);
    albedo+=high*sweep*(.022+.085*emissive+.035*gloss);
  }
  if(uDetail>1.5){
    float polish=noise(xy*37.0);
    float fleck=grain(floor(xy*184.0));
    albedo*=.87+.23*polish+.09*fleck;
    relief+=.18*noise(xy*81.0);
    float reflected=pow(max(0.0,dot(n,vec3(.68,.35,-.64))),8.0);
    albedo+=uFog*reflected*.22+high*reflected*gloss*.09;
  }
  float diffuse=.62+.39*max(0.0,dot(n,vec3(-.48,.77,-.42)));
  float studio=max(0.0,dot(n,vec3(-.37,.59,-.72)));
  float highlight=pow(studio,mix(9.0,50.0,gloss))*.75*gloss;
  float rim=pow(1.0-max(0.0,-n.z),3.0)*(.12+gloss*.14);
  return albedo*(diffuse-relief*.42)+vec3(1.0,.96,.92)*highlight+high*(emissive+rim);
}
void main() {
  vec3 color=vColor;
  vec3 p=vWorld;
  if(vMaterial>.5 && vMaterial<1.5){
    float fade=1.0-smoothstep(13.0,56.0,vDepth);
    float seams=max(stripe(p.z*.34,.018),stripe(p.x*.19,.014));
    color*=1.0-.28*seams;
    color+=vec3(.055,.048,.061)*stripe(p.z*.34+.026,.012);
    if(uDetail>.5){
      float aggregate=grain(floor(p.xz*51.0));
      float tread=grain(floor(p.xz*8.0));
      float groove=max(stripe((p.z+p.x)*2.4,.015),stripe((p.z-p.x)*2.4,.015));
      color*=1.0+(.15*(aggregate-.5)+.16*(tread-.5)-.18*groove)*fade;
      color+=vec3(.12,.1,.07)*smoothstep(.62,.87,noise(p.xz*.31))*fade;
    }
    if(uDetail>1.5){
      vec2 panel=fract(p.xz*vec2(.19,.34));
      vec2 corner=min(panel,1.0-panel);
      float screw=distance(corner,vec2(.065,.093));
      float lip=1.0-smoothstep(.016,.045,screw);
      float core=1.0-smoothstep(.007,.017,screw);
      float scuff=noise(p.xz*vec2(7.0,1.15));
      color*=1.0+(.24*(scuff-.5)-.22*lip)*fade;
      color+=vec3(.22,.20,.22)*core*fade;
    }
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
    if(uDetail>1.5){
      float mullion=stripe((p.x+p.z*.83)*2.56,.017);
      float reflection=smoothstep(.18,.85,noise(vec2(p.x+p.z,p.y)*.36));
      color*=1.0-.18*mullion;
      color+=pane*reflection*vec3(.07,.095,.12);
    }
  }else if(vMaterial>=3.5 && vMaterial<4.5){
    float bevel=stripe(p.y*.81,.025);
    float paint=grain(floor(vec2(p.x+p.z,p.y)*33.0));
    color*=.88+.19*paint;
    color+=bevel*.13;
    color*=.92+.08*sin((p.x+p.z)*13.4);
  }else if(vMaterial>=4.5 && vMaterial<5.5){
    color*=.80+.22*sin(uTime*9.0+p.z*1.6);
    color+=vec3(.16,.13,.15);
  }else if(vMaterial>=5.5 && vMaterial<6.5){
    vec3 n=normalize(vLocal);
    vec3 spin=n;
    spin.yz=mat2(cos(uRoll),-sin(uRoll),sin(uRoll),cos(uRoll))*spin.yz;
    spin.xy=mat2(cos(uSideRoll),-sin(uSideRoll),sin(uSideRoll),cos(uSideRoll))*spin.xy;
    color=ballFinish(n,spin);
  }else if(vMaterial>=6.5 && vMaterial<7.5){
    float ripples=sin(p.x*1.55+p.z*.44+noise(p.xz*.13)*5.0);
    float ridges=sin(p.y*.9+noise(p.xz*.09)*1.8);
    color*=.88+.11*ripples+.09*ridges;
    if(uDetail>.5)color*=.87+.22*grain(floor(p.xz*48.0+p.y*12.0));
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
function ballMesh(rings,segments){
  const sphere=[];
  const point = (row,col) => {
    const a=Math.PI*row/rings, b=2*Math.PI*col/segments;
    return [Math.cos(b)*Math.sin(a),Math.cos(a),Math.sin(b)*Math.sin(a)];
  };
  for(let i=0;i<rings;i++)for(let j=0;j<segments;j++){
    const a=point(i,j),b=point(i+1,j),c=point(i+1,j+1),d=point(i,j+1);
    sphere.push(a,b,c,a,c,d);
  }
  return sphere;
}
const meshes=Object.fromEntries(Object.entries(graphicsPresets).map(([id,preset])=>[id,ballMesh(preset.rings,preset.segments)]));

export function createScene(canvas, theme, preview=false, settings={}){
  const graphics=()=>graphicsPresets[settings.graphics??"high"];
  const textures=()=>texturePresets[settings.textures??"high"];
  const gl=canvas.getContext("webgl",{alpha:true,antialias:true,depth:true,powerPreference:"low-power",preserveDrawingBuffer:preview});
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
  const uniforms=Object.fromEntries(["uCamera","uView","uLens","uBank","uFog","uSkin","uPattern","uSkinId","uRoll","uSideRoll","uTime","uDetail","uFinishTime"].map(name=>[name,gl.getUniformLocation(program,name)]));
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
  function canyon(run,c,deck,z,stamp,sign){
    const sand=mix(rgb("#de995f"),c.gold,.23), stone=mix(rgb("#ab5739"),c.panel,.19);
    const x=sign*(20+Math.abs(stamp%6)*2.1), depth=24, w=24;
    const dune=(atX,atZ)=>{
      const height=run.track.surface(atZ).height-12;
      return [atX,height+Math.sin(atX*.15+atZ*.074)*2.6,atZ];
    };
    for(let step=0;step<3;step++){
      const a=x+sign*(step*8-8),b=a+sign*8;
      quad(dune(a,z-depth/2),dune(b,z-depth/2),dune(b,z+depth/2),dune(a,z+depth/2),sand,7);
    }
    if(stamp%3===0){
      const mesa=sign*(31+Math.abs(stamp%5)*3),base=deck.height-13,h=14+Math.abs(stamp%7)*1.8;
      // Uneven sedimentary shelves narrow toward the flat mesa cap.
      const layers=[0,.24,.48,.77,1];
      const contour=(i,tier)=>{
        const angle=i*Math.PI/4, shape=1+.13*Math.sin(i*3.14+stamp)+.12*Math.cos(i*2.19);
        const radius=(w*.46)*(1-tier*.125)*shape;
        return [mesa+Math.cos(angle)*radius+sign*tier*.39,base+h*layers[tier]+Math.sin(i*2.1+stamp)*.32,z+Math.sin(angle)*radius*.79];
      };
      for(let tier=0;tier<layers.length-1;tier++)for(let i=0;i<8;i++){
        const a=contour(i,tier),b=contour(i+1,tier),c=contour(i+1,tier+1),d=contour(i,tier+1);
        const stratum=mix(stone,sand,tier%2?.42:.19);
        quad(a,b,c,d,light(stratum,.84+i%4*.065),7);
        const edge=d.map((coordinate,axis)=>coordinate+(a[axis]-coordinate)*.10);
        const next=c.map((coordinate,axis)=>coordinate+(b[axis]-coordinate)*.10);
        quad(d,c,next,edge,light(stratum,1.19),7);
        if(tier===layers.length-2)tri(d,c,[mesa,base+h,z],light(sand,.88),7);
      }
    }
    const cactus=sign*(13+Math.abs(stamp%7)), base=dune(cactus,z+3)[1];
    const green=mix(rgb("#648064"),sand,.19);
    if(stamp%2===0){
      box(cactus,base,z+3,.51,3.9,.53,green,4);
      for(const branch of [-1,1]){
        const height=base+1.35+(branch>0?.75:0);
        box(cactus+branch*.52,height,z+3,1.1,.38,.40,green,4);
        box(cactus+branch*1.02,height,z+3,.37,1.28,.39,green,4);
      }
    }
    const near=sign*(10+Math.abs(stamp%4)*.6);
    prism(near,dune(near,z-4)[1]+.42,z-4,.92,mix(stone,sand,.43),stamp,.45);
  }

  function tumbleweed(run,c,stamp,z,road){
    const t=theme.reduced?0:run.elapsed;
    const phase=((t*.24+Math.abs(stamp)*.36)%1+1)%1;
    const x=road.center+(phase*2-1)*(road.half+1.5);
    const r=.68+Math.abs(stamp%4)*.115, y=deckHeight(road,x)+r+Math.abs(Math.sin(phase*21))*r*.5;
    const tone=mix(rgb("#b47743"),c.gold,.38);
    for(let ring=0;ring<4;ring++){
      const tilt=ring*1.02+.35;
      const at=(a,scale)=>[x+Math.cos(a)*r*scale,y+Math.sin(a)*r*Math.cos(tilt)*scale,z+Math.sin(a)*r*Math.sin(tilt)*scale];
      for(let twig=0;twig<10;twig++){
        const a=twig*Math.PI*.2-t*3+ring;
        quad(at(a,1),at(a+.62,1),at(a+.62,.86),at(a,.86),twig%2?tone:light(tone,.71),7);
      }
    }
  }
  function landscape(run,c){
    const unit=23,start=Math.floor((run.z-23)/unit);
    for(let i=start;i<start+graphics().scenery;i++){
      const z=i*unit, deck=run.track.surface(z), world=worldAt(z,run.mode);
      const tint=rgb(world.lights);
      if(world.id==="desert"){
        for(const sign of [-1,1])canyon(run,c,deck,z,i,sign);
        const weedZ=z+9,road=run.track.surface(weedZ);
        if(i%2===0&&!road.gap&&!road.hole)tumbleweed(run,c,i,weedZ,road);
        continue;
      }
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
        } else if(world.id==="storm") {
          const shaft=sign*(16+n*.27), foot=y-7, h=19+n*.63;
          box(shaft,foot,z,5,h,6,mix(c.panel,tint,.31),4);
          box(shaft,foot+h-1,z,5.8,.8,6.8,tint,5);
          box(shaft+sign*8,foot-3,z+4,4,h*.76,5,mix(c.panel,c.orchid,.52),3);
          box(shaft+sign*6,foot+h*.5,z,16,.7,.9,light(c.panel,.77),4);
          for(let blade=0;blade<3;blade++){
            const a=blade*Math.PI*2/3+(theme.reduced?0:run.elapsed*1.9)+i;
            const hub=[shaft,foot+h+3,z-3.1];
            tri(hub,[hub[0]+Math.cos(a)*5,hub[1]+Math.sin(a)*5,hub[2]],
              [hub[0]+Math.cos(a+.28)*4.4,hub[1]+Math.sin(a+.28)*4.4,hub[2]],mix(c.edge,tint,.7));
          }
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
      const limits=i<0 ? [-24,0] : [0,...part.holes.flatMap(hole=>[hole.start,hole.end]),
        ...(part.gap?[part.gap.start,part.gap.end]:[]),span].sort((a,b)=>a-b);
      for(let j=0;j<limits.length-1;j++){
        const from=limits[j],to=limits[j+1];
        if(part.gap && from===part.gap.start)continue;
        for(let s=from;s<to;s+=3){
          const za=i<0?s:start+s,zb=i<0?Math.min(to,s+3):start+Math.min(to,s+3);
          if(zb<run.z-23 || za>run.z+190)continue;
          const a=run.track.surface(za),b=run.track.surface(zb-1e-5);
          const zone=worldAt(za,run.mode),laneTint=rgb(zone.lights);
          const trim=mix(c.edge,laneTint,.42);
          const base=zone.id==="desert"?mix(c.panel,laneTint,Math.floor(za/6)%2?.23:.33):
            Math.floor(za/6)%2===0?mix(c.panel,laneTint,.15):mix(c.panel,c.base,.17);
          if(a.hole){
            const {left,right}=a.hole;
            ribbon(a,b,za,zb,-1,left,base,0,1);
            ribbon(a,b,za,zb,right,1,base,0,1);
            for(const [edge,side] of [[left,-1],[right,1]]){
              ribbon(a,b,za,zb,Math.min(edge,edge+side*.035),Math.max(edge,edge+side*.035),c.gold,.04,5);
              const x=a.center+a.half*edge, nextX=b.center+b.half*edge;
              const top=deckHeight(a,x), nextTop=deckHeight(b,nextX);
              quad([x,top,za],[nextX,nextTop,zb],[nextX,nextTop-1.05,zb],[x,top-1.05,za],light(c.hazard,.53),4);
            }
          }else ribbon(a,b,za,zb,-1,1,base,0,1);
          const paint=(from,to,tone)=>{
            if(!a.hole){ribbon(a,b,za,zb,from,to,tone);return}
            const low=Math.min(to,a.hole.left), high=Math.max(from,a.hole.right);
            if(low>from)ribbon(a,b,za,zb,from,low,tone);
            if(high<to)ribbon(a,b,za,zb,high,to,tone);
          };
          paint(-1,-.955,trim);paint(.955,1,trim);
          paint(-.95,-.85,mix(base,c.edge,.28));paint(.85,.95,mix(base,c.edge,.28));
          if(!a.hole&&Math.floor(za/3)%4<2)ribbon(a,b,za,zb,-.014,.014,mix(c.edge,c.panel,.36));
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
              if(Math.round(s)%36===0){
                const y=deckHeight(a,x)-1.1;
                box(x-sign*.35,y-3.6,za,.56,3.64,.62,light(c.panel,.61),4);
                box(x-sign*.4,y-2.1,za,.79,.14,.69,mix(c.panel,trim,.68));
              }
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
      for(const hole of part.holes)for(const at of [hole.start-.25,hole.end+.06]){
        const z=start+at;
        ribbon(run.track.surface(z),run.track.surface(z+.18),z,z+.18,hole.left,hole.right,c.gold,.045,5);
      }
      for(const pad of part.boosts){
        const z=start+pad.at,road=run.track.surface(z),x=road.center+pad.x;
        const width=pad.edge?.92:1.55, tint=pad.edge?c.orchid:c.ocean;
        for(let p=-1;p<=1;p++){
          const zz=z+p*1.35;
          const mark=(xx,zAt)=>[xx,deckHeight(run.track.surface(zAt),xx)+.062,zAt];
          quad(mark(x-width,zz-.65),mark(x,zz+.05),mark(x+width,zz-.65),mark(x,zz+.88),tint,5);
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
        if(z<run.z-8 || z>run.z+120 || run.collected.has(i*8+index))continue;
        const road=run.track.surface(z),y=deckHeight(road,road.center+orb.x)+1.19+(theme.reduced?0:Math.sin(run.elapsed*4+index)*.14);
        prism(road.center+orb.x,y,z,.37,c.gold,theme.reduced?0:run.elapsed*3);
      }
    }
    const finish=finishDistance[run.mode];
    if(Math.abs(finish-run.z)<150){
      const road=run.track.surface(finish);
      for(const sign of [-1,1])box(road.center+sign*(road.half-.32),road.height,finish,.57,5.7,.62,c.ocean);
      box(road.center,road.height+5.2,finish,road.half*2,.55,.65,c.ocean);
    }
  }
  function ball(run,c,skinId){
    const road=run.track.surface(run.z);
    const surface=deckHeight(road,run.x);
    if(hasDeck(road,run.x)&&run.y>=surface){
      const contact=[run.x,surface+.057,run.z];
      for(let i=0;i<16;i++){
        const point=j=>{
          const x=run.x+Math.cos(j*Math.PI/8)*.82,z=run.z+Math.sin(j*Math.PI/8)*.98;
          return [x,deckHeight(run.track.surface(z),x)+.057,z];
        };
        const a=point(i),b=point(i+1);
        if([a,b].every(([x,,z])=>hasDeck(run.track.surface(z),x)))tri(contact,a,b,light(c.base,.51));
      }
    }
    drawBall(run,c,skinId);
  }
  function drawBall(run,c,skinId){
    const skin=skins[skinId]??skins.pearl;
    const material=skinId==="pearl"?mix(c.ocean,c.panel,.35):rgb(skin.base);
    const pattern=skinId==="pearl"?mix(c.ocean,c.edge,.81):rgb(skin.pattern);
    gl.uniform3fv(uniforms.uSkin,material);
    gl.uniform3fv(uniforms.uPattern,pattern);
    gl.uniform1f(uniforms.uSkinId,skin.finish);
    gl.uniform1f(uniforms.uRoll,theme.reduced?0:(run.roll??0)%(2*Math.PI));
    gl.uniform1f(uniforms.uSideRoll,theme.reduced?0:(run.sideRoll??0)%(2*Math.PI));
    const squash=theme.reduced?0:(run.impact??0)*.16;
    for(const normal of meshes[settings.graphics??"high"]){
      const [x,y,z]=normal;
      put([run.x+x*radius*(1+squash*.46),run.y+y*radius*(1-squash)-radius*squash,
        run.z+z*radius*(1+squash*.46)],material,6,normal);
    }
  }

  function draw(run,dt,particles=[],skinId="pearl"){
    const gameWidth=canvas.clientWidth,gameHeight=canvas.clientHeight;
    if(!gameWidth||!gameHeight)return;
    const {pixelRatio,maxWidth}=graphics();
    const pixel=Math.min(pixelRatio,(window.devicePixelRatio||1)*(pixelRatio===2?1.18:1),maxWidth/gameWidth);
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
    zoom+=((!theme.reduced&&run.boostTime>0?Math.min(1,run.boostPower/12):0)-zoom)*Math.min(1,dt*6);
    const lens=Math.min(aspect*2.28,aspect<.85?1.29:1.62)-zoom*.048-(theme.reduced?0:.07*Math.min(1,Math.max(0,(run.speed-45)/45)));
    const targetBank=theme.reduced?0:road.bank*.23-run.vx*.0017;
    bank+=(targetBank-bank)*Math.min(1,dt*7);
    gl.uniform3f(uniforms.uCamera,camera.x,camera.y,camera.z);
    gl.uniform2f(uniforms.uView,lens/aspect,lens);
    gl.uniform2f(uniforms.uLens,0,-.19);
    gl.uniform1f(uniforms.uBank,bank);
    gl.uniform1f(uniforms.uTime,theme.reduced?0:run.elapsed%60);
    gl.uniform1f(uniforms.uFinishTime,theme.reduced?0:run.elapsed%60);
    gl.uniform1f(uniforms.uDetail,textures().detail);
    const world=worldAt(run.z,run.mode),previous=worldAt(world.start-1,run.mode);
    const fade=Math.max(0,Math.min(1,(run.z-world.start)/70));
    const fog=mix(c.fog,mix(rgb(previous.glow),rgb(world.glow),fade),.50);
    gl.uniform3fv(uniforms.uFog,fog);
    cursor=0;
    landscape(run,c);
    drawTrack(run,c);
    if(!theme.reduced)for(const p of particles)prism(p.x,p.y,p.z,p.size,mix(c.fog,p.tint??c[p.color],p.life/p.max),p.life*7,p.stretch??1);
    ball(run,c,skinId);
    gl.bufferData(gl.ARRAY_BUFFER,data.subarray(0,cursor),gl.DYNAMIC_DRAW);
    gl.drawArrays(gl.TRIANGLES,0,cursor/10);
  }
  function showcase(skinId, seconds=0, tilt=0){
    const size=preview?textures().thumbnailSize:graphics().showcaseSize;
    if(canvas.width!==size||canvas.height!==size)canvas.width=canvas.height=size;
    gl.uniform1f(uniforms.uDetail,textures().detail);
    gl.uniform1f(uniforms.uFinishTime,theme.reduced?0:seconds%60);
    gl.viewport(0,0,canvas.width,canvas.height);
    gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
    const zoom=preview?3.19:2.83;
    gl.uniform3f(uniforms.uCamera,0,preview?.15:.075,preview?-2.6:-2.7);
    gl.uniform2f(uniforms.uView,zoom,zoom);
    gl.uniform2f(uniforms.uLens,0,preview?-.369:-.38);
    gl.uniform1f(uniforms.uBank,0);
    gl.uniform3f(uniforms.uFog,0,0,0);
    cursor=0;
    drawBall({x:0,y:0,z:0,roll:.47+seconds*.52,sideRoll:.29+tilt},palette(),skinId);
    gl.bufferData(gl.ARRAY_BUFFER,data.subarray(0,cursor),gl.DYNAMIC_DRAW);
    gl.drawArrays(gl.TRIANGLES,0,cursor/10);
  }
  function thumbnail(skinId){
    showcase(skinId);
    return canvas.toDataURL("image/png");
  }
  return {draw,showcase,thumbnail};
}
