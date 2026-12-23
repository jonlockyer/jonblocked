import { podium } from "./finale.mjs";
import * as T from "../jb-pool/vendor/three.mjs?v=crew50";
import { pirate, solid, parts, group, plane, mesh, paint, V } from "./models.mjs?v=crew50";
import { parks, trails } from "./career.mjs?v=crew50";
import { environment } from "./park.mjs?v=crew50";
import { PI, TAU, scaleFor, reachFor } from "./match.mjs?v=crew50";

function clear(root) {
  const seen = new Set();
  root.traverse((obj) => {
    if (obj.isInstancedMesh) obj.dispose();
    for (const r of [obj.geometry, obj.material, obj.material?.map]) {
      if (r && !seen.has(r)) {
        r.dispose();
        seen.add(r);
      }
    }
  });
  root.clear();
}
function lights(scene, theme) {
  scene.add(new T.HemisphereLight(0xfff9f5, 0xc69dc2, 1.74));
  const sunlight = new T.DirectionalLight(theme.light, 1.87);
  sunlight.position.set(-9, 12, -7);
  scene.add(sunlight);
  const fill = new T.DirectionalLight(0xffffff, 0.94);
  fill.position.set(6, 8, 6);
  scene.add(fill);
}
const ringGeo = new T.RingGeometry(0.958, 1, 54);
function ring(parent, color, size, y, opacity = 1) {
  const r = mesh(
    parent,
    ringGeo,
    solid(color, { side: T.DoubleSide, transparent: true, opacity, depthWrite: false }),
    0,
    y,
    0,
  );
  r.scale.setScalar(size);
  r.rotation.x = -PI / 2;
  return r;
}
function pickup(parent, type) {
  const p = new T.Group();
  const shape = parts(p, (box, ball, bar) => {
    if (type === "bolt") {
      bar("#e27418", 0, 0, 0, 0.37, 0.15, 0.37, PI / 2);
      bar("#ffcf22", 0, 0, 0, 0.33, 0.18, 0.33, PI / 2);
      for (const side of [-1, 1]) box("#fff799", 0, 0, side * 0.101, 0.094, 0.441, 0.025, 0, 0, -0.33);
    } else if (type === "heal") {
      box("#fff8dc", 0, 0, 0, 0.79, 0.79, 0.5);
      for (const s of [-1, 1])
        for (const rot of [0, PI / 2]) box("#f93237", 0, 0, s * 0.265, 0.22, 0.6, 0.05, 0, 0, rot);
    } else {
      ball("#1b8bfa", 0, 0, 0, 0.43, 0.51, 0.43);
      bar("#9ef6fe", 0, 0, 0, 0.51, 0.081, 0.51, 0, 0, 0.4);
    }
  });
  // One draw call per item type. Capacity covers every spawn, chest and KO drop.
  const batch = new T.InstancedMesh(shape.geometry, shape.material, 1200);
  batch.frustumCulled = false;
  parent.add(batch);
  return batch;
}
function model(scene, p) {
  const unit = group(scene),
    actor = pirate(unit, p.skater, p.deck);
  const charge = ring(unit, "#ffe348", 1, 0.11, 0.85),
    wave = ring(unit, "#ffffff", 1, 0.22);
  const mark = ring(unit, p.id ? "#fd5963" : "#edff20", 1.18, 0.076, p.id ? 0.78 : 1);
  const shield = mesh(
    unit,
    new T.SphereGeometry(1.63, 14, 9),
    solid("#41eaff", { transparent: true, opacity: 0.25, depthWrite: false }),
    0,
    1.32,
    0,
  );
  const slash = mesh(
    unit,
    new T.RingGeometry(0.77, 0.98, 46, 1, 0, PI * 1.54),
    solid("#fff65b", { side: T.DoubleSide, transparent: true, depthWrite: false }),
  );
  slash.rotation.x = -PI / 2;
  slash.position.y = 1;
  return { unit, actor, charge, wave, mark, shield, slash };
}
function size(renderer, canvas, q, factor) {
  const w = canvas.clientWidth,
    h = canvas.clientHeight;
  const d = Math.min(
    Math.sqrt(2900000 / (w * h)),
    q === "Low"
      ? 0.73
      : q === "High"
        ? Math.min(1.28, devicePixelRatio)
        : Math.min(2, Math.max(1.5, devicePixelRatio)),
  );
  // Keep small phone viewports legible even when the GPU is under load.
  renderer.setPixelRatio(Math.min(d, Math.max(d * factor, 288 / Math.min(w, h))));
  renderer.setSize(w, h, false);
}
export function createView(canvas, overlay) {
  const gl = canvas.getContext("webgl2", { alpha: false, antialias: true });
  if (!gl) return null;
  const renderer = new T.WebGLRenderer({ canvas, context: gl, antialias: true });
  const ctx = overlay.getContext("2d");
  let accent;
  function palette() {
    accent = getComputedStyle(document.documentElement).getPropertyValue("--accent").trim();
    if (units[0]) {
      units[0].mark.material.color.set(accent);
      units[0].charge.material.color.set(accent);
    }
  }
  window.addEventListener("storage", palette);
  const camera = new T.PerspectiveCamera(49, 1, 0.2, 155),
    world = new T.Scene();
  const pos = new V(),
    look = new V(),
    effects = [],
    trailsByPlayer = [[], []],
    stamp = new T.Group();
  let resolution = 1,
    slow = 0,
    fast = 0,
    lastQuality;
  let units = [],
    ground,
    quality,
    w,
    h,
    park,
    shake = 0,
    m,
    templates;
  function reset() {
    clear(world);
    world.background?.dispose?.();
    world.background = null;
    slow = fast = 0;
    effects.length = trailsByPlayer[0].length = trailsByPlayer[1].length = 0;
    shake = 0;
    w = 0;
    units = [];
    ground = m = templates = null;
  }
  function load(match) {
    reset();
    m = match;
    park = parks[m.park];
    lights(world, park);
    ground = environment(world, m);
    const shade = paint(128, 128, (c, w) => {
      const g = c.createRadialGradient(64, 64, 5, 64, 64, 64);
      g.addColorStop(0, "#1109219f");
      g.addColorStop(0.7, "#20163663");
      g.addColorStop(1, "#16102100");
      c.fillStyle = g;
      c.fillRect(0, 0, w, w);
    });
    units = m.players.map((p) => {
      const u = model(world, p);
      if (p.id && p.human) u.mark.material.color.set("#56eaff");
      u.shadow = plane(world, shade, 2.35, 3.6, 0, 0.047, 0);
      u.shadow.rotation.x = -PI / 2;
      return u;
    });
    palette();
    templates = ["bolt", "heal", "guard"].map((type) => pickup(world, type));
  }
  // Lower pixel cost in sustained slow frames, without ever changing the simulation.
  function resize(q, dt = 0) {
    if (!canvas.clientWidth || !canvas.clientHeight) return;
    if (lastQuality !== q) {
      resolution = 1;
      lastQuality = q;
      slow = fast = 0;
    }
    if (dt > 0) {
      slow = dt > 0.032 ? slow + 1 : Math.max(0, slow - 1);
      fast = dt < 0.02 ? fast + 1 : 0;
      if (slow >= 16 && resolution > 0.61) {
        resolution = Math.max(0.6, resolution - 0.15);
        slow = 0;
        w = 0;
      } else if (fast >= 240 && resolution < 1) {
        resolution = Math.min(1, resolution + 0.1);
        fast = 0;
        w = 0;
      }
    }
    if (canvas.clientWidth === w && canvas.clientHeight === h && quality === q) return;
    w = canvas.clientWidth;
    h = canvas.clientHeight;
    quality = q;
    size(renderer, canvas, q, resolution);
    const d = Math.min(1.5, devicePixelRatio);
    overlay.width = Math.round(w * d);
    overlay.height = Math.round(h * d);
    ctx.setTransform(d, 0, 0, d, 0, 0);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }
  function project(x, y, z, w, h) {
    pos.set(x, y, z).project(camera);
    return [((1 + pos.x) * w) / 2, ((1 - pos.y) * h) / 2, pos.z < 1 && pos.z > 0];
  }
  function label(text, x, y, color, font) {
    ctx.font = font;
    ctx.fillStyle = color;
    ctx.strokeStyle = "#1b1422";
    ctx.lineWidth = 3.5;
    ctx.strokeText(text, x, y);
    ctx.fillText(text, x, y);
  }
  function effect(e, motion) {
    const text =
      e.type === "hit"
        ? "−" + e.amount
        : e.type === "level"
          ? "LV " + e.amount
          : e.type === "ko"
            ? "KO!"
            : e.type === "heal"
              ? "+ HP"
              : e.type === "treasure"
                ? "CHEST +3"
                : e.type === "guard"
                  ? "SHIELD"
                  : e.type === "bolt"
                    ? "+" + e.amount
                    : "";
    if (!e.id && e.type === "hit" && motion) shake = 0.165;
    if (e.id && !m.split && !units[e.id].unit.visible) return;
    if (!motion || (e.id && e.type !== "hit" && e.type !== "out") || e.type === "level") return;
    if (e.type === "bolt") {
      const previous = effects.find((f) => f.type === "bolt");
      if (previous) {
        previous.amount += e.amount;
        previous.text = "+" + previous.amount;
        previous.x = e.x;
        previous.z = e.z;
        previous.life = 0.66;
        return;
      }
    }
    if (text || e.type === "out") effects.push({ ...e, text, life: 0.72 });
  }
  function render(dt, prefs, motion, opening = 0, replay = null) {
    resize(prefs.quality, dt);
    const split = m.split && m.remoteSeat==null && !replay;
    const stacked = split && w < h;
    const width = split && !stacked ? w / 2 : w,
      height = stacked ? h / 2 : h;
    ctx.clearRect(0, 0, w, h);
    renderer.setScissorTest(split);
    shake = Math.max(0, shake - dt);
    ground(motion ? m.elapsed : 0, m.ring, quality);
    for (let i = 0; i < (split ? 2 : 1); i++) {
      const left = stacked ? 0 : i * width,
        top = stacked ? i * height : 0;
      renderer.setViewport(left, h - height - top, width, height);
      renderer.setScissor(left, h - height - top, width, height);
      ctx.save();
      ctx.translate(left, top);
      ctx.beginPath();
      ctx.rect(0, 0, width, height);
      ctx.clip();
      const player = m.players[m.remoteSeat??(i ? 15 : 0)];
      const focus = replay ? m.players[replay.killer] : m.split && !player.alive ? m.players[player.id ? 0 : 15] : player;
      if (!player.alive) trailsByPlayer[i].length = 0;
      drawView(focus, width, height, trailsByPlayer[i], prefs, motion, opening, replay);
      ctx.restore();
    }
    renderer.setScissorTest(false);
    renderer.setViewport(0, 0, w, h);
    for (let i = effects.length - 1; i >= 0; i--) if ((effects[i].life -= dt) <= 0) effects.splice(i, 1);
  }
  function drawView(hero, w, h, streaks, prefs, motion, opening, replay) {
    camera.aspect = w / h;
    const t = m.elapsed,
      vertical = w / h < 0.95;
    const zoom = vertical ? Math.min(1.55, 0.93 / (w / h)) : 1;
    const pull = 1 + hero.move * 0.03 + (scaleFor(hero) - 1) * 0.34;

    const intro = motion ? Math.max(0, (opening - 1.25) / 1.4) ** 2 : 0;
    camera.fov = (vertical ? 54 : 53) + intro * 7;
    camera.position.set(
      hero.x + shake * Math.sin(t * 122) - 5 * intro,
      (vertical ? 14.2 : 15.35) * zoom * pull * (1 - 0.76 * intro),
      hero.z + (vertical ? 10.35 : 10.1) * zoom * pull * (1 - 0.45 * intro),
    );
    look.set(hero.x, 1.1 + hero.y * 0.26 + 1.2 * intro, hero.z - (vertical ? 0.7 : 1.22) * (1 - intro));
    if (replay) {
      const victim = m.players[replay.focus];
      const dx = victim.x - hero.x,
        dz = victim.z - hero.z;
      const distance = Math.hypot(dx, dz);
      const turn = distance < 0.01 ? 0 : Math.atan2(dx, dz) + 0.35;
      const offset = (vertical ? 10 : 8) + Math.min(9, distance * 0.3) - 2 * replay.pct;
      camera.position.set(hero.x - Math.sin(turn) * offset, 7 + distance * 0.27, hero.z - Math.cos(turn) * offset);
      look.set(hero.x + dx * 0.54, 1.25, hero.z + dz * 0.54);
      camera.fov = 55;
    }
    camera.updateProjectionMatrix();
    camera.lookAt(look);
    camera.updateMatrixWorld();

    // Cull before pose calculations and matrix uploads. Keep a margin for sweeping blades.
    const visible = (b, pad) => {
      pos.set(b.x, 1, b.z).project(camera);
      return pos.z < 1 && pos.z > 0 && Math.abs(pos.x) < 1 + pad && Math.abs(pos.y) < 1 + pad;
    };
    for (const batch of templates) batch.count = 0;
    for (const b of m.items) {
      if (!visible(b, 0.16)) continue;
      const batch = templates[b.type === "bolt" ? 0 : b.type === "heal" ? 1 : 2];
      stamp.position.set(b.x, motion ? 0.74 + Math.sin(b.phase + t * 3) * 0.11 : 0.76, b.z);
      stamp.rotation.set(-0.57, motion ? t * 1.9 + b.phase : 0.36, 0);
      stamp.updateMatrix();
      batch.setMatrixAt(batch.count++, stamp.matrix);
    }
    for (const batch of templates) {
      batch.visible = !!batch.count;
      if (batch.visible) {
        batch.instanceMatrix.clearUpdateRanges();
        batch.instanceMatrix.addUpdateRange(0, batch.count * 16);
        batch.instanceMatrix.needsUpdate = true;
      }
    }
    for (const p of m.players) {
      const { unit, actor, charge, wave, shield, slash, shadow } = units[p.id];
      const fade = p.alive ? 1 : Math.max(0, 1 - (t - p.drop) * 3.2);
      if (!fade || (p !== hero && !visible(p, p.attack || p.hold ? 1.15 : 0.47))) {
        unit.visible = shadow.visible = false;
        continue;
      }
      unit.visible = true;
      shadow.visible = !!fade && quality !== "Low";

      unit.position.set(p.x, p.y, p.z);
      unit.scale.setScalar(fade);
      shadow.position.set(p.x + 0.26, p.y + 0.048, p.z + 0.47);
      shadow.scale.setScalar(scaleFor(p));
      shield.position.y = 1.37 * scaleFor(p);
      shield.scale.setScalar(1.08 * scaleFor(p));
      shadow.rotation.z = 0.63;
      actor.root.rotation.y = p.angle;
      actor.root.scale.setScalar(scaleFor(p) * (1 - p.hit * 0.32));
      actor.pose(t + p.phase, p.move, p.hold, p.attack, p.dash);
      charge.visible = p.hold > 0;
      charge.scale.setScalar(reachFor(p, p.hold / 0.78));
      wave.visible = slash.visible = p.attack > 0;
      if (p.attack) {
        const pct = p.attack / 0.33;
        const r = p.reach * (1 - pct * pct * 0.68);
        slash.rotation.z = p.angle - TAU * pct;
        slash.scale.setScalar(r);
        slash.material.opacity = pct * 0.94;
        wave.scale.setScalar(r);
        wave.material.opacity = pct;
        slash.material.color.set(p.id ? "#ff5c51" : p.kind === "heavy" ? "#54fcff" : accent);
      }
      shield.visible = p.shield > 0;
      if (!replay && p === hero && p.human && motion && p.move > 0.7)
        streaks.push({ x: p.x, y: p.y + 0.13, z: p.z, t });
    }
    renderer.render(world, camera);

    ctx.textAlign = "center";
    ctx.lineJoin = "round";
    while (streaks.length && streaks[0].t < t - 0.27) streaks.shift();
    if (motion && streaks.length > 1) {
      ctx.beginPath();
      for (const s of streaks) {
        const [x, y] = project(s.x, s.y, s.z, w, h);
        ctx.lineTo(x, y);
      }
      const [, start, end] = trails[prefs.trail];
      if (end) {
        const first = streaks[0],
          last = streaks.at(-1);
        const gradient = ctx.createLinearGradient(
          ...project(first.x, first.y, first.z, w, h).slice(0, 2),
          ...project(last.x, last.y, last.z, w, h).slice(0, 2),
        );
        gradient.addColorStop(0, start);
        gradient.addColorStop(1, end);
        ctx.strokeStyle = gradient;
      } else ctx.strokeStyle = start;
      ctx.lineWidth = hero.dash ? 9 : 3;
      ctx.globalAlpha = 0.7;
      ctx.stroke();
      ctx.globalAlpha = 1;
    }
    for (const p of m.players) {
      if (!p.alive || !units[p.id].unit.visible || (replay && p.id !== replay.focus && p.id !== replay.killer))
        continue;
      const [x, y, seen] = project(p.x, 3.74 * scaleFor(p) + p.y, p.z, w, h);
      if (!seen || x < -40 || x > w + 40 || y < 0 || y > h + 28) continue;
      const color = p.human ? (p.id ? "#56eaff" : accent) : "#ff5c4e";
      label(
        p.name.toUpperCase(),
        x,
        y - 5,
        p.id ? "#ffffff" : color,
        "italic 900 " + (vertical ? 12 : 14) + "px Barlow",
      );
      ctx.fillStyle = "#171220";
      ctx.fillRect(x - 23, y, 46, 6);
      ctx.fillStyle = color;
      ctx.fillRect(x - 22, y + 1, (44 * p.hp) / p.max, 4);
      if (p.hold) {
        ctx.fillStyle = "#fff5bc";
        ctx.fillRect(x - 22, y + 7, (44 * p.hold) / 0.78, 3);
      }
    }
    for (let i = effects.length - 1; i >= 0; i--) {
      const e = effects[i];

      const [x, y] = project(e.x, e.y + 1.94, e.z, w, h),
        pct = 1 - e.life / 0.72;
      ctx.globalAlpha = Math.min(1, e.life * 4);
      const color = e.type === "hit" ? "#ff7159" : e.type === "guard" ? "#5af6ff" : "#faff4b";
      if (e.text)
        label(e.text, x + (e.id ? 25 : -25), y - 22 - 50 * pct, color, (vertical ? 18 : 22) + "px Anton");
      ctx.fillStyle = color;
      for (let k = 0; k < 9; k++) {
        const a = (TAU * k) / 9;
        ctx.fillRect(
          x + Math.cos(a) * 53 * pct,
          y + Math.sin(a) * 25 * pct + 18 * pct * pct,
          5 * (1 - pct),
          5 * (1 - pct),
        );
      }
      ctx.globalAlpha = 1;
    }
  }
  function finale(won) {
    const stage = podium(world, units[m.focus || 0].actor, won, accent);
    return (t, prefs, motion) => {
      resize(prefs.quality);
      renderer.render(world, stage(t, w / h, motion));
    };
  }
  function clearEffects() {
    shake = 0;
    effects.length = trailsByPlayer[0].length = trailsByPlayer[1].length = 0;
  }
  return { render, load, effect, reset, finale, clearEffects };
}

