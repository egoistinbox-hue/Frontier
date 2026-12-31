import * as T from "three";
import {
  generator,
  site,
  noise,
  level,
  smooth,
  sin,
  cos,
  abs,
  max,
  min,
} from "./terrain";

// All floating vertices and the lake surface use the same world-space swell.
export const waves = `
uniform float seconds;
float swell(vec2 p){return .008*sin(p.x*4.+p.y*6.+seconds*1.1)+.006*sin(p.y*12.-seconds*1.4+sin(p.x*3.))+.006*sin(p.x*9.-p.y*17.+seconds*1.9)+.004*sin(p.y*26.+sin(p.x*7.+seconds)-seconds*1.5);}`;
class Batch {
  positions: number[] = [];
  colors: number[] = [];
  indices: number[] = [];
  point(x: number, y: number, z: number, c: T.Color, k = 1) {
    this.positions.push(x, y, z);
    this.colors.push(c.r * k, c.g * k, c.b * k);
    return this.positions.length / 3 - 1;
  }
  quad(a: number, b: number, c: number, d: number) {
    this.indices.push(a, b, c, a, c, d);
  }
  finish() {
    const g = new T.BufferGeometry();
    g.setAttribute("position", new T.Float32BufferAttribute(this.positions, 3));
    g.setAttribute("color", new T.Float32BufferAttribute(this.colors, 3));
    g.setIndex(this.indices);
    g.computeVertexNormals();
    return g;
  }
}
export function water() {
  const mesh = new Batch(),
    deep = new T.Color("#215455"),
    shallow = new T.Color("#758741"),
    mid = new T.Color("#397665"),
    t = new T.Color(),
    random = generator(12);
  const n = 440,
    ids = new Int32Array((n + 1) ** 2).fill(-1);
  for (let i = 0; i <= n; i++)
    for (let j = 0; j <= n; j++) {
      const x = i * 0.1 - 22 + random() * 0.04,
        z = j * 0.1 - 22 + random() * 0.04,
        k = i * (n + 1) + j,
        { depth } = site(x, z);
      if (depth < -0.14) continue;
      t.copy(shallow)
        .lerp(mid, smooth(-0.015, 0.22, depth))
        .lerp(deep, smooth(0.21, 0.51, depth));
      ids[k] = mesh.point(
        x,
        level(x, z),
        z,
        t,
        0.75 + 0.3 * noise(x * 0.92, z * 0.92),
      );
      if (i && j && min(ids[k - 1], ids[k - n - 1], ids[k - n - 2]) >= 0)
        mesh.quad(ids[k], ids[k - 1], ids[k - n - 2], ids[k - n - 1]);
    }
  return mesh.finish();
}
const tau = 2 * Math.PI;
export function flora(seed: number) {
  const rnd = generator(seed),
    pick = (a: number[]) => new T.Color(a[Math.floor(rnd() * a.length)]),
    land = new Batch(),
    floating = new Batch();
  const greens = [0xacc439, 0x7eab32, 0x467523, 0xb4c64b, 0x4d7d20, 0x99aa2e],
    broad = [0x5b972d, 0x267246, 0x84b931, 0x388636],
    straw = [0xd6a543, 0xceb34e, 0xb88e35];
  const counts = {
    grass: 0,
    reeds: 0,
    broad: 0,
    cover: 0,
    pads: 0,
    algae: 0,
    flowers: 0,
  };
  // Swept, capped cross-sections. Radial extension follows a quadratic arc;
  // width, central fold, torsion and thickness are independent of arc length.
  function grow(
    batch: Batch,
    x: number,
    y: number,
    z: number,
    a: number,
    h: number,
    r: number,
    bow: number,
    width: number,
    color: T.Color,
    segments: number,
    stem = false,
  ) {
    const sides = stem ? 6 : 4,
      twist = (rnd() - 0.5) * 1.55,
      dx = cos(a),
      dz = sin(a),
      start = batch.positions.length / 3;
    for (let j = 0; j <= segments; j++) {
      const u = j / segments,
        reach = r * u * (0.43 + 0.57 * u),
        up = h * u + bow * u * (1 - u),
        slope = Math.atan2(h + bow * (1 - 2 * u), r * (0.43 + 1.14 * u)),
        turn = twist * u;
      const w =
        width *
        (stem
          ? j === 0 || j === segments
            ? 0.63
            : 1
          : 0.016 +
            Math.pow(
              max(0, sin(Math.PI * u ** (width > 0.04 ? 1.16 : 0.7))),
              0.72,
            ) *
              (width > 0.04 ? 1 : 1.19 - u * 0.57));
      for (let k = 0; k < sides; k++) {
        const b = (k * tau) / sides,
          across = cos(b) * w,
          thick = sin(b) * w * (stem ? 1 : k === 1 ? 0.28 : 0.065),
          v = across * cos(turn) - thick * sin(turn),
          n = thick * cos(turn) + across * sin(turn);
        const id = batch.point(
          x + dx * (reach - n * sin(slope)) - dz * v,
          y + up + n * cos(slope),
          z + dz * (reach - n * sin(slope)) + dx * v,
          color,
          (stem ? 0.65 + 0.45 * u : 0.32 + 0.95 * u) * (k === 1 ? 1.12 : 1),
        );
        if (j) {
          const next = id + (k === sides - 1 ? 1 - sides : 1);
          batch.quad(id - sides, id, next, next - sides);
        }
      }
    }
    const end = start + segments * sides;
    for (let j = 1; j < sides - 1; j++)
      batch.indices.push(
        start,
        start + j,
        start + j + 1,
        end,
        end + j + 1,
        end + j,
      );
  }
  function tuft(
    x: number,
    y: number,
    z: number,
    s: number,
    reed: boolean,
    near: boolean,
  ) {
    const count = (near ? 10 : 5) + rnd() * 5;
    for (let i = 0; i < count; i++) {
      const a = rnd() * tau,
        size = s * (0.46 + rnd() * 0.7),
        sprawl = rnd(),
        o = 0.105 * s * rnd();
      grow(
        land,
        x + cos(a) * o,
        y,
        z + sin(a) * o,
        a,
        size * (1 - sprawl * 0.63),
        size * (0.09 + sprawl * 0.58),
        size * sprawl * 1.19,
        (0.013 + rnd() * 0.021) * Math.sqrt(s),
        pick(rnd() < 0.14 ? straw : greens),
        near ? 5 : 3,
      );
    }
    counts.grass++;
    if (reed) {
      counts.reeds++;
      for (let i = 0; i < 1 + rnd() * 2; i++) {
        const a = rnd() * tau,
          h = s * (1.07 + rnd() * 0.48),
          r = 0.08 + rnd() * 0.19,
          tx = x + cos(a) * r,
          tz = z + sin(a) * r;
        grow(land, x, y, z, a, h, r, 0, 0.013, pick(greens), 3, true);
        grow(
          land,
          tx,
          y + h,
          tz,
          a,
          0.22 * s,
          0.04,
          0,
          0.039,
          pick([0x7c3617, 0x5d2b17, 0x994a1b]),
          4,
          true,
        );
        grow(
          land,
          tx + 0.04 * cos(a),
          y + h + 0.22 * s,
          tz + 0.04 * sin(a),
          a,
          0.068,
          0.01,
          0,
          0.006,
          new T.Color(0xdbc577),
          1,
          true,
        );
      }
    }
  }
  function rosette(x: number, y: number, z: number, s: number, small: boolean) {
    if (small) counts.cover++;
    else counts.broad++;
    const turn = rnd() * tau;
    for (let i = 0; i < (small ? 5 : 8); i++) {
      const a = turn + 2.4 * i,
        h = s * (0.18 + 0.075 * i + rnd() * 0.27),
        r = s * (0.86 - 0.073 * i + rnd() * 0.18);
      grow(
        land,
        x,
        y,
        z,
        a,
        h,
        r,
        s * (1.07 - rnd() * 0.52),
        s * (0.11 + rnd() * 0.12),
        pick(small ? greens : broad),
        small ? 4 : 7,
      );
    }
  }
  // Closed, scalloped floating disks, with radial ridges and a notch on lily pads.
  function disk(x: number, z: number, size: number, pad: boolean) {
    const a = rnd() * tau,
      n = pad ? 18 : 7,
      c = pick(
        pad
          ? [0x629528, 0x92b734, 0x54903c, 0x9eae35]
          : [0x9fad39, 0xbec857, 0x849c30],
      ),
      ratio = 0.59 + 0.37 * rnd(),
      base = level(x, z) + 0.015 + rnd() * 0.01;
    const center = floating.point(x, base, z, c, 0.59);
    floating.point(x, base - 0.017, z, c, 0.4);
    for (let i = 0; i < n; i++) {
      const b = (i * tau) / n,
        r = size * (pad && i === 0 ? 0.24 : 0.86 + rnd() * 0.22),
        u = cos(b) * r,
        v = sin(b) * r * ratio,
        X = x + u * cos(a) - v * sin(a),
        Z = z + v * cos(a) + u * sin(a),
        Y = base + r * (0.055 + 0.095 * rnd());
      const id = floating.point(X, Y, Z, c, 0.93 + rnd() * 0.34);
      floating.point(X, Y - 0.014, Z, c, 0.47);
      const next = i === n - 1 ? center + 2 : id + 2;
      floating.indices.push(center, next, id, center + 1, id + 1, next + 1);
      floating.quad(id, next, next + 1, id + 1);
    }
    if (pad) counts.pads++;
    else counts.algae++;
  }
  function bloom(x: number, z: number) {
    const y = level(x, z) + 0.018;
    counts.flowers++;
    for (let i = 0; i < 14; i++)
      grow(
        floating,
        x,
        y,
        z,
        i * 2.4,
        0.056 + i * 0.007,
        0.145 - i * 0.008,
        -0.064,
        0.036,
        pick([0xffacc2, 0xfff3db, 0xffd3dc]),
        5,
      );
    grow(
      floating,
      x,
      y,
      z,
      0,
      0.119,
      0,
      0,
      0.046,
      new T.Color(0xffb527),
      3,
      true,
    );
  }
  for (let i = 0; i < 18000; i++) {
    const x = (rnd() - 0.5) * 44,
      z = (rnd() - 0.5) * 44,
      near = abs(x) < 9 && abs(z - 3) < 10;
    if (!near && rnd() < 0.6) continue;
    const { edge, y, depth } = site(x, z),
      patch = noise(x * 0.96, z * 0.96);
    if (edge < -0.56 + rnd() * 0.55 || depth > 0.4 || patch < rnd() * 0.56)
      continue;
    const s = (0.34 + rnd() * 0.48) * (0.5 + patch) * smooth(-0.54, 0.44, edge);
    if (s < 0.09) continue;
    if (depth < 0.08 && rnd() < 0.22) rosette(x, y - 0.038, z, s * 0.86, false);
    else if (depth < 0.025 && rnd() < 0.26)
      rosette(x, y - 0.03, z, 0.12 + rnd() * 0.19, true);
    else if (depth < 0.19 || rnd() < 0.19) {
      const reed = depth > -0.05 && patch > 0.46 && edge > 0.13 && rnd() < 0.44;
      tuft(x, y - 0.065, z, reed ? max(0.92, s * 1.43) : s + 0.13, reed, near);
    }
  }
  for (let i = 0; i < 1340; i++) {
    const x = (rnd() - 0.5) * 42,
      z = (rnd() - 0.5) * 42;
    if (site(x, z).depth < 0.08) continue;
    const lily = rnd() < 0.41;
    for (let j = 0; j < (lily ? 8 : 31); j++) {
      const a = rnd() * tau,
        r = Math.sqrt(rnd()),
        X = x + r * cos(a) * 0.85,
        Z = z + r * sin(a) * 0.49;
      if (site(X, Z).depth > 0.045)
        disk(X, Z, lily ? 0.084 + rnd() * 0.167 : 0.014 + rnd() * 0.052, lily);
    }
    if (lily && rnd() < 0.38) {
      disk(x, z, 0.18, true);
      bloom(x, z);
    }
  }
  // Compact shoreline clumps of short pioneer shoots
  for (let i = 0; i < 4100; i++) {
    const x = (rnd() - 0.5) * 30,
      z = (rnd() - 0.5) * 30,
      { edge, y, depth } = site(x, z);
    if (edge > -0.64 && edge < 0.3 && depth < 0.02)
      rosette(x, y - 0.026, z, 0.08 + rnd() * 0.16, true);
  }
  const plants = land.finish(),
    pads = floating.finish();
  plants.userData = counts;
  return { plants, pads };
}
