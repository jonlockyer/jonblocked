import {chooseMove} from "./opponent.mjs";

self.onmessage = ({data: {id, board, side, level}}) => {
  self.postMessage({id, path: chooseMove(board, side, level)?.path});
};
