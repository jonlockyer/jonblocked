export const worlds = [
  {id:"ridge", name:"Sky Ridge", start:0, sky:"#d47d75", glow:"#a44968", lights:"#ffe099"},
  {id:"grotto", name:"Prism Caverns", start:270, sky:"#7a65b6", glow:"#48367c", lights:"#cb8aff"},
  {id:"city", name:"Neon District", start:590, sky:"#3187b5", glow:"#2b3a8d", lights:"#4ce9ff"},
  {id:"aurora", name:"Aurora Reach", start:925, sky:"#65bca9", glow:"#1e656f", lights:"#c4ffe2"},
  {id:"sun", name:"Sunward Ruins", start:1450, sky:"#d77a62", glow:"#943e61", lights:"#ffe379"},
  {id:"storm", name:"Storm Foundry", start:2070, sky:"#626e98", glow:"#363354", lights:"#ffb36f"},
];
export function worldAt(distance) {
  for(let i=worlds.length-1;i>0;i--)if(distance>=worlds[i].start)return worlds[i];
  return worlds[0];
}
