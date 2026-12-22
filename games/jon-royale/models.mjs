import * as T from "../jb-pool/vendor/three.mjs?v=crew50";
import { decks, skaters } from "./career.mjs?v=crew50";
import { PI, TAU } from "./match.mjs?v=crew50";
export const V = T.Vector3;
export const solid = (color, options = {}) => new T.MeshBasicMaterial({ color, ...options });
export const paint = (w, h, draw) => {
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  draw(canvas.getContext("2d"), w, h);
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  return map;
};
export function add(parent, object, x = 0, y = 0, z = 0) {
  parent.add(object);
  object.position.set(x, y, z);
  return object;
}
export const group = (parent, ...pos) => add(parent, new T.Group(), ...pos);
export const mesh = (parent, geo, mat, ...pos) => add(parent, new T.Mesh(geo, mat), ...pos);
export function plane(parent, map, w, h, x = 0, y = 0, z = 0, transparent = true) {
  const p = mesh(
    parent,
    new T.PlaneGeometry(w, h),
    solid(0xffffff, { map, transparent, depthWrite: !transparent, side: T.DoubleSide }),
    x,
    y,
    z,
  );
  return p;
}
const block = new T.BoxGeometry(),
  orb = new T.SphereGeometry(1, 10, 7),
  tube = new T.CylinderGeometry(1, 1, 1, 10);
const tint = new T.MeshPhongMaterial({ vertexColors: true, shininess: 8, specular: 0x111018 });
const colors = new Map(),
  flat = new Map();
// Bake rigid parts into a single vertex-coloured mesh per moving joint.
export function parts(parent, build, x = 0, y = 0, z = 0) {
  const positions = [],
    normals = [],
    rgb = [];
  const obj = new T.Group(),
    v = new V();
  function stamp(geometry, hex, px, py, pz, w, h, d, rx = 0, ry = 0, rz = 0) {
    if (!flat.has(geometry)) flat.set(geometry, geometry.index ? geometry.toNonIndexed() : geometry);
    const src = flat.get(geometry).attributes;
    if (!colors.has(hex)) colors.set(hex, new T.Color(hex));
    const { r, g, b } = colors.get(hex);
    obj.rotation.set(rx, ry, rz);
    for (let i = 0; i < src.position.count; i++) {
      v.fromBufferAttribute(src.position, i);
      v.x *= w;
      v.y *= h;
      v.z *= d;
      v.applyQuaternion(obj.quaternion);
      positions.push(v.x + px, v.y + py, v.z + pz);
      v.fromBufferAttribute(src.normal, i);
      v.x /= w;
      v.y /= h;
      v.z /= d;
      v.normalize().applyQuaternion(obj.quaternion);
      normals.push(v.x, v.y, v.z);
      rgb.push(r, g, b);
    }
  }
  const box = (...args) => stamp(block, ...args),
    ball = (...args) => stamp(orb, ...args),
    bar = (...args) => stamp(tube, ...args);
  build(box, ball, bar);
  const geo = new T.PlaneGeometry();
  geo.setIndex(null);
  geo.deleteAttribute("uv");
  const Attribute = geo.attributes.position.constructor;
  for (const [name, values] of [
    ["position", positions],
    ["normal", normals],
    ["color", rgb],
  ])
    geo.setAttribute(name, new Attribute(new Float32Array(values), 3));
  return mesh(parent, geo, tint, x, y, z);
}

const ink = "#191729",
  gold = "#ffbe39",
  cream = "#fff3ca",
  wood = "#66312d";
