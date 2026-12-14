import {$,palette,studio,symbols} from "../studio/studio.mjs";
import {complete,count,hintFor,levelAt,poured,pourSize,sorted} from "./levels.mjs";

const ui=studio("jonblocked.water-sort.v1",count);
const board=$("board"), field=$("field");
let tubes, solution, buttons, selected=-1, suggested, history=[], moves=0, won=false, motion=null;

function start(level){
  motion?.cancel(); motion=null;
  ({tubes,solution}=levelAt(level));
  selected=-1; suggested=null; history=[]; moves=0; won=false;
  buttons=tubes.map((_,i)=>{
    const button=document.createElement("button");
    button.type="button";
    button.innerHTML='<span class="glass"><span class="liquid"></span></span><span class="tube-number">'+(i+1)+'</span>';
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
  $("undo").disabled=!history.length;
  $("hint").disabled=won;
  field.toggleAttribute("data-won",won);
}
function animatePour(from,to,color){
  if(ui.theme.reduced||!Element.prototype.animate)return;
  const source=buttons[from].querySelector(".glass");
  const receiving=buttons[to].querySelector(".glass");
  const a=source.getBoundingClientRect(), b=receiving.getBoundingClientRect();
  const dx=b.left-a.left, dy=b.top-a.top;
  const tilt=dx>=0?52:-52;
  const ghost=source.cloneNode(true);
  ghost.classList.add("pouring");
  Object.assign(ghost.style,{left:a.left+"px",top:a.top+"px",width:a.width+"px",height:a.height+"px"});
  const flight=board.appendChild(ghost).animate([
    {transform:"translate(0,0) rotate(0)",opacity:.95},
    {transform:"translate("+dx+"px,"+(dy-30)+"px) rotate("+tilt+"deg)",opacity:.95,offset:.43},
    {transform:"translate("+dx+"px,"+(dy-30)+"px) rotate("+tilt+"deg)",opacity:.7,offset:.71},
    {transform:"translate("+dx+"px,"+(dy-32)+"px) rotate(0deg)",opacity:0},
  ],{duration:460,easing:"ease-in-out"});
  const stream=document.createElement("span");
  stream.className="pour-stream";
  stream.style.setProperty("--stream","var(--c"+color+")");
  Object.assign(stream.style,{left:(b.left+b.width*.52)+"px",top:(b.top-27)+"px"});
  board.append(stream);
  stream.animate([{opacity:0},{opacity:0,offset:.41},{opacity:1,offset:.48},{opacity:1,offset:.67},{opacity:0,offset:.74},{opacity:0}],{duration:460});
  receiving.animate([{filter:"brightness(1)"},{filter:"brightness(1)"},{filter:"drop-shadow(0 0 12px var(--c"+color+"))"},{filter:"brightness(1)"}],{duration:460});
  const cleanup=()=>{ghost.remove();stream.remove();if(motion===flight)motion=null;};
  motion=flight;
  flight.onfinish=cleanup;
  flight.oncancel=cleanup;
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
  animatePour(from,i,tubes[from].at(-1));
  history.push(tubes);
  tubes=poured(tubes,from,i,amount); moves++; selected=-1;
  won=sorted(tubes);
  if(won){
    const previous=ui.records[ui.level];
    ui.complete(moves);progress();
    ui.status("All colors sorted in "+moves+" pours."+(previous>moves?" New personal best.":""));
  }else ui.status((amount===1?"One layer":amount+" layers")+" poured into tube "+(i+1)+".");
  paint();
}
$("undo").onclick=()=>{
  if(!history.length)return;
  motion?.cancel(); motion=null;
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
