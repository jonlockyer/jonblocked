import {fruit} from "./orchard.mjs";

const TAU=2*Math.PI;
function ellipse(c,x,y,rx,ry,fill,rotation=0){
  c.beginPath();c.ellipse(x,y,rx,ry,rotation,0,TAU);
  c.fillStyle=fill;c.fill();
}
function stroke(c,color,lineWidth){
  c.strokeStyle=color;c.lineWidth=lineWidth;c.stroke();
}
function body(c,shape){
  c.beginPath();
  if(shape==="apple"){
    c.moveTo(0,-.73);c.bezierCurveTo(-.38,-1.05,-.93,-.84,-.96,-.24);
    c.bezierCurveTo(-1, .39,-.58,1,-.18,.91);c.quadraticCurveTo(0,.84,.2,.91);
    c.bezierCurveTo(.61,1,.99,.38,.95,-.26);c.bezierCurveTo(.92,-.84,.37,-1.02,0,-.73);
  }else if(shape==="pear"){
    c.moveTo(0,-.93);c.bezierCurveTo(-.42,-.94,-.36,-.51,-.62,-.26);
    c.bezierCurveTo(-1.18,.14,-.92,.96,0,.96);c.bezierCurveTo(.92,.96,1.15,.13,.59,-.29);
    c.bezierCurveTo(.34,-.53,.42,-.94,0,-.93);
  }else if(shape==="cherry"){
    c.moveTo(0,-.63);c.bezierCurveTo(-.27,-.97,-.96,-.65,-.91,-.03);
    c.bezierCurveTo(-.91,.47,-.48,.91,.03,.94);c.bezierCurveTo(.55,.94,.93,.51,.93,-.05);
    c.bezierCurveTo(.93,-.65,.3,-.9,0,-.63);
  }else{
    c.ellipse(0,shape==="citrus"?.035:0,.97,["lime","citrus"].includes(shape)?.86:.95,0,0,TAU);
  }
  c.closePath();
}
function stem(c,f){
  const y=f.shape==="pear"?-.89:f.shape==="cherry"?-.64:-.76;
  c.beginPath();c.moveTo(-.02,y+.08);c.quadraticCurveTo(.14,-1.01,.06,-1.13);
  c.lineCap="round";stroke(c,"#594a35",.073);
  c.beginPath();c.moveTo(.08,-1.02);c.quadraticCurveTo(.31,-1.32,.61,-1.14);
  c.quadraticCurveTo(.45,-.9,.08,-1.02);c.fillStyle=f.leaf;c.fill();
  c.beginPath();c.moveTo(.11,-1.03);c.lineTo(.48,-1.13);stroke(c,"#26462b69",.027);
}
function detail(c,f){
  let seed=137;
  const rand=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
  if(f.shape==="moon"){
    for(let i=-3;i<=3;i++){
      const x=i*.26;
      c.beginPath();c.moveTo(x*.47,-1);c.bezierCurveTo(x*1.25,-.43,x*.92+.11,.54,x*.38,1);
      stroke(c,i%2?"#266b589f":"#315f42a0",.11);
      c.beginPath();c.moveTo(x*.48+.065,-1);c.quadraticCurveTo(x*1.2+.08,0,x*.42+.05,1);
      stroke(c,"#c4e59759",.031);
    }
  }else if(f.shape==="melon"){
    for(let i=-5;i<6;i++){
      c.beginPath();
      for(let j=0;j<=16;j++){
        const y=j/8-1,x=i*.23+(rand()-.5)*.19;
        if(!j)c.moveTo(x,y);else c.lineTo(x,y);
      }
      stroke(c,"#fff5cb70",.021);
      c.beginPath();c.moveTo(-1,i*.21);c.quadraticCurveTo(0,i*.27+.06,1,i*.21-.11);stroke(c,"#fff4c15e",.021);
    }
  }else if(["citrus","lime","pear","plum","apricot"].includes(f.shape)){
    for(let i=0;i<180;i++){
      const angle=rand()*TAU,r=Math.sqrt(rand())*.96;
      const x=Math.cos(angle)*r,y=Math.sin(angle)*r;
      ellipse(c,x,y,.012+rand()*.019,.012,i%2?"#fff3c940":"#4b332b30");
    }
    if(f.shape==="apricot"||f.shape==="plum"){
      c.beginPath();c.moveTo(.03,-.87);c.quadraticCurveTo(.58,-.25,.26,.79);stroke(c,f.shade+"75",.043);
    }
  }
  ellipse(c,-.32,-.34,.37,.21,"#ffffff25",-.57);
  ellipse(c,-.39,-.43,.147,.054,"#fffcde91",-.44);
  if(f.shape==="berry"){
    ellipse(c,.12,-.41,.26,.15,"#20255d90");
    c.beginPath();
    for(let i=0;i<12;i++){
      const phi=i*TAU/12,r=i%2?.08:.2;
      const x=.12+Math.cos(phi)*r,y=-.43+Math.sin(phi)*r*.68;
      if(!i)c.moveTo(x,y);else c.lineTo(x,y);
    }
    c.closePath();c.fillStyle="#171d56";c.fill();
  }
}
function paintFruit(c,f){
  c.save();
  body(c,f);
  const color=c.createRadialGradient(-.37,-.53,.03,-.08,-.09,1.08);
  color.addColorStop(0,f.light);color.addColorStop(.48,f.base);color.addColorStop(1,f.shade);
  c.fillStyle=color;c.fill();
  stroke(c,f.shade,.035);
  c.save();c.clip();detail(c,f);c.restore();
  if(f.shape!=="berry")stem(c,f);
  c.restore();
}
export function sprites(){
  return fruit.map(f=>{
    const image=document.createElement("canvas");
    image.width=image.height=224;
    const c=image.getContext("2d");
    c.translate(112,116);c.scale(87,87);
    paintFruit(c,f);
    return image;
  });
}
export function drawFruit(c,sprite,x,y,r,angle=0,scale=1){
  c.save();c.translate(x,y);c.rotate(angle);c.scale(scale,2-scale);
  const size=r*224/87;
  c.drawImage(sprite,-size/2,-size*116/224,size,size);
  c.restore();
}
