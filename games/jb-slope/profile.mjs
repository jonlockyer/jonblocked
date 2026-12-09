import {read,write} from "../arcade-studio.mjs";
import {modes} from "./track.mjs";

export const saveKey="jonblocked.jb-slope.v1";
export const skins = {
  pearl: {name:"Pearl", price:0, base:"#9ce2d0", pattern:"#f2dbb5", description:"Soft bands that follow your site theme."},
  grid: {name:"City Grid", price:12, base:"#173351", pattern:"#54eaff", description:"Electric blue lines on midnight enamel."},
  lava: {name:"Magma", price:24, base:"#6f253c", pattern:"#ffb359", description:"Hot coral veins through dark stone."},
  orbit: {name:"Orbit", price:40, base:"#3c3172", pattern:"#c1b0ff", description:"Lavender rings around a violet core."},
  aurora: {name:"Aurora", price:60, base:"#146b6b", pattern:"#b5ffd6", description:"Mint light rippling across teal glass."},
};

export function readProfile() {
  const stored=read(saveKey,{});
  const owned=["pearl",...Object.keys(skins).filter(id=>id!=="pearl"&&Array.isArray(stored.owned)&&stored.owned.includes(id))];
  const best=Object.fromEntries(Object.keys(modes).map(mode=>{
    const entry=stored.best?.[mode];
    return [mode,Object.fromEntries(["distance","time","crystals"].map(field=>[
      field,Number.isFinite(entry?.[field])?Math.max(0,entry[field]):0,
    ]))];
  }));
  return {
    mode:Object.hasOwn(modes,stored.mode)?stored.mode:"descent",
    unit:stored.unit==="kmh"?"kmh":"mph",
    sound:stored.sound===true,
    balance:Number.isSafeInteger(stored.balance)?Math.max(0,stored.balance):0,
    owned, equipped:owned.includes(stored.equipped)?stored.equipped:"pearl",best,
  };
}

// Read again inside the lock so two tabs do not overwrite a purchase or an award.
export function updateProfile(change) {
  function apply() {
    const profile=readProfile();
    const result=change(profile);
    write(saveKey,profile);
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

export function selectSkin(profile,id) {
  if (!Object.hasOwn(skins,id)) return "Unknown texture.";
  const skin=skins[id];
  if (profile.owned.includes(id)) {
    profile.equipped=id;
    return skin.name+" equipped.";
  }
  if (profile.balance<skin.price) return "You need "+(skin.price-profile.balance)+" more crystals.";
  profile.balance-=skin.price;
  profile.owned.push(id);
  profile.equipped=id;
  return skin.name+" unlocked and equipped.";
}