function weapon(parent, id) {
  const color = decks[id][1];
  // All weapons share a hit radius. The silhouettes and materials are cosmetic.
  const model = parts(
    parent,
    (box, ball, bar) => {
      bar(wood, 0, 0.23, 0, 0.065, 0.98, 0.065);
      bar(gold, 0, -0.19, 0, 0.105, 0.12, 0.105);
      bar(gold, 0, 0.25, 0, 0.094, 0.1, 0.094);
      const edge = (x, y, w, h, c = color, r = 0) => box(c, x, y, 0, w, h, 0.105, 0, 0, r);
      if (id >= 12) {
        bar(wood, 0, 1, 0, 0.07, 1.1, 0.07);
        edge(0, 0.53, 0.24, 0.14, gold);
        switch ((id - 12) % 4) {
          case 0:
            edge(0, 1.28, 0.17, 1.32);
            edge(0, 1.28, 0.81, 0.16);
            for (const side of [-1, 1]) {
              edge(side * 0.29, 1.65, 0.18, 0.79, color, -side * 0.92);
              edge(side * 0.59, 1.43, 0.27, 0.27, cream, PI / 4);
            }
            break;
          case 1:
            ball(color, 0, 1.45, 0, 0.48, 0.48, 0.41);
            for (let i = 0; i < 9; i++) {
              const a = (i * TAU) / 9;
              edge(Math.sin(a) * 0.54, 1.45 + Math.cos(a) * 0.54, 0.17, 0.33, cream, -a);
            }
            box(gold, 0, 1.45, 0.4, 0.22, 0.22, 0.07, 0, 0, PI / 4);
            break;
          case 2:
            edge(0, 0.78, 0.83, 0.18, gold);
            for (const side of [-1, 1]) {
              edge(side * 0.24, 1.28, 0.22, 1);
              edge(side * 0.18, 1.88, 0.23, 0.39, cream, side * 0.45);
            }
            break;
          case 3:
            for (let i = 0; i < 4; i++) edge(0, 1.43, 0.19, i % 2 ? 0.88 : 1.34, color, (i * PI) / 4);
            box(cream, 0, 1.43, 0.08, 0.4, 0.4, 0.14, 0, 0, PI / 4);
            break;
        }
        return;
      }
      switch (id % 4) {
        case 0:
          edge(0, 0.29, 0.64, 0.11, gold);
          edge(0, 0.95, 0.24, 1.27);
          edge(-0.1, 0.95, 0.052, 1.27, cream);
          edge(-0.07, 1.72, 0.22, 0.38, color, 0.4);
          edge(-0.18, 1.72, 0.052, 0.38, cream, 0.4);
          edge(-0.21, 1.91, 0.12, 0.2, color, 0.85);
          break;
        case 1:
          bar(wood, 0, 1.18, 0, 0.067, 1.23, 0.067);
          edge(0, 1.54, 0.83, 0.29);
          for (const s of [-1, 1]) {
            edge(s * 0.44, 1.54, 0.21, 0.61);
            edge(s * 0.52, 1.54, 0.05, 0.64, cream);
          }
          box(gold, 0, 1.55, 0, 0.17, 0.41, 0.18);
          break;
        case 2:
          bar(gold, 0, 1.02, 0, 0.057, 1.33, 0.057);
          edge(0, 1.21, 0.66, 0.105);
          for (const i of [-1, 0, 1]) {
            const h = i ? 0.46 : 0.74;
            edge(i * 0.3, 1.22 + h / 2, 0.09, h);
            edge(i * 0.3, 1.22 + h, 0.17, 0.17, cream, PI / 4);
          }
          break;
        case 3:
          bar(wood, 0, 1, 0, 0.088, 0.98, 0.088);
          box(color, 0, 1.53, 0, 1.01, 0.51, 0.52);
          for (const s of [-1, 1]) box(gold, s * 0.37, 1.53, 0, 0.12, 0.565, 0.57);
          box(cream, 0, 1.53, 0.27, 0.19, 0.19, 0.05, 0, 0, 0.78);
      }
    },
    0,
    -0.77,
    0.07,
  );
  return model;
}
function insignia(box, x, y, z, s) {
  box(cream, x, y, z, 0.32 * s, 0.21 * s, 0.032);
  box(cream, x, y - 0.13 * s, z, 0.18 * s, 0.1 * s, 0.032);
  for (const side of [-1, 1]) box(ink, x + 0.075 * s * side, y, z + 0.021, 0.061 * s, 0.071 * s, 0.032);
}
export function pirate(parent, index, blade) {
  const [, accent, coat, style] = skaters[index];
  const skin = ["#f6a95d", "#b36b40", "#e3a675", "#99532b"][index % 4];
  const root = group(parent),
    body = group(root, 0, 0.91, 0);
  parts(body, (box, ball, bar) => {
    box(coat, 0, 0.3, 0, 0.97, 0.91, 0.59);
    box(cream, 0, 0.45, 0.31, 0.31, 0.59, 0.035);
    for (const side of [-1, 1]) {
      box(gold, 0.2 * side, 0.45, 0.33, 0.052, 0.61, 0.04);
      box(coat, 0.41 * side, -0.08, -0.08, 0.21, 0.68, 0.54, 0, 0, side * 0.2);
      box(gold, 0.51 * side, 0.68, 0, 0.27, 0.14, 0.62);
    }
    box(accent, 0, 0.14, 0, 1.03, 0.17, 0.64);
    box(ink, 0, -0.02, 0, 1.06, 0.16, 0.69);
    box(gold, 0, -0.02, 0.36, 0.25, 0.2, 0.05);
    box(wood, 0, -0.02, 0.397, 0.15, 0.09, 0.03);
    insignia(box, 0, 0.46, -0.33, 1.15);
    box(accent, 0, 0.74, 0, 0.83, 0.18, 0.69);
  });
  const head = parts(
    body,
    (box, ball, bar) => {
      box(ink, 0, 0.28, -0.07, 1.04, 0.91, 0.88);
      box(skin, 0, 0.25, 0.12, 0.96, 0.68, 0.71);
      box(ink, 0, -0.013, 0.13, 0.88, 0.23, 0.775);
      box(ink, 0, -0.131, 0.16, 0.56, 0.118, 0.68);
      box(cream, 0, 0.031, 0.53, 0.32, 0.059, 0.033);
      for (const s of [-1, 1]) {
        box(skin, s * 0.535, 0.23, 0, 0.11, 0.24, 0.19);
        box(gold, s * 0.562, 0.11, 0.091, 0.075, 0.143, 0.06);
        box(ink, s * 0.229, 0.42, 0.492, 0.26, 0.056, 0.055, 0, 0, 0.23 * s);
      }
      box(ink, -0.21, 0.31, 0.49, 0.084, 0.17, 0.062);
      box(cream, -0.226, 0.359, 0.525, 0.042, 0.049, 0.015);
      box(ink, 0.204, 0.305, 0.51, 0.339, 0.266, 0.085);
      box(ink, 0.37, 0.436, 0.495, 0.3, 0.075, 0.055, 0, 0, 0.58);
      box(accent, 0, 0.596, 0, 1.115, 0.221, 1.025);
      for (const i of [-1, 1]) box(accent, 0.57, 0.53, -0.61, 0.53, 0.13, 0.19, 0.32, 0.39 + i * 0.4, 0.35 * i);
      if (style === "royal") {
        box(gold, 0, 0.82, 0, 1.22, 0.28, 1.04);
        for (let i = -2; i <= 2; i++) box(gold, i * 0.25, 1, 0, 0.18, i % 2 ? 0.31 : 0.57, 0.99);
        box(accent, 0, 0.91, 0.54, 0.22, 0.22, 0.1, 0, 0, PI / 4);
      } else if (style === "diver") {
        box(gold, 0, 0.87, 0, 1.24, 0.44, 1.05);
        box(coat, 0, 0.27, 0.53, 1.26, 0.49, 0.19);
        for (const side of [-1, 1]) box(accent, side * 0.29, 0.28, 0.65, 0.48, 0.3, 0.09);
        for (const side of [-1, 1]) bar(gold, side * 0.65, 0.52, 0, 0.11, 0.64, 0.11);
        bar(accent, 0, 1.16, 0, 0.19, 0.22, 0.19);
      } else if (style === "frontier") {
        box(coat, 0, 0.79, 0, 1.97, 0.17, 1.54);
        box(coat, 0, 1.11, 0, 1.05, 0.59, 0.95);
        box(accent, 0, 0.98, 0, 1.08, 0.21, 1);
        box(gold, 0, 0.97, 0.54, 0.2, 0.2, 0.08, 0, 0, PI / 4);
      } else if (style === "captain" || style === "admiral") {
        const hat = style === "admiral" ? coat : ink;
        box(hat, 0, 0.96, -0.01, 1.1, 0.65, 1);
        box(hat, 0, 1.255, -0.01, 0.82, 0.17, 0.95);
        box(hat, 0, 0.791, 0, 1.76, 0.25, 1.22);
        for (const s of [-1, 1]) {
          box(hat, s * 0.645, 0.901, 0, 0.54, 0.2, 1.22, 0, 0, s * 0.44);
          box(gold, s * 0.68, 0.98, 0, 0.52, 0.065, 1.24, 0, 0, s * 0.44);
          box(gold, s * 0.472, 1.15, 0, 0.065, 0.44, 1.02, 0, 0, s * 0.51);
        }
        box(gold, 0, 1.333, 0, 0.78, 0.067, 1);
        box(hat, 0, 1.342, 0, 0.696, 0.089, 0.91);
        box(accent, 0.73, 1.28, -0.19, 0.135, 0.64, 0.165, 0, 0, -0.59);
        box(gold, 0.79, 1.37, -0.092, 0.047, 0.47, 0.029, 0, 0, -0.59);
        insignia(box, 0, 1.044, 0.61, 1.29);
        insignia(box, 0, 1.044, -0.63, 1.29);
      } else {
        box(accent, 0, 0.78, 0, 1.043, 0.27, 1);
        box(accent, 0, 0.956, 0, 0.91, 0.122, 0.855);
        if (style === "corsair") {
          for (let i = -3; i <= 3; i++) box(coat, 0, 1.1 - 0.024 * i * i, 0.12 * i, 0.22, 0.38, 0.17, i * 0.25);
        } else for (const x of [-0.37, 0, 0.37]) box(cream, x, 0.73, 0.51, 0.09, 0.09, 0.04, 0, 0, PI / 4);
      }
    },
    0,
    0.94,
    0.012,
  );
  const arms = [],
    legs = [];
  for (const s of [-1, 1]) {
    arms.push(
      parts(
        body,
        (box, ball, bar) => {
          box(coat, 0, -0.31, 0, 0.31, 0.61, 0.38);
          box(gold, 0, -0.57, 0, 0.34, 0.13, 0.4);
          box(wood, 0, -0.692, 0, 0.32, 0.116, 0.38);
          box(skin, 0, -0.8, 0.014, 0.3, 0.23, 0.31);
        },
        s * 0.61,
        0.589,
        0,
      ),
    );
    legs.push(
      parts(
        root,
        (box) => {
          box("#302c47", 0, -0.245, 0, 0.374, 0.51, 0.39);
          box(wood, 0, -0.628, 0, 0.389, 0.33, 0.43);
          box(gold, 0, -0.511, 0, 0.405, 0.088, 0.45);
          box(ink, 0, -0.761, 0.062, 0.437, 0.205, 0.603);
        },
        s * 0.244,
        0.864,
        0,
      ),
    );
  }
  const sword = weapon(arms[0], blade);
  const wrist = new T.Quaternion();
  function pose(t, move = 0, charge = 0, attack = 0, dash = 0, preview = false) {
    const stride = Math.sin(t * 12) * move;
    const swing = attack ? 1 - attack / 0.33 : 0;
    const slash = Math.sin(swing * PI);
    body.position.y = 0.91 + Math.sin(t * 3) * 0.024 + 0.082 * Math.abs(stride) - charge * 0.16;
    body.rotation.set(
      move * 0.11 + dash * 0.81,
      (preview ? 0.28 : 0) - charge * 0.8 + swing * TAU,
      -0.075 * stride,
    );
    head.rotation.x = -0.12 - move * 0.1;
    head.rotation.y = preview ? -0.18 : 0;
    arms[0].rotation.set(-1.15 + 0.08 * stride - charge * 0.65, 0.02 + slash * 0.95, -0.9 - slash * 0.48);
    // Keep the blade clear of the hat, then swing it out from the wrist.
    sword.rotation.set(0.4 - charge * 0.92, 0, 0.48 + charge * 0.57 + slash * 1.12);
    sword.quaternion.premultiply(wrist.copy(arms[0].quaternion).invert());
    arms[1].rotation.set(-0.12 + 0.86 * stride, 0.08, 0.29 + charge * 0.68 + slash);
    legs[0].rotation.x = stride * 0.81;
    legs[1].rotation.x = -stride * 0.81;
  }
  function finale(t, won) {
    const beat = t * TAU * 1.04;
    if (won) {
      const kick = Math.sin(beat),
        bounce = Math.abs(kick);
      const spin = Math.min(1, Math.max(0, (t - 1.88) / 0.68));
      const hop = Math.sin(spin * PI);
      root.position.set(0.28 * kick, 0.04 + bounce * 0.16 + hop * 0.52, 0);
      root.rotation.set(0, 0.16 * kick + TAU * spin * spin * (3 - 2 * spin), -0.085 * kick);
      body.position.y = 0.91 - 0.055 * Math.cos(2 * beat);
      body.rotation.set(-0.06, 0.29 * kick, -0.12 * kick);
      head.rotation.set(-0.04 + 0.15 * Math.cos(beat * 2), -0.24 * kick, 0.1 * kick);
      for (let i = 0; i < 2; i++) {
        const side = i ? 1 : -1;
        legs[i].rotation.set(-1.04 * Math.max(0, kick * side) + 0.33 * hop, 0, side * 0.17 * bounce);
        arms[i].rotation.set(-0.54 + side * kick * 0.39, 0, side * (1.47 + kick * side * 0.61 + hop * 0.52));
      }
      sword.rotation.set(0.12, 0, 0.47 + kick * 0.22);
    } else {
      const slump = 1 - Math.pow(1 - Math.min(1, t / 0.94), 3);
      root.position.set(0, 0.04, 0);
      root.rotation.set(0, -0.37 * slump, 0);
      body.rotation.set(slump * 0.41, 0, -0.08);
      body.position.y = 0.91 - 0.035 * slump;
      head.rotation.set(slump * 0.42, Math.sin(t * 4) * 0.23 * slump, 0);
      arms[0].rotation.set(-0.6, -0.2, -0.55);
      arms[1].rotation.set(-2.1 * slump, 0.2, 0.28);
      legs[0].rotation.set(0, 0, -0.25);
      legs[1].rotation.set(0, 0, 0.25);
      sword.rotation.set(0, 0, 1.5);
    }
    sword.quaternion.premultiply(wrist.copy(arms[0].quaternion).invert());
  }
  return { root, pose, finale };
}
