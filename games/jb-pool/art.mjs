import {aimGuide, pockets, radius} from "./engine.mjs?v=club2";

export const finishes=[
  {name:"Midnight Club",felt:"#1477bd",glow:"#4ae4ff",hue:0},
  {name:"Emerald Hall",felt:"#147563",glow:"#68ffc6",hue:-51},
  {name:"Royal Velvet",felt:"#853e9c",glow:"#ec9eff",hue:70},
  {name:"Rosewood",felt:"#a52e48",glow:"#ffbb77",hue:135},
];
export const cues=[
  ["Arctic Carbon","#8aeaff","#16294a"],["Tiger Maple","#ffce7a","#713824"],
  ["Night Orchid","#dd91ff","#301356"],["Circuit","#bfff41","#14241d"],
];
export const colors=["#fff9ee","#ffb300","#155ce2","#ed2c32","#7237d4","#ff7420","#0aa86a","#9a163d","#131521"];
export const ballColor=id=>colors[id>8?id-8:id];

export function paint(w,h,draw){
  const c=document.createElement("canvas");
  c.width=w;c.height=h;
  draw(c.getContext("2d"),w,h);
  return c;
}
function circle(c,x,y,r,fill){
  c.beginPath();c.arc(x,y,r,0,Math.PI*2);
  if(fill){c.fillStyle=fill;c.fill();}else c.stroke();
}
export function ballSkin(id){
  return paint(512,256,(c,w,h)=>{
    c.fillStyle=id>8?colors[0]:ballColor(id);c.fillRect(0,0,w,h);
    if(!id)return;
    if(id>8){c.fillStyle=ballColor(id);c.fillRect(0,77,w,102);}
    for(const x of [128,384]){
      circle(c,x,128,47,"#fff9ea");
      c.fillStyle="#061122";c.font="900 "+(id>9?53:65)+"px Arial,sans-serif";c.textAlign="center";c.textBaseline="middle";
      c.fillText(id,x,130);
      if(id===6||id===9)c.fillRect(x-11,151,22,3);
    }
  });
}
export function felt(table){
  return paint(1800,960,c=>{
    c.fillStyle=table.felt;c.fillRect(0,0,1800,960);
    const pixels=c.getImageData(0,0,1800,960);
    // Fibre grain, light falloff and contact shadows under the cushion noses.
    let seed=47903;
    for(let y=0,i=0;y<960;y++)for(let x=0;x<1800;x++,i+=4){
      seed=(Math.imul(seed,1664525)+1013904223)>>>0;
      const edge=Math.max(0,Math.min(x-86,1714-x,y-86,874-y));
      const intensity=1.1-.22*((x-900)**2/680000+(y-480)**2/340000)-.38*Math.exp(-edge/17);
      const grain=(seed/4294967296-.5)*21+((x+y)%3-1)*3;
      for(let j=i;j<i+3;j++)pixels.data[j]=pixels.data[j]*intensity+grain;
    }
    c.putImageData(pixels,0,0);
    c.scale(2,2);
    c.strokeStyle="#edffff3d";c.lineWidth=1;c.setLineDash([4,6]);c.beginPath();c.moveTo(247,43);c.lineTo(247,437);c.stroke();c.setLineDash([]);
    for(const x of [247,628])circle(c,x,240,3,"#eefbff85");
    c.textAlign="center";c.fillStyle="#ffffff18";
    c.font="italic 900 65px Break, sans-serif";c.fillText("JB POOL",450,255);
    c.font="bold 10px Barlow, sans-serif";c.letterSpacing="3px";c.fillText(table.name.toUpperCase(),452,279);
    for(const p of pockets){
      const shadow=c.createRadialGradient(p.x,p.y,0,p.x,p.y,p.r+6);
      shadow.addColorStop(0,"#000209");shadow.addColorStop(.72,"#030512");shadow.addColorStop(.84,"#101828");shadow.addColorStop(.9,"#090c13");shadow.addColorStop(1,"#02081800");
      circle(c,p.x,p.y,p.r+6,shadow);
    }
  });
}

