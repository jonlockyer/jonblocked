import { chooseMove } from "./engine.mjs";

self.onmessage = event => {
  const {id,fen,level} = event.data;
  let move = null;
  try { move = chooseMove(fen,level); } catch {}
  self.postMessage({id,move});
};
