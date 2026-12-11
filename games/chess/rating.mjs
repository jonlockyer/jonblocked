import {read, write} from "../arcade-studio.mjs";

export const levels = [
  {name:"Relaxed", elo:700, depth:1, budget:140},
  {name:"Club", elo:1150, depth:2, budget:350},
  {name:"Expert", elo:1650, depth:5, budget:900},
  {name:"Grandmaster Hard", elo:2200, depth:10, budget:3000},
];

export const ratingKey = "jonblocked.chess-rating.v1";
export function readRating() {
  const saved = read(ratingKey, {});
  return {
    elo:Number.isInteger(saved.elo) ? Math.max(100, Math.min(4000, saved.elo)) : 1000,
    games:Number.isSafeInteger(saved.games) && saved.games>=0 ? saved.games : 0,
    results:saved.results && typeof saved.results==="object" && !Array.isArray(saved.results) ? saved.results : {},
  };
}
export function ratingChange(elo, opponent, score, games) {
  const expected = 1 / (1 + 10 ** ((opponent - elo) / 400));
  const k = games < 10 ? 40 : 24;
  return Math.max(100, Math.min(4000, elo + Math.round(k * (score - expected)))) - elo;
}
export async function recordRating(matchId, opponent, score) {
  function apply() {
    const rating = readRating();
    if (Object.hasOwn(rating.results, matchId)) return rating;
    const delta = ratingChange(rating.elo, opponent, score, rating.games);
    rating.elo += delta;
    rating.games++;
    rating.results[matchId] = {delta, score};
    write(ratingKey, rating);
    return rating;
  }
  if (navigator.locks && /^https?:$/.test(location.protocol)) {
    try { return await navigator.locks.request(ratingKey, apply); }
    catch (error) { if (error.name !== "SecurityError") throw error; }
  }
  return apply();
}
