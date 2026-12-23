import { radio } from "../radio/player.mjs";
import { showroom } from "./view.mjs?v=crew50";
import { $, read, write, appearance } from "../arcade-studio.mjs";
import {
  key,
  items,
  cost,
  equip,
  profile,
  parks,
  level,
  threshold,
  badges,
  rank,
  tiers,
  tierColors,
} from "./career.mjs?v=crew50";

const theme = appearance(),
  sheet = $("sheet"),
  content = $("content");
export const prefs = profile(read(key, {}));
export const motion = () => prefs.motion && !theme.reduced;
const svg = (id) => '<svg><use href="#' + id + '"/></svg>';
function stat(name, value) {
  return '<div class="stat">' + name + "<b>" + value + "</b></div>";
}
export function panel(title, html = "", back = () => sheet.close()) {
  $("preview").hidden = true;
  $("heading").textContent = title;
  content.innerHTML = html;
  $("close").onclick = back;
  sheet.oncancel = (event) => {
    event.preventDefault();
    back();
  };
  if (!sheet.open) sheet.showModal();
  sheet.scrollTop = 0;
}
export function button(name, fn, primary = false) {
  const btn = document.createElement("button");
  btn.className = primary ? "primary" : "row";
  btn.textContent = name;
  btn.onclick = fn;
  btn.disabled = !fn;
  content.append(btn);
  return btn;
}
function item(name, description, icon, fn, current) {
  const b = button("", fn);
  b.innerHTML =
    icon + "<span>" + name + (description ? "<small>" + description + "</small>" : "") + "</span>" + svg("next");
  if (current !== undefined) b.setAttribute("aria-pressed", String(current));
  return b;
}
function set(key, val) {
  prefs[key] = val;
  save();
}
// Eight pixel emblems, from a single chevron to the captain’s crown.
const emblems = [
  ["0000000", "0001000", "0012100", "0120210", "1200021", "0000000", "0000000"],
  ["0001000", "0012100", "0120210", "1201021", "0012100", "0120210", "1200021"],
  ["1000001", "0100010", "0010100", "0002000", "0110110", "1200021", "0100010"],
  ["0001000", "0012100", "1112111", "0122210", "0012100", "0110110", "0100010"],
  ["0002000", "0012100", "0122210", "1211121", "0121210", "0012100", "0001000"],
  ["0011100", "0102010", "0011100", "1112111", "1012101", "0122210", "0011100"],
  ["0011100", "0122210", "1201021", "1201021", "0122210", "0011100", "0020200"],
  ["0002000", "1001001", "2101012", "1212121", "1121211", "0122210", "0111110"],
];
function insignia(tier) {
  let pixels = "";
  emblems[tier].forEach((row, y) =>
    [...row].forEach((cell, x) => {
      if (cell !== "0")
        pixels +=
          '<rect x="' +
          (x + 3) +
          '" y="' +
          (y + 2) +
          '" width="1" height="1" fill="' +
          (cell === "1" ? "currentColor" : "white") +
          '"/>';
    }),
  );
  return (
    '<svg class="rank-art" aria-hidden="true" viewBox="0 0 13 13" shape-rendering="crispEdges" style="color:' +
    tierColors[tier] +
    '"><path fill="#16152e" d="M1 0h11v9h-2v2H8v1H5v-1H3V9H1Z"/><path fill="currentColor" d="M0 0h13v1H0zM0 1h1v8h2v1H0zM12 1h1v9h-3V9h2zM3 10h2v1H3zm5 0h2v1H8zm-3 1h3v2H5z"/>' +
    pixels +
    "</svg>"
  );
}
function sync() {
  document.documentElement.toggleAttribute("data-still", !motion());
  const lv = level(prefs.xp),
    xp = prefs.xp - threshold(lv),
    total = threshold(lv + 1) - threshold(lv);
  const r = rank(prefs.rp);
  $("rank").innerHTML =
    insignia(r.tier) +
    "<span><strong>" +
    r.name +
    "</strong><small>Lv " +
    lv +
    " · " +
    xp +
    " / " +
    total +
    ' XP</small><i class="meter"><i style="width:' +
    (xp / total) * 100 +
    '%"></i></i></span>';
  $("rank").title = "Level " + lv + " · " + prefs.rp + " RP";
  $("modeName").textContent =
    prefs.mode === "split" ? "Split screen" : prefs.mode === "casual" ? "Casual" : "Ranked";
  $("mode").querySelector("small").textContent =
    prefs.mode === "split"
      ? "2 players · 48 bots"
      : prefs.mode === "casual"
        ? "50 pirates"
        : r.name + " · " + prefs.rp + " RP";
  $("mode")
    .querySelector("use")
    .setAttribute("href", prefs.mode === "ranked" ? "#trophy" : "#skull");
  $("park").querySelector("span").textContent = parks[prefs.park].name;
  $("lobby").dataset.park = prefs.park;
  $("wallet").querySelector("span").textContent = prefs.bank;
}
export function save() {
  write(key, prefs);
  sync();
}
let player;
let context;
export function tone(freq, vol = 0.065, duration = 0.135, type = "triangle") {
  if (!prefs.sound || !window.AudioContext) return;
  context ??= new AudioContext();
  if (context.state === "suspended") context.resume().catch(() => {});
  const osc = context.createOscillator(),
    gain = context.createGain(),
    now = context.currentTime;
  osc.type = type;
  osc.frequency.setValueAtTime(freq, now);
  osc.frequency.exponentialRampToValueAtTime(freq * 0.4, now + duration);
  gain.gain.setValueAtTime(vol, now);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
  osc.connect(gain).connect(context.destination);
  osc.start();
  osc.stop(now + duration);
}
function tabButtons(tabs, active, callback) {
  const nav = document.createElement("div");
  nav.className = "tabs";
  content.prepend(nav);
  tabs.forEach((id) => {
    const b = document.createElement("button");
    b.textContent = { skater: "Pirate", deck: "Weapon" }[id] || id;
    b.setAttribute("aria-pressed", String(id === active));
    b.onclick = () => callback(id);
    nav.append(b);
  });
}
let renderModel;
function showModel(kind, id) {
  renderModel ??= showroom($("mannequin"));
  if (!renderModel) return;
  $("preview").hidden = false;
  $("caption").textContent = items[kind][id][0];
  renderModel({ ...prefs, [kind]: id }, motion());
}
function locker(kind = "skater") {
  panel("Locker", stat("Level " + level(prefs.xp), prefs.bank + " gold"));
  showModel(kind, prefs[kind]);
  tabButtons(Object.keys(items), kind, locker);
  items[kind].forEach(([name, color, shirt, style], id) => {
    const fee = cost(kind, id),
      owned = prefs.owned[kind][id],
      selected = id === prefs[kind],
      locked = !owned && fee.level > level(prefs.xp);
    const info = selected
      ? "Equipped"
      : owned
        ? "Equip"
        : locked
          ? "Unlocks at level " + fee.level
          : fee.price + " gold";
    const icon =
      '<i class="swatch" style="background:' +
      (kind === "trail" && shirt ? "linear-gradient(125deg," + color + "," + shirt + ")" : color) +
      '">' +
      (kind === "skater" ? svg("skull") : "") +
      "</i>";
    item(
      name,
      (style ? style + " · " : "") + info,
      icon,
      selected
        ? null
        : () => {
            const top = sheet.scrollTop;
            if (!owned) {
              panel(
                name,
                stat("Unlock level", fee.level) +
                  stat("Price", fee.price + " gold") +
                  stat("Your balance", prefs.bank + " gold"),
                () => locker(kind),
              );
              showModel(kind, id);
              if (locked)
                content.insertAdjacentHTML(
                  "beforeend",
                  "<p>Reach level " + fee.level + " to unlock this item.</p>",
                );
              else if (prefs.bank >= fee.price)
                button(
                  "Unlock and equip",
                  () => {
                    equip(prefs, kind, id);
                    save();
                    tone(750);
                    locker(kind);
                  },
                  true,
                );
              else
                content.insertAdjacentHTML(
                  "beforeend",
                  "<p>Collect " + (fee.price - prefs.bank) + " more gold on the island to unlock this item.</p>",
                );
              button("Back to locker", () => locker(kind));
            } else {
              equip(prefs, kind, id);
              save();
              locker(kind);
              sheet.scrollTop = top;
            }
          },
      selected,
    );
  });
}
const goals = {
  kos: "Knockouts",
  wins: "Wins",
  games: "Matches",
  tricks: "Chests opened",
  bolts: "Gold collected",
  podiums: "Top-three finishes",
  ranked: "Ranked matches",
  charged: "Charged hits",
};
function career(tab = "Stats") {
  const r = rank(prefs.rp);
  panel("Career");
  tabButtons(["Stats", "Goals", "Ranks", "History"], tab, career);
  if (tab === "Stats") {
    content.insertAdjacentHTML(
      "beforeend",
      stat("Level " + level(prefs.xp), prefs.xp + " XP") +
        stat(insignia(r.tier) + "Rank · " + r.name, prefs.rp + " RP") +
        stat("Best rank", rank(prefs.peak).name) +
        stat("Best KOs in a match", prefs.best) +
        Object.entries(goals)
          .map(([k, label]) => stat(label, prefs[k]))
          .join(""),
    );
  } else if (tab === "Goals") {
    for (const [name, s, n, reward] of badges) {
      const done = prefs[s] >= n;
      item(
        name,
        goals[s] + " · " + Math.min(prefs[s], n) + " / " + n + " · " + (done ? "Earned " : "+") + reward + " gold",
        svg(done ? "star" : "coin"),
        null,
        done,
      );
    }
  } else if (tab === "Ranks") {
    const current = rank(prefs.rp);
    content.insertAdjacentHTML(
      "beforeend",
      stat(current.name, current.tier === 7 ? prefs.rp + " RP" : 100 - current.progress + " RP to promote") +
        '<i class="meter"><i style="width:' +
        current.progress +
        '%"></i></i>',
    );
    content.insertAdjacentHTML(
      "beforeend",
      "<p>Each division takes 100 RP. Earn placement points in the top 15 and up to 36 RP for KOs. Each higher tier costs another 3 RP per game. Early exits cost points. Higher ranks bring faster reactions and more evasive bots.</p>",
    );
    tiers.forEach((tier, i) =>
      content.insertAdjacentHTML(
        "beforeend",
        stat(
          insignia(i) +
            '<span style="color:' +
            tierColors[i] +
            '">' +
            tier +
            (r.tier === i ? " · You" : "") +
            "</span>",
          i * 300 + " RP",
        ),
      ),
    );
  } else {
    content.insertAdjacentHTML(
      "beforeend",
      prefs.history.length
        ? prefs.history
            .map((m) =>
              stat(
                "#" + m.place + " · " + (m.ranked ? "Ranked" : "Casual") + " · " + m.kos + " KOs",
                m.ranked ? (m.change >= 0 ? "+" : "") + m.change + " RP" : "+" + m.xp + " XP",
              ),
            )
            .join("")
        : "<p>Finish a match to see it here.</p>",
    );
  }
}
function modes() {
  panel("Battle Royale", "<p>50 pirates. One winner. Solo modes pit you against 49 bots.</p>");
  item(
    "Casual",
    "Practice against the starter crew. Earn XP and gold.",
    svg("skull"),
    () => {
      set("mode", "casual");
      sheet.close();
    },
    prefs.mode === "casual",
  );
  item(
    "Ranked",
    rank(prefs.rp).name +
      " · " +
      prefs.rp +
      " RP. Bots lead their attacks, dodge charges and rush you during cooldowns.",
    svg("trophy"),
    () => {
      set("mode", "ranked");
      sheet.close();
    },
    prefs.mode === "ranked",
  );
  item(
    "Online play", "Invite a friend. Two pirates, 48 bots, no career rewards.", svg("hit"),
    () => {sheet.close();window.dispatchEvent(new Event("jb-room"));}, false,
  );
  item(
    "Split screen",
    "Two players and 48 bots. Shared keyboard. No career rewards.",
    svg("hit"),
    () => {
      set("mode", "split");
      sheet.close();
    },
    prefs.mode === "split",
  );
  content.insertAdjacentHTML(
    "beforeend",
    "<p>P1 moves with WASD, attacks with Space and dashes with left Shift. P2 uses the arrows, Enter and right Shift. Last pirate standing wins.</p>",
  );
  button("View rank ladder", () => career("Ranks"));
}
function parkPicker() {
  panel("Pick an island");
  parks.forEach((p, i) =>
    item(
      p.name,
      ["Sandy beaches · Scattered loot", "Twilight · Cargo lanes", "Tropical reef · Close combat"][i],
      '<i class="swatch" style="background:linear-gradient(140deg,' + p.sky + "," + p.trim + ')"></i>',
      () => {
        set("park", i);
        sheet.close();
      },
      prefs.park === i,
    ),
  );
}
export function help(back) {
  panel(
    "How to play",
    `
    <h3>Last pirate standing</h3>
    <p>Move with WASD, the arrow keys or the thumb pad. Stay inside the white ring. The red storm drains health.</p>
    <h3>Swing your weapon</h3>
    <p>Press Space, click or tap the sword to hit nearby rivals. Hold and release for a stronger, wider sweep. Dodge incoming attacks with Shift, right click or the double arrow.</p>
    <h3>Split screen</h3>
    <p>P1 uses WASD, Space and left Shift. P2 uses the arrows, Enter and right Shift. Outlast each other and 48 bots on one keyboard. The surviving player keeps fighting for first place.</p>
    <h3>Plunder the island</h3>
    <p>Gold dots on the map mark chests. Open one with two swings or one charged hit. You get three gold immediately. Race the other pirates to grab the rest.</p>
    <p>Collect coins and defeat rivals to grow bigger, gain health and reach farther. Red crosses heal. Blue orbs shield you for seven seconds.</p>
    <p>Finish rounds to keep your gold and earn career XP. All weapons have the same stats. Esc pauses the match.</p>`,
    back,
  );
}
export function settings(back) {
  panel("Settings", "", back);
  function option(name, k) {
    const label = document.createElement("label"),
      el = document.createElement(k === "quality" ? "select" : "input");
    label.textContent = name;
    label.append(el);
    content.append(label);
    el.id = "set-" + k;
    if (k === "quality") {
      for (const q of ["Low", "High", "Ultra"]) el.add(new Option(q, q));
      el.value = prefs[k];
      el.onchange = () => set(k, el.value);
    } else if (k === "volume") {
      el.type = "range";
      el.min = 0;
      el.max = 100;
      el.value = prefs.volume * 100;
      el.oninput = () => player.volume(el.value / 100);
    } else {
      el.type = "checkbox";
      el.checked = prefs[k];
      if (k === "motion" && theme.reduced) {
        el.disabled = true;
        el.checked = false;
      }
      el.onchange = () => {
        if (k === "music") player.setMusic(el.checked);
        else set(k, el.checked);
      };
    }
  }
  option("Graphics", "quality");
  option("Motion effects", "motion");
  option("Sound effects", "sound");
  option("Killcam", "killcam");
  option("Music", "music");
  option("Music volume", "volume");
  button("Radio & credits", () => player.open(() => settings(back)));
  content.insertAdjacentHTML(
    "beforeend",
    "<p>Low reduces resolution and hides the ships and shadows. Ultra increases resolution. Your progress saves in this browser.</p>",
  );
  button("Done", () => $("close").click(), true);
}
export function initMenu(start) {
  sync();
  player = radio({
    prefs,
    save,
    panel,
    trigger: $("song"),
    song: $("song"),
    toggle: $("audio"),
    skip: $("skipSong"),
  });
  document.fonts.load("64px Marker");
  $("playTab").onclick = () => $("play").focus();
  $("play").onclick = () => {
    tone(375);
    player.play();
    start();
  };
  $("how").onclick = () => help();
  $("settings").onclick = () => settings();
  $("mode").onclick = modes;
  $("park").onclick = parkPicker;
  $("locker").onclick = $("wallet").onclick = () => locker();
  $("career").onclick = $("rank").onclick = () => career();
  if (!document.fullscreenEnabled) $("full").hidden = true;
  $("full").onclick = async () => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await document.documentElement.requestFullscreen();
    } catch {
      $("full").hidden = true;
    }
  };
}
