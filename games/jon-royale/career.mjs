export const key = "jonblocked.jon-royale.v1";
export const tiers = ["Rookie", "Bronze", "Silver", "Gold", "Platinum", "Diamond", "Master", "Legend"];
export const tierColors = ["#d9e1df", "#d99762", "#e8f2ff", "#ffcc40", "#76fcd4", "#51caff", "#c592ff", "#ff5782"];
export const skaters = [
  ["Crash", "#e6fa20", "#232633", "beanie"],
  ["Soda", "#ff5366", "#273449", "cap"],
  ["Static", "#33e9fa", "#333149", "phones"],
  ["Riot", "#eb68ed", "#221d2a", "hawk"],
  ["Rookie", "#ff9c3e", "#174650", "beanie"],
  ["Blueprint", "#558cff", "#202041", "cap"],
  ["Ghost", "#eeeee1", "#25272b", "phones"],
  ["Venom", "#7aff51", "#342748", "hawk"],
  ["Kickback", "#eb3145", "#232431", "beanie"],
  ["Disco", "#f8cfff", "#482366", "phones"],
  ["Switch", "#5ff1ad", "#262440", "cap"],
  ["Inferno", "#ff6025", "#4a1934", "hawk"],
];
export const decks = [
  ["Crossbones", "#ebfa19"],
  ["Bubblegum", "#ff4c98"],
  ["Poolside", "#27dada"],
  ["Hazard", "#ff8236"],
  ["Chalk", "#ecebdc"],
  ["Sour grape", "#b074ff"],
  ["Firestarter", "#ff3947"],
  ["Wild card", "#61f263"],
  ["Midnight", "#6077ff"],
  ["Gold rush", "#ffca05"],
  ["Cotton candy", "#ffa6e2"],
  ["Black ice", "#abbadb"],
];
export const trails = [
  ["Chalk", "#fff9de"],
  ["Volt", "#eaff12"],
  ["Flame", "#ff6234"],
  ["Spray", "#4cf3f3"],
  ["Riot", "#ff45ae"],
  ["Laser", "#9c68fc"],
];
export const items = { skater: skaters, deck: decks, trail: trails };
export const parks = [
  { name: "Sunset Strip", sky: "#ffb574", ground: "#d4a581", trim: "#ff6145", ink: "#184f67", light: "#ffd9a3" },
  { name: "Violet Docks", sky: "#bc86ce", ground: "#a19bcb", trim: "#ff5d9c", ink: "#262840", light: "#ffc7ee" },
  { name: "Pacific Plaza", sky: "#6edee8", ground: "#afcac8", trim: "#04baa1", ink: "#164975", light: "#fffbd3" },
];
export const badges = [
  ["First strike", "kos", 1, 25],
  ["Top three", "podiums", 1, 35],
  ["Crowned", "wins", 1, 90],
  ["Air time", "tricks", 15, 55],
  ["Board bully", "kos", 50, 100],
  ["Collectors club", "bolts", 300, 110],
  ["All city", "wins", 10, 180],
  ["Flying high", "tricks", 100, 170],
  ["Park legend", "kos", 250, 250],
  ["Contender", "ranked", 20, 160],
  ["City circuit", "games", 75, 260],
  ["Heavy hitter", "charged", 45, 140],
];
const stats = [
  "xp",
  "bank",
  "rp",
  "peak",
  "kos",
  "games",
  "podiums",
  "wins",
  "tricks",
  "bolts",
  "ranked",
  "charged",
  "best",
];
const count = (n) => (Number.isSafeInteger(n) && n >= 0 && n < 1e9 ? n : 0);
export function profile(old = {}) {
  const p = Object.fromEntries(stats.map((k) => [k, count(old?.[k])]));
  p.peak = Math.max(p.rp, p.peak);
  p.owned = {};
  for (const [key, list] of Object.entries(items)) {
    p.owned[key] = list.map((_, i) => i === 0 || old?.owned?.[key]?.[i] === true);
    const i = count(old?.[key]);
    p[key] = p.owned[key][i] ? i : 0;
  }
  p.mode = old?.mode === "ranked" ? "ranked" : "casual";
  p.park = count(old?.park) % parks.length;
  p.quality = ["Low", "High", "Ultra"].includes(old?.quality) ? old.quality : "High";
  p.sound = old?.sound !== false;
  p.motion = old?.motion !== false;
  p.music = old?.music !== false;
  p.volume = Number.isFinite(old?.volume) ? Math.max(0, Math.min(1, old.volume)) : 0.34;
  p.track = count(old?.track) % 3;
  p.history = Array.isArray(old?.history)
    ? old.history.slice(0, 8).map((m) => ({
        place: count(m?.place),
        kos: count(m?.kos),
        xp: count(m?.xp),
        change: Number.isInteger(m?.change) ? m.change : 0,
        ranked: !!m?.ranked,
      }))
    : [];
  return p;
}
export const level = (xp) => 1 + Math.floor((Math.sqrt(180 ** 2 + 80 * xp) - 180) / 40);
export const threshold = (level) => 20 * (level - 1) ** 2 + 180 * (level - 1);
export function rank(rp) {
  const tier = Math.min(7, Math.floor(rp / 300));
  const division = Math.floor((rp % 300) / 100);
  return {
    tier,
    name: tiers[tier] + (tier === 7 ? "" : " " + ["III", "II", "I"][division]),
    color: tierColors[tier],
    progress: tier === 7 ? 100 : rp % 100,
  };
}
export function cost(kind, id) {
  return { level: 1 + Math.floor(id * (kind === "trail" ? 3 : 1.6)), price: id * (kind === "trail" ? 95 : 55) };
}
export function equip(p, kind, id) {
  if (!items[kind]?.[id]) return false;
  const fee = cost(kind, id);
  if (!p.owned[kind][id]) {
    if (level(p.xp) < fee.level || p.bank < fee.price) return false;
    p.bank -= fee.price;
    p.owned[kind][id] = true;
  }
  p[kind] = id;
  return true;
}
export function settle(p, match) {
  if (match.settled || !match.place) return;
  match.settled = true;
  const { place, ranked } = match,
    { kos, bolts, tricks, charged } = match.players[0];
  const previous = level(p.xp),
    rp = p.rp;
  if (match.forfeit) {
    p.rp = Math.max(0, rp - 20);
    const loss = { place, kos, xp: 0, ranked, change: p.rp - rp };
    p.history = [loss, ...p.history].slice(0, 8);
    return { ...loss, cash: 0, unlocked: [], previous };
  }
  const earned = badges.filter(([, s, n]) => p[s] < n);
  const xp = 25 + (16 - place) * 7 + kos * 38 + Math.min(40, tricks * 5) + bolts * 2 + (place === 1 ? 180 : 0);
  p.xp += xp;
  p.kos += kos;
  p.games++;
  p.best = Math.max(p.best, kos);
  p.tricks += tricks;
  p.bolts += bolts;
  p.charged += charged;
  if (place <= 3) p.podiums++;
  if (place === 1) p.wins++;
  if (ranked) {
    p.ranked++;
    const placement =
      place === 1 ? 94 : place <= 3 ? 56 : place <= 5 ? 32 : place <= 8 ? 11 : place <= 12 ? -8 : -19;
    p.rp = Math.max(0, p.rp + placement + Math.min(45, kos * 9) - rank(p.rp).tier * 3);
    p.peak = Math.max(p.peak, p.rp);
  }
  const unlocked = earned.filter(([, s, n]) => p[s] >= n);
  const cash =
    bolts +
    kos * 6 +
    (place === 1 ? 60 : 10) +
    (level(p.xp) - previous) * 40 +
    unlocked.reduce((v, b) => v + b[3], 0);
  p.bank += cash;
  const result = { place, kos, xp, ranked, change: p.rp - rp };
  p.history = [result, ...p.history].slice(0, 8);
  return { ...result, cash, unlocked, previous };
}
