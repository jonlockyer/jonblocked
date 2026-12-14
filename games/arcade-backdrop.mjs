const WIDTH=640, HEIGHT=480;
const TAU=Math.PI*2;
const cache=new Map();

function random(seed) {
  return () => {
    seed=(Math.imul(seed,1664525)+1013904223)>>>0;
    return seed/4294967296;
  };
}
function canvas() {
  const layer=document.createElement("canvas");
  layer.width=WIDTH;layer.height=HEIGHT;
  return layer;
}
function paint(ctx,points,fill) {
  ctx.beginPath();
  for(const [x,y] of points)ctx.lineTo(x,y);
  ctx.closePath();ctx.fillStyle=fill;ctx.fill();
}
function disk(ctx,x,y,r,fill) {
  ctx.beginPath();ctx.arc(x,y,r,0,TAU);ctx.fillStyle=fill;ctx.fill();
}
function spread(ctx,x,y,r,tint,opacity) {
  const light=ctx.createRadialGradient(x,y,0,x,y,r);
  light.addColorStop(0,tint);light.addColorStop(1,"transparent");
  ctx.save();ctx.globalAlpha=opacity;disk(ctx,x,y,r,light);ctx.restore();
}
function mountains(ctx,random,fill,line,height,facets) {
  const edge=[];
  for(let x=-25;x<=WIDTH+25;x+=19) {
    const slope=Math.pow(Math.abs(x-WIDTH*.50)/(WIDTH*.53),.85);
    edge.push([x,line-height*(.20+slope)*(.63+random()*.42)]);
  }
  paint(ctx,[...edge,[WIDTH+25,HEIGHT],[-25,HEIGHT]],fill);
  if(!facets)return;
  ctx.save();
  for(let i=1;i<edge.length-1;i++) {
    const [x,y]=edge[i];
    ctx.globalAlpha=.04+random()*.09;
    paint(ctx,[[x,y],edge[i+1],[x+1,HEIGHT]],facets);
  }
  ctx.restore();
}
function clouds(ctx,random,tint,y) {
  for(let i=0;i<10;i++){
    const x=random()*WIDTH, height=14+random()*24, width=46+random()*115;
    ctx.save();ctx.translate(x,y+random()*110);ctx.scale(width,height);
    spread(ctx,0,0,1,tint,.10+random()*.11);
    ctx.restore();
  }
}
function skyline(ctx,random,theme,tint,style) {
  const industrial=style==="foundry"||style==="storm";
  for(let layer=0;layer<2;layer++) {
    const baseline=258+layer*62;
    const tintStrength=layer?.59:.27;
    for(let x=-11;x<WIDTH;x+=22+random()*26) {
      const w=14+random()*29, center=x>264&&x<375;
      const h=(center?12:39)+random()*(center?21:94)+layer*17, y=baseline-h;
      const bevel=ctx.createLinearGradient(x,0,x+w,0);
      bevel.addColorStop(0,theme.deep);bevel.addColorStop(.72,theme.panel);bevel.addColorStop(1,theme.glow);
      ctx.globalAlpha=tintStrength+.19;ctx.fillStyle=bevel;ctx.fillRect(x,y,w,h);
      ctx.globalAlpha=tintStrength;ctx.fillStyle=tint;ctx.fillRect(x+1,y,w-2,industrial?2:1);
      for(let row=8;row<h-7;row+=8){
        for(let col=4;col<w-3;col+=6) {
          if(random()<.41)ctx.fillRect(x+col,y+row,industrial?3.5:2.3,1.3);
        }
      }
      if(h>76&&random()>.56){
        ctx.fillRect(x+w*.73,y-16,1,16);
        disk(ctx,x+w*.73,y-16,2,tint);
      }
      if(industrial&&h>78) {
        ctx.strokeStyle=tint;ctx.lineWidth=1;
        ctx.beginPath();ctx.moveTo(x,y+18);ctx.lineTo(x+w,y+40);ctx.moveTo(x+w,y+18);ctx.lineTo(x,y+40);ctx.stroke();
      }
    }
  }
  ctx.globalAlpha=1;
}
function crystals(ctx,random,theme,tint) {
  for(let i=0;i<22;i++){
    const side=i%2?1:-1;
    const x=WIDTH/2+side*(102+random()*215), y=355+random()*132;
    const w=9+random()*37,h=55+random()*174, lean=(random()-.5)*56;
    const tip=[x+lean,y-h], left=[x-w,y-h*.29], right=[x+w*.83,y-h*.54], root=[x+w*.15,y];
    ctx.globalAlpha=.4+random()*.48;
    paint(ctx,[tip,left,root],theme.glow);
    paint(ctx,[tip,right,root],theme.panel);
    ctx.globalAlpha=.14+random()*.24;
    paint(ctx,[tip,right,[x+w*.3,y-h*.63]],tint);
  }
  ctx.globalAlpha=1;
}
function gardens(ctx,random,theme,tint,ruins) {
  for(let i=0;i<16;i++){
    const side=i%2?1:-1, x=WIDTH/2+side*(113+random()*200), base=325+random()*113;
    const h=18+random()*76,w=12+random()*29;
    ctx.globalAlpha=.60;ctx.fillStyle=theme.deep;
    if(ruins) {
      ctx.fillRect(x,base-h,w,h);ctx.fillRect(x-4,base-h-6,w+8,6);
      ctx.fillStyle=tint;ctx.globalAlpha=.3;ctx.fillRect(x+w-4,base-h+1,2,h-2);
    } else {
      ctx.beginPath();ctx.ellipse(x,base-h/2,w,h/2,0,Math.PI,TAU);ctx.lineTo(x+w,base);ctx.lineTo(x-w,base);ctx.fill();
      ctx.beginPath();ctx.ellipse(x,base-h/2,w,h/2,0,Math.PI,TAU);
      ctx.strokeStyle=tint;ctx.globalAlpha=.55;ctx.stroke();
      for(const offset of [-.45,0,.45])ctx.fillRect(x+w*offset,base-h*.57,1.5,h*.50);
    }
  }
  ctx.globalAlpha=1;
}
function desert(ctx,random,tint){
  for(let layer=0;layer<4;layer++){
    const height=214+layer*45, color=ctx.createLinearGradient(0,height-62,0,height+130);
    color.addColorStop(0,["#b4654b","#c57d50","#dc9c65",tint][layer]);
    color.addColorStop(1,["#824957","#a56050","#b56d4e","#7e493d"][layer]);
    const edge=[];
    for(let x=-12;x<=WIDTH+12;x+=8)edge.push([x,height+Math.sin(x*.009+layer*1.47)*37+Math.cos(x*.018+layer)*14]);
    paint(ctx,[...edge,[WIDTH+12,HEIGHT],[-12,HEIGHT]],color);
    ctx.save();ctx.globalAlpha=.14;ctx.strokeStyle="#ffe2b6";
    for(let j=1;j<12;j++){
      ctx.beginPath();
      edge.forEach(([x,y])=>ctx.lineTo(x,y+j*(2+layer*.42)));
      ctx.stroke();
    }
    ctx.restore();
  }
  for(let i=0;i<18;i++){
    const x=random()*WIDTH,y=314+random()*154,w=4+random()*18;
    paint(ctx,[[x-w,y],[x-w*.4,y-4],[x+w*.58,y-9],[x+w,y]],"#975843");
  }
}
function skyFeature(ctx,style,tint,aspect) {
  if(style==="aurora"||style==="rift"){
    for(let ribbon=0;ribbon<5;ribbon++){
      const height=76+ribbon*14;
      const color=ctx.createLinearGradient(0,height-60,WIDTH,height+46);
      color.addColorStop(0,"transparent");color.addColorStop(.29,tint);
      color.addColorStop(.7,tint);color.addColorStop(1,"transparent");
      ctx.globalAlpha=.19-ribbon*.026;
      ctx.beginPath();ctx.moveTo(-50,height+71);
      ctx.bezierCurveTo(198,height-138,339,height+97,WIDTH+58,height-43);
      ctx.bezierCurveTo(348,height+143,218,height-101,-50,height+93);
      ctx.fillStyle=color;ctx.fill();
    }
    ctx.globalAlpha=1;
    return;
  }
  if(style==="storm"||style==="crystal")return;
  const eclipse=style==="eclipse", orbital=style==="orbit"||eclipse;
  const x=style==="city"?473:orbital?424:188, y=orbital?117:148, radius=orbital?53:style==="city"?26:41;
  ctx.save();
  ctx.translate(x,y);
  ctx.scale((WIDTH/HEIGHT)/aspect,1);
  spread(ctx,0,0,radius*2.6,tint,eclipse?.46:.27);
  disk(ctx,0,0,radius,tint);
  if(eclipse)disk(ctx,-2,-3,radius-3,"#100d22");
  if(orbital){
    ctx.strokeStyle=tint;ctx.lineWidth=1;ctx.globalAlpha=.62;
    ctx.beginPath();ctx.ellipse(0,0,radius*1.8,radius*.31,-.31,.03,Math.PI+.04);ctx.stroke();
  }
  ctx.restore();
}

