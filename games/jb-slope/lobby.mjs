import {$} from "../arcade-studio.mjs";
import {drawBackdrop} from "../arcade-backdrop.mjs?v=bazaar";
import {worlds,sceneryFor} from "./worlds.mjs?v=bazaar";
import {backgrounds} from "./profile.mjs?v=bazaar";
import {drawSkinEffect,drawWeather} from "./effects.mjs";

const modeWorlds={descent:worlds[0],trial:worlds[2],practice:worlds[3],duel:worlds[5],desert:worlds[6],rush:worlds[1]};

export function createLobby(theme,preview,selectMode){
  const lobby=$("lobby"), sky=$("lobbySky").getContext("2d"), dialog=$("gameModes");
  const cards=[...dialog.querySelectorAll("[data-mode]")], effects=$("ballEffects").getContext("2d");
  let current,previous,changedAt=0,offset=0,pointer=0,lastMotion;
  function paintCards(){
    for(const card of cards){
      const canvas=card.querySelector("canvas");
      drawBackdrop(canvas.getContext("2d"),canvas.width,canvas.height,theme,sceneryFor(modeWorlds[card.dataset.mode]));
    }
  }
  function mode(id,background="auto"){
    const next=backgrounds[background]?.world??modeWorlds[id];
    if(next!==current){
      previous=current;current=next;changedAt=performance.now();
      lobby.style.setProperty("--lobby-light",current.lights);
    }
    for(const card of cards){
      const active=card.dataset.mode===id;
      card.setAttribute("aria-pressed",String(active));
      if(active){
        $("lobbyModeType").textContent=card.querySelector(".mode-kind").textContent;
        $("lobbyModeName").textContent=card.querySelector("strong").textContent;
      }
    }
  }
  for(const card of cards)card.onclick=()=>{
    selectMode(card.dataset.mode);
    dialog.close();
  };
  $("openModes").onclick=()=>{
    dialog.showModal();paintCards();
    dialog.querySelector('[aria-pressed="true"]')?.focus({preventScroll:true});
  };
  $("closeModes").onclick=()=>dialog.close();
  dialog.addEventListener("close",()=>$("openModes").focus({preventScroll:true}));
  window.addEventListener("storage",event=>{
    if(dialog.open&&(event.key==="jonblocked.preferences.v1"||event.key===null))paintCards();
  });
  lobby.addEventListener("pointermove",event=>{
    if(event.pointerType==="mouse")pointer=event.clientX/window.innerWidth*2-1;
  });
  lobby.addEventListener("pointerleave",()=>{pointer=0;});
  function draw(now,skinId,density){
    if(!current)return;
    const {width,height,clientWidth,clientHeight}=sky.canvas;
    const aspect=clientHeight?clientWidth/clientHeight:width/height;
    const motion=!theme.reduced;
    if(motion!==lastMotion){
      lobby.toggleAttribute("data-still",!motion);
      lastMotion=motion;
    }
    offset=motion?offset+(pointer-offset)*.09:0;
    const age=now-changedAt,fade=previous&&motion&&age<520?Math.max(0,age/520):1;
    if(fade<1)drawBackdrop(sky,width,height,theme,sceneryFor(previous),offset*13,1,aspect);
    drawBackdrop(sky,width,height,theme,sceneryFor(current),offset*13,fade,aspect);
    if(fade===1)previous=null;
    drawWeather(sky,current.id,now/1000,!motion,fade,density);
    drawSkinEffect(effects,skinId,now/1000,motion);
    preview(skinId,motion?now/1000:0,offset*.46);
  }
  return {mode,draw};
}
