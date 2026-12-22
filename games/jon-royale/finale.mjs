import * as T from "../jb-pool/vendor/three.mjs?v=crew50";
import { mesh, paint, solid } from "./models.mjs?v=crew50";
import { PI, TAU, random } from "./match.mjs?v=crew50";

// Turn the arena into a podium, keeping the player's actual equipped rig and lights.
export function podium(scene, actor, won, accent) {
  for (const child of scene.children) child.visible = !!child.isLight;
  scene.add(actor.root);
  actor.root.scale.setScalar(1);
  const gold = won ? "#ffca4e" : "#ff594f",
    ink = won ? "#11112d" : "#150f23";
  const rng = random(39);
  scene.background = paint(1024, 768, (c, w, h) => {
    const horizon = h * 0.68;
    const sky = c.createLinearGradient(0, 0, 0, horizon);
    sky.addColorStop(0, ink);
    sky.addColorStop(0.62, won ? "#3854aa" : "#702741");
    sky.addColorStop(1, won ? "#ffaf60" : "#fc6444");
    c.fillStyle = sky;
    c.fillRect(0, 0, w, h);
    for (let i = 0; i < 30; i++) {
      const a = (i * TAU) / 30;
      c.beginPath();
      c.moveTo(512, horizon);
      for (const b of [a, a + 0.083]) c.lineTo(512 + Math.cos(b) * 1000, horizon + Math.sin(b) * 1000);
      c.fillStyle = "#ffda771a";
      c.fill();
    }
    for (let i = 0; i < 96; i++) {
      c.fillStyle = i % 4 ? "#ffffff77" : gold;
      c.fillRect(rng() * w, rng() * horizon, 2 + rng() * 3, 3);
    }
    c.fillStyle = ink;
    for (let i = 0; i < 2; i++) {
      c.save();
      c.translate(i ? w : 0, horizon);
      c.scale(i ? -1 : 1, 1);
      for (let j = 0; j < 16; j++) c.fillRect(j * 23, -(16 + rng() * 55) * (1 - j / 16), 26, 76);
      // Distant masts and square sails.
      c.fillRect(190, -161, 6, 122);
      c.fillRect(149, -131, 86, 6);
      c.fillRect(154, -125, 77, 58);
      c.fillRect(196, -160, 40, 15);
      c.restore();
    }
    c.fillRect(0, horizon, w, h);
    for (let i = 0; i < 510; i++) {
      c.fillStyle = i % 3 ? gold + "47" : "#ffe69f73";
      c.fillRect(rng() * w, horizon + rng() * h * 0.24, rng() * 39, 2);
    }
  });
  for (const [r, y, height, color] of [
    [2.16, -0.41, 0.35, ink],
    [2.12, -0.22, 0.06, gold],
    [2.09, -0.1, 0.2, "#352745"],
    [1.98, 0.01, 0.032, accent],
    [1.92, 0.028, 0.012, ink],
  ]) {
    mesh(scene, new T.CylinderGeometry(r, r, height, 48), solid(color), 0, y, 0);
  }
  const camera = new T.PerspectiveCamera(41, 1, 0.1, 55);
  return (t, aspect, animate) => {
    const zoom = animate ? (1 - Math.min(1, t / 0.78)) ** 3 : 0;
    const distance = Math.max(10.8, 6.0 / aspect) + zoom * 5;
    const swing = zoom * (won ? -0.45 : 0.42);
    camera.aspect = aspect;
    camera.position.set(distance * Math.sin(swing), 3.1 + zoom * 4, distance * Math.cos(swing));
    camera.lookAt(0, 1.97, 0);
    camera.updateProjectionMatrix();
    actor.finale(animate ? t : won ? 0.34 : 1.2, won);
    return camera;
  };
}

export function celebration(parent, match, onDone, tone, motion) {
  const win = match.place === 1;
  const focus = match.players[match.focus || 0];
  const colors = win ? ["#ffdd4b", "#fff7c2", "var(--accent)", "#40eec5"] : ["#ff714c", "#feaf79", "#ff4844"];
  const rng = random(4747);
  const el = document.createElement("div");
  el.id = "finale";
  el.className = win ? "victory" : "defeat";
  el.innerHTML =
    '<div class="sparks" aria-hidden="true"></div><div class="banner" role="status"><span></span><h2></h2></div><div class="outcome"><strong></strong><button class="primary">Match results <svg><use href="#next"/></svg></button></div>';
  el.querySelector("span").textContent = win
    ? "★  #1 of " + match.players.length + "  ★"
    : "Placed #" + match.place + " of " + match.players.length;
  el.querySelector("h2").textContent = win ? (match.split ? focus.name + " wins!" : "Victory!") : "Eliminated";
  el.querySelector("strong").textContent =
    (win ? "Last pirate standing" : "Taken out by " + match.cause) + "  ·  " + focus.kos + " KOs";
  if (motion) {
    const sparks = el.firstChild;
    for (let i = 0; i < (win ? 84 : 46); i++) {
      const particle = document.createElement("i");
      particle.style.cssText =
        "left:" +
        rng() * 100 +
        "%;background:" +
        colors[i % colors.length] +
        ";--drift:" +
        (rng() * 28 - 14) +
        "vw;animation-delay:" +
        rng() * 1.8 +
        "s;animation-duration:" +
        (2 + rng() * 2.5) +
        "s";
      sparks.append(particle);
    }
  }
  const button = el.querySelector("button");
  const timers = (win ? [523, 659, 784, 1047, 988, 1047, 1319] : [330, 277, 220, 165]).map((n, i) =>
    setTimeout(() => tone(n, 0.09, 0.32), i * (win ? 135 : 205)),
  );
  function done() {
    timers.forEach(clearTimeout);
    window.removeEventListener("keydown", key);
    el.remove();
    parent.classList.remove("finished");
    onDone();
  }
  function key(e) {
    if (e.code === "Escape") {
      e.preventDefault();
      done();
    }
    if (e.code === "Space" && e.repeat) e.preventDefault();
  }
  window.addEventListener("keydown", key);
  button.onclick = done;
  parent.classList.add("finished");
  parent.append(el);
  button.focus({ preventScroll: true });
}
