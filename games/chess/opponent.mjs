import { chooseMove } from "./engine.mjs";

self.onmessage = event => {
  const {id,fen,level,history} = event.data;
  let move = null;
  try { move = chooseMove(fen,level,undefined,history); } catch {}
  self.postMessage({id,move});
};
