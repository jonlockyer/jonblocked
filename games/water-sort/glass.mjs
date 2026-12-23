// Orthographic rays intersect each glass wall and the horizontal liquid planes.
// All geometry is in layer heights, from the base (0) to the lip (4.42).
const vertex = `#version 300 es
uniform vec2 size,center;
uniform float scale;
out vec2 pos;
void main(){
 vec2 corner=vec2(float(gl_VertexID&1),float(gl_VertexID>>1))*2.-1.;
 pos=corner*vec2(2.65,2.7);
 gl_Position=vec4((center+pos*scale)/size*2.-1.,0.,1.);
}`;
const fragment = `#version 300 es
precision highp float;
in vec2 pos;
out vec4 outColor;
uniform float angle,time,glow;
uniform vec4 heights;
uniform vec3 tones[4];
uniform vec3 accent;
const float c=.96824584,s=.25;
vec3 origin,ray;
vec2 intersectTube(float radius,float low,float high){
 float a=dot(ray.xz,ray.xz),b=dot(origin.xz,ray.xz);
 float d=b*b-a*(dot(origin.xz,origin.xz)-radius*radius);
 if(d<0.)return vec2(1.,-1.);
 vec2 side=(-b+vec2(-1.,1.)*sqrt(d))/a;
 float v=abs(ray.y)<.00001?.00001:ray.y;
 vec2 ends=(vec2(low,high)-origin.y)/v;
 return vec2(max(side.x,min(ends.x,ends.y)),min(side.y,max(ends.x,ends.y)));
}
float shine(float d,float width){return exp(-d*d/width);}
void main(){
 float sn=sin(angle),cs=cos(angle);
 vec2 axis=vec2(sn,cs),right=vec2(cs,-sn);
 vec2 uv=pos+vec2(axis.x,axis.y*c)*2.21;
 vec2 plane=vec2(uv.x,uv.y*c);
 origin=vec3(dot(plane,right),dot(plane,axis),-uv.y*s);
 ray=vec3(-s*sn,s*cs,c);
 vec2 glass=intersectTube(.724,0.,4.42);
 vec2 lip=intersectTube(.785,4.28,4.48);
 bool rim=lip.x<lip.y;
 if(glass.x>=glass.y&&!rim)discard;
 vec3 p=origin+ray*glass.y;
 float x=clamp(p.x/.724,-1.,1.);
 float edge=pow(abs(x),3.);
 vec3 ice=mix(accent,vec3(.75,.91,1.),.75);
 vec3 col=ice*(.58+.31*edge);
 float alpha=.14+.28*edge;
 vec2 fluid=intersectTube(.637,.115,4.39);
 if(fluid.x<fluid.y){
   float back=plane.y+s*fluid.x,front=plane.y+s*fluid.y;
   for(int i=3;i>=0;i--){
     float h=heights[i];
     if(h<=back)continue;
     if(i>0 && front<heights[i-1])continue;
     float z=min(fluid.y,(h-plane.y)/s);
     vec3 q=origin+z*ray;
     vec3 base=tones[i];
     float t=h-front;
     float level=clamp(1.-t,0.,1.);
     col=base*(.69+.37*level-.34*edge)+.055;
     col+=vec3(.12,.11,.12)*shine(x+.33,.09);
     if(t<0.)col=mix(base,vec3(1.),.35+.14*q.z);
     else col+=.13*shine(t,.00065);
     if(abs(angle)<.02){
       for(int j=0;j<4;j++){
         float k=float(i*4+j)+1.;
         vec2 bubble=vec2(.43*sin(k*53.+.1*time),float(i)+.18+.81*fract(k*.34+time*(.06+.003*k)));
         float dist=length(q.xy-bubble);
         col+=vec3(.24)*shine(dist-.012-.01*mod(k,3.),.000036);
       }
     }
     alpha=.99;
     break;
   }
 }
 if(abs(p.y-4.42)<.001&&length(p.xz)<.69&&alpha<.7)alpha=.13;
 float spec=.52*shine(x+.76,.003)+.18*shine(x+.62,.001)+.28*shine(x-.83,.004);
 spec*=smoothstep(.02,.32,p.y)*(.78+.22*sin(p.y*2.));
 if(p.y<.11||p.y>4.27)spec+=.19;
 if(abs(p.y-4.42)<.001)spec=0.;
 float radius=length((origin+ray*lip.y).xz);
 if(rim&&(radius>.63||glass.x>=glass.y)){
   spec+=.38+.18*sin(x*8.);
   alpha=max(alpha,.52);
 }
 col=mix(col,vec3(1.),spec)+glow*.24*accent*edge;
 alpha=clamp(alpha+spec+glow*.13,0.,1.);
 outColor=vec4(col,alpha);
}`;

