import * as T from "../jb-pool/vendor/three.mjs";
import { decks, skaters } from "./career.mjs";
import { PI, TAU } from "./match.mjs";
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
const ink = "#181823",
  sole = "#eee4ce",
  steel = "#83919a",
  skin = "#d38352";
function skull(c, x, y, size, color) {
  c.save();
  c.translate(x, y);
  c.scale(size / 100, size / 100);
  c.fillStyle = color;
  c.beginPath();
  c.ellipse(0, -7, 44, 36, 0, 0, TAU);
  c.fill();
  for (let i = -2; i <= 2; i++) c.fillRect(i * 9 - 4, 20, 8, 20);
  c.globalCompositeOperation = "destination-out";
  for (const s of [-1, 1]) {
    c.beginPath();
    c.ellipse(18 * s, -4, 14, 11, -s * 0.4, 0, TAU);
    c.fill();
  }
  c.beginPath();
  c.moveTo(-6, 16);
  c.lineTo(0, 3);
  c.lineTo(6, 16);
  c.fill();
  c.restore();
}
let emblem, boardEmblem;
function makeBoard(parent, index) {
  const color = decks[index][1];
  const board = parts(
    parent,
    (box, ball, bar) => {
      box(color, 0, 0, 0, 0.57, 0.105, 1.75);
      box(ink, 0, 0.058, 0, 0.555, 0.028, 1.75);
      for (const s of [-1, 1]) {
        box(color, 0, 0.05, s * 0.982, 0.56, 0.1, 0.26, -s * 0.35);
        box(ink, 0, 0.11, s * 0.98, 0.548, 0.025, 0.26, -s * 0.35);
        bar(steel, 0, -0.11, s * 0.62, 0.044, 0.62, 0.044, 0, 0, PI / 2);
        for (const u of [-1, 1]) {
          bar(sole, u * 0.285, -0.145, s * 0.62, 0.106, 0.121, 0.106, 0, 0, PI / 2);
          bar(ink, u * 0.351, -0.145, s * 0.62, 0.045, 0.014, 0.045, 0, 0, PI / 2);
          for (const k of [-1, 1]) box(steel, u * 0.109, 0.075, s * 0.62 + k * 0.08, 0.03, 0.01, 0.03);
        }
        box(color, 0, 0.075, s * 0.78, 0.55, 0.012, 0.055);
      }
      if (index % 3 === 1) {
        for (const s of [-1, 1]) box(color, 0, 0.078, 0, 0.45, 0.015, 0.06, 0, s * 0.77);
      } else if (index % 3 === 2) {
        for (let j = 0; j < 4; j++)
          for (let k = 0; k < 4; k++)
            if ((k + j) % 2 === 0) box(color, (j - 1.5) * 0.138, 0.078, (k - 1.5) * 0.14, 0.138, 0.015, 0.14);
      } else {
        for (let j = -2; j <= 2; j++) box(color, 0.02, 0.078, 0.071 * j, 0.31, 0.015, 0.025, 0, 0.48);
      }
      for (const s of [-1, 1]) box(ink, 0, -0.062, s * 0.31, 0.39, 0.026, 0.083, 0, 0.47 * s);
    },
    0,
    0.25,
    0,
  );
  if (!boardEmblem) boardEmblem = paint(128, 128, (c) => skull(c, 64, 64, 122, ink));
  const stamp = plane(board, boardEmblem, 0.51, 0.51, 0, -0.063, 0);
  stamp.rotation.x = PI / 2;
  return board;
}
function character(parent, index) {
  const [, accent, shirt, style] = skaters[index];
  const body = group(parent, 0, 1.16, 0);
  const torso = parts(body, (box, ball, bar) => {
    bar(shirt, 0, 0.3, 0, 0.436, 0.78, 0.326);
    ball(shirt, 0, 0.64, 0, 0.48, 0.205, 0.335);
    bar(ink, 0, -0.06, 0, 0.448, 0.11, 0.336);
    box(accent, -0.26, 0.035, 0.268, 0.145, 0.08, 0.026);
    bar(skin, 0, 0.79, 0, 0.19, 0.29, 0.2);
    for (let i = 0; i < 10; i++) {
      const a = (i / 9) * PI;
      box(steel, 0.426, -0.01 - 0.27 * Math.sin(a), -0.235 + i * 0.05, 0.036, 0.067, 0.05, 0.5, 0, 0.45);
    }
  });
  if (!emblem) emblem = paint(128, 128, (c) => skull(c, 64, 64, 122, sole));
  for (const side of [-1, 1]) {
    const logo = plane(torso, emblem, 0.47, 0.47, 0, 0.39, 0.333 * side);
    if (side < 0) logo.rotation.y = PI;
  }
  const head = parts(
    body,
    (box, ball, bar) => {
      ball(skin, 0, 0.22, 0.018, 0.421, 0.458, 0.407);
      ball("#29212c", 0, 0.28, -0.084, 0.46, 0.49, 0.431);
      for (let k = 0; k < 11; k++) {
        const a = 0.84 + k * 0.46;
        box(ink, 0.39 * Math.sin(a), 0.17, 0.395 * Math.cos(a), 0.15, 0.365, 0.12, 0.24, a, 0.4);
      }
      ball(ink, 0, 0.025, 0.085, 0.44, 0.259, 0.413);
      for (let i = -3; i <= 3; i++) {
        const a = i * 0.2;
        box(
          sole,
          Math.sin(a) * 0.436,
          0.012 + 0.05 * Math.abs(a),
          0.09 + 0.408 * Math.cos(a),
          0.059,
          0.109,
          0.032,
          0.04,
          a,
          a * 0.25,
        );
      }
      for (const s of [-1, 1]) {
        box(ink, s * 0.17, 0.262, 0.398, 0.182, 0.059, 0.038, 0, 0.32 * s, 0.26 * s);
        box("#120f16", s * 0.152, 0.209, 0.41, 0.068, 0.074, 0.033, 0, 0.32 * s);
        box(sole, s * 0.144, 0.229, 0.43, 0.027, 0.029, 0.016);
        ball(skin, 0.416 * s, 0.19, 0, 0.079, 0.12, 0.095);
      }
      if (style === "hawk") {
        for (let i = -3; i <= 3; i++)
          box(accent, 0, 0.784 - 0.022 * i * i, i * 0.126, 0.134, 0.44, 0.13, i * 0.24);
      } else if (style === "phones") {
        for (const s of [-1, 1]) {
          bar(accent, 0.47 * s, 0.24, 0, 0.22, 0.14, 0.22, 0, 0, PI / 2);
          bar(ink, 0.549 * s, 0.24, 0, 0.144, 0.03, 0.144, 0, 0, PI / 2);
        }
        box(accent, 0, 0.728, 0, 0.59, 0.075, 0.185);
      } else {
        ball(accent, 0, 0.536, -0.05, 0.482, 0.33, 0.49);
        bar(accent, 0, 0.455, 0, 0.499, 0.182, 0.485);
        if (style === "beanie") {
          for (let n = 0; n < 26; n++) {
            const a = (n * TAU) / 26;
            box(accent, 0.488 * Math.sin(a), 0.45, 0.474 * Math.cos(a), 0.058, 0.177, 0.04, 0, a);
          }
        } else box(accent, 0, 0.396, 0.522, 0.72, 0.073, 0.49, -0.1);
        box(ink, 0, 0.46, 0.49, 0.204, 0.185, 0.041);
        for (const r of [-1, 1]) box(sole, 0, 0.46, 0.518, 0.139, 0.032, 0.01, 0, 0, r * 0.75);
      }
    },
    0,
    0.886,
    0.014,
  );
  const arms = [],
    legs = [];
  for (const s of [-1, 1]) {
    arms.push(
      parts(
        body,
        (box, ball, bar) => {
          bar(shirt, 0, -0.16, 0, 0.154, 0.386, 0.167);
          for (let j = 0; j < 6; j++) bar(j % 2 ? ink : sole, 0, -0.389 - j * 0.083, 0, 0.116, 0.085, 0.118);
          ball(ink, 0, -0.928, 0.03, 0.137, 0.167, 0.151);
          box(skin, 0, -1.039, 0.066, 0.166, 0.093, 0.14);
        },
        s * 0.446,
        0.632,
        0,
      ),
    );
    legs.push(
      parts(
        parent,
        (box, ball, bar) => {
          bar("#334052", 0, 0.27, 0, 0.215, 0.42, 0.219, 0.35);
          bar("#2c3446", 0, 0.633, 0, 0.23, 0.45, 0.234, -0.47);
          box("#414b5a", s * 0.192, 0.533, 0.038, 0.088, 0.24, 0.31);
          box(ink, 0, 0.036, 0.09, 0.355, 0.237, 0.606);
          box(sole, 0, -0.064, 0.096, 0.37, 0.087, 0.638);
          for (let i = 0; i < 3; i++) box(sole, 0, 0.156, 0.123 + i * 0.075, 0.193, 0.017, 0.025);
        },
        s * 0.088,
        0.45,
        s * 0.49,
      ),
    );
  }
  return { body, arms, legs, head };
}
export function skater(parent, index, deck) {
  const root = group(parent),
    ride = group(root);
  const board = makeBoard(ride, deck);
  const { body, arms, legs, head } = character(ride, index);
  function pose(t, move = 0, air = 0, charge = 0, attack = 0, dash = 0, preview = false) {
    const crouch = charge * 0.31 + Math.min(1, air * 5) * 0.17 + dash * 0.56;
    const stride = Math.sin(t * 8) * move;
    const swing = attack ? Math.pow(1 - attack / 0.33, 1.05) * TAU : 0;
    ride.rotation.y = swing;
    body.position.y = 1.19 + Math.sin(t * 3) * 0.042 + stride * 0.035 - crouch;
    body.rotation.set(0.08 + move * 0.27 + charge * 0.29, 0.78 - charge * 0.86, 0.035 * stride + dash * 0.75);
    head.rotation.y = preview ? -0.43 : -0.57 + stride * 0.086;
    head.rotation.x = -0.16 - move * 0.16;
    board.rotation.z = air ? TAU * Math.min(1, air / 0.74) : Math.sin(t * 4) * move * 0.075;
    board.rotation.x = air ? Math.sin(air * 8) * 0.19 : 0;
    for (let i = 0; i < 2; i++) {
      const s = i ? 1 : -1;
      arms[i].rotation.z =
        s * (0.38 + move * 0.64 + Math.min(air * 3, 0.68) + attack * 2 + Math.sin(t * 3) * 0.07);
      arms[i].rotation.x = charge * 0.86 + stride * s * 0.33 - 0.24 * s;
      legs[i].scale.y = 1 - crouch;
      legs[i].rotation.y = 1.09 + s * 0.245;
      legs[i].position.y = 0.45 + (air ? 0.14 : 0);
    }
  }
  return { root, pose };
}
