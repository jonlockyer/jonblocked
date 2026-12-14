export const worlds = [
  {id:"ridge", scenery:"ridge", name:"Sky Ridge", start:0, sky:"#d47d75", glow:"#a44968", lights:"#ffe099"},
  {id:"grotto", scenery:"crystal", name:"Prism Caverns", start:270, sky:"#7a65b6", glow:"#48367c", lights:"#cb8aff"},
  {id:"city", scenery:"city", name:"Neon District", start:590, sky:"#3187b5", glow:"#2b3a8d", lights:"#4ce9ff"},
  {id:"aurora", scenery:"aurora", name:"Aurora Reach", start:925, sky:"#65bca9", glow:"#1e656f", lights:"#c4ffe2"},
  {id:"sun", scenery:"ruins", name:"Sunward Ruins", start:1450, sky:"#d77a62", glow:"#943e61", lights:"#ffe379"},
  {id:"storm", scenery:"storm", name:"Storm Foundry", start:2070, sky:"#626e98", glow:"#363354", lights:"#ffb36f"},
  {id:"desert", scenery:"desert", name:"Sirocco Basin", start:2640, sky:"#db9c64", glow:"#a15539", lights:"#ffcf88"},
];
export const sceneryFor = world => ({id:world.id,style:world.scenery,tint:world.lights,atmosphere:world.glow});
export function worldAt(distance,mode) {
  if(mode==="desert")return worlds.at(-1);
  for(let i=worlds.length-1;i>0;i--)if(distance>=worlds[i].start)return worlds[i];
  return worlds[0];
}
