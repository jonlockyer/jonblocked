import {$,appearance,read,write} from "../arcade-studio.mjs";

export {$};

export function studio(key, count=0) {
  const theme=appearance();
  const root=document.documentElement;
  function motion(){root.toggleAttribute("data-studio-reduced",theme.reduced);}
  motion();
  matchMedia("(prefers-reduced-motion: reduce)").addEventListener("change",motion);
  window.addEventListener("storage",motion);

  const opened=read(key,{});
  const records=Array.from({length:count},(_,i)=>{
    const score=opened?.records?.[i];
    return Number.isSafeInteger(score)&&score>0?score:0;
  });
  let level=Math.min(Math.max(records.indexOf(0),0),Math.max(0,count-1));
  if(records.every(Boolean)&&count)level=count-1;

  function save(extra={}) {write(key,{...extra,records});}
  function complete(score) {
    records[level]=records[level]?Math.min(records[level],score):score;
    save();
  }
  function status(message){$("status").textContent=message;}
  function choose(start, names) {
    const dialog=$("levels"), list=$("levelGrid");
    function select(i) {
      level=i;
      start(i);
      progress();
    }
    function progress(){
      $("levelNumber").textContent=String(level+1).padStart(2,"0");
      $("completed").textContent=records.filter(Boolean).length+" / "+count;
      $("next").hidden=level>=count-1||!records[level];
    }
    $("pickLevel").onclick=()=>{
      const unlocked=records.indexOf(0);
      list.replaceChildren(...records.map((score,i)=>{
        const button=document.createElement("button");
        button.type="button";
        button.textContent=String(i+1).padStart(2,"0")+(score?" ✓":"");
        button.title=names?.[i]||"Level "+(i+1);
        button.setAttribute("aria-label",button.title+(score?", completed":""));
        button.setAttribute("aria-current",String(i===level));
        button.disabled=unlocked!==-1&&i>unlocked;
        button.onclick=()=>{dialog.close();select(i);};
        return button;
      }));
      dialog.showModal();
    };
    $("closeLevels").onclick=()=>dialog.close();
    $("next").onclick=()=>select(level+1);
    $("restart").onclick=()=>select(level);
    select(level);
    return progress;
  }

  return {theme,records,opened,save,complete,status,choose,get level(){return level;}};
}

export const palette=["Coral","Mint","Gold","Violet","Sky","Lime","Rose","Amber","Cobalt","Aqua"];
export const symbols=["●","◆","▲","✦","■","✚","⬟","✿","☾","✶"];

export function random(seed) {
  return ()=>{
    seed=(Math.imul(seed,1664525)+1013904223)>>>0;
    return seed/4294967296;
  };
}

export function shuffle(values,rng) {
  for(let i=values.length-1;i>0;i--){
    const j=Math.floor(rng()*(i+1));
    [values[i],values[j]]=[values[j],values[i]];
  }
  return values;
}
