import { showroom } from "./view.mjs";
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
} from "./career.mjs";

const theme = appearance(),
  sheet = $("sheet"),
  content = $("content");
const tracks = [...document.querySelectorAll("#tracks a")],
  audio = $("music");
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
function sync() {
  document.documentElement.toggleAttribute("data-still", !motion());
  const lv = level(prefs.xp),
    xp = prefs.xp - threshold(lv),
    total = threshold(lv + 1) - threshold(lv);
  const r = rank(prefs.rp);
  $("rank").innerHTML =
    "<b>" +
    String(lv).padStart(2, "0") +
    "</b><span><strong>" +
    r.name +
    "</strong><small>" +
    xp +
    " / " +
    total +
    ' XP</small><i class="meter"><i style="width:' +
    (xp / total) * 100 +
    '%"></i></i></span>';
  $("rank").title = "Level " + lv + " · " + prefs.rp + " RP";
  $("modeName").textContent = prefs.mode === "casual" ? "Casual" : "Ranked";
  $("mode").querySelector("small").textContent =
    prefs.mode === "casual" ? "Battle Royale" : r.name + " · " + prefs.rp + " RP";
  $("mode")
    .querySelector("use")
    .setAttribute("href", prefs.mode === "casual" ? "#skull" : "#trophy");
  $("park").querySelector("span").textContent = parks[prefs.park].name;
  $("lobby").dataset.park = prefs.park;
  $("wallet").querySelector("span").textContent = prefs.bank;
  $("song").querySelector("strong").textContent = tracks[prefs.track].textContent;
  audio.volume = prefs.volume;
}
export function save() {
  write(key, prefs);
  sync();
}
function audioState() {
  $("audio")
    .querySelector("use")
    .setAttribute("href", audio.paused ? "#plane" : "#stop");
  $("audio").setAttribute("aria-label", audio.paused ? "Play music" : "Pause music");
  $("player").classList.toggle("playing", !audio.paused);
}
function playMusic() {
  if (!prefs.music) return;
  if (audio.dataset.id !== String(prefs.track)) {
    audio.src = tracks[prefs.track].href;
    audio.dataset.id = prefs.track;
  }
  audio.play().catch((e) => {
    if (e.name !== "AbortError") $("song").querySelector("small").textContent = "Tap to retry audio";
    audioState();
  });
}
export function suspendSound() {
  const wasPlaying = !audio.paused;
  audio.pause();
  return wasPlaying;
}
export function resumeSound() {
  if (prefs.music) playMusic();
}
function selectTrack(n) {
  prefs.music = true;
  set("track", n);
  playMusic();
}
function musicPanel(back) {
  panel("Pirate radio", "<p>Melodic In Fusion · <i>Start Somewhere</i> (2004)</p>", back);
  tracks.forEach((track, i) =>
    item(
      track.textContent,
      i === prefs.track && !audio.paused ? "Now playing" : "Play track",
      svg("plane"),
      () => {
        selectTrack(i);
        musicPanel(back);
      },
      i === prefs.track,
    ),
  );
  button(audio.paused ? "Play music" : "Pause music", () => {
    if (audio.paused) {
      set("music", true);
      playMusic();
    } else {
      set("music", false);
      audio.pause();
    }
    musicPanel(back);
  });
  content.insertAdjacentHTML(
    "beforeend",
    '<p>Full tracks from the <a href="https://archive.org/details/StartSomewhereMelodicInFusion" target="_blank" rel="noopener">Internet Archive</a>. Re-encoded as MP3 under <a href="https://creativecommons.org/licenses/by/3.0/" target="_blank" rel="noopener">CC BY 3.0</a>.</p>',
  );
}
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
      '<i class="swatch" style="background:' + color + '">' + (kind === "skater" ? svg("skull") : "") + "</i>";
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
        stat("Rank · " + r.name, prefs.rp + " RP") +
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
      "<p>Each division takes 100 RP. Placement and knockouts earn points. Early exits can cost points. Higher ranks bring faster reactions and more evasive bots.</p>",
    );
    tiers.forEach((tier, i) =>
      content.insertAdjacentHTML(
        "beforeend",
        stat(
          '<span style="color:' + tierColors[i] + '">' + tier + (r.tier === i ? " · You" : "") + "</span>",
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
  panel("Battle Royale", "<p>16 pirates. One winner. All opponents are bots.</p>");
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
    rank(prefs.rp).name + " · " + prefs.rp + " RP. Climb eight ranks against smarter bots.",
    svg("trophy"),
    () => {
      set("mode", "ranked");
      sheet.close();
    },
    prefs.mode === "ranked",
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
      el.oninput = () => set(k, el.value / 100);
    } else {
      el.type = "checkbox";
      el.checked = prefs[k];
      if (k === "motion" && theme.reduced) {
        el.disabled = true;
        el.checked = false;
      }
      el.onchange = () => {
        set(k, el.checked);
        if (k === "music") {
          if (el.checked) playMusic();
          else audio.pause();
        }
      };
    }
  }
  option("Graphics", "quality");
  option("Motion effects", "motion");
  option("Sound effects", "sound");
  option("Music", "music");
  option("Music volume", "volume");
  button("Pirate radio & credits", () => musicPanel(() => settings(back)));
  content.insertAdjacentHTML(
    "beforeend",
    "<p>Low reduces resolution and hides the ships and shadows. Ultra increases resolution. Your progress saves in this browser.</p>",
  );
  button("Done", () => $("close").click(), true);
}
export function initMenu(start) {
  sync();
  document.fonts.load("64px Marker");
  $("playTab").onclick = () => $("play").focus();
  $("play").onclick = () => {
    tone(375);
    playMusic();
    start();
  };
  $("how").onclick = () => help();
  $("settings").onclick = () => settings();
  $("mode").onclick = modes;
  $("park").onclick = parkPicker;
  $("locker").onclick = $("wallet").onclick = () => locker();
  $("career").onclick = $("rank").onclick = () => career();
  $("song").onclick = () => musicPanel();
  $("audio").onclick = () => {
    if (audio.paused) {
      set("music", true);
      playMusic();
    } else {
      set("music", false);
      audio.pause();
    }
  };
  audio.onplay = audio.onpause = audioState;
  $("skipSong").onclick = audio.onended = () => selectTrack((prefs.track + 1) % tracks.length);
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