function art(theme,design,aspect) {
  const {id,style,tint,atmosphere}=design;
  const key=[id,style,tint,atmosphere,theme.deep,theme.glow,theme.panel,aspect].join(":");
  if(cache.has(key))return cache.get(key);
  const sky=canvas(), foreground=canvas(), bg=sky.getContext("2d"), fg=foreground.getContext("2d");
  const rng=random([...id].reduce((seed,c)=>seed*31+c.charCodeAt(0),1));
  const gradient=bg.createLinearGradient(0,0,0,HEIGHT);
  gradient.addColorStop(0,theme.deep);gradient.addColorStop(.49,atmosphere);gradient.addColorStop(1,theme.panel);
  bg.fillStyle=gradient;bg.fillRect(0,0,WIDTH,HEIGHT);
  spread(bg,WIDTH*.51,HEIGHT*.52,292,tint,.29);
  if(!["ridge","garden","ruins","crystal","storm","desert"].includes(style)){
    for(let i=0;i<105;i++){
      const x=rng()*WIDTH,y=rng()*286,r=.35+rng()*1.1;
      bg.globalAlpha=.19+rng()*.43;disk(bg,x,y,r,theme.ink);
    }
    bg.globalAlpha=1;
  }
  skyFeature(bg,style,tint,aspect);
  if(["ridge","garden","ruins","storm","desert"].includes(style))clouds(bg,rng,tint,116);
  mountains(bg,rng,theme.glow,295,style==="crystal"?192:110,theme.ink);
  if(style==="desert")desert(fg,rng,tint);
  else mountains(fg,rng,theme.panel,349,style==="ridge"?100:68,theme.ink);
  if(["city","foundry","storm"].includes(style))skyline(fg,rng,theme,tint,style);
  if(style==="crystal"||style==="rift")crystals(fg,rng,theme,tint);
  if(style==="garden"||style==="ruins")gardens(fg,rng,theme,tint,style==="ruins");
  const mist=fg.createLinearGradient(0,290,0,HEIGHT);
  mist.addColorStop(0,"transparent");mist.addColorStop(.56,theme.deep+"52");mist.addColorStop(1,style==="desert"?"#773f378a":theme.deep);
  fg.fillStyle=mist;fg.fillRect(0,290,WIDTH,HEIGHT-290);
  if(cache.size>=8)cache.delete(cache.keys().next().value);
  const layers={sky,foreground};
  cache.set(key,layers);
  return layers;
}

export function drawBackdrop(ctx,width,height,theme,design,shift=0,opacity=1,aspect=width/height) {
  const {sky,foreground}=art(theme,design,Math.round(aspect*10)/10);
  ctx.save();
  ctx.globalAlpha=opacity;
  ctx.drawImage(sky,0,0,width,height);
  const parallax=theme.reduced?0:Math.max(-14,Math.min(14,shift));
  const overscan=width*.035;
  ctx.drawImage(foreground,parallax-overscan,0,width+2*overscan,height);
  ctx.restore();
}
