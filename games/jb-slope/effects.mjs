import {skins} from "./profile.mjs?v=bazaar";

const skinEffects = {
  pearl:["Pearlescent glints","spark","#c4fff0",5],
  grid:["Circuit pixels","square","#69edff",8],
  lava:["Hot embers","ember","#ff9146",7],
  orbit:["Saturn rings","ring","#ded0ff",4],
  aurora:["Polar ribbons","ribbon","#a3ffc8",3],
  carbon:["Graphite streaks","dash","#a5adc6",10],
  copper:["Forge sparks","spark","#ffc17b",9],
  glacier:["Ice shards","shard","#bceeff",6],
  malachite:["Mineral spirals","ring","#8df185",6],
  rose:["Petal glints","petal","#ffd0e0",5],
  meteor:["Meteor streaks","dash","#ffcb97",12],
  holo:["Prism refractions","shard","#e2aeff",7],
  obsidian:["Glass splinters","shard","#b7c6fa",8],
  marble:["Gold leaf","square","#ecc48d",4],
  porcelain:["Cobalt flakes","petal","#82b2ff",6],
  radar:["Signal pulses","ring","#58ffd3",9],
  walnut:["Woodgrain wisps","ribbon","#f8b57a",4],
  chrome:["Reactor arcs","spark","#ff837c",11],
};

export function effectFor(id){
  const [name,shape,color,count]=skinEffects[id]??skinEffects.pearl;
  return {name,shape,color,count,accent:skins[id]?.pattern??color};
}

const wrap=value=>((value%1)+1)%1;
export function drawSkinEffect(ctx,id,seconds,motion=true){
  const {width,height}=ctx.canvas, cx=width/2,cy=height*.46;
  const effect=effectFor(id);
  ctx.clearRect(0,0,width,height);
  const radius=Math.min(width,height)*.32;
  const t=motion?(seconds??0):0;
  ctx.save();ctx.translate(cx,cy);
  for(let i=0;i<effect.count;i++){
    const phase=t*(.28+i%3*.035)+i/effect.count;
    const angle=phase*Math.PI*2;
    const r=radius*(.92+(i%4)*.12), size=width*(.009+i%3*.004);
    const x=Math.cos(angle)*r,y=Math.sin(angle)*r*.75;
    ctx.save();ctx.translate(x,y);ctx.rotate(angle);
    ctx.globalAlpha=.38+.52*wrap(phase*1.3);
    ctx.fillStyle=i%3?effect.color:effect.accent;
    ctx.strokeStyle=ctx.fillStyle;ctx.lineWidth=Math.max(1,size*.21);
    ctx.beginPath();
    switch(effect.shape){
      case "ring":ctx.ellipse(0,0,size*1.8,size,.5,0,Math.PI*2);ctx.stroke();break;
      case "ribbon":ctx.moveTo(-size*2,0);ctx.quadraticCurveTo(0,-size*3,size*2.6,0);ctx.stroke();break;
      case "dash":ctx.fillRect(-size*2.7,-size*.18,size*3.4,size*.36);break;
      case "square":ctx.fillRect(-size*.48,-size*.48,size*.96,size*.96);break;
      case "petal":ctx.ellipse(0,0,size,size*.53,.67,0,Math.PI*2);ctx.fill();break;
      case "ember":ctx.ellipse(0,0,size*.82,size*.43,0,0,Math.PI*2);ctx.fill();break;
      default:
        ctx.moveTo(0,-size);ctx.lineTo(size*.63,0);ctx.lineTo(0,size);ctx.lineTo(-size*.63,0);ctx.fill();
    }
    ctx.restore();
  }
  ctx.restore();
}

export function drawWeather(ctx,id,time,reduced,opacity=1,density=1){
  if(reduced||!time)return;
  const {width:w,height:h}=ctx.canvas;
  const counts={ridge:8,grotto:14,city:9,aurora:7,sun:16,storm:32,desert:23};
  const count=Math.ceil((counts[id]??0)*density);
  ctx.save();
  for(let i=0;i<count;i++){
    const speed=id==="storm"?.34:id==="city"?.14:id==="desert"?.18:.035;
    const u=wrap(i*.618+time*speed*(1+i%4*.17));
    const phase=wrap(i*.417);
    const x=(u*1.18-.09)*w,y=(.13+phase*.68)*h;
    ctx.globalAlpha=opacity*(.22+i%5*.065);
    ctx.strokeStyle=ctx.fillStyle=({ridge:"#ffe3ba",grotto:"#ce9fff",city:"#78eaff",aurora:"#9affde",sun:"#ffd488",storm:"#b6d8ff",desert:"#ffd19c"})[id];
    ctx.lineWidth=Math.max(1,w/410);
    ctx.beginPath();
    if(id==="storm"){
      const drop=wrap(phase+time*(.87+i%4*.12))*h;
      ctx.moveTo(x,drop);ctx.lineTo(x+w*.014,drop+h*.046);ctx.stroke();
    }else if(id==="ridge"||id==="aurora"){
      const length=w*(id==="ridge"?.135:.29);
      ctx.moveTo(x-length,y);
      ctx.quadraticCurveTo(x,y-h*.046,x+length,y-h*.012);
      ctx.stroke();
    }else if(id==="city"||id==="desert"){
      ctx.moveTo(x-w*(id==="city"?.045:.09),y+h*.006);
      ctx.lineTo(x,y);ctx.stroke();
    }else{
      ctx.save();ctx.translate(x,y+Math.sin(time+i)*h*.028);ctx.rotate(time*.5+i);
      const size=w*(.002+i%3*.0015);
      ctx.moveTo(0,-size*2);ctx.lineTo(size,0);ctx.lineTo(0,size*2);ctx.lineTo(-size,0);
      ctx.fill();ctx.restore();
    }
  }
  if(id==="desert")for(let i=0;i<2;i++){
    const u=wrap(time*(.09+i*.035)+i*.53),r=w*(.016+i*.008);
    ctx.save();ctx.translate((u*1.24-.12)*w,h*(.73+i*.12)-Math.abs(Math.sin(time*3+i))*r*.35);
    ctx.rotate(time*3+i);ctx.globalAlpha=.82*opacity;ctx.strokeStyle="#936043";ctx.lineWidth=1.4;
    for(let j=0;j<6;j++){
      ctx.beginPath();ctx.ellipse(0,0,r,r*(.43+j*.09),j*.66,0,Math.PI*2);ctx.stroke();
    }
    ctx.restore();
  }
  ctx.restore();
}