// The locker and arena use the same rig and materials.
export function showroom(canvas) {
  const context = canvas.getContext("webgl2", { antialias: true, alpha: true });
  if (!context) return null;
  const renderer = new T.WebGLRenderer({ canvas, context, alpha: true, antialias: true });
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(36, 1, 0.1, 30);
  const stage = group(scene);
  lights(scene, parks[0]);
  camera.position.set(0, 2.4, 6.45);
  camera.lookAt(0, 1.65, 0);
  let model,
    angle = -0.43,
    drag = null,
    tick = 0,
    showMotion,
    id;
  canvas.onpointerdown = (e) => {
    canvas.setPointerCapture(e.pointerId);
    drag = { x: e.clientX, angle };
  };
  canvas.onpointermove = (e) => {
    if (drag) angle = drag.angle + (e.clientX - drag.x) * 0.02;
  };
  canvas.onlostpointercapture = () => (drag = null);
  function draw(now) {
    if (!canvas.clientWidth) return;
    id = requestAnimationFrame(draw);
    if (now - tick < 34) return;
    const dt = Math.min(0.1, (now - tick) / 1000);
    tick = now;
    const w = canvas.clientWidth,
      h = canvas.clientHeight;
    if (canvas.width !== w * 2 || canvas.height !== h * 2) {
      renderer.setSize(w * 2, h * 2, false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
    }
    if (showMotion && !drag) angle += dt * 0.6;
    model.pose(showMotion ? now / 1000 : 0, 0, 0, 0, 0, true);
    model.root.rotation.y = angle;
    renderer.render(scene, camera);
  }
  return (prefs, motion) => {
    cancelAnimationFrame(id);
    clear(stage);
    model = pirate(stage, prefs.skater, prefs.deck);
    mesh(stage, new T.CylinderGeometry(1.48, 1.55, 0.12, 48), solid("#18141d"), 0, -0.06, 0);
    ring(stage, trails[prefs.trail][1], 1.49, 0.01);
    if (trails[prefs.trail][2]) ring(stage, trails[prefs.trail][2], 1.41, 0.02);
    showMotion = motion;
    angle = -0.55;
    tick = 0;
    draw(performance.now());
  };
}
