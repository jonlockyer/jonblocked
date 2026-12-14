import {$,palette,studio,symbols} from "../studio/studio.mjs";
import {complete,count,hintFor,levelAt,poured,pourSize,sorted} from "./levels.mjs";

const ui=studio("jonblocked.water-sort.v1",count);
const board=$("board"), field=$("field");
let tubes, solution, buttons, selected=-1, suggested, history=[], moves=0, won=false, motion=null;

function start(level){
  cancelPour();
  ({tubes,solution}=levelAt(level));
  selected=-1; suggested=null; history=[]; moves=0; won=false;
  buttons=tubes.map((_,i)=>{
    const button=document.createElement("button");
    button.type="button";
    button.innerHTML='<span class="glass"><span class="liquid"></span><span class="glass-marks"></span></span><span class="tube-number">'+(i+1)+'</span>';
    button.onclick=()=>tap(i);
    return button;
  });
  board.replaceChildren(...buttons);
  ui.status("Select a tube to pour.");
  paint();
}

function paint(){
  let filled=0;
  for(const [i,tube] of tubes.entries()){
    const tubeButton=buttons[i], liquid=tubeButton.querySelector(".liquid");
    if(complete(tube))filled++;
    tubeButton.setAttribute("aria-pressed",String(i===selected));
    tubeButton.setAttribute("aria-label","Tube "+(i+1)+", "+(tube.length?tube.slice().reverse().map(color=>palette[color]).join(", ")+" from top":"empty"));
    tubeButton.toggleAttribute("data-full",complete(tube));
    tubeButton.toggleAttribute("data-hint",Boolean(suggested?.includes(i)));
    liquid.replaceChildren(...tube.map((color,j)=>{
      const layer=document.createElement("span");
      layer.style.setProperty("--liquid","var(--c"+color+")");
      layer.textContent=symbols[color];
      layer.toggleAttribute("data-top",j===tube.length-1);
      return layer;
    }));
  }
  $("boardTitle").textContent=filled+" / "+(tubes.length-2)+" tubes sorted";
  $("boardNote").textContent=moves+(moves===1?" pour":" pours");
  $("boardProgress").max=tubes.length-2;
  $("boardProgress").value=filled;
  $("progressValue").textContent=filled+" / "+(tubes.length-2);
  $("undo").disabled=!history.length;
  $("hint").disabled=won;
  field.toggleAttribute("data-won",won);
}
function animatePour(from,to,color,amount,commit){
  if(ui.theme.reduced||!Element.prototype.animate){commit();return;}
  const source=buttons[from].querySelector(".glass");
  const receiving=buttons[to].querySelector(".glass");
  const a=source.getBoundingClientRect(), b=receiving.getBoundingClientRect();
  const ghost=source.cloneNode(true), stream=document.createElement("span"), splash=document.createElement("span");
  ghost.classList.add("pouring");
  stream.className="pour-stream";
  splash.className="pour-splash";
  const targetX=b.left+b.width/2, mouthY=b.top-20;
  const dx=targetX-a.left-a.width/2, dy=mouthY-a.top;
  const sign=dx>=0?1:-1, tilt=sign*108;
  const duration=570+amount*75;
  const fall=Math.max(27,b.height*(1-tubes[to].length/4)+17);
  Object.assign(ghost.style,{left:a.left+"px",top:a.top+"px",width:a.width+"px",height:a.height+"px"});
  Object.assign(stream.style,{left:targetX+"px",top:mouthY+"px",height:fall+"px"});
  Object.assign(splash.style,{left:targetX+"px",top:(mouthY+fall)+"px"});
  for(const element of [ghost,stream,splash]){
    element.setAttribute("aria-hidden","true");
    element.style.setProperty("--stream","var(--c"+color+")");
  }
  board.append(ghost,stream,splash);
  source.classList.add("lifted");
  board.setAttribute("data-pouring","");
  const atMouth="translate("+dx+"px,"+dy+"px) rotate("+tilt+"deg)";
  const flight=ghost.animate([
    {transform:"translate(0,0) rotate(0deg)",offset:0,easing:"cubic-bezier(.2,.75,.3,1)"},
    {transform:atMouth,offset:.35},
    {transform:atMouth,offset:.71,easing:"ease-in-out"},
    {transform:"translate(0,0) rotate(0deg)",offset:1},
  ],{duration});
  const streamMotion=stream.animate([
    {opacity:0,transform:"scaleY(0)"},{opacity:0,transform:"scaleY(0)",offset:.35},
    {opacity:1,transform:"scaleY(1)",offset:.48},{opacity:1,transform:"scaleY(1)",offset:.66},
    {opacity:0,transform:"scaleY(.75)",offset:.77},{opacity:0,transform:"scaleY(.75)"},
  ],{duration});
  const ripple=splash.animate([
    {opacity:0,scale:.2},{opacity:0,scale:.2,offset:.45},
    {opacity:1,scale:1,offset:.55},{opacity:0,scale:1.65,offset:.77},{opacity:0,scale:1.65},
  ],{duration});
  let transferred=false;
  function transfer(){
    if(motion!==flight||transferred)return;
    transferred=true;
    for(let i=0;i<amount;i++)ghost.querySelector(".liquid")?.lastElementChild?.remove();
    commit();
    const surface=receiving.querySelector("[data-top]");
    surface?.animate([{transform:"scaleY(.75) skewX(-8deg)"},{transform:"scaleY(1.2) skewX(6deg)"},
      {transform:"scaleY(1) skewX(0)"}],{duration:240,easing:"ease-out"});
    if(complete(tubes[to]))receiving.animate([{filter:"brightness(1)"},{filter:"brightness(1.6)"},{filter:"brightness(1)"}],{duration:540});
  }
  const midpoint=setTimeout(transfer,duration*.52);
  const cleanup=()=>{
    clearTimeout(midpoint);streamMotion.cancel();ripple.cancel();
    ghost.remove();stream.remove();splash.remove();source.classList.remove("lifted");
    if(motion===flight){motion=null;board.removeAttribute("data-pouring");}
  };
  motion=flight;
  flight.onfinish=()=>{transfer();cleanup();};
  flight.oncancel=cleanup;
}
function cancelPour(){
  motion?.cancel();
  motion=null;
  board.removeAttribute("data-pouring");
}

