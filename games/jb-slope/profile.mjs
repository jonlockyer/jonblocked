import {read} from "../arcade-studio.mjs";
import {modes,trialSpeedVersion} from "./track.mjs?v=bazaar";

import {worlds} from "./worlds.mjs?v=bazaar";
import {graphicsPresets,texturePresets} from "./visuals.mjs";

export const saveKey="jonblocked.jb-slope.v1";
export const skins = {
  pearl: {name:"Pearl", price:0, finish:0, base:"#9ce2d0", pattern:"#f2dbb5", description:"Iridescent layers that follow your site theme."},
  grid: {name:"City Grid", price:12, finish:1, base:"#16335a", pattern:"#69edff", description:"Blue enamel with glowing traces and junctions."},
  lava: {name:"Magma", price:24, finish:2, base:"#4a2238", pattern:"#ff9a39", description:"Jagged lava seams through cracked volcanic rock."},
  orbit: {name:"Orbit", price:40, finish:3, base:"#38296c", pattern:"#ded0ff", description:"Tilted rings, violet clouds, and flecks of starlight."},
  aurora: {name:"Aurora", price:60, finish:4, base:"#12676e", pattern:"#c4ffad", description:"Layered ribbons of light across teal glass."},
  carbon: {name:"Carbon Weave", price:8, finish:5, base:"#292c38", pattern:"#b7bdcf", description:"Interlaced graphite fibers under a satin finish."},
  copper: {name:"Copper Forge", price:18, finish:6, base:"#803d32", pattern:"#ffc17b", description:"Hammered copper with brushed bands and rivets."},
  glacier: {name:"Glacier", price:30, finish:7, base:"#2d6195", pattern:"#bceeff", description:"Blue ice fractured into bright, frosted facets."},
  malachite: {name:"Malachite", price:36, finish:8, base:"#17463c", pattern:"#8df185", description:"Layered green mineral bands in polished stone."},
  rose: {name:"Rose Quartz", price:48, finish:9, base:"#883f6a", pattern:"#ffd0e0", description:"Pink crystal with cloudy inclusions and bright veins."},
  meteor: {name:"Meteor", price:68, finish:10, base:"#514963", pattern:"#ffcb97", description:"Pitted space rock with metallic flecks and hot seams."},
  holo: {name:"Holographic", price:80, finish:11, base:"#422c7a", pattern:"#e2aeff", description:"A prismatic finish with etched diffraction lines."},
  obsidian: {name:"Obsidian Diamond", price:46, finish:12, base:"#171c30", pattern:"#8b9cc6", description:"Cut black glass with a diamond lattice."},
  marble: {name:"Gilded Marble", price:56, finish:13, base:"#d1bdb4", pattern:"#c07b32", description:"Ivory stone threaded with gold seams."},
  porcelain: {name:"Crackle Porcelain", price:64, finish:14, base:"#dfd8b4", pattern:"#183c78", description:"Cobalt glaze over a network of ceramic cracks."},
  radar: {name:"Radar Glass", price:72, finish:15, base:"#15313c", pattern:"#58ffd3", description:"Bright green signal rings under smoked glass."},
  walnut: {name:"Inlaid Walnut", price:82, finish:16, base:"#733e36", pattern:"#f8b57a", description:"Satin wood grain with thin bands of inlay."},
  chrome: {name:"Reactor Chrome", price:96, finish:17, base:"#4b536b", pattern:"#ff837c", description:"Brushed chrome armor over a lit reactor core."},
};

const backgroundInfo = [
  [12,"Cloud banks drift over a sunset ridge."],
  [26,"Floating crystal shards catch the cavern light."],
  [40,"Hover traffic slips between towers."],
  [52,"Soft aurora ribbons sweep across the sky."],
  [62,"Golden motes drift past the old stonework."],
  [74,"Rain sweeps across the foundry lights."],
  [86,"Wind-blown sand and tumbleweeds roll through the dunes."],
];
export const backgrounds = {
  auto:{name:"Follow mode",price:0,description:"Use the backdrop from your selected mode."},
  ...Object.fromEntries(worlds.map((world,index)=>{
    const [price,description]=backgroundInfo[index];
    return [world.id,{name:world.name,price,description,world}];
  })),
};
const catalogs={skin:{items:skins,owned:"owned",equipped:"equipped"},
  background:{items:backgrounds,owned:"backgrounds",equipped:"background"}};

export function readProfile() {
  const stored=read(saveKey,{});
  const owned=["pearl",...Object.keys(skins).filter(id=>id!=="pearl"&&Array.isArray(stored.owned)&&stored.owned.includes(id))];
  const ownedBackgrounds=["auto",...Object.keys(backgrounds).filter(id=>id!=="auto"&&Array.isArray(stored.backgrounds)&&stored.backgrounds.includes(id))];
  const best=Object.fromEntries(Object.keys(modes).map(mode=>{
    const entry=stored.best?.[mode];
    const record=Object.fromEntries(["distance","time","crystals"].map(field=>[
      field,Number.isFinite(entry?.[field])?Math.max(0,entry[field]):0,
    ]));
    if(mode==="trial"){
      record.previousTime=Number.isFinite(entry?.previousTime)?Math.max(0,entry.previousTime):0;
      if(entry?.speedVersion!==trialSpeedVersion){
        record.previousTime=record.time||record.previousTime;
        record.time=0;
      }
      record.speedVersion=trialSpeedVersion;
    }
    return [mode,record];
  }));
  return {
    mode:Object.hasOwn(modes,stored.mode)?stored.mode:"descent",
    unit:stored.unit==="kmh"?"kmh":"mph",
    distanceUnit:stored.distanceUnit==="m"?"m":"mi",
    graphics:Object.hasOwn(graphicsPresets,stored.graphics)?stored.graphics:"high",
    textures:Object.hasOwn(texturePresets,stored.textures)?stored.textures:"high",
    sound:stored.sound===true,
    balance:Number.isSafeInteger(stored.balance)?Math.max(0,stored.balance):0,
    owned, equipped:owned.includes(stored.equipped)?stored.equipped:"pearl",
    backgrounds:ownedBackgrounds,background:ownedBackgrounds.includes(stored.background)?stored.background:"auto",best,
  };
}

// Read again inside the lock so two tabs do not overwrite a purchase or an award.
export async function updateProfile(change,{requireSave=false}={}) {
  function apply() {
    const profile=readProfile();
    const result=change(profile);
    try { localStorage.setItem(saveKey,JSON.stringify(profile)); }
    catch(error) { if(requireSave)throw error; }
    return {profile,result};
  }
  if (navigator.locks && /^https?:$/.test(location.protocol)) {
    return navigator.locks.request(saveKey,apply).catch(error=>{
      if (error.name==="SecurityError") return apply();
      throw error;
    });
  }
  return Promise.resolve(apply());
}

export function selectCosmetic(profile,category,id){
  const {items,owned,equipped}=catalogs[category];
  if(!Object.hasOwn(items,id))return "Unknown item.";
  const item=items[id];
  if(profile[owned].includes(id)){
    profile[equipped]=id;
    return item.name+" equipped.";
  }
  if(profile.balance<item.price)return "You need "+(item.price-profile.balance)+" more crystals.";
  profile.balance-=item.price;
  profile[owned].push(id);
  profile[equipped]=id;
  return item.name+" unlocked and equipped.";
}
