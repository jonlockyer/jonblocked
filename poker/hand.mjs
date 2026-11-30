import {randomInt} from "node:crypto";

export function shuffledDeck() {
  const deck = ["s", "h", "c", "d"].flatMap(suit =>
    Array.from({length: 13}, (_, index) => ({rank: index + 2, suit})));
  for (let i = deck.length - 1; i > 0; i--) {
    const j = randomInt(i + 1);
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  return deck;
}

export const handNames = [
  "High card", "One pair", "Two pair", "Three of a kind", "Straight",
  "Flush", "Full house", "Four of a kind", "Straight flush"
];

export function compareHands(a, b) {
  for (let i = 0; i < Math.max(a.length, b.length); i++) {
    const difference = (a[i] ?? 0) - (b[i] ?? 0);
    if (difference) return difference;
  }
  return 0;
}

function scoreFive(cards) {
  const counts = new Map();
  for (const {rank} of cards) counts.set(rank, (counts.get(rank) ?? 0) + 1);
  const ranks = [...counts.keys()].sort((a, b) => b - a);
  const groups = ranks.slice().sort((a, b) => counts.get(b) - counts.get(a) || b - a);
  const [first, second] = groups;
  const flush = cards.every(card => card.suit === cards[0].suit);
  let straightHigh = 0;
  if (ranks.length === 5 && ranks[0] - ranks[4] === 4) straightHigh = ranks[0];
  if (ranks.join(",") === "14,5,4,3,2") straightHigh = 5;

  if (flush && straightHigh) return [8, straightHigh];
  if (counts.get(first) === 4) return [7, first, second];
  if (counts.get(first) === 3 && counts.get(second) === 2) return [6, first, second];
  if (flush) return [5, ...ranks];
  if (straightHigh) return [4, straightHigh];
  if (counts.get(first) === 3) return [3, ...groups];
  if (counts.get(first) === 2 && counts.get(second) === 2) return [2, ...groups];
  if (counts.get(first) === 2) return [1, ...groups];
  return [0, ...ranks];
}

export function bestHand(cards) {
  let best = {score: [], cards: []};
  // Texas Hold'em has seven cards at showdown. Try each possible pair to omit.
  for (let first = 0; first < cards.length - 1; first++) {
    for (let second = first + 1; second < cards.length; second++) {
      const five = cards.filter((_, index) => index !== first && index !== second);
      const score = scoreFive(five);
      if (compareHands(score, best.score) > 0 || !best.cards.length) best = {score, cards: five};
    }
  }
  return best;
}
