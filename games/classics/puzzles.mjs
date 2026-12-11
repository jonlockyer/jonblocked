const dirs=["left","up","down","right"];
const shuffle=items=>{
  for(let i=items.length-1;i>0;i--){
    const j=Math.floor(Math.random()*(i+1));
    [items[i],items[j]]=[items[j],items[i]];
  }
  return items;
};
const tileTint=(api,index,style)=>api.colors()[(index+style*2)%8];

export function merge(api) {
  const board=document.createElement("div");
  board.className="tile-board merge-board";
  board.tabIndex=0;
  board.setAttribute("role","group");
  api.mount.append(board);
  let size, cells, grid, score, undo, target;
  const undoButton=api.extra("Undo",()=>{
    if(!undo||!api.runActive())return;
    ({grid,score,target}=undo);undo=null;
    api.notice("Previous board restored.");render();store();
  });

  function spawn() {
    const open=grid.flatMap((value,index)=>value===0?[index]:[]);
    if(!open.length)return -1;
    const index=open[Math.floor(Math.random()*open.length)];
    grid[index]=Math.random()<.89?2:4;
    return index;
  }
  function store() { api.saveBoard({grid,score,target}); }
  function reskin(){
    for(const [i,cell] of cells.entries())if(grid[i])cell.style.setProperty("--tile",tileTint(api,Math.log2(grid[i])-1,api.art()));
    board.dataset.art=api.art();
  }
  function render(newTile=-1, joined=new Set()) {
    const peak=Math.max(...grid);
    api.stats([["Score",score],["Top tile",peak]]);
    board.setAttribute("aria-label",`Merge board. Rows: ${Array.from({length:size},(_,i)=>grid.slice(i*size,i*size+size).map(value=>value||"empty").join(", ")).join("; ")}`);
    for(const [i,cell] of cells.entries()){
      cell.textContent=grid[i]||"";
      if(grid[i])cell.dataset.value=grid[i];
      else cell.removeAttribute("data-value");
      cell.classList.remove("spawn","combine");
    }
    reskin();
    if(!api.theme.reduced){
      void board.offsetWidth;
      for(const index of joined)cells[index].classList.add("combine");
      if(newTile>=0)cells[newTile].classList.add("spawn");
    }
    undoButton.disabled=!undo;
  }
  function makeBoard() {
    size=api.mode();
    board.style.setProperty("--cols",size);
    cells=Array.from({length:size*size},()=>{
      const square=document.createElement("span");
      square.className="merge-cell";square.setAttribute("aria-hidden","true");
      return square;
    });
    board.replaceChildren(...cells);
    undo=null;
  }
  function reset(started) {
    makeBoard();
    grid=Array(size*size).fill(0);score=0;target=size===3?64:128;
    spawn();spawn();render();
    api.notice("Build a "+target+" tile to reach the first milestone.");
    if(started)store();
  }
  function resume() {
    const saved=api.loadBoard();
    const valid=saved?.grid?.length===api.mode()**2 && saved.grid.every(v=>Number.isInteger(v)&&v>=0&&v<=2**30&&(!v||(v&(v-1))===0));
    if(!valid||!Number.isSafeInteger(saved.score)||saved.score<0||!Number.isSafeInteger(saved.target))return false;
    makeBoard();({grid,score,target}=saved);
    if(!hasMove())return false;
    render();api.notice("Board restored. Next milestone · "+target+".");
    return true;
  }
  function hasMove() {
    return grid.some((n,i)=>!n||i%size<size-1&&n===grid[i+1]||n===grid[i+size]);
  }
  function input(direction,down) {
    if(!down||!dirs.includes(direction))return;
    const next=[...grid], joined=new Set();
    let gained=0;
    for(let line=0;line<size;line++){
      const indices=Array.from({length:size},(_,n)=>direction==="up"||direction==="down"?n*size+line:line*size+n);
      if(direction==="right"||direction==="down")indices.reverse();
      const ordered=indices.map(i=>grid[i]).filter(Boolean), values=[];
      for(let i=0;i<ordered.length;i++){
        let value=ordered[i];
        if(value===ordered[i+1]){
          value*=2;i++;gained+=value;
          joined.add(indices[values.length]);
        }
        values.push(value);
      }
      indices.forEach((index,i)=>{next[index]=values[i]??0;});
    }
    if(next.every((value,i)=>value===grid[i]))return;
    undo={grid,score,target};grid=next;score+=gained;
    const tile=spawn(), peak=Math.max(...grid);
    if(peak>=target){
      api.notice(target+" tile reached. Next milestone · "+target*2+".","good");target*=2;
      api.flash("t4",0,0,0);
    }else if(gained)api.notice((joined.size>1?joined.size+" merges · ":"")+"+"+gained+" points","good");
    else api.notice("Next milestone · "+target+".");
    api.record(score);store();render(tile,joined);
    if(!hasMove())api.finish("Board full","Final score · "+score+".");
  }
  return {intro:"Choose a board size, then swipe or use the arrow keys.",controls:dirs,swipe:true,reset,resume,input,reskin};
}

