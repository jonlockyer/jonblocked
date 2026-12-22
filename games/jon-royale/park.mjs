import * as T from "../jb-pool/vendor/three.mjs?v=crew50";
import { mesh, group, solid, paint, plane, parts } from "./models.mjs?v=crew50";
import { PI, TAU, random, radius } from "./match.mjs?v=crew50";
import { parks } from "./career.mjs?v=crew50";

function shore(theme, random) {
  return paint(1024, 1024, (c, w) => {
    const quay = theme === parks[1],
      atoll = theme === parks[2];
    c.translate(w / 2, w / 2);
    const disc = (r, color) => {
      c.fillStyle = color;
      c.beginPath();
      c.arc(0, 0, r, 0, TAU);
      c.fill();
    };
    disc(506, "#e8ffdf");
    disc(497, theme.trim);
    disc(485, theme.ground);
    if (quay) {
      for (let y = -480; y < 480; y += 24) {
        const edge = 12 * Math.sqrt(1600 - (y / 12) ** 2);
        const x = 398;
        if (edge < x) continue;
        c.fillStyle = y % 48 ? "#975755" : "#8a484b";
        c.fillRect(-x, y, x * 2, 24);
        c.fillStyle = "#b6715b";
        c.fillRect(-x, y + 2, x * 2, 2);
        c.fillStyle = "#60334a";
        c.fillRect(-x, y, x * 2, 2);
        for (let i = -x + random() * 93; i < x; i += 100) {
          c.fillRect(i, y, 2, 24);
          c.fillRect(i + 6, y + 8, 3, 3);
        }
      }
    }
    for (let i = 0; i < 7200; i++) {
      const a = random() * TAU,
        d = Math.sqrt(random()) * 480;
      c.fillStyle = i % 2 ? "#fff9cc39" : "#713c3526";
      c.fillRect(Math.floor(Math.sin(a) * d), Math.floor(Math.cos(a) * d), 2 + Math.floor(random() * 6), 2);
    }
    // A faded compass rose marks the center of the island.
    c.globalAlpha = 0.38;
    c.strokeStyle = theme.ink;
    for (const r of [98, 104, 112]) {
      c.lineWidth = r === 104 ? 4 : 2;
      c.beginPath();
      c.arc(0, 0, r, 0, TAU);
      c.stroke();
    }
    for (let i = 0; i < 16; i++) {
      c.rotate(TAU / 16);
      for (const s of [-1, 1]) {
        c.fillStyle = s < 0 ? theme.ink : "#fff6d5";
        c.beginPath();
        c.moveTo(0, 0);
        c.lineTo(0, i % 4 === 0 ? -133 : i % 2 === 0 ? -91 : -60);
        c.lineTo(10 * s, -36);
        c.fill();
      }
    }
    if (atoll) {
      c.globalAlpha = 0.9;
      for (let i = 0; i < 7; i++) {
        c.rotate(TAU / 7);
        for (let j = 0; j < 22; j++) {
          const x = random() * 142 - 71,
            y = 320 + random() * 108;
          c.fillStyle = j % 2 ? "#87c887" : "#b3d975";
          c.beginPath();
          c.arc(x, y, 9 + random() * 22, 0, TAU);
          c.fill();
        }
      }
    }
  });
}

function chest(parent, b) {
  const root = group(parent, b.x, 0, b.z);
  const gold = "#ffbb28",
    wood = "#ae4d24",
    ink = "#3d2132";
  parts(root, (box) => {
    box(ink, 0, 0.475, 0, 2.14, 0.95, 1.54);
    for (let i = 0; i < 3; i++) box(wood, 0, 0.22 + i * 0.295, 0, 2.18, 0.247, 1.58);
    for (const s of [-1, 1]) box(gold, s * 0.814, 0.56, 0, 0.18, 0.98, 1.63);
    box(gold, 0, 0.97, 0, 2.22, 0.091, 1.6);
    box(gold, 0, 0.865, 0.83, 0.45, 0.413, 0.076);
    box(ink, 0, 0.863, 0.88, 0.122, 0.21, 0.041);
  });
  const lid = parts(
    root,
    (box) => {
      box(wood, 0, 0.21, 0.75, 2.14, 0.34, 1.56);
      box("#c46629", 0, 0.43, 0.75, 2.14, 0.149, 1.26);
      for (const s of [-1, 1]) {
        box(gold, s * 0.814, 0.21, 0.75, 0.185, 0.36, 1.6);
        box(gold, s * 0.814, 0.43, 0.75, 0.185, 0.185, 1.34);
      }
      box(gold, 0, 0.52, 0.75, 0.56, 0.052, 0.56, 0, PI / 4);
    },
    0,
    1,
    -0.75,
  );
  return (t) => {
    root.visible = b.hp > 0;
    lid.rotation.x = b.hp === 1 ? -0.24 : 0;
    lid.position.y = 1 + 0.04 * Math.sin(t * 3 + b.x);
  };
}

