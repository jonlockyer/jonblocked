export function setupFullscreen(button, clearInput) {
  const root=document.documentElement;
  const native=()=>document.fullscreenElement??document.webkitFullscreenElement;
  // The library owns its frame so it can expand it even when the browser has
  // no Fullscreen API. Direct and offline pages also support viewport fill.
  let frame,host;
  try{
    if(window.parent!==window&&typeof window.parent.jonblockedSlopeFullscreen==="function"){
      frame=window.frameElement;
      host=window.parent;
    }
  }catch{}
  let fallback=false,pending=false;
  const state=()=>frame?.dataset.slopeFullscreen||(native()?"native":fallback?"viewport":"");
  let previous="";
  function sync(){
    if(native())fallback=false;
    const mode=state();
    if(mode)root.dataset.slopeFullscreen=mode;
    else root.removeAttribute("data-slope-fullscreen");
    button.textContent=mode?"Exit fullscreen":"Fullscreen";
    button.setAttribute("aria-pressed",String(Boolean(mode)));
    if(previous!==mode){clearInput();previous=mode;}
  }
  async function toggle(){
    if(pending)return;
    pending=true;
    try{
      if(host){
        await host.jonblockedSlopeFullscreen(window);
      }else if(state()){
        fallback=false;
        const exit=document.exitFullscreen??document.webkitExitFullscreen;
        if(native())await exit?.call(document);
      }else{
        const request=root.requestFullscreen??root.webkitRequestFullscreen;
        if(request)await request.call(root);
        fallback=!native();
      }
    }catch{
      if(!host&&!native())fallback=true;
    }finally{
      pending=false;sync();
    }
  }
  if(frame)new MutationObserver(sync).observe(frame,{attributes:true,attributeFilter:["data-slope-fullscreen"]});
  document.addEventListener("fullscreenchange",sync);
  document.addEventListener("webkitfullscreenchange",sync);
  button.onclick=toggle;
  sync();
  return event=>{
    if(event.code==="Escape"&&state()){
      if(state()==="viewport"){
        event.preventDefault();toggle();
      }
      return true;
    }
    if(event.code==="KeyF"&&!event.repeat&&!event.target.closest("input,select,textarea")){
      event.preventDefault();toggle();return true;
    }
    return false;
  };
}