const decks=[
  ["◇","★","✦","◈","☾","✚","♢","⬡","✿","△","◎","♪","☀","✴","❖"],
  ["🌙","☄️","🚀","🪐","🌍","🛸","🛰️","✨","🌌","🔭","☀️","⭐","🌒","🧑‍🚀","🌠"],
  ["🍄","🦋","🌵","🦊","🌿","🌻","🐚","🐢","🍁","🍓","🐦","🍀","🐝","🐳","🌼"],
];
const deckNames=[
  ["Diamond","Star","Sparkle","Inset diamond","Crescent","Cross","Gem","Hexagon","Flower","Triangle","Circle","Note","Sun","Burst","Pattern"],
  ["Moon","Comet","Rocket","Planet","Earth","Saucer","Satellite","Sparkles","Galaxy","Telescope","Sun","Star","Crescent","Astronaut","Meteor"],
  ["Mushroom","Butterfly","Cactus","Fox","Fern","Sunflower","Shell","Turtle","Maple","Strawberry","Bird","Clover","Bee","Whale","Blossom"],
];
const stages=[[4,3],[4,4],[5,4],[6,4],[6,5]];

export function memory(api) {
  const board=document.createElement("div");
  board.className="tile-board memory-board";
  board.setAttribute("role","group");
  board.setAttribute("aria-label","Memory cards");
  api.mount.append(board);
  let level, score, sequence, found, open, tries, streak, generation, locked, cells, cols;
  generation=0;
  function stats(){api.stats([["Level",level+1],["Moves",tries]]);}
  function reskin(){
    const set=api.art();
    for(const [i,button] of cells.entries()){
      const visible=open.includes(i)||found.has(i);
      button.toggleAttribute("data-open",visible);
      button.toggleAttribute("data-found",found.has(i));
      button.setAttribute("aria-disabled",String(found.has(i)));
      button.lastChild.textContent=decks[set][sequence[i]];
      button.style.setProperty("--tile",tileTint(api,sequence[i],set));
      button.setAttribute("aria-label","Card "+(i+1)+(visible?", "+deckNames[set][sequence[i]]+(found.has(i)?", matched":""):", face down"));
    }
  }
  function load() {
    generation++;
    let rows;
    [cols,rows]=stages[level];
    board.style.setProperty("--cols",cols);
    const pairs=cols*rows/2;
    sequence=shuffle(Array.from({length:pairs*2},(_,i)=>i%pairs));
    found=new Set();open=[];tries=0;streak=0;locked=false;
    cells=sequence.map((_,i)=>{
      const card=document.createElement("button");
      card.type="button";card.className="memory-card";
      card.innerHTML='<span aria-hidden="true" class="memory-back">✦</span><span aria-hidden="true" class="memory-face"></span>';
      card.onclick=()=>flip(i);
      card.onkeydown=event=>{
        const offset={ArrowLeft:-1,ArrowRight:1,ArrowUp:-cols,ArrowDown:cols}[event.code];
        if(offset){event.preventDefault();cells[(i+offset+cells.length)%cells.length].focus();}
      };
      return card;
    });
    board.replaceChildren(...cells);stats();reskin();api.notice("Find all "+pairs+" pairs.");
  }
  function reset(){level=0;score=0;load();}
  function flip(index){
    if(!api.runActive()||locked||found.has(index)||open.includes(index))return;
    open.push(index);reskin();
    if(open.length!==2)return;
    tries++;stats();
    const [a,b]=open;
    if(sequence[a]===sequence[b]){
      found.add(a);found.add(b);open=[];streak++;
      score+=100+Math.min(7,streak-1)*(api.mode()===2?35:15);
      api.record(score);reskin();api.flash("good",0,0,0);
      api.notice(streak>1?"Matched · "+streak+" pairs in a row.":"Matched a pair.","good");
      if(found.size!==cells.length)return;
      const report="All pairs found in "+tries+" moves · "+score+" points.";
      if(level===stages.length-1)api.finish("Deck mastered",report);
      else api.intermission("Level "+(level+1)+" complete",report,()=>{level++;load();});
      return;
    }
    locked=true;streak=0;
    const current=generation;
    api.notice("Try another pair.");
    if(api.mode()===2)score=Math.max(0,score-20);
    setTimeout(()=>{
      if(current!==generation)return;
      open=[];locked=false;reskin();
    },api.mode()===1?1100:api.mode()===2?440:760);
  }
  return {intro:"Match pairs across five boards, from 12 to 30 cards.",reset,reskin};
}
