import * as T from "three";
import Delaunator from "delaunator";

export function generator(seed: number) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}
export const { sin, cos, hypot, abs, min, max, floor } = Math;
export const smooth = (a: number, b: number, v: number) => {
  const t = min(1, max(0, (v - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
function hash(i: number, j: number) {
  let n = Math.imul(i, 374761393) + Math.imul(j, 668265263);
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}
export function noise(x: number, z: number) {
  const i = floor(x),
    j = floor(z),
    u = smooth(0, 1, x - i),
    v = smooth(0, 1, z - j);
  return (
    (hash(i, j) * (1 - u) + hash(i + 1, j) * u) * (1 - v) +
    (hash(i, j + 1) * (1 - u) + hash(i + 1, j + 1) * u) * v
  );
}
export const level = (x: number, z: number) =>
  0.045 * sin(0.34 * x + 0.15 * z) + 0.026 * cos(0.48 * z);
const key = (x: number, z: number) => floor(x) * 256 + floor(z);
class Grid<A> {
  cells = new Map<number, A[]>();
  put(x: number, z: number, r: number, v: A) {
    for (let i = floor(x - r); i <= x + r; i++)
      for (let j = floor(z - r); j <= z + r; j++) {
        const k = key(i, j);
        if (!this.cells.has(k)) this.cells.set(k, []);
        this.cells.get(k)!.push(v);
      }
  }
  at(x: number, z: number) {
    return this.cells.get(key(x, z)) || [];
  }
}
const fork = [-0.65, -3.4],
  join = [1, -16];
const routes = [
  [
    [-4, 24],
    [1, 15],
    [-0.65, 8.2],
    [0.1, 5.3],
    [1.18, 1.5],
    fork,
    [-5, -6.8],
    [-6.2, -11],
    join,
    [2, -24],
  ],
  [[1.18, 1.5], fork, [3.7, -7.5], [5.7, -10.8], join, [-6, -24]],
  [[-24, 7], [-13, 4], [-7, 1], fork],
  [
    [-14, 24],
    [-10, 12],
    [-13, 4],
    [-11, -5],
    [-6.2, -11],
    [-13, -17],
    [-19, -24],
  ],
  [
    [19, 24],
    [12, 13],
    [9, 4],
    [12, -3],
    [5.7, -10.8],
    [15, -15],
    [21, -24],
  ],
  [
    [-24, -9],
    [-11, -5],
    [-5, -6.8],
    [3.7, -7.5],
    [12, -3],
    [24, -5],
  ],
].map(
  (points) =>
    new T.CatmullRomCurve3(points.map(([x, z]) => new T.Vector3(x, 0, z))),
);
const roads = new Grid<{ x: number; z: number; w: number }>();
routes.forEach((c, i) => {
  const length = c.getLength();
  for (let s = 0; s <= length; s += 0.19) {
    const { x, z } = c.getPointAt(s / length);
    const w =
      (i === 0 ? 1.84 : 1.57) + 0.17 * sin(s * 1.21) + 0.23 * cos(s * 0.49);
    roads.put(x, z, 4, { x, z, w });
  }
});
export function site(x: number, z: number) {
  let edge = 5;
  for (const p of roads.at(x, z)) {
    edge = min(edge, Math.sqrt((x - p.x) ** 2 + (z - p.z) ** 2) - p.w);
  }
  edge +=
    0.4 * (noise(x * 1.7, z * 1.7) - 0.5) + 0.16 * (noise(x * 5, z * 5) - 0.5);
  const shoulder = smooth(-0.65, 1.24, edge),
    water = level(x, z);
  const bank =
    0.94 * (noise(x * 0.24 + 4, z * 0.24) - 0.6) +
    0.24 * (noise(x * 0.73, z * 0.73) - 0.55) -
    0.09;
  const road =
    0.18 +
    0.066 * sin(z * 1.07 + x * 0.54) +
    0.085 * (noise(x * 0.81, z * 0.81) - 0.5) -
    0.24 * Math.exp(-((z + 7) ** 2 + (x - 3) ** 2) * 0.31) -
    0.17 * Math.exp(-((x + 4) ** 2 + (z + 1) ** 2) * 0.65);
  const y =
    water +
    road * (1 - shoulder) +
    bank * shoulder +
    0.049 * (noise(3 * x, 3 * z) - 0.5) +
    0.037 * (noise(10 * x, 10 * z) - 0.5);
  return { edge, y, water, depth: water - y };
}
type Stamp = { x: number; z: number; dx: number; dz: number; load: number };
export function ground() {
  const random = generator(37),
    points: number[] = [],
    stamps = new Grid<Stamp>();
  // Rear axle is constrained to roll along its heading, a wheelbase behind the guided front axle.
  function drive(
    curve: T.CatmullRomCurve3,
    offset: number,
    weight: number,
    base = 2.46,
    track = 1.62,
  ) {
    const length = curve.getLength(),
      rear = curve.getPoint(0).addScaledVector(curve.getTangent(0), -base);
    const last: T.Vector3[] = [],
      roll = [0, 0.076, 0.028, 0.11];
    for (let s = 0; s < length; s += 0.026) {
      const front = curve.getPointAt(s / length),
        tangent = curve.getTangentAt(s / length),
        shift = offset + 0.12 * sin(s * 0.82 + weight);
      front.x -= tangent.z * shift;
      front.z += tangent.x * shift;
      const axis = front.clone().sub(rear).normalize();
      rear.copy(front).addScaledVector(axis, -base);
      for (let i = 0; i < 4; i++) {
        const p = (i < 2 ? front : rear).clone(),
          side = ((i % 2) - 0.5) * track;
        p.x -= axis.z * side;
        p.z += axis.x * side;
        if (last[i]) {
          const d = p.distanceTo(last[i]);
          roll[i] += d;
          if (roll[i] >= 0.205) {
            roll[i] -= 0.205;
            const dx = (p.x - last[i].x) / d,
              dz = (p.z - last[i].z) / d,
              x = p.x - dx * roll[i],
              z = p.z - dz * roll[i];
            if (abs(x) < 21.9 && abs(z) < 21.9) {
              stamps.put(x, z, 0.37, {
                x,
                z,
                dx,
                dz,
                load: weight * (i < 2 ? 0.53 : 1),
              });
              // Refine triangulation on both edges and the floor of each swept lug.
              if (i >= 2 || (abs(x) < 5 && z > -5 && z < 10)) {
                const close = abs(x) < 5 && z > -5 && z < 10;
                for (const sign of [-1, 1])
                  for (const b of close
                    ? [
                        0.009, 0.038, 0.103, 0.136, 0.158, 0.183, 0.209, 0.236,
                        0.263,
                      ]
                    : [0.043, 0.125, 0.216])
                    for (const a of close
                      ? [-0.057, -0.022, 0.021, 0.057]
                      : [-0.061, 0, 0.061]) {
                      const u = sign * b,
                        v =
                          a +
                          0.066 -
                          b * 0.58 +
                          (b > 0.16 ? 0.038 : 0) +
                          sign * 0.016;
                      points.push(x + v * dx - u * dz, z + v * dz + u * dx);
                    }
              }
            }
          }
        }
        last[i] = p;
      }
    }
  }
  routes.forEach((c, i) => drive(c, 0, i === 0 ? 1 : 0.82));
  drive(routes[0], -0.37, 0.48, 2.25, 1.53);
  for (let x = -22; x <= 22; x += 0.105)
    for (let z = -22; z <= 22; z += 0.105)
      points.push(x + random() * 0.09, z + random() * 0.09);
  const pos = [],
    colors = [],
    mud = new T.Color("#604131"),
    dry = new T.Color("#b67a4a"),
    green = new T.Color("#697732"),
    c = new T.Color();
  let deepest = 0,
    ridge = 0;
  for (let i = 0; i < points.length; i += 2) {
    const x = points[i],
      z = points[i + 1],
      { edge, y, depth } = site(x, z);
    let cut = 0,
      push = 0;
    for (const p of stamps.at(x, z)) {
      const u = (z - p.z) * p.dx - (x - p.x) * p.dz,
        b = abs(u);
      if (b > 0.31) continue;
      const v = (x - p.x) * p.dx + (z - p.z) * p.dz;
      if (abs(v) > 0.19) continue;
      const a = abs(
        v - 0.066 + b * 0.58 - (b > 0.16 ? 0.038 : 0) - Math.sign(u) * 0.016,
      );
      const shape = max(a - 0.031, 0.018 - b, b - 0.22, 0.012 - abs(b - 0.16));
      const load = p.load * (0.78 + 0.54 * smooth(-0.26, 0, depth));
      cut = max(
        cut,
        load *
          (0.018 * (1 - smooth(0.16, 0.239, b)) +
            0.049 * (1 - smooth(-0.007, 0.016, shape))),
      );
      push = max(
        push,
        load *
          (0.019 * (1 - smooth(0, 0.045, abs(b - 0.245))) +
            0.011 * (1 - smooth(0, 0.022, abs(shape - 0.027)))),
      );
    }
    const dy = push - cut;
    deepest = min(deepest, dy);
    ridge = max(ridge, dy);
    pos.push(x, y + dy, z);
    c.copy(mud)
      .lerp(dry, smooth(0.015, 0.27, -depth) * 0.86)
      .lerp(green, smooth(-0.39, 0.78, edge) * smooth(-0.04, 0.17, -depth))
      .multiplyScalar(
        (0.56 + 0.41 * noise(x * 2, z * 2) + 0.32 * random()) *
          (1 + dy * 8) *
          (1 - 0.35 * smooth(-0.55, 0.25, edge)),
      );
    colors.push(c.r, c.g, c.b);
  }
  const geo = new T.BufferGeometry();
  geo.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
  geo.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
  geo.setIndex(
    new T.BufferAttribute(
      new Delaunator(new Float64Array(points)).triangles,
      1,
    ),
  );
  geo.computeVertexNormals();
  geo.userData = { deepest, ridge };
  return geo;
}