export function guide(c,state,withCue=false){
  const {balls,angle,hand,cursor,settings,aiming,pull,legal}=state;
  if(hand&&cursor){
    c.strokeStyle=state.valid?"#81ffae":"#ff766e";c.lineWidth=2;
    circle(c,cursor.x,cursor.y,radius,"#ffffff88");circle(c,cursor.x,cursor.y,radius);
  }
  if(!aiming||hand)return;
  const cue=balls[0], {end,target}=aimGuide(balls,angle);
  c.save();c.lineCap="round";c.lineWidth=1.7;
  if(settings.guide!=="off"){
    c.strokeStyle=target&&!legal.includes(target.id)?"#ff8a80":"#ffffffdf";
    const ax=Math.cos(angle),ay=Math.sin(angle);
    const line=(x,y,u,v)=>{c.beginPath();c.moveTo(x,y);c.lineTo(u,v);c.stroke();};
    c.setLineDash([6,6]);line(cue.x,cue.y,end.x,end.y);c.setLineDash([]);
    circle(c,end.x,end.y,radius);
    if(settings.guide==="full"){
      if(target){
        const nx=(target.x-end.x)/22,ny=(target.y-end.y)/22;
        line(target.x,target.y,target.x+nx*74,target.y+ny*74);
        const d=nx*ax+ny*ay;
        c.strokeStyle="#86ffff";
        line(end.x,end.y,end.x+80*(ax-d*nx),end.y+80*(ay-d*ny));
      }else{
        const side=end.x<55||end.x>845;
        line(end.x,end.y,end.x+ax*(side?-70:70),end.y+ay*(side?70:-70));
      }
    }
  }
  if(withCue){
    c.translate(cue.x,cue.y);c.rotate(angle);
    const tip=-radius-pull;
    const cueStyle=cues[settings.cue];
    const g=c.createLinearGradient(tip-310,0,tip,0);
    g.addColorStop(0,cueStyle[2]);g.addColorStop(.4,cueStyle[1]);g.addColorStop(.44,cueStyle[2]);g.addColorStop(.5,"#c5976b");g.addColorStop(.96,"#ffe0a9");g.addColorStop(1,"#f3faff");
    c.fillStyle=g;c.fillRect(tip-310,-3,310,6);
  }
  c.restore();
}

// A light, rotated overhead renderer for devices without hardware WebGL2.
export function overhead(canvas){
  const ctx=canvas.getContext("2d");
  let surface,skin,roomColor,w,h,portrait,scale,cy;
  function draw(state){
    const {settings,balls,hand}=state;
    if(skin!==finishes[settings.table]){
      skin=finishes[settings.table];surface=felt(skin);roomColor=getComputedStyle(document.documentElement).getPropertyValue("--bg").trim();
    }
    w=canvas.clientWidth;h=canvas.clientHeight;
    if(canvas.width!==w*2||canvas.height!==h*2){canvas.width=w*2;canvas.height=h*2;}
    const room=playArea(w,h);
    portrait=room.vertical;cy=room.cy;
    scale=.97*Math.min(w/(portrait?480:900),room.h/(portrait?900:480));
    ctx.setTransform(2,0,0,2,0,0);
    ctx.fillStyle=roomColor;ctx.fillRect(0,0,w,h);ctx.translate(w/2,cy);
    ctx.scale(scale,scale);if(portrait)ctx.rotate(-Math.PI/2);
    ctx.translate(-450,-240);
    ctx.save();ctx.beginPath();ctx.roundRect(0,0,900,480,34);ctx.clip();
    ctx.drawImage(surface,0,0,900,480);
    ctx.lineWidth=43;ctx.strokeStyle="#141d31";ctx.strokeRect(5,5,890,470);
    ctx.strokeStyle=skin.glow;ctx.lineWidth=2;ctx.strokeRect(7,7,886,466);
    for(const p of pockets)circle(ctx,p.x,p.y,p.r,"#020613");
    guide(ctx,state,true);ctx.restore();
    for(const b of balls){
      if(b.pocket>=0||(!b.id&&hand))continue;
      ctx.save();ctx.translate(b.x,b.y);if(portrait)ctx.rotate(Math.PI/2);
      circle(ctx,1,3,12,"#0006");circle(ctx,0,0,11,b.id>8?colors[0]:ballColor(b.id));
      ctx.clip();
      if(b.id>8){ctx.fillStyle=ballColor(b.id);ctx.fillRect(-12,-6,24,12);}
      const g=ctx.createRadialGradient(-5,-6,0,0,0,12);
      g.addColorStop(0,"#fffc");g.addColorStop(.35,"#fff0");g.addColorStop(1,"#0008");circle(ctx,0,0,11,g);
      if(b.id){
        circle(ctx,0,0,5.6,colors[0]);ctx.fillStyle="#030818";ctx.textAlign="center";
        ctx.font="bold 8px Arial";ctx.fillText(b.id,0,3);
      }
      ctx.restore();
    }
  }
  function point(e){
    const x=(e.clientX-w/2)/scale,y=(e.clientY-cy)/scale;
    return {x:450+(portrait?-y:x),y:240+(portrait?x:y)};
  }
  return {draw,point,flat:true};
}
export function playArea(w,h){
  const top=h<=500?47:76,bottom=h<=500?72:116;
  const free=Math.max(100,h-top-bottom);
  return {h:free,cy:top+free/2,vertical:free>w*1.12};
}