function tap(i){
  if(won||motion)return;
  suggested=null;
  if(selected<0){
    if(tubes[i].length){selected=i;ui.status("Choose a destination for tube "+(i+1)+".");}
    paint();
    return;
  }
  const from=selected, amount=pourSize(tubes,from,i);
  if(from===i){selected=-1;paint();return;}
  if(!amount){
    if(tubes[i].length){selected=i;ui.status("Colors didn’t match. Tube "+(i+1)+" selected.");}
    else ui.status("That tube can’t take another layer.");
    paint();
    return;
  }
  const color=tubes[from].at(-1);
  animatePour(from,i,color,amount,()=>{
    history.push(tubes);
    tubes=poured(tubes,from,i,amount); moves++; selected=-1;
    won=sorted(tubes);
    if(won){
      const previous=ui.records[ui.level];
      ui.complete(moves);progress();
      ui.status("All colors sorted in "+moves+" pours."+(previous>moves?" New personal best.":""));
    }else ui.status((amount===1?"One layer":amount+" layers")+" poured into tube "+(i+1)+".");
    paint();
  });
}

$("undo").onclick=()=>{
  if(!history.length)return;
  if(motion)return;
  tubes=history.pop(); selected=-1; suggested=null; moves--; won=false;
  ui.status("Previous pour undone.");
  paint();
};
$("hint").onclick=()=>{
  if(motion||won)return;
  suggested=hintFor(tubes,solution);
  if(suggested){
    selected=suggested[0];
    ui.status("Try tube "+(selected+1)+" → tube "+(suggested[1]+1)+".");
  }else ui.status("No hint found from here. Try undoing a pour.");
  paint();
};
const progress=ui.choose(start);