export function environment(scene, m) {
  const theme = parks[m.park],
    rng = random(744 + m.park);
  scene.background = new T.Color(theme.sky);
  const water = paint(512, 512, (c, w) => {
    c.fillStyle = theme.ink;
    c.fillRect(0, 0, w, w);
    for (let i = 0; i < 1000; i++) {
      c.fillStyle = i % 3 ? "#59e2d74a" : "#c0ffed83";
      const x = rng() * w,
        y = rng() * w;
      c.fillRect(x, y, rng() * 13 + 2, 1);
      c.fillRect(x + 4, y + 1, rng() * 8, 1);
    }
  });
  water.wrapS = water.wrapT = T.RepeatWrapping;
  water.repeat.set(6, 6);
  const sea = plane(scene, water, 230, 230, 0, -0.44, 0, false);
  sea.rotation.x = -PI / 2;
  const sand = plane(scene, shore(theme, rng), 2 * radius + 8, 2 * radius + 8, 0, 0, 0);
  sand.rotation.x = -PI / 2;
  sand.material.alphaTest = 0.5;
  sand.material.transparent = false;
  sand.material.depthWrite = true;
  const back = group(scene);
  const shade = paint(64, 64, (c, w) => {
    const g = c.createRadialGradient(32, 32, 3, 32, 32, 31);
    g.addColorStop(0, "#250f3395");
    g.addColorStop(1, "#25123300");
    c.fillStyle = g;
    c.fillRect(0, 0, w, w);
  });
  function shadow(x, z, w, d) {
    const s = plane(scene, shade, w, d, x + 0.37, 0.022, z + 0.39);
    s.rotation.x = -PI / 2;
    return s;
  }
  parts(scene, (box, ball, bar) => {
    for (let i = 0; i < 42; i++) {
      const a = (i * TAU) / 42,
        d = radius + 9 + rng() * 10,
        x = Math.sin(a) * d,
        z = Math.cos(a) * d;
      ball("#505174", x, -0.5, z, 1 + rng() * 3, rng() * 3, 2.7);
      if (i % 3 !== 0 || z > 0) continue;
      const height = 4 + rng() * 4;
      bar("#774138", x, height / 2 - 0.4, z, 0.24, height, 0.24, 0.09);
      for (let j = 0; j < 8; j++) {
        const b = (j * TAU) / 8;
        box(
          j % 2 ? "#177973" : "#268c5c",
          x + Math.sin(b) * 1.55,
          height - 0.64,
          z + Math.cos(b) * 1.55 + 0.31,
          1,
          0.18,
          3.42,
          0.32,
          b,
        );
      }
    }
    for (const b of m.blocks) {
      const { x, z, r } = b;
      shadow(x, z, r * 3.8, r * 3.4);
      if (m.park === 1 || (x < 0 && m.park === 0)) {
        bar("#68313a", x, 0.83, z, r * 0.88, 1.66, r * 0.88);
        for (let i = 0; i < 10; i++) {
          const a = (i * TAU) / 10;
          box(
            i % 2 ? "#b76537" : "#9e4c25",
            x + Math.sin(a) * r * 0.86,
            0.86,
            z + Math.cos(a) * r * 0.86,
            r * 0.51,
            1.67,
            0.154,
            0,
            a,
          );
        }
        for (const y of [0.29, 1.39]) bar("#3f3546", x, y, z, r * 0.998, 0.2, r * 0.998);
        bar("#c57b46", x, 1.71, z, r * 0.83, 0.08, r * 0.83);
      } else {
        const rock = m.park === 2 ? "#4c8985" : "#b1816b";
        box(rock, x, 0.59, z, r * 1.59, 1.19, r * 1.66, 0.085, x, 0.04);
        box("#726072", x + r * 0.52, 0.385, z + 0.45, r, 0.77, r * 0.95, 0.021, -x, 0.13);
        for (let i = 0; i < 6; i++) {
          const a = (TAU * i) / 6;
          box(
            i % 2 ? "#42aa50" : "#258472",
            x + Math.sin(a) * 0.41,
            1.27,
            z + Math.cos(a) * 0.41,
            0.43,
            0.116,
            1.21,
            -0.84,
            a,
          );
        }
      }
    }
  });
  // Terrain props remain visible at every quality because they block movement.
  const ships = [];
  for (let i = 0; i < 6; i++) {
    const a = (i * TAU) / 6;
    const boat = group(back, Math.sin(a) * (radius + 19), 0, Math.cos(a) * (radius + 19));
    boat.rotation.y = a + 0.32;
    parts(boat, (box, ball, bar) => {
      box("#522636", 0, 0.12, 0, 10, 2.25, 3.8);
      box("#ac552d", 0, 1, 0, 11, 0.91, 4.1);
      box("#f4b04b", 0, 1.49, 0, 11.2, 0.16, 4.22);
      bar("#582635", 0, 6, 0, 0.19, 13, 0.17);
      box("#392539", 0, 9, 0, 8, 0.21, 0.21);
      box(theme.trim, 0, 6.4, 0, 7, 5, 0.31);
      box("#ffebc3", 0, 6.4, 0, 1.76, 1.42, 0.38);
      for (const s of [-1, 1]) box("#16142c", s * 0.43, 6.4, 0, 0.44, 0.44, 0.43);
      box("#18172a", 1.51, 11.64, 0, 3.1, 1.6, 0.13);
    });
    ships.push(boat);
  }
  const treasure = m.chests.map((b) => {
    const shade = shadow(b.x, b.z, 4.1, 3.5);
    const update = chest(scene, b);
    return (t) => {
      shade.visible = b.hp > 0;
      update(t);
    };
  });
  const stormMap = paint(256, 256, (c, w, h) => {
    const g = c.createLinearGradient(0, 0, 0, 256);
    g.addColorStop(0, "#fa236800");
    g.addColorStop(0.75, "#ff37724d");
    g.addColorStop(1, "#ff4040da");
    c.fillStyle = g;
    c.fillRect(0, 0, w, h);
    c.fillStyle = "#fff4dc";
    c.fillRect(0, 246, w, 6);
    c.strokeStyle = "#ffb6b575";
    c.lineWidth = 5;
    for (let i = 0; i < 4; i++) {
      c.beginPath();
      c.moveTo(i * 64, 202);
      c.lineTo(i * 64 + 32, 176);
      c.lineTo(i * 64 + 64, 202);
      c.stroke();
    }
  });
  stormMap.wrapS = T.RepeatWrapping;
  stormMap.repeat.x = 20;
  const storm = mesh(
    scene,
    new T.CylinderGeometry(1, 1, 5, 96, 1, true),
    solid(0xffffff, { map: stormMap, transparent: true, side: T.DoubleSide, depthWrite: false }),
    0,
    2.48,
    0,
  );
  const band = mesh(
    scene,
    new T.RingGeometry(1, 1.8, 112),
    solid("#ec2758", { transparent: true, opacity: 0.36, depthWrite: false, side: T.DoubleSide }),
    0,
    0.04,
    0,
  );
  band.rotation.x = -PI / 2;
  return (t, ring, quality) => {
    back.visible = quality !== "Low";
    for (const update of treasure) update(t);
    for (const [i, s] of ships.entries()) {
      s.position.y = 0.28 * Math.sin(t + i);
      s.rotation.z = 0.06 * Math.cos(t + i);
    }
    water.offset.x = t * 0.012;
    storm.scale.set(ring, 1, ring);
    storm.rotation.y = t * 0.038;
    band.scale.set(Math.max(0.01, ring), Math.max(0.01, ring), 1);
    stormMap.repeat.x = Math.max(1, Math.round(ring * 0.55));
  };
}
