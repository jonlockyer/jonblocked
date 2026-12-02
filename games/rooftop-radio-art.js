"use strict";

window.createRooftopScene = canvas => {
 const ctx=canvas.getContext("2d");
 const W=960,H=600;
 const palettes=[
  {top:"#5e4773",mid:"#ce7892",low:"#ffb388",sun:"#ffdfad",glass:"#ffcda9"},
  {top:"#393d6f",mid:"#b96183",low:"#f99381",sun:"#ffc098",glass:"#ecaaa9"},
  {top:"#182344",mid:"#3d4672",low:"#8c6995",sun:"#d8e6ec",glass:"#a0adc6"}
 ];
 function rect(x,y,w,h,fill){ctx.fillStyle=fill;ctx.fillRect(x,y,w,h)}
 function poly(points,fill){
  ctx.beginPath();
  points.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));
  ctx.closePath();ctx.fillStyle=fill;ctx.fill();
 }
 function line(points,stroke,width=1){
  ctx.beginPath();
  points.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));
  ctx.lineWidth=width;ctx.strokeStyle=stroke;ctx.lineCap="round";ctx.stroke();
 }
 function rounded(x,y,w,h,r,fill){
  ctx.beginPath();ctx.roundRect(x,y,w,h,r);ctx.fillStyle=fill;ctx.fill();
 }
 function ellipse(x,y,rx,ry,fill){
  ctx.beginPath();ctx.ellipse(x,y,rx,ry,0,0,Math.PI*2);ctx.fillStyle=fill;ctx.fill();
 }
 function arc(x,y,r,begin,end,stroke,width){
  ctx.beginPath();ctx.arc(x,y,r,begin,end);ctx.strokeStyle=stroke;ctx.lineWidth=width;ctx.stroke();
 }
 function type(text,x,y,color,size=15){
  ctx.font="700 "+size+"px ui-monospace,monospace";ctx.fillStyle=color;ctx.textAlign="left";ctx.fillText(text,x,y);
 }
 function sky(t,slot){
  const p=palettes[slot];
  const sky=ctx.createLinearGradient(0,0,0,340);
  sky.addColorStop(0,p.top);sky.addColorStop(.52,p.mid);sky.addColorStop(1,p.low);
  rect(0,0,W,H,sky);
  const sx=slot===2?698:slot===1?715:230,sy=slot===2?96:slot===1?162:116;
  const halo=ctx.createRadialGradient(sx,sy,25,sx,sy,119);
  halo.addColorStop(0,p.sun+"88");halo.addColorStop(1,p.sun+"00");
  rect(sx-119,sy-119,238,238,halo);ellipse(sx,sy,slot===2?27:51,slot===2?27:51,p.sun);
  if(slot===2){
   for(let i=0;i<46;i++){
    const x=(i*103+37)%951,y=16+(i*79)%177;
    ellipse(x,y,1+i%3*.45,1+i%3*.45,i%4===0?"#fff5dadd":"#c9e3db83");
   }
  }
  for(let i=0;i<10;i++){
   const x=((i*163+t*(3+i%4))%1130)-118,y=75+i*12%127;
   rounded(x,y,83+i%4*24,4,2,slot===2?"#c9adcd31":"#ffdebb78");
   rounded(x+29,y-5,72+i%3*17,3,2,slot===2?"#d7badc24":"#ffe5c85a");
  }
 }
 function skyline(t,slot,tier){
  for(let layer=0;layer<3;layer++){
   const base=258+layer*37;
   const colors=slot===2?["#515074","#353a60","#292e4c"]:["#825374","#604665","#4b3858"];
   for(let i=-1;i<22;i++){
    const x=i*(49+layer*7)+layer*17,w=30+(i+1)*47%27,h=33+((i+3)*(31+layer*8)%83)+layer*8;
    rect(x,base-h,w,h,colors[layer]);
    rect(x+w-7,base-h,7,h,"#211c3d23");rect(x+2,base-h-3,w-5,3,"#dcc1cf48");
    if((i+layer)%4===0)line([[x+12,base-h],[x+12,base-h-22]],colors[layer],2);
    if(layer>0)for(let y=base-h+12;y<base-6;y+=12){
     for(let c=0;c<3;c++)if((y+c*7+i*11)%5!==0){
      const active=((i+y+c)%4===0||slot===2&&((i*9+y+c)%5!==0));
      rect(x+5+8*c,y,4,5,active?(tier>1?"#ffe1a88e":"#f8b58a70"):"#ce9ab543");
     }
    }
   }
  }
  rect(0,324,W,276,"#3b324d");
  line([[0,338],[W,338]],"#b6838b5f",2);
  for(let i=0;i<7;i++){
   const x=((i*156+t*(43+i*3))%1040)-40;
   rounded(x,330+i%2*12,19,4,2,i%2?"#f4aa91":"#ffcfa1");
   rect(x+14,330+i%2*12,5,2,"#ffedd3");
  }
 }
 function roof(t,tier){
  poly([[0,376],[332,292],[904,365],[559,527]],"#644c67");
  poly([[0,376],[559,527],[559,556],[0,404]],"#352c46");
  poly([[559,527],[904,365],[904,394],[559,556]],"#2c243f");
  ctx.save();
  ctx.beginPath();
  [[0,376],[332,292],[904,365],[559,527]].forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));
  ctx.closePath();ctx.clip();
  for(let x=35;x<530;x+=49)line([[x,385+(x/4)],[x+270,307+x/6]],"#d8b0bc35");
  for(let y=314;y<510;y+=26){
   const u=(y-314)/213;
   line([[18+540*u,y+62-(62*u)],[532+361*u,322+44*u]],"#d8b0bc23");
  }
  ctx.restore();
  poly([[650,321],[731,305],[835,330],[753,353]],"#88758b");
  poly([[650,321],[753,353],[753,395],[650,358]],"#544159");
  poly([[753,353],[835,330],[835,365],[753,395]],"#42334e");
  for(let x=667;x<738;x+=13)line([[x,330+(x-667)*.29],[x,355+(x-667)*.29]],"#b3899d",2);
  for(let i=0;i<tier;i++){
   const x=620+i*49,y=385+i*12;
   poly([[x,y],[x+35,y-15],[x+67,y-6],[x+31,y+10]],"#73919b");
   poly([[x,y],[x+31,y+10],[x+31,y+33],[x,y+23]],"#485367");
   poly([[x+31,y+10],[x+67,y-6],[x+67,y+16],[x+31,y+33]],"#334354");
   ellipse(x+17,y+15,3,3,(Math.floor(t*2+i)%2?"#ffe1a2":"#95dfb8"));
  }
 }
 function tower(x,y,t,level,live,scale=1){
  ctx.save();ctx.translate(x,y);ctx.scale(scale,scale);
  poly([[-21,8],[1,-4],[25,3],[3,15]],"#9d7988");
  const height=132+level*1.6;
  line([[-19,7],[0,-height],[20,6]],"#e8b4a2",3);
  for(let i=0;i<7;i++){
   const high=-height+i*height/7,low=high+height/7,r=i*2.7;
   line([[-r,high],[r+3,low],[-r-3,low],[r,high]],"#b995a0",1.6);
  }
  line([[0,-height],[0,-height-25]],"#ffe4c0",3);
  ellipse(0,-height-26,4,4,Math.sin(t*4)>.05?"#ffe6c0":"#ff769d");
  for(let i=0;i<3;i++){
   const p=(t*.41+i/3)%1;
   const color=live?"255,211,139":"164,244,212";
   arc(0,-height,8+p*(live?106:66),Math.PI*1.05,Math.PI*1.95,"rgba("+color+","+(1-p)*.66+")",2.7);
  }
  ctx.restore();
 }
 function machine(x,y,t,desk){
  rounded(x,y,185,79,8,"#201e33");rounded(x+6,y+5,173,35,5,"#121c2e");
  for(let i=0;i<17;i++){
   const height=4+(1+Math.sin(t*(5+i%3)+i*.9))*(6+i%4*2);
   rounded(x+12+i*9.6,y+35-height,5,height,1,i<12?"#97dfbc":i<15?"#ffd290":"#f393a7");
  }
  for(let i=0;i<7;i++){
   const cx=x+16+24*i;
   rect(cx,y+49,3,21,"#717192");
   rounded(cx-4,y+48+(i*7+desk*3)%17,11,5,2,i===4?"#ffb497":"#afa8c4");
  }
 }
 function host(t,live){
  const bob=Math.sin(t*3.8)*4,bend=Math.sin(t*4.8)*9;
  ellipse(333,443,90,27,"#342740");
  rounded(275,355,93,87,18,"#3b344e");
  poly([[248,424],[263,372],[309,352+bob],[359,365+bob],[383,432],[334,455]],"#976e9e");
  poly([[260,413],[281,367],[312,361+bob],[310,433]],"#bb83ad");
  line([[346,393],[388,416],[425,401+bend]],"#c6888d",19);
  ellipse(427,401+bend,12,9,"#efb793");
  ellipse(316,321+bob,35,42,"#f1b893");ellipse(287,307+bob,15,30,"#38283f");
  poly([[284,320+bob],[290,293+bob],[320,276+bob],[347,290+bob],[352,306+bob],[319,307+bob],[300,329+bob]],"#463048");
  arc(318,313+bob,42,Math.PI,Math.PI*1.98,"#272438",8);
  rounded(277,307+bob,17,34,6,"#23243a");rounded(339,305+bob,16,32,6,"#392c4b");
  rect(282,315+bob,5,13,"#f6a59d");
  ellipse(327,320+bob,3,3,"#402638");ellipse(337,336+bob,5,live?3+Math.sin(t*9)**2*3:2,"#aa6778");
  line([[344,334+bob],[355,339+bob],[366,338+bob]],"#2d2940",3);
  ellipse(367,338+bob,5,3,"#aa84a0");
 }
 function booth(t,data){
  const {tier,slot,live,gear,stamp}=data;
  poly([[37,216],[420,188],[635,266],[241,319]],"#a78395");
  poly([[45,222],[239,290],[239,480],[45,404]],"#473952");
  poly([[239,290],[624,230],[624,453],[239,480]],"#624464");
  poly([[45,404],[239,480],[651,432],[449,361]],"#71576e");
  for(let i=0;i<6;i++)line([[56,396+i*4],[240,471+i*3],[639,430+i*3]],"#b792a45a");
  const p=palettes[slot];
  poly([[61,237],[223,293],[223,362],[61,304]],"#2d304e");
  poly([[68,244],[216,295],[216,350],[68,299]],p.glass);
  for(let i=0;i<5;i++){
   const x=73+i*28,y=277+i*8;
   poly([[x,y],[x+15,y+4],[x+15,y+23],[x,y+18]],"#7d6981");
  }
  line([[137,269],[137,324]],"#55445d",5);
  for(let i=0;i<3+tier;i++){
   const x=246+61*i,y=295-i*8;
   poly([[x,y],[x+45,y-6],[x+45,y+53],[x,y+60]],i%2?"#4d3c61":"#54405e");
   for(let j=0;j<5;j++)line([[x+6+j*7,y+4],[x+6+j*7,y+48]],"#806987",2);
  }
  poly([[502,268],[575,256],[575,284],[502,296]],"#322b45");
  type("ON AIR",508,285,live?"#fff0ad":"#ffadad",15);
  const lampPulse=(.5+Math.sin(t*3)*.5)*.3+(live?.45:0);
  ellipse(540,285,45,13,"rgba(255,137,169,"+lampPulse+")");
  poly([[444,355],[492,327],[607,342],[557,374]],"#b48187");
  poly([[557,374],[607,342],[607,411],[556,438]],"#473950");
  poly([[444,355],[557,374],[556,438],[444,413]],"#805469");
  for(let i=0;i<5;i++){
   line([[457,370+i*7],[546,389+i*7]],"#523b54",4);
   ellipse(527,385+i*7,2.5,2.5,i%2?"#ffc47d":"#a3ebb9");
  }
  host(t,live);
  poly([[205,416],[397,369],[577,406],[385,460]],"#c29a9d");
  poly([[205,416],[385,460],[385,479],[205,436]],"#80586f");
  poly([[385,460],[577,406],[577,424],[385,479]],"#5b4460");
  ctx.save();ctx.translate(353,388);ctx.transform(.89,.2,-.38,.78,0,0);
  machine(0,0,t,gear[0]);ctx.restore();
  ellipse(265,422,24,10,"#3f2f4b");ellipse(265,418,22,9,"#efbc9a");ellipse(265,417,16,6,"#9c6d6c");
  for(let i=0;i<7;i++){
   const amount=(t*.63+i*.17)%1;
   ellipse(260+Math.sin(t+i)*8,413-amount*27,1.5+amount*2,2,"rgba(255,224,217,"+(.42*(1-amount))+")");
  }
  if(gear[0]>0){
   rounded(465,324,85,40,5,"#2b283d");rounded(471,329,73,26,3,"#40566d");
   line(Array.from({length:14},(_,i)=>[475+i*5,343+Math.sin(i+t*8)*5]),"#b7ebcf",2);
   rect(504,364,8,12,"#332d46");
  }
  if(gear[2]>0){
   for(let i=0;i<4;i++)poly([[588,384+i*4],[625,374+i*4],[648,382+i*4],[609,393+i*4]],i%2?"#c9a4a5":"#e9c4a9");
  }
  if(gear[3]>0){
   const x=622+Math.sin(t*1.6)*24,y=403;
   ellipse(x,y+19,20,5,"#443449");rounded(x-19,y,38,15,5,"#8999a6");
   rect(x-13,y+4,12,4,"#c8f3d3");ellipse(x+13,y+7,3,3,"#eaa3b0");
  }
  const pulse=(Math.sin(t*4+stamp)+1)*.5;
  if(live)for(let i=0;i<12;i++){
   const a=(i*83%360)*Math.PI/180,r=74+((t*28+i*13)%102);
   ellipse(358+Math.cos(a)*r,339+Math.sin(a)*r*.58,2+pulse,2+pulse,"#ffdaacbc");
  }
 }
 const markers=[[191,352],[289,261],[486,355],[574,203],[688,321],[788,238]];
 function coverage(data,t){
  ctx.save();
  const glow=ctx.createLinearGradient(0,155,0,550);
  glow.addColorStop(0,"#2a28535c");glow.addColorStop(1,"#17182deb");
  rect(0,170,W,430,glow);
  for(let i=0;i<8;i++)line([[125+i*94,202],[10+i*140,557]],"#adbcda39");
  for(let i=0;i<7;i++)line([[65-i*9,213+i*52],[866+i*12,213+i*52]],"#adbcda33");
  line(markers,"#91b6c482",4);
  line(markers.slice(0,data.districts.length),"#97ebcb",4);
  for(let i=0;i<markers.length;i++){
   const [x,y]=markers[i],active=data.districts.includes(i);
   if(active)ellipse(x,y,20+Math.sin(t*3+i)*4,13,"#a4f0ce53");
   ellipse(x,y,10,10,active?"#b4f4d4":"#756e8c");
   ellipse(x,y,4,4,active?"#244c54":"#373047");
   type(String(i+1).padStart(2,"0"),x+14,y+4,active?"#c8fce5":"#c1b3cd",14);
  }
  if(data.districts.length>1){
   const step=(t*.83)%(data.districts.length-1);
   const whole=Math.floor(step),p=step-whole;
   const [a,b]=[markers[whole],markers[whole+1]];
   ellipse(a[0]+(b[0]-a[0])*p,a[1]+(b[1]-a[1])*p,5,5,"#fff1b0");
  }
  ctx.restore();
 }
 return (t,data)=>{
  if(!ctx)return;
  sky(t,data.slot);skyline(t,data.slot,data.tier);
  if(data.tab==="map")coverage(data,t);
  else{
   roof(t,data.tier);
   tower(760,304,t,data.gear[1],data.live,1+data.tier*.09);
   if(data.tier>1)tower(852,340,t*.75,data.gear[1],false,.59);
   booth(t,data);
   for(let i=0;i<28;i++){
    const x=43+(i*97+t*(4+i%6))%862,y=237+(i*31+t*3)%240;
    ellipse(x,y,1+i%2*.35,1+i%2*.35,"#fff3b847");
   }
  }
 };
};
