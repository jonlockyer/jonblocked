import {$} from "../arcade-studio.mjs";
import {drawBackdrop} from "../arcade-backdrop.mjs?v=bazaar";
import {backgrounds,skins} from "./profile.mjs?v=bazaar";
import {sceneryFor,worlds} from "./worlds.mjs?v=bazaar";
import {drawSkinEffect,drawWeather,effectFor} from "./effects.mjs";

const inventory={skin:skins,background:backgrounds};
export function createShop(theme,preview,getProfile,purchase){
  const panel=$("shop"), catalog=$("shopCatalog"), buy=$("shopBuy"), ball=$("shopBall");
  const sky=$("shopSky").getContext("2d"),effects=$("shopEffects").getContext("2d");
  const tabs=[...panel.querySelectorAll("[data-category]")];
  let category="skin",pending=false,selection={skin:"pearl",background:"auto"};
  const itemId=()=>selection[category];
  const selected=()=>inventory[category][itemId()];
  const isSkin=()=>category==="skin";
  function backdrop(design,ctx){
    drawBackdrop(ctx,ctx.canvas.width,ctx.canvas.height,theme,sceneryFor(design??worlds[0]));
  }
  function update(){
    const profile=getProfile(),id=itemId(),item=selected(),skin=isSkin();
    $("shopBalance").textContent=profile.balance.toLocaleString()+" crystals";
    $("shopItemName").textContent=item.name;
    $("shopItemDescription").textContent=item.description;
    $("shopArt").dataset.category=category;
    $("shopEffectName").textContent=skin?effectFor(id).name:"Lobby background";
    const owned=(skin?profile.owned:profile.backgrounds).includes(id), equipped=(skin?profile.equipped:profile.background)===id;
    const image=skin?preview(id):null;
    ball.hidden=!image;
    if(image)ball.src=image;
    buy.textContent=equipped?"Equipped":owned?"Equip":"Unlock · "+item.price+" ◆";
    buy.disabled=equipped||pending;
    buy.setAttribute("aria-label",equipped?item.name+" equipped":owned?"Equip "+item.name:"Unlock "+item.name+" for "+item.price+" crystals");
    for(const button of catalog.children){
      const key=button.dataset.item, entry=inventory[category][key];
      button.setAttribute("aria-pressed",String(key===id));
      button.lastElementChild.textContent=(skin?profile.equipped:profile.background)===key?"Equipped":
        (skin?profile.owned:profile.backgrounds).includes(key)?"Owned":entry.price+" ◆";
    }
  }
  function render(){
    for(const tab of tabs)tab.setAttribute("aria-pressed",String(tab.dataset.category===category));
    catalog.replaceChildren(...Object.entries(inventory[category]).map(([id,item])=>{
      const button=document.createElement("button");
      button.type="button";button.className="shop-card";button.dataset.item=id;
      const art=document.createElement("span");art.className="shop-card-art";
      if(isSkin()){
        const url=preview(id);
        art.style.setProperty("--item-tint",item.base);
        if(url){
          const img=new Image();img.alt="";img.src=url;art.append(img);
        } else art.setAttribute("data-swatch","");
      }else{
        const canvas=document.createElement("canvas");canvas.width=180;canvas.height=104;
        backdrop(item.world,canvas.getContext("2d"));art.append(canvas);
      }
      const name=document.createElement("strong"), price=document.createElement("small");
      name.textContent=item.name;
      button.append(art,name,price);
      button.onclick=()=>{
        selection[category]=id;
        $("shopStatus").textContent="";
        update();
      };
      return button;
    }));
    update();
  }
  for(const tab of tabs)tab.onclick=()=>{
    category=tab.dataset.category;
    $("shopStatus").textContent="";
    render();
  };
  buy.onclick=async()=>{
    if(pending)return;
    const itemCategory=category,id=itemId();
    pending=true;buy.disabled=true;
    try{
      const message=await purchase(itemCategory,id);
      if(itemCategory===category&&itemId()===id)$("shopStatus").textContent=message;
    }catch{
      $("shopStatus").textContent="Couldn’t save the purchase. Try again.";
    }finally{
      pending=false;update();
      if(buy.disabled)catalog.querySelector('[aria-pressed="true"]')?.focus({preventScroll:true});
    }
  };
  $("closeShop").onclick=()=>panel.close();
  panel.addEventListener("close",()=>$("openShop").focus({preventScroll:true}));
  function open(){
    $("shopStatus").textContent="";
    render();panel.showModal();
    tabs.find(tab=>tab.dataset.category===category)?.focus();
  }
  function draw(now,density){
    const item=selected(),world=item.world??worlds[0],skin=isSkin();
    backdrop(world,sky);
    if(skin)drawSkinEffect(effects,itemId(),now/1000,!theme.reduced);
    else{
      effects.clearRect(0,0,effects.canvas.width,effects.canvas.height);
      drawWeather(effects,world.id,now/1000,theme.reduced,1,density);
    }
  }
  return {open,draw,update};
}
