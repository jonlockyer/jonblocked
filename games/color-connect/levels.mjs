import {random,shuffle} from "../studio/studio.mjs";

export const count=36;
export const adjacent=(a,b,size)=>Math.abs(a%size-b%size)+Math.abs(Math.floor(a/size)-Math.floor(b/size))===1;

export function levelAt(level){
  const size=5+Math.floor(level/9), total=size*size;
  const rng=random(21227+level*5291);
  const order=Array.from({length:total},(_,i)=>{
    const row=Math.floor(i/size);
    return row*size+(row%2?size-1-i%size:i%size);
  });
  // Rotating the chain at an adjacent cell preserves the Hamiltonian path.
  for(let i=0;i<(level===0?11:45+level*4);i++){
    if(rng()<.5)order.reverse();
    const head=order[0];
    const options=order.map((cell,j)=>j>1&&adjacent(head,cell,size)?j:-1).filter(j=>j>0);
    if(options.length){
      const pivot=options[Math.floor(rng()*options.length)];
      order.splice(0,pivot,...order.slice(0,pivot).reverse());
    }
  }
  const pairs=size+(level%9>=4?1:0);
  const lengths=Array.from({length:pairs},()=>3);
  for(let rest=total-pairs*3;rest>0;rest--)lengths[Math.floor(rng()*pairs)]++;
  const paths=lengths.map(length=>order.splice(0,length));
  return {size,paths:shuffle(paths,rng)};
}
