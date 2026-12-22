import * as T from "../jb-pool/vendor/three.mjs";
import { mesh, group, solid, paint, plane, parts } from "./models.mjs";
import { PI, TAU, radius, random } from "./match.mjs";
import { parks } from "./career.mjs";

function concrete(theme, rng) {
  return paint(2048, 2048, (c, w) => {
    const gradient = c.createLinearGradient(0, 0, w, w);
    gradient.addColorStop(0, theme.ground);
    gradient.addColorStop(0.45, "#ded4c1");
    gradient.addColorStop(1, theme.ground);
    c.fillStyle = gradient;
    c.fillRect(0, 0, w, w);
    c.strokeStyle = "#45324b46";
    c.lineWidth = 3;
    for (let i = 0; i < w; i += 128) {
      c.strokeRect(i, 0, 1, w);
      c.strokeRect(0, i, w, 1);
      c.fillStyle = "#fffee158";
      c.fillRect(i + 2, 0, 2, w);
      c.fillRect(0, i + 2, w, 2);
    }
    for (let i = 0; i < 930; i++) {
      const x = rng() * w,
        y = rng() * w;
      c.save();
      c.translate(x, y);
      c.rotate(rng() * TAU);
      c.fillStyle = i % 2 ? "#1b202912" : "#ffffff21";
      c.fillRect(0, 0, rng() * 130, 1 + rng() * 3);
      c.restore();
    }
    for (let i = 0; i < 36; i++) {
      c.save();
      c.translate(rng() * w, rng() * w);
      c.rotate(rng() * TAU);
      c.beginPath();
      c.moveTo(0, 0);
      for (let j = 1; j < 9; j++) c.lineTo(j * 14, rng() * 20);
      c.strokeStyle = "#35253e5a";
      c.lineWidth = 1.7;
      c.stroke();
      c.restore();
    }
    if (theme === parks[1]) {
      // Painted cargo lanes and pools of violet light between the ramps.
      for (const x of [665, 1024, 1383]) {
        c.strokeStyle = "#fff0bcac";
        c.lineWidth = 5;
        c.setLineDash([32, 18]);
        c.strokeRect(x - 81, 553, 162, 942);
        c.setLineDash([]);
        for (const y of [665, 1383]) {
          const glow = c.createRadialGradient(x, y, 5, x, y, 261);
          glow.addColorStop(0, "#ff399baa");
          glow.addColorStop(1, "#e523ed00");
          c.fillStyle = glow;
          c.fillRect(x - 261, y - 261, 522, 522);
        }
      }
    } else if (theme === parks[2]) {
      c.fillStyle = "#1e91824f";
      c.lineWidth = 8;
      c.strokeStyle = "#fff7baab";
      c.beginPath();
      c.arc(1024, 1024, 442, 0, TAU);
      c.arc(1024, 1024, 232, 0, TAU, true);
      c.fill();
      c.stroke();
      c.save();
      c.translate(1024, 1024);
      for (let j = 0; j < 36; j++) {
        c.rotate(TAU / 36);
        c.fillStyle = j % 2 ? "#fbfcac85" : "#fffeda82";
        c.fillRect(-14, 385, 28, 44);
      }
      c.restore();
    }
    c.translate(1024, 1024);
    for (const r of [180, 195, 690, 704, 883, 904]) {
      c.lineWidth = r === 195 ? 9 : 4;
      c.strokeStyle = r === 704 ? theme.trim : "#fcf7dbbf";
      c.beginPath();
      c.arc(0, 0, r, 0, TAU);
      c.stroke();
    }
    c.fillStyle = theme.ink;
    c.beginPath();
    c.arc(0, 0, 170, 0, TAU);
    c.fill();
    c.fillStyle = "#ebfd25";
    c.textAlign = "center";
    c.font = "140px Marker, Impact, sans-serif";
    c.rotate(-0.23);
    c.fillText(["JR", "04", "JR"][parks.indexOf(theme)], 0, 47);
    c.rotate(0.23);
    for (let i = 0; i < 16; i++) {
      c.rotate(TAU / 16);
      c.fillStyle = i % 2 ? "#1f1d3469" : "#fff1ba7a";
      for (let j = 0; j < 12; j++) c.fillRect(-50 + (j % 6) * 17, -842 + Math.floor(j / 6) * 17, 17, 17);
      c.strokeStyle = "#fffcde95";
      c.lineWidth = 5;
      c.beginPath();
      c.moveTo(-30, -563);
      c.lineTo(0, -532);
      c.lineTo(30, -563);
      c.stroke();
    }
    for (let i = 0; i < 4; i++) {
      c.save();
      c.rotate((PI / 2) * i + PI / 4);
      c.translate(0, 680);
      c.rotate(-0.15);
      c.fillStyle = theme.ink;
      c.globalAlpha = 0.61;
      c.font = "84px Marker";
      c.fillText(
        [
          ["BURNOUT", "SK8", "NO BRAKES", "04"],
          ["PIER 04", "VIOLET", "DOCKS", "CARGO"],
          ["PACIFIC", "SALT", "PLAZA", "SURF"],
        ][parks.indexOf(theme)][i],
        0,
        0,
      );
      c.restore();
    }
    const raw = c.getImageData(0, 0, w, w),
      data = raw.data;
    for (let i = 0; i < data.length; i += 4) {
      const noise = (rng() - 0.5) * 36;
      data[i] += noise;
      data[i + 1] += noise;
      data[i + 2] += noise;
    }
    c.putImageData(raw, 0, 0);
  });
}
function deckArt(t) {
  return paint(256, 256, (c, w) => {
    c.fillStyle = t.ink;
    c.fillRect(0, 0, w, w);
    c.fillStyle = "#ffffff21";
    for (let i = 0; i < 17; i++) c.fillRect(0, i * 16, w, 2);
    for (const x of [0, 237]) {
      c.fillStyle = "#14121c";
      c.fillRect(x, 0, 19, w);
      c.fillStyle = "#fcee73";
      for (let i = 0; i < 10; i++) {
        c.beginPath();
        c.moveTo(x, i * 28);
        c.lineTo(x + 19, i * 28 - 12);
        c.lineTo(x + 19, i * 28);
        c.lineTo(x, i * 28 + 12);
        c.fill();
      }
    }
    c.fillStyle = t.trim;
    c.fillRect(20, 233, 216, 18);
    c.strokeStyle = "#f5ff2c";
    c.lineWidth = 22;
    for (const y of [76, 132, 188]) {
      c.beginPath();
      c.moveTo(59, y - 18);
      c.lineTo(128, y + 20);
      c.lineTo(197, y - 18);
      c.stroke();
    }
  });
}
function tags(t) {
  return paint(1024, 185, (c, w, h) => {
    c.fillStyle = "#343049";
    c.fillRect(0, 0, w, h);
    c.fillStyle = t.trim;
    for (let i = 0; i < 64; i++) c.fillRect(i * 16, (i % 2) * 16, 16, 16);
    c.translate(15, 136);
    c.font = "114px Marker";
    c.lineWidth = 14;
    c.strokeStyle = "#100f22";
    for (const [x, color, word] of [
      [0, "#f5ff23", "WIPE"],
      [342, t.trim, "OUT!"],
      [669, "#ffffff", "JR '04"],
    ]) {
      c.strokeText(word, x, 0);
      c.fillStyle = color;
      c.fillText(word, x, 0);
    }
    for (let i = 0; i < 75; i++) c.fillRect(i * 15, -10, 3, 24 * Math.sin(i * 3));
  });
}
export function environment(scene, m) {
  const theme = parks[m.park],
    rng = random(477 + m.park);
  const floor = plane(scene, concrete(theme, rng), 80, 80, 0, 0, 0, false);
  floor.rotation.x = -PI / 2;
  const sky = paint(32, 512, (c, w, h) => {
    const g = c.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, theme.ink);
    g.addColorStop(0.46, theme.sky);
    g.addColorStop(0.7, "#fbe7ae");
    g.addColorStop(1, theme.ground);
    c.fillStyle = g;
    c.fillRect(0, 0, w, h);
  });
  scene.background = sky;
  const fence = tags(theme),
    rampMap = deckArt(theme);
  const shadow = paint(128, 128, (c) => {
    const g = c.createRadialGradient(64, 64, 12, 64, 64, 64);
    g.addColorStop(0, "#160b25a0");
    g.addColorStop(1, "#160b2500");
    c.fillStyle = g;
    c.fillRect(0, 0, 128, 128);
  });
  function shade(x, z, w, d) {
    const blob = plane(scene, shadow, w, d, x + 0.42, 0.029, z + 0.56);
    blob.rotation.x = -PI / 2;
  }
  const back = group(scene);
  const base = parts(back, (box, ball, bar) => {
    bar(theme.ink, 0, -1.21, 0, 41, 2.32, 41);
    for (let i = 0; i < 40; i++) {
      const a = (i * TAU) / 40,
        s = Math.sin(a),
        c = Math.cos(a),
        r = 37.65;
      box("#41405b", r * s, 1, r * c, 6.05, 2, 0.38, 0, a);
      box("#262635", r * s, 2.05, r * c, 6.05, 0.17, 0.5, 0, a);
      bar("#272331", r * s, 2.3, r * c, 0.081, 4.8, 0.081);
      box("#262438", r * s, 4.63, r * c, 6.11, 0.094, 0.094, 0, a);
    }
    for (let i = 0; i < 72; i++) {
      const a = (i * TAU) / 72,
        r = 53 + rng() * 27,
        h = 5 + rng() * 23;
      box(i % 2 ? "#565076" : "#423555", Math.sin(a) * r, h / 2 - 2, Math.cos(a) * r, rng() * 8 + 5, h, 8, 0, a);
      for (let y = 1; y < h - 3; y += 2.5)
        box(
          i % 3 ? theme.light : "#ffd18f",
          Math.sin(a) * (r - 4.03),
          y,
          Math.cos(a) * (r - 4.03),
          4,
          0.45,
          0.1,
          0,
          a,
        );
    }
    if (m.park === 1) {
      for (let i = 0; i < 12; i++) {
        const a = (i * TAU) / 12,
          s = Math.sin(a),
          c = Math.cos(a);
        const x = 44 * s,
          z = 44 * c;
        const h = i % 2 ? 13 : 18;
        box("#2f2348", x, h / 2, z, 1.8, h, 1.8, 0, a);
        for (let j = 0; j < h; j += 2) box("#e47257", x, j, z, 2, 0.36, 2, 0, a);
        box("#ef805c", x, h, z, 18, 1.1, 1.3, 0, a);
        box("#ffc74e", x - 6 * c, h + 1, z + 6 * s, 3, 1.6, 1.6, 0, a);
        box("#342b4c", x + 6 * c, h - 3, z - 6 * s, 0.13, 6, 0.13, 0, a);
        box(theme.trim, x + 6 * c, h - 6, z - 6 * s, 3.8, 2.3, 2, 0, a);
        for (let j = 0; j < 4; j++) {
          box(
            [theme.trim, theme.ink, "#436a88", "#ad5b83"][j],
            x + (j - 1.5) * 7 * c,
            1.7,
            z - (j - 1.5) * 7 * s,
            6.9,
            3.7,
            4.5,
            0,
            a,
          );
        }
      }
    } else
      for (let i = 0; i < 20; i++) {
        const angle = (TAU * i) / 20,
          r = 39 + rng() * 4,
          x = r * Math.sin(angle),
          z = r * Math.cos(angle),
          h = 7 + rng() * 6;
        bar("#633f42", x, h / 2, z, 0.27, h, 0.27, 0.075);
        for (let k = 0; k < 9; k++) {
          const a = (k * TAU) / 9;
          box(
            k % 2 ? "#135559" : "#216962",
            x + Math.sin(a) * 1.8,
            h + Math.sin(k),
            z + Math.cos(a) * 1.8 + h * 0.04,
            1,
            0.2,
            4.1,
            0.34 * Math.sin(k),
            a,
            0.16,
          );
        }
      }
  });
  let wheel;
  if (m.park === 2) {
    // Boardwalk Ferris wheel and illuminated spokes behind the north fence.
    wheel = group(back, 0, 10, -44);
    for (const sign of [-1, 1])
      parts(back, (box) => box(theme.ink, 2 * sign, 5, -45, 0.45, 11, 0.55, 0, 0, sign * 0.39));
    mesh(wheel, new T.TorusGeometry(9, 0.21, 6, 60), solid("#fff3ae"));
    parts(wheel, (box, ball, bar) => {
      bar(theme.trim, 0, 0, 0, 1.2, 1, 1.2, PI / 2);
      for (let i = 0; i < 16; i++) {
        const a = (i * TAU) / 16;
        box("#fff4a5", 4.5 * Math.sin(a), 4.5 * Math.cos(a), 0, 0.13, 9, 0.21, 0, 0, -a);
        box(i % 2 ? theme.trim : "#ef4a62", 9 * Math.sin(a), 9 * Math.cos(a), 0, 1.8, 1.35, 1.35, 0, 0, -a);
      }
    });
  }
  const chain = paint(256, 112, (c, w, h) => {
    c.strokeStyle = "#18132f88";
    c.lineWidth = 1.6;
    for (let i = -112; i < w + h; i += 12) {
      c.beginPath();
      c.moveTo(i, 0);
      c.lineTo(i + 112, h);
      c.moveTo(i, 0);
      c.lineTo(i - 112, h);
      c.stroke();
    }
  });
  for (let i = 0; i < 40; i++) {
    const a = (i * TAU) / 40;
    for (const [map, h, y] of [
      [chain, 2.56, 3.32],
      [fence, 1.9, 1],
    ]) {
      const p = plane(back, map, 5.98, h, 37.4 * Math.sin(a), y, 37.4 * Math.cos(a), map === chain);
      p.rotation.y = a + PI;
    }
  }
  const graffiti = paint(192, 128, (c, w, h) => {
    c.fillStyle = theme.trim;
    c.fillRect(0, 0, w, h);
    c.fillStyle = "#1d2035";
    for (let i = 0; i < 12; i++) c.fillRect(i * 16, (i % 2) * 16, 16, 16);
    c.font = "78px Marker, Impact, sans-serif";
    c.textAlign = "center";
    c.fillText("JR", 96, 104);
  });
  for (const b of m.blocks) {
    const unit = group(scene, b.x, 0, b.z);
    unit.rotation.y = b.x * 0.64;
    const size = b.r * 1.68;
    if (m.park === 1) unit.rotation.y = 0;
    shade(b.x, b.z, size * 2.5, size * 2.55);
    parts(unit, (box, ball, bar) => {
      box(m.park === 2 ? "#2b848c" : "#31354a", 0, 0.675, 0, size, 1.35, size);
      if (m.park === 1)
        for (const s of [-1, 1]) {
          for (let j = -3; j <= 3; j++) box("#884976", s * size * 0.5, 0.68, j * 0.2, 0.09, 1.31, 0.12);
        }
      box(theme.trim, 0, 1.4, 0, size + 0.08, 0.105, size + 0.08);
      for (const s of [-1, 1]) {
        box("#1f202e", s * size * 0.43, 0.68, 0, 0.14, 1.36, size + 0.1);
        box("#c3bab0", s * size * 0.43, 1.46, 0, 0.15, 0.04, size);
      }
    });
    const top = plane(unit, graffiti, size * 0.75, size * 0.67, 0, 1.47, 0, false);
    top.rotation.x = -PI / 2;
    for (const s of [-1, 1])
      plane(unit, graffiti, size * 0.7, 1, 0, 0.71, s * (size / 2 + 0.015), false).rotation.y = s > 0 ? 0 : PI;
  }
  for (const pad of m.pads) {
    shade(pad.x, pad.z, 10, 9);
    const g = group(scene, pad.x, 0, pad.z);
    g.rotation.y = pad.a;
    const length = Math.hypot(pad.d, 1.38),
      tilt = Math.atan2(1.38, pad.d);
    const road = plane(g, rampMap, pad.w, length, 0, 0.735, 0, false);
    road.rotation.x = -PI / 2 - tilt;
    parts(g, (box) => {
      box("#383044", 0, 0.41, 0, pad.w, 0.59, length, -tilt);
      for (const s of [-1, 1]) {
        box("#d79f72", s * 2.38, 0.389, 0.6, 0.18, 0.8, 2.67);
        box("#272c41", s * 2.38, 0.47, 1.41, 0.19, 0.96, 1.73);
      }
      box("#292c44", 0, 0.55, pad.d * 0.39, pad.w, 1.04, 0.86);
      for (const s of [-1, 1]) box("#d0cebb", s * 2.49, 0.75, 0, 0.11, 0.16, length, -tilt);
    });
  }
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
    new T.RingGeometry(1, 54, 112),
    solid("#ec2758", { transparent: true, opacity: 0.36, depthWrite: false, side: T.DoubleSide }),
    0,
    0.04,
    0,
  );
  band.rotation.x = -PI / 2;
  return (t, ring, quality) => {
    back.visible = quality !== "Low";
    base.visible = back.visible;
    if (wheel) wheel.rotation.z = t * 0.14;
    storm.scale.set(ring, 1, ring);
    storm.rotation.y = t * 0.038;
    band.scale.set(Math.max(0.01, ring), Math.max(0.01, ring), 1);
    stormMap.repeat.x = Math.max(1, Math.round(ring * 0.55));
  };
}