// Integrate the circular cross-section at each tilt. Inverting the volume
// table keeps each band level with gravity as the tube tips and drains.
const samples = new Map();
function surfaces(angle, amount) {
  if (!angle) return [0, 1, 2, 3].map((i) => (i >= amount ? -10 : 0.115 + Math.min(i + 1, amount)));
  const n = Math.round(angle * 120);
  if (!samples.has(n)) {
    const points = [],
      a = n / 120;
    for (let i = 0; i < 36; i++) {
      const x = (i + 0.5) / 18 - 1;
      const width = Math.round(9 * Math.sqrt(1 - x * x));
      for (let j = 0; j < 75; j++)
        for (let k = 0; k < width; k++)
          points.push((0.115 + (4.275 * (j + 0.5)) / 75) * Math.cos(a) + x * 0.637 * Math.sin(a));
    }
    points.sort((a, b) => a - b);
    const table = [];
    for (let j = 0; j <= 400; j++) table.push(points[Math.floor((points.length * j) / 427.5)]);
    samples.set(n, table);
  }
  const table = samples.get(n);
  return [0, 1, 2, 3].map((i) => (i >= amount ? -10 : table[Math.round(100 * Math.min(i + 1, amount))]));
}
const rgb = (color) => [1, 3, 5].map((i) => parseInt(color.slice(i, i + 2), 16) / 255);
export function glassRenderer(canvas, colors) {
  const gl = canvas.getContext("webgl2", { alpha: true, premultipliedAlpha: false, antialias: true });
  if (!gl) return null;
  const program = gl.createProgram();
  for (const [kind, src] of [
    [gl.VERTEX_SHADER, vertex],
    [gl.FRAGMENT_SHADER, fragment],
  ]) {
    const shader = gl.createShader(kind);
    gl.shaderSource(shader, src);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(shader));
    gl.attachShader(program, shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(program));
  gl.useProgram(program);
  gl.enable(gl.BLEND);
  gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  const loc = Object.fromEntries(
    ["size", "scale", "center", "angle", "time", "heights", "tones", "accent", "glow"].map((n) => [
      n,
      gl.getUniformLocation(program, n),
    ]),
  );
  const shades = colors.map(rgb);
  return (width, height, unit, accent, time, poses) => {
    const pixel = Math.min(devicePixelRatio || 1, 2, 1500 / width);
    const w = Math.round(width * pixel),
      h = Math.round(height * pixel);
    if (w !== canvas.width || h !== canvas.height) {
      canvas.width = w;
      canvas.height = h;
    }
    gl.viewport(0, 0, w, h);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.uniform2f(loc.size, width, height);
    gl.uniform1f(loc.scale, unit);
    gl.uniform1f(loc.time, time);
    gl.uniform3fv(loc.accent, rgb(accent));
    for (const { x, y, angle, tube, amount, glow } of poses) {
      gl.uniform2f(loc.center, x, height - y);
      gl.uniform1f(loc.angle, angle);
      gl.uniform1f(loc.glow, glow);
      gl.uniform4fv(loc.heights, surfaces(Math.abs(angle), amount));
      gl.uniform3fv(
        loc.tones,
        [0, 1, 2, 3].flatMap((i) => shades[tube[i] ?? 0]),
      );
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    }
  };
}
