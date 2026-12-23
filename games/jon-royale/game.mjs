import { channel } from "./online.mjs";
import { room } from "../rooms/room.mjs";
import { recorder, killcam } from "./replay.mjs";
import { celebration } from "./finale.mjs";
import { $ } from "../arcade-studio.mjs";
import { TAU, makeMatch, step, radius } from "./match.mjs?v=crew50";
import { level, rank, settle, parks } from "./career.mjs?v=crew50";
import { save, prefs, initMenu, motion, tone, panel, button, settings, help } from "./menu.mjs?v=rooms1";
import { createView } from "./view.mjs?v=rooms1";

const canvas = $("world"),
  sheet = $("sheet"),
  radar = $("radar").getContext("2d");
const held = new Set(),
  joy = { x: 0, z: 0 };
const second = { x: 0, z: 0, hold: false, release: false, dash: false };
const input = { second, x: 0, z: 0, hold: false, release: false, dash: false };
let view,
  clip,
  match,
  last = 0,
  carry = 0,
  countdown = 0,
  announcement = "",
  until = 0,
  drawn = "",
  stickId;
function reset() {
  held.clear();
  second.hold = second.release = second.dash = false;
  input.hold = input.release = input.dash = false;
  joy.x = joy.z = 0;
  stickId = null;
  $("stick").firstElementChild.style.transform = "";
}
const stream = channel();
const net = room("jon-royale", {
  options: () => prefs.park,
  start(seed, park) {
    start({ seed, park });
  },
  receive(data) {
    if (!match || match.place) return;
    if (net.host) stream.applyInput(second, data);
    else stream.apply(match, data);
  },
});
function home() {
  if (net.connected) return net.leave();
  reset();
  match = clip = null;
  view?.reset();
  sheet.close();
  $("match").hidden = true;
  $("lobby").hidden = false;
  $("play").focus({ preventScroll: true });
}
function start(config) {
  reset();
  sheet.close();
  $("match").hidden = false;
  $("lobby").hidden = true;
  view ??= createView(canvas, $("effects"));
  if (!view) {
    panel(
      "3D unavailable",
      "<p>Jon Royale needs WebGL 2. Try a browser or device with hardware acceleration enabled.</p>",
      home,
    );
    button("Return to lobby", home, true);
    return;
  }
  if (net.connected) {
    const park = Number.isInteger(config.park) && parks[config.park] ? config.park : 0;
    match = makeMatch({ ...prefs, mode: "split", park, skater: 0, deck: 0 }, config.seed);
    match.remoteSeat = net.host ? 0 : 15;
    $("pause").hidden = true;
  } else match = makeMatch(prefs);
  clip = recorder(match);
  $("match").classList.toggle("split", match.split && !net.connected);
  announcement = "";
  until = 0;
  carry = 0;
  drawn = "";
  $("feed").replaceChildren();
  countdown = 2.65;
  lastRadar = -1;
  view.load(match);
  view.render(0, prefs, motion(), countdown);
  hud();
  last = performance.now();
  canvas.focus({ preventScroll: true });
}
function finish() {
  if (match.split) {
    reset();
    const [first, second] = [match.players[0], match.players[15]];
    const best = match.players[match.focus];
    endStage(() => {
      panel(
        match.place === 1 ? best.name + " wins!" : "Crew eliminated",
        [first, second]
          .map((p) => '<div class="stat">' + p.name + " · #" + p.place + "<b>" + p.kos + " KOs</b></div>")
          .join("") + "<p>Friend matches don’t affect your career.</p>",
        home,
      );
      if (!net.connected) button("Play again", start, true);
      button("Return to lobby", home);
    });
    return;
  }
  const before = rank(prefs.rp),
    result = settle(prefs, match);
  if (!result) return;
  const { place, xp, kos, unlocked, cash, change, ranked, previous } = result;
  reset();
  save();
  const after = rank(prefs.rp),
    lv = level(prefs.xp);
  const summary = (n, v) => '<div class="stat">' + n + "<b>" + v + "</b></div>";
  const heading = match.forfeit ? "Match forfeited" : place === 1 ? "Island champion" : "Placed #" + place;
  let html = match.forfeit
    ? "<p>Ranked exit. No XP or gold earned.</p>"
    : place === 1
      ? "<p>You outlasted all 49 rivals.</p>"
      : "<p>" + match.cause + " took you out.</p>";
  html += summary(kos + " KOs · " + match.players[0].tricks + " chests", Math.floor(match.elapsed) + "s");
  if (ranked) html += summary(after.name + " · " + prefs.rp + " RP", (change >= 0 ? "+" : "") + change + " RP");
  html += summary("Career level " + lv, "+" + xp + " XP") + summary("Gold earned", "+" + cash);
  if (after.name !== before.name && change > 0) html += "<h3>Promoted to " + after.name + "!</h3>";
  if (lv > previous) html += "<h3>Level up! +40 gold per level</h3>";
  for (const [name, , , bonus] of unlocked) html += "<p>★ " + name + " · +" + bonus + " gold</p>";
  function results() {
    panel(heading, html, home);
    button("Play again", start, true);
    button("Return to lobby", home);
  }
  if (match.forfeit) return results();
  endStage(results);
}
function endStage(results) {
  const focus = match.focus || 0;
  const killer = match.players[focus].killer;
  if (match.place !== 1 && motion() && prefs.killcam && clip.length > 3) {
    view.clearEffects();
    killcam(
      $("match"),
      clip,
      match.cause,
      (pct, followThrough) => {
        if (followThrough) {
          match.elapsed += followThrough;
          if (killer != null)
            match.players[killer].attack = Math.max(0, match.players[killer].attack - followThrough);
        }
        view.render(0, prefs, true, 0, { killer: killer ?? focus, focus, pct });
      },
      () => podium(results),
    );
  } else podium(results);
}
function podium(results) {
  const stage = view.finale(match.place === 1);
  const began = performance.now();
  let raf,
    prev = -Infinity;
  function draw(now) {
    const t = (now - began) / 1000;
    if (now - prev >= 1000 / 45) {
      stage(t, prefs, motion());
      prev = now;
    }
    if (motion() && t < 7) raf = requestAnimationFrame(draw);
  }
  function resize() {
    stage((performance.now() - began) / 1000, prefs, motion());
  }
  window.addEventListener("resize", resize);
  draw(began);
  celebration(
    $("match"),
    match,
    () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", resize);
      results();
    },
    tone,
    motion(),
  );
}
function pause() {
  if (net.connected) {
    reset();
    return;
  }
  if (!match || match.place) return;
  reset();
  panel("Paused");
  button("Resume", () => sheet.close(), true);
  button("Settings", () => settings(pause));
  button("How to play", () => help(pause));
  button("Leave match", () => {
    panel(
      "Leave match?",
      match.ranked
        ? "<p>Leaving costs up to 20 RP. This round earns no XP or gold.</p>"
        : "<p>You’ll leave this round without rewards.</p>",
      pause,
    );
    button("Stay", pause, true);
    button("Leave", () => {
      if (match.ranked) {
        match.place = Math.max(2, match.alive);
        match.forfeit = true;
        match.cause = "Forfeit";
        finish();
      } else home();
    });
  });
}
$("pause").onclick = pause;
sheet.addEventListener("close", () => {
  last = performance.now();
});
const playable = () => match && !match.place && !sheet.open;
const allowedKeys = [
  "KeyW",
  "KeyA",
  "KeyS",
  "KeyD",
  "ArrowLeft",
  "ArrowRight",
  "ArrowUp",
  "ArrowDown",
  "Space",
  "ShiftLeft",
  "ShiftRight",
];
window.addEventListener("keydown", (e) => {
  if (!playable()) return;
  if (e.code === "Escape" || e.code === "KeyP") {
    e.preventDefault();
    pause();
    return;
  }
  if (
    match.split &&
    !net.connected &&
    (e.code === "Enter" || e.code === "NumpadEnter" || e.code === "ShiftRight")
  ) {
    e.preventDefault();
    if (!e.repeat) {
      if (e.code === "ShiftRight") second.dash = true;
      else second.hold = true;
    }
    return;
  }
  if (!allowedKeys.includes(e.code)) return;
  e.preventDefault();
  if (e.repeat) return;
  held.add(e.code);
  if (e.code === "Space") input.hold = true;
  if (e.code.startsWith("Shift")) input.dash = true;
});
function release() {
  if (input.hold && playable()) input.release = true;
  input.hold = false;
}
window.addEventListener("keyup", (e) => {
  held.delete(e.code);
  if ((e.code === "Enter" || e.code === "NumpadEnter") && second.hold) {
    second.hold = false;
    if (playable()) second.release = true;
  }
  if (e.code === "Space") release();
});
function pointerAction(el, dashOnly = false) {
  el.onpointerdown = (e) => {
    if (!playable() || (e.target !== el && !el.contains(e.target))) return;
    e.preventDefault();
    e.stopPropagation();
    el.setPointerCapture(e.pointerId);
    if (dashOnly || e.button === 2) input.dash = true;
    else input.hold = true;
  };
  el.onpointerup = (e) => {
    if (!dashOnly && e.button !== 2) release();
  };
  el.onpointercancel = () => {
    if (!dashOnly) input.hold = false;
  };
}
pointerAction($("attack"));
pointerAction($("boost"), true);
$("match").oncontextmenu = (e) => e.preventDefault();
$("match").addEventListener("pointerdown", (e) => {
  if (e.pointerType === "touch" || !playable() || e.target.closest("button,#stick")) return;
  if (e.button === 2) input.dash = true;
  else if (e.button === 0) input.hold = true;
});
window.addEventListener("pointerup", (e) => {
  if (e.pointerType !== "touch" && e.button === 0) release();
});
const stick = $("stick");
function steer(e) {
  if (stickId !== e.pointerId) return;
  const rect = stick.getBoundingClientRect(),
    r = rect.width * 0.37;
  const x = e.clientX - rect.left - rect.width / 2,
    z = e.clientY - rect.top - rect.height / 2;
  const f = Math.max(r, Math.hypot(x, z));
  joy.x = x / f;
  joy.z = z / f;
  stick.firstElementChild.style.transform = "translate(" + joy.x * r + "px," + joy.z * r + "px)";
}
stick.onpointerdown = (e) => {
  stickId = e.pointerId;
  stick.setPointerCapture(stickId);
  steer(e);
};
stick.onpointermove = steer;
stick.onlostpointercapture = (e) => {
  if (stickId !== e.pointerId) return;
  joy.x = joy.z = 0;
  stickId = null;
  stick.firstElementChild.style.transform = "";
};
window.addEventListener("blur", () => {
  if (playable()) pause();
});
document.addEventListener("visibilitychange", () => {
  if (document.hidden && playable()) pause();
});
canvas.onwebglcontextlost = (e) => {
  e.preventDefault();
  if (playable()) pause();
};
function announce(text, seconds = 1.2) {
  announcement = text;
  until = match.elapsed + seconds;
}
function feedback() {
  for (const e of match.events) {
    view.effect(e, motion());
    if (e.id !== (match.remoteSeat ?? 0)) continue;
    if (e.type === "ko") {
      announce("KO · " + e.amount);
      tone(873, 0.11, 0.32);
    }
    if (e.type === "level") {
      announce("Power " + e.amount);
      tone(1050, 0.08, 0.28);
    }
    if (e.type === "bolt") tone(1150, 0.035, 0.09, "sine");
    if (e.type === "heal" || e.type === "guard") tone(940, 0.05, 0.17);
    if (e.type === "hit") tone(115, 0.09, 0.1, "square");
    if (["heavy", "slash", "dash"].includes(e.type)) tone(e.type === "slash" ? 260 : 145, 0.085, 0.18, "sawtooth");
    if (e.type === "crack") {
      tone(215, 0.05, 0.19, "square");
      announce("Hit again!", 0.9);
    }
    if (e.type === "treasure") {
      tone(840, 0.087, 0.32);
      announce("Treasure +3");
    }
  }
  match.events.length = 0;
}
let radarAccent;
function themeRadar() {
  radarAccent = getComputedStyle(document.documentElement).getPropertyValue("--accent").trim();
}
themeRadar();
window.addEventListener("storage", themeRadar);
let lastRadar = -1;
function minimap() {
  if (match.elapsed >= lastRadar && match.elapsed - lastRadar < 0.08 && !match.place) return;
  lastRadar = match.elapsed;
  const scale = 112 / radius;
  radar.clearRect(0, 0, 244, 244);
  function dot(x, y, r, color) {
    radar.fillStyle = color;
    radar.beginPath();
    radar.arc(x, y, r, 0, TAU);
    radar.fill();
  }
  dot(122, 122, 120, "#14111ddc");
  dot(122, 122, 114, "#8f233b");
  dot(122, 122, match.ring * scale, "#151621");
  for (const b of match.chests) if (b.hp) dot(122 + scale * b.x, 122 + scale * b.z, 3.6, "#ffb139");
  for (let i = match.players.length - 1; i >= 0; i--) {
    const p = match.players[i];
    if (p.alive)
      dot(
        122 + scale * p.x,
        122 + scale * p.z,
        p.human ? 9 : 3.8,
        p.human ? (p.id ? "#56eaff" : radarAccent) : "#ff6b52",
      );
  }
}
function update(id, value) {
  const el = $(id);
  if (el.textContent !== String(value)) el.textContent = value;
}
function hud() {
  const hero = match.players[match.remoteSeat ?? 0],
    t = match.elapsed;
  if (match.split) {
    for (const id of [0, 15]) {
      const p = match.players[id];
      const status =
        Math.hypot(p.x, p.z) > match.ring
          ? "Storm!"
          : p.hold
            ? "Charge " + Math.round((p.hold / 0.78) * 100) + "%"
            : p.dashCD
              ? p.dashCD.toFixed(1) + "s"
              : "Dash ready";
      update(
        "local" + id,
        p.name +
          " · " +
          (p.alive ? Math.ceil(p.hp) + " HP · " + p.kos + " KO · " + status : "#" + p.place + " · Spectating"),
      );
      $("local" + id).style.setProperty("--life", (p.hp / p.max) * 100 + "%");
    }
  }
  const danger = (!match.split || net.connected) && Math.hypot(hero.x, hero.z) > match.ring;
  $("vignette").classList.toggle("hot", danger);
  update("left", match.alive);
  update("kos", hero.kos);
  update("bolts", hero.bolts);
  update("power", "POWER " + hero.level);
  update("health", Math.ceil(hero.hp) + " / " + hero.max);
  $("hp").style.width = (hero.hp / hero.max) * 100 + "%";
  $("xp").style.width = hero.level >= 6 ? "100%" : (hero.xp / (hero.level * 5)) * 100 + "%";
  update(
    "ability",
    (hero.dashCD ? "DASH " + hero.dashCD.toFixed(1) + "s" : "DASH READY") +
      (hero.shield ? " · SHIELD " + Math.ceil(hero.shield) + "s" : ""),
  );
  $("boost").disabled = hero.dashCD > 0;
  $("attack").style.color = hero.cd ? "#ddd" : "var(--accent)";
  update("storm", t < 10 ? "Ring in " + Math.ceil(10 - t) + "s" : Math.ceil(match.ring) + " m left");
  const alert =
    countdown > 0
      ? String(Math.ceil(countdown))
      : t < 0.72
        ? "GO!"
        : danger
          ? "Get inside!"
          : t < until
            ? announcement
            : "";
  update("alert", alert);
  update(
    "tip",
    match.split && !countdown && (!net.connected || !hero.alive)
      ? net.connected
        ? "Spectating · " + hero.name + " placed #" + hero.place
        : ""
      : hero.hold
        ? "CHARGE " + Math.round((hero.hold / 0.78) * 100) + "%"
        : countdown > 0
          ? match.split
            ? (net.connected ? "Friends" : "Local") + " · 2 players + 48 bots"
            : parks[match.park].name + " · " + (match.ranked ? "Ranked" : "Casual")
          : t < 5
            ? "Collect gold · Slash to open chests"
            : "",
  );
  const feed = match.log
    .filter((e) => e.t + 4 > t)
    .slice(0, 3)
    .map((e) => "<div><span>" + e.who + "</span> KO " + e.out + "</div>")
    .join("");
  if (feed !== drawn) {
    $("feed").innerHTML = drawn = feed;
  }
  minimap();
}
function frame(now) {
  requestAnimationFrame(frame);
  if (net.connected && !net.host && match?.place && !match.finished) {
    match.finished = true;
    hud();
    finish();
    return;
  }
  if (!playable()) return;
  const dt = Math.min(0.125, Math.max(0, (now - last) / 1000));
  last = now;
  if (countdown > 0) {
    const before = Math.ceil(countdown);
    countdown = Math.max(0, countdown - dt);
    if (before !== Math.ceil(countdown)) tone(countdown ? 480 : 850, 0.078, 0.14);
  } else {
    const pressed = (a, b) => Number(held.has(a) || held.has(b));
    input.x = joy.x + pressed("KeyD", "ArrowRight") - pressed("KeyA", "ArrowLeft");
    input.z = joy.z + pressed("KeyS", "ArrowDown") - pressed("KeyW", "ArrowUp");
    if (match.split && !net.connected) {
      input.x = Number(held.has("KeyD")) - Number(held.has("KeyA"));
      input.z = Number(held.has("KeyS")) - Number(held.has("KeyW"));
      second.x = Number(held.has("ArrowRight")) - Number(held.has("ArrowLeft"));
      second.z = Number(held.has("ArrowDown")) - Number(held.has("ArrowUp"));
    }
    if (net.connected && !net.host) {
      stream.controls(net, input);
      if (prefs.killcam && motion()) clip.record();
      feedback();
      hud();
      view.render(dt, prefs, motion(), countdown);
      return;
    }
    carry += dt;
    while (carry >= 1 / 60 && !match.place) {
      step(match, 1 / 60, input);
      if (prefs.killcam && motion()) clip.record();
      input.release = input.dash = second.release = second.dash = false;
      carry -= 1 / 60;
    }
    if (net.connected) stream.publish(net, match);
    feedback();
  }
  hud();
  view.render(dt, prefs, motion(), countdown);
  if (match.place) finish();
}
initMenu(start);
requestAnimationFrame(frame);
