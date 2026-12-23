import {$,display,rounded} from "../arcade-studio.mjs";
import {bag,blank,cols,fits,landing,lock,move,rotate,rows,sendDebris,spawn,surge} from "./rules.mjs";

import {miniature} from "./preview.mjs";

const bindings=[
  {KeyA:"left",KeyD:"right",KeyS:"down",KeyW:"turn",KeyQ:"back",KeyF:"drop",KeyE:"hold"},
  {ArrowLeft:"left",ArrowRight:"right",ArrowDown:"down",ArrowUp:"turn",Period:"back",Slash:"drop",ShiftRight:"hold"},
];
const controls=[["left","←"],["right","→"],["turn","↻"],["down","Soft"],["drop","Drop"],["hold","Hold"]];
const unit=24,W=cols*unit,H=rows*unit;
function random(seed){
  return ()=>{
    seed=(Math.imul(seed,1664525)+1013904223)>>>0;
    return seed/4294967296;
  };
}
export function duel(theme) {
  const shell=$("duel"), players=$("duelPlayers"), input=new Map(), wins=[0,0];
  const seats=bindings.map((_,index)=>{
    const seat=document.createElement("article");
    seat.className="duel-seat";
    seat.innerHTML=`
      <header><h2>Player ${index+1}</h2><span class="duel-wins">0 wins</span></header>
      <div class="duel-meters"><span class="duel-lines"></span><span class="duel-garbage"></span></div>
      <div class="duel-layout">
        <canvas tabindex="0" width="${W}" height="${H}" aria-label="Player ${index+1} playfield"></canvas>
        <div class="duel-preview"><section><small>Hold</small><div class="duel-held"></div></section><section><small>Next</small><div class="duel-next"></div></section></div>
      </div>
      <div class="duel-buttons" role="group" aria-label="Player ${index+1} touch controls"></div>`;
    players.append(seat);
    const field=seat.querySelector("canvas"), ctx=display(field,W,H), buttons=seat.querySelector(".duel-buttons");
    for(const [action,caption] of controls){
      const button=document.createElement("button");
      button.type="button";button.dataset.duelAction=action;button.textContent=caption;
      button.setAttribute("aria-label",({left:"Move left",right:"Move right",turn:"Rotate",down:"Soft drop",drop:"Hard drop",hold:"Hold"})[action]);
      button.addEventListener("pointerdown",event=>{
        if(event.button!==0)return;
        event.preventDefault();
        button.setPointerCapture(event.pointerId);
        press("touch-"+event.pointerId,index,action);
      });
      for(const type of ["pointerup","pointercancel","lostpointercapture"])button.addEventListener(type,event=>input.delete("touch-"+event.pointerId));
      button.addEventListener("click",event=>{if(event.detail===0)perform(index,action);});
      buttons.append(button);
    }
    return {seat,field,ctx,index,board:blank(),active:null,queue:[],pending:[],lines:0,held:null};
  });
  let running=false, paused=false, elapsed=0, timestamp=0, holes, round=0;

  function preview(target,id){
    target.replaceChildren(id===null?document.createTextNode("—"):miniature(id));
  }
  function hud(p){
    p.seat.querySelector(".duel-lines").textContent=p.lines+" rows";
    p.seat.querySelector(".duel-garbage").textContent=p.pending.length?p.pending.length+" incoming":"No incoming rows";
    p.seat.toggleAttribute("data-incoming",Boolean(p.pending.length));
    p.seat.querySelector(".duel-wins").textContent=wins[p.index]+" "+(wins[p.index]===1?"win":"wins");
    preview(p.seat.querySelector(".duel-held"),p.held);
    preview(p.seat.querySelector(".duel-next"),p.queue[0]??null);
  }
  function enter(p,id){
    p.active=spawn(id);p.gravity=p.ground=p.resets=0;
    if(!fits(p.board,p.active)){p.lost=true;p.active=null;}
  }
  function next(p){
    if(p.queue.length<3)p.queue.push(...bag(p.random));
    enter(p,p.queue.shift());
  }
  function message(title,copy,action){
    $("duelTitle").textContent=title;$("duelMessage").textContent=copy;$("duelStart").textContent=action;
    $("duelOverlay").hidden=false;
  }
  function clear(){input.clear();}
  function show(active){
    clear();running=false;paused=false;shell.hidden=!active;
    if(active){
      for(const p of seats){
        Object.assign(p,{board:blank(),active:null,queue:[],pending:[],held:null,lines:0,lost:false,flash:0});
        p.seat.removeAttribute("data-lost");hud(p);
      }
      $("duelPause").disabled=true;
      $("duelPause").textContent="Pause";
      message("2 Players","Clear two or more rows at once to send debris. Last stack standing wins.","Start match");
    }
  }
  let net;
  function online(connection,seed){
    net=connection;
    start(seed);
    $("duelPause").hidden=true;
    seats[net.host?1:0].seat.querySelectorAll("button").forEach(b=>b.disabled=true);
  }
  // Apply actions in host order, with identical bag seeds and gravity intervals.
  function receive(m){
    if(!m||!running)return;
    if(!net.host&&Number.isFinite(m.dt)&&m.dt>=0&&m.dt<=65){tick(m.dt);return;}
    if(!Object.values(bindings[0]).includes(m.action))return;
    if(net.host)perform(1,m.action,true);
    else if(m.index===0||m.index===1)perform(m.index,m.action,true);
  }
  function start(seed=crypto.getRandomValues(new Uint32Array(1))[0]){
    holes=random(seed^0x92af403);elapsed=0;round++;clear();
    for(const p of seats){
      Object.assign(p,{board:blank(),queue:[],pending:[],held:null,lines:0,lost:false,usedHold:false,random:random(seed),flash:0});
      p.seat.removeAttribute("data-lost");next(p);hud(p);
    }
    running=true;paused=false;
    $("duelRound").textContent="Round "+round;
    $("duelPause").disabled=false;$("duelPause").textContent="Pause";$("duelOverlay").hidden=true;
    seats[0].field.focus({preventScroll:true});
  }
  function pause(){
    if(net)return;
    if(!running)return;
    clear();paused=!paused;
    $("duelPause").textContent=paused?"Resume":"Pause";
    if(paused){message("Paused","Both boards are on hold.","Resume");$("duelStart").focus({preventScroll:true});}
    else {$("duelOverlay").hidden=true;seats[0].field.focus({preventScroll:true});}
  }
  function settle(p){
    const result=lock(p.board,p.active);
    if(!result){p.lost=true;p.active=null;return;}
    p.board=result.board;
    const count=result.clears.length;
    p.lines+=count;
    if(count){
      p.flash=300;
      const rival=seats[1-p.index];
      sendDebris(count,p.pending,rival.pending,()=>Math.floor(holes()*cols));
      hud(rival);
    } else {
      for(const hole of p.pending.splice(0)){
        const updated=surge(p.board,[hole]);
        if(!updated){p.lost=true;p.active=null;hud(p);return;}
        p.board=updated;
      }
    }
    p.usedHold=false;next(p);hud(p);
  }
  function perform(index,action,remote=false){
    if(net&&!remote){
      if(!net.host){net.send({action});return;}
      index=0;
    }
    if(net?.host)net.send({index,action});
    const p=seats[index];
    if(!running||paused||p.lost||!p.active)return;
    if(action==="drop"){
      p.active=landing(p.board,p.active);settle(p);return;
    }
    if(action==="hold"){
      if(p.usedHold)return;
      const old=p.held;p.held=p.active.id;p.usedHold=true;
      if(old===null)next(p);else enter(p,old);
      hud(p);return;
    }
    const shifted=action==="turn"||action==="back"?rotate(p.board,p.active,action==="turn"?1:-1):
      move(p.board,p.active,action==="left"?-1:action==="right"?1:0,action==="down"?1:0);
    if(!shifted)return;
    const grounded=!move(p.board,p.active,0,1);
    p.active=shifted;
    if(action==="down"){p.gravity=0;p.ground=0;}
    else if(grounded&&p.resets<12){p.ground=0;p.resets++;}
  }
  function press(id,index,action){
    if(!running||paused||seats[index].lost||input.has(id))return;
    perform(index,action);
    if(["left","right","down"].includes(action))input.set(id,{index,action,next:performance.now()+138});
  }
  function key(event){
    if(shell.hidden||event.ctrlKey||event.altKey||event.metaKey)return false;
    if(["KeyP","Escape"].includes(event.code)&&running){
      event.preventDefault();
      if(!event.repeat)pause();
      return true;
    }
    const index=bindings.findIndex(keys=>Object.hasOwn(keys,event.code));
    if(index<0||!running||paused)return false;
    event.preventDefault();
    if(!event.repeat)press(event.code,index,bindings[index][event.code]);
    return true;
  }
  function repeat(now){
    for(const held of input.values())if(now>=held.next){
      perform(held.index,held.action);held.next=now+(held.action==="down"?47:36);
    }
  }
  function tick(dt){
    elapsed+=dt;
    const pace=Math.max(155,805-Math.floor(elapsed/25000)*69);
    for(const p of seats){
      if(p.lost)continue;
      p.flash=Math.max(0,p.flash-dt);p.gravity+=dt;
      if(p.gravity>=pace){
        p.gravity-=pace;
        const down=move(p.board,p.active,0,1);
        if(down){p.active=down;p.ground=0;}
      }
      if(move(p.board,p.active,0,1))p.ground=0;
      else {
        p.ground+=dt;
        if(p.ground>=490)settle(p);
      }
    }
    const ended=seats.filter(p=>p.lost);
    if(!ended.length)return;
    running=false;clear();$("duelPause").disabled=true;
    for(const p of ended)p.seat.setAttribute("data-lost","");
    if(ended.length===2)message("Draw","Both stacks topped out together.","Rematch");
    else {
      const winner=1-ended[0].index;
      wins[winner]++;hud(seats[winner]);
      message("Player "+(winner+1)+" wins","Scoreboard · "+wins[0]+"–"+wins[1],"Rematch");
    }
    if(net)$("duelStart").textContent="Leave room";
    $("duelStart").focus({preventScroll:true});
  }
  function render(p){
    const {ctx}=p;
    ctx.fillStyle=theme.deep;ctx.fillRect(0,0,W,H);
    ctx.strokeStyle=theme.edge;ctx.lineWidth=.6;ctx.beginPath();
    for(let x=1;x<cols;x++){ctx.moveTo(x*unit,0);ctx.lineTo(x*unit,H);}
    for(let y=1;y<rows;y++){ctx.moveTo(0,y*unit);ctx.lineTo(W,y*unit);}
    ctx.stroke();
    function tile(x,y,tone,ghost=false){
      if(y<0)return;
      const color=tone===10?theme.muted:theme["t"+((tone-1)%8+1)];
      if(ghost){
        ctx.globalAlpha=.48;
        rounded(ctx,x*unit+3,y*unit+3,unit-6,unit-6,4,null,color);
      }else{
        rounded(ctx,x*unit+1,y*unit+1,unit-2,unit-2,4,color,theme.edge);
        rounded(ctx,x*unit+4,y*unit+3,unit-8,3,2,"#ffffff70");
      }
      ctx.globalAlpha=1;
    }
    for(const [y,row] of p.board.entries())row.forEach((tone,x)=>{if(tone)tile(x,y,tone);});
    const piece=p.active;
    if(piece){
      const ghost=landing(p.board,piece);
      if(ghost.y!==piece.y)for(const [x,y] of ghost.cells)tile(x+ghost.x,y+ghost.y,piece.id+1,true);
      for(const [x,y] of piece.cells)tile(x+piece.x,y+piece.y,piece.id+1);
    }
    if(p.flash&&!theme.reduced){
      ctx.globalAlpha=p.flash/300*.2;ctx.fillStyle=theme.accent;ctx.fillRect(0,0,W,H);ctx.globalAlpha=1;
    }
  }
  function frame(now){
    const dt=Math.min(65,now-(timestamp||now));timestamp=now;
    if(running&&!paused){
      repeat(now);
      if(!net||net.host){net?.send({dt});tick(dt);}
    }
    for(const p of seats)render(p);
  }
  $("duelStart").onclick=()=>net?net.leave():paused?pause():start();
  $("duelPause").onclick=pause;
  return {online,receive,show,frame,key,clear,release:code=>input.delete(code),suspend:()=>{if(running&&!paused)pause();}};
}
