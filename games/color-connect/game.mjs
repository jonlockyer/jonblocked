import {$,palette,studio,symbols} from "../studio/studio.mjs";
import {adjacent,count,levelAt} from "./levels.mjs";

const ui=studio("jonblocked.color-connect.v1",count);
const board=$("board"), field=$("field");
let puzzle, paths, ends, cells, active=-1, drag=null, moves=0, history=[], won=false;

function start(level){
  puzzle=levelAt(level);
  paths=puzzle.paths.map(()=>[]);
  ends=new Map(puzzle.paths.flatMap((path,i)=>[[path[0],i],[path.at(-1),i]]));
  active=-1; drag=null; moves=0; history=[]; won=false;
  board.style.setProperty("--size",puzzle.size);
  board.replaceChildren();
  cells=Array.from({length:puzzle.size**2},(_,i)=>{
    const cell=document.createElement("button");
    cell.type="button"; cell.dataset.cell=i; cell.tabIndex=i===0?0:-1;
    cell.innerHTML='<span class="wire"></span><span class="terminal"></span>';
    board.append(cell);
    return cell;
  });
  $("boardTitle").textContent=puzzle.size+" × "+puzzle.size;
  ui.status("Select a terminal to start a line.");
  paint();
}

function solved(i){
  const path=paths[i];
  return path.length>1&&ends.get(path.at(-1))===i;
}
function track(){
  history.push({paths:paths.map(path=>path.slice()),active,moves});
}
function paint(){
  const occupied=new Map(paths.flatMap((path,i)=>path.map((cell,j)=>[cell,{i,j}])));
  let filled=0;
  for(const [i,cell] of cells.entries()){
    const entry=occupied.get(i), color=entry?.i??ends.get(i);
    const end=ends.get(i), term=cell.lastElementChild;
    cell.style.setProperty("--wire",color===undefined?"transparent":"var(--c"+color+")");
    cell.toggleAttribute("data-end",end!==undefined);
    cell.toggleAttribute("data-wired",Boolean(entry));
    cell.toggleAttribute("data-cursor",active>=0&&paths[active].at(-1)===i);
    term.textContent=end===undefined?"":symbols[end];
    const path=entry?paths[entry.i]:[];
    const neighbors=entry?[path[entry.j-1],path[entry.j+1]]:[];
    for(const [name,index] of Object.entries({up:i-puzzle.size,down:i+puzzle.size,left:i-1,right:i+1})){
      cell.toggleAttribute("data-"+name,neighbors.includes(index));
    }
    if(entry||end!==undefined)filled++;
    const position=(Math.floor(i/puzzle.size)+1)+", "+(i%puzzle.size+1);
    cell.setAttribute("aria-label",position+(end!==undefined?", "+palette[end]+" terminal":entry?", "+palette[color]+" wire":""));
  }
  const linked=paths.filter((_,i)=>solved(i)).length;
  $("boardNote").textContent=linked+"/"+paths.length+" linked · "+moves+(moves===1?" move":" moves");
  $("undo").disabled=!history.length;
  $("hint").disabled=won;
  field.toggleAttribute("data-won",won);
  if(linked===paths.length&&filled===cells.length&&!won){
    won=true; field.setAttribute("data-won",""); $("hint").disabled=true;
    ui.complete(Math.max(1,moves)); progress();
    ui.status("Board complete. Best: "+ui.records[ui.level]+" moves.");
  }else if(linked===paths.length&&!won){
    ui.status("All pairs linked. Fill the open squares to finish.");
  }
}

function begin(i){
  const color=ends.get(i)??paths.findIndex(path=>path.includes(i));
  if(won||color<0)return false;
  track();
  paths[color]=ends.has(i)?[i]:paths[color].slice(0,paths[color].indexOf(i)+1);
  active=color;
  moves++;
  ui.status("Drawing "+palette[color]+".");
  paint();
  return true;
}
function extend(i){
  if(won||active<0)return false;
  const path=paths[active];
  const last=path.at(-1);
  if(!adjacent(last,i,puzzle.size))return false;
  if(path.at(-2)===i){path.pop();paint();return true;}
  if((ends.has(i)&&ends.get(i)!==active)||path.includes(i)||paths.some((wire,c)=>c!==active&&wire.includes(i)))return false;
  path.push(i);
  if(ends.has(i)){active=-1;ui.status("Pair linked.");}
  paint();
  return true;
}
function tap(i){
  if(active>=0&&extend(i))return;
  begin(i);
}
function cellAt(x,y){
  return document.elementFromPoint(x,y)?.closest("[data-cell]")?.dataset.cell;
}
board.addEventListener("pointerdown",event=>{
  if(!event.isPrimary||event.button!==0||drag||won)return;
  const button=event.target.closest("[data-cell]");
  if(!button)return;
  const i=Number(button.dataset.cell);
  drag={id:event.pointerId,start:i,last:i,started:false};
  board.setPointerCapture(event.pointerId);
});
board.addEventListener("pointermove",event=>{
  if(drag?.id!==event.pointerId)return;
  const target=cellAt(event.clientX,event.clientY);
  if(target===undefined)return;
  const i=Number(target);
  if(i===drag.last)return;
  if(!drag.started){
    if(!begin(drag.start))return;
    drag.started=true;
  }
  if(extend(i))drag.last=i;
});
board.addEventListener("pointerup",event=>{
  if(drag?.id!==event.pointerId)return;
  if(!drag.started&&cellAt(event.clientX,event.clientY)===String(drag.start)){
    tap(drag.start);
    focusCell(drag.start);
  }
  drag=null;
});
board.addEventListener("lostpointercapture",()=>{drag=null;});
board.addEventListener("click",event=>{
  const cell=event.target.closest("[data-cell]");
  if(cell&&event.detail===0)tap(Number(cell.dataset.cell));
});
function focusCell(i){
  board.querySelector('[tabindex="0"]')?.setAttribute("tabindex","-1");
  cells[i].tabIndex=0;
  cells[i].focus({preventScroll:true});
}
board.addEventListener("keydown",event=>{
  const cell=event.target.closest("[data-cell]");
  const direction={ArrowUp:-puzzle.size,ArrowDown:puzzle.size,ArrowLeft:-1,ArrowRight:1}[event.key];
  if(!cell||!direction)return;
  event.preventDefault();
  const i=Number(cell.dataset.cell), next=i+direction;
  if(cells[next]&&adjacent(i,next,puzzle.size))focusCell(next);
});
$("undo").onclick=()=>{
  const old=history.pop();
  if(!old)return;
  ({paths,active,moves}=old); won=false;
  ui.status("Previous line restored.");
  paint();
};
$("hint").onclick=()=>{
  const idx=puzzle.paths.findIndex((path,i)=>paths[i].length!==path.length||
    !(paths[i].every((cell,j)=>cell===path[j])||paths[i].every((cell,j)=>cell===path.at(-1-j))));
  if(idx<0)return;
  track(); moves++;
  const hint=puzzle.paths[idx], overlap=new Set(hint);
  paths=paths.map((path,i)=>i===idx?hint.slice():path.some(cell=>overlap.has(cell))?[]:path);
  active=-1;
  ui.status("Hint placed the "+palette[idx]+" line.");
  paint();
};
const progress=ui.choose(start);
