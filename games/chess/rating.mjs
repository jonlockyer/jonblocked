import {read} from "../arcade-studio.mjs";

export const levels = [
  {name:"Relaxed", elo:700, depth:1, budget:140},
  {name:"Club", elo:1150, depth:2, budget:350},
  {name:"Expert", elo:1650, depth:5, budget:900},
  {name:"Grandmaster Hard", elo:2200, depth:10, budget:3000},
];

export const ratingKey = "jonblocked.chess-rating.v1";
const bounded = value => Math.min(4000,Math.max(100,value));
export const expectedScore = (elo,opponent) => 1/(1+10**((opponent-elo)/400));
const adjustment = (elo,opponent,score,games) => {
  const k=games<10?40:games<30?32:24;
  return bounded(elo+k*(score-expectedScore(elo,opponent)));
};
export function ratingChange(elo, opponent, score, games) {
  return Math.round(adjustment(elo,opponent,score,games))-Math.round(elo);
}
export function readRating() {
  const saved=read(ratingKey,{});
  const exact=bounded(Number.isFinite(saved.exact)?saved.exact:Number.isInteger(saved.elo)?saved.elo:1000);
  const games=Number.isSafeInteger(saved.games)&&saved.games>=0?saved.games:0;
  const results=saved.results&&typeof saved.results==="object"&&!Array.isArray(saved.results)?saved.results:{};
  return {
    exact,elo:Math.round(exact),games,results,
    peak:Math.max(Math.round(exact),Number.isInteger(saved.peak)?bounded(saved.peak):1000),
  };
}
export async function recordRating(matchId, opponent, score) {
  function apply() {
    const rating=readRating();
    if(Object.hasOwn(rating.results,matchId))return rating;
    const previous=rating.elo;
    // Keep fractional changes so small rating adjustments still add up.
    rating.exact=adjustment(rating.exact,opponent,score,rating.games);
    rating.elo=Math.round(rating.exact);
    rating.peak=Math.max(rating.peak,rating.elo);
    rating.games++;
    rating.results[matchId]={delta:rating.elo-previous,score,opponent,elo:rating.elo};
    localStorage.setItem(ratingKey,JSON.stringify(rating));
    return rating;
  }
  if(navigator.locks&&/^https?:$/.test(location.protocol)){
    try {return await navigator.locks.request(ratingKey,apply);}
    catch(error){if(error.name!=="SecurityError")throw error;}
  }
  return apply();
}
