/** Articulated heads. Units: neck radius = 1, +Z forward, +Y up. Each species has its own jaw mechanism. */
import * as T from "three";
import { clamp, lerp, Rng, smooth, TAU } from "../core";
import { cover, emitBall, emitHorn, emitSkin, emitTube, Geo, hex3, kit, loft, mix3, mul3, RGB, Sec, Surf } from "./geo";
import type { SpeciesId } from "./species";

export interface HeadPose {
  time: number;
  /** 0 shut, 1 fully open. */
  gape: number;
  /** 0..1 pulse while the jaws slam. */
  snap: number;
  alert: number;
  /** Where the creature is looking, head-local yaw / pitch. */
  lookX: number;
  lookY: number;
}
interface Part {
  geo?: T.BufferGeometry;
  at?: RGB;
  parent?: string;
  rotZ?: number;
  eye?: boolean;
}
export interface HeadDef {
  parts: Record<string, Part>;
  mouth: RGB;
  length: number;
  eye: { iris: number; inner: number; slit: boolean };
  pose: (o: Record<string, T.Object3D>, p: HeadPose) => void;
}

const C = (h: number) => hex3(h);
const FLESH = C(0x6e2422),
  GUM = C(0x4a1416),
  DARK = C(0x14060a),
  IVORY = C(0xe9dfc4),
  ROOT = C(0x8a6a48);

/** Sphere with planar UVs so the iris texture sits on the +Z pole. */
function eyeBall(r: number) {
  const g = new T.SphereGeometry(r, 26, 18),
    p = g.attributes.position,
    uv = g.attributes.uv;
  for (let i = 0; i < p.count; i++) uv.setXY(i, 0.5 + (p.getX(i) / r) * 0.5, 0.5 + (p.getY(i) / r) * 0.5);
  return g;
}

export function eyeTexture(iris: number, inner: number, slit: boolean): T.CanvasTexture {
  const n = 256,
    c = document.createElement("canvas");
  c.width = c.height = n;
  const x = c.getContext("2d")!,
    h = n / 2,
    css = (v: number) => "#" + v.toString(16).padStart(6, "0");
  x.fillStyle = "#1a0f0a";
  x.fillRect(0, 0, n, n);
  const R = h * 0.78;
  const g = x.createRadialGradient(h, h, 4, h, h, R);
  g.addColorStop(0, css(inner));
  g.addColorStop(0.55, css(iris));
  g.addColorStop(0.9, css(iris));
  g.addColorStop(1, "#0a0604");
  x.fillStyle = g;
  x.beginPath();
  x.arc(h, h, R, 0, TAU);
  x.fill();
  const rng = new Rng(iris);
  for (let i = 0; i < 260; i++) {
    const a = rng.range(0, TAU),
      r0 = R * rng.range(0.18, 0.4),
      r1 = R * rng.range(0.6, 0.98);
    x.strokeStyle = rng.chance(0.5) ? "rgba(255,240,200,.13)" : "rgba(20,8,0,.2)";
    x.lineWidth = rng.range(0.6, 2);
    x.beginPath();
    x.moveTo(h + Math.cos(a) * r0, h + Math.sin(a) * r0);
    x.lineTo(h + Math.cos(a + 0.05) * r1, h + Math.sin(a + 0.05) * r1);
    x.stroke();
  }
  x.fillStyle = "#050303";
  x.beginPath();
  if (slit) x.ellipse(h, h, R * 0.13, R * 0.86, 0, 0, TAU);
  else x.arc(h, h, R * 0.36, 0, TAU);
  x.fill();
  const t = new T.CanvasTexture(c);
  t.colorSpace = T.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

/** Closed skull or jaw: outer hide on one side of the lip line, wet tissue on the other. */
function shell(g: Geo, s: Surf, hide: RGB, lip: number, upper: boolean, tone: (u: number) => RGB, snout: RGB = hide) {
  g.set({ gloss: 0.3 });
  const outer: [number, number] = upper ? [-lip, lip] : [lip, 1 - lip],
    inner: [number, number] = upper ? [lip, 1 - lip] : [-lip, lip];
  emitSkin(g, s, 34, 30, 0, 1, outer[0], outer[1], (u) => mix3(snout, hide, smooth(0.05, 0.16, u)), 0.012);
  g.set({ gloss: 0.72, ns: 0.75 });
  emitSkin(g, s, 30, 16, 0, 0.9, inner[0], inner[1], (u, v) => mul3(tone(u), 0.8 + 0.2 * Math.cos(u * 90) * Math.cos(v * 20)), 0);
  // Raised folds across the roof and floor of the mouth, and a central raphe.
  const o = new Float64Array(6),
    q = new Float64Array(6);
  g.set({ gloss: 0.8 });
  for (let i = 0; i < 8; i++) {
    const u = 0.15 + i * 0.075,
      pts: RGB[] = [];
    for (let j = 0; j <= 6; j++) {
      const t = j / 6;
      s(u + 0.035 * Math.sin(t * Math.PI), lerp(inner[0] + 0.05, inner[1] - 0.05, t), o);
      pts.push([o[0] + o[3] * 0.008, o[1] + o[4] * 0.008, o[2]]);
    }
    const c = mix3(tone(u), C(0xb06a60), 0.3);
    emitTube(g, pts, [0.012, 0.05, 0.034, 0.05, 0.012], 7, () => c, 3);
  }
  const mid = (inner[0] + inner[1]) / 2,
    line: RGB[] = [];
  for (let i = 0; i <= 6; i++) {
    s(0.1 + i * 0.12, mid, q);
    line.push([q[0], q[1] + q[4] * 0.01, q[2]]);
  }
  emitTube(g, line, [0.015, 0.045, 0.055, 0.03], 7, (t) => mul3(tone(0.1 + t * 0.7), 0.62), 3);
}
function toothRow(g: Geo, s: Surf, v: number, u0: number, u1: number, n: number, len: (t: number) => number, rad: number, down: number, lean = 0.1, root = ROOT, tip = IVORY) {
  const o = new Float64Array(6);
  g.set({ gloss: 0.7 });
  for (const side of [-1, 1])
    for (let i = 0; i < n; i++) {
      const t = i / (n - 1),
        u = lerp(u0, u1, t),
        l = len(t) * (0.82 + 0.3 * Math.abs(Math.sin(i * 2.7)));
      s(u, side * v, o);
      emitHorn(g, [o[0] * 0.95, o[1] - down * 0.05, o[2]], [side * lean, down, 0.06], l, rad * (0.65 + l * 0.5), [0, 0, -1], 0.42, 5, 7, root, tip);
      g.set({ gloss: 0.8 });
      emitBall(g, o[0] * 0.95, o[1] - down * 0.02, o[2], rad * 1.7, rad * 1.2, rad * 1.7, GUM, 4, 7);
      g.set({ gloss: 0.7 });
    }
}

// --------------------------------------------------------------------------- Basilisk
function basilisk(): HeadDef {
  const hide = C(0x1a1a12),
    r = new Rng(11);
  const up: Sec[] = [
    [3.66, 0.02, 0.1, 0.08, 0.05],
    [3.5, 0.04, 0.46, 0.34, 0.13],
    [2.95, 0.09, 0.78, 0.53, 0.2],
    [2.2, 0.13, 0.97, 0.66, 0.22],
    [1.4, 0.15, 1.3, 0.8, 0.26],
    [0.55, 0.1, 1.5, 0.92, 0.36],
    [-0.25, 0.04, 1.34, 1.02, 0.6],
    [-1.1, 0, 1.06, 1.04, 0.98],
    [-1.8, 0, 0.94, 0.94, 0.9],
  ];
  const lo: Sec[] = [
    [3.36, -0.02, 0.09, 0.04, 0.07],
    [3.2, -0.03, 0.44, 0.07, 0.17],
    [2.5, -0.06, 0.78, 0.09, 0.3],
    [1.5, -0.1, 1.16, 0.11, 0.42],
    [0.5, -0.12, 1.36, 0.12, 0.52],
    [-0.4, -0.06, 1.22, 0.1, 0.6],
    [-1.1, 0, 1.0, 0.08, 0.6],
  ];
  const paint = (u: number, v: number): RGB => {
    const a = Math.abs(v),
      stripe = Math.abs(a - 0.155 - 0.05 * u) < 0.028 ? 1 : 0;
    let c = mix3(C(0x6b6840), C(0x302f20), smooth(0.3, 0.75, u) * (0.5 + 0.5 * Math.cos(v * 26)));
    if (stripe) c = C(0x191810);
    c = mix3(c, C(0xc2b27c), smooth(0.19, 0.27, a) * 0.8);
    return mul3(c, r.range(0.82, 1.15));
  };
  const edge = (c: RGB) => mix3(mul3(c, 0.55), C(0xb7a877), 0.22);
  const skull = new Geo(),
    su = loft(up);
  shell(skull, su, hide, 0.262, true, (u) => mix3(FLESH, C(0xa85f55), smooth(0.5, 0, u)), C(0x5b5a38));
  skull.set({ ns: 1 });
  cover(skull, su, { rows: 20, cols: 15, u0: 0.05, v0: -0.225, v1: 0.225, bias: 1.12, style: { shape: "lance", keel: 0.16, tilt: 0.17, thick: 0.13 }, color: paint, edge });
  // Labial shields along the lip.
  for (const s of [-1, 1])
    cover(skull, su, { rows: 13, cols: 1, u0: 0.05, u1: 0.8, v0: s * 0.243 - 0.022, v1: s * 0.243 + 0.022, overlap: 1.25, style: { shape: "hex", keel: 0, dome: 0.18, tilt: 0.1 }, color: () => mul3(C(0xc7b67f), r.range(0.8, 1.08)), edge: (c) => mul3(c, 0.45) });
  toothRow(skull, su, 0.27, 0.16, 0.5, 9, () => 0.26, 0.05, -1);
  for (const s of [-1, 1]) {
    // Supraocular horn shelf, nostril pits and a rear crown.
    skull.set({ gloss: 0.2, ns: 0 });
    emitHorn(skull, [s * 0.7, 0.62, 2.22], [s * 0.5, 0.36, -1], 1.15, 0.24, [0, 1, 0], 0.45, 9, 9, C(0x3c431f), C(0xa79860), 0.6, 4);
    emitBall(skull, s * 0.88, 0.45, 1.92, 0.36, 0.3, 0.42, C(0x23260f));
    skull.set({ gloss: 0.6 });
    emitBall(skull, s * 0.36, 0.27, 3.42, 0.07, 0.055, 0.09, DARK, 6, 8);
    emitBall(skull, s * 0.66, 0.24, 2.72, 0.1, 0.075, 0.13, DARK, 6, 8);
    skull.set({ gloss: 0.25 });
    for (let k = 0; k < 4; k++) emitHorn(skull, [s * (0.28 + k * 0.33), 0.98 - k * 0.16, -0.35 + k * 0.12], [s * (0.18 + k * 0.2), 0.5 - k * 0.1, -1], 1.35 - k * 0.2, 0.2 - k * 0.02, [0, 1, 0], 0.55, 10, 9, C(0x353b1c), C(0xb5a56c), 0.75, 5);
  }
  const jaw = new Geo(),
    sl = loft(lo);
  shell(jaw, sl, hide, 0.24, false, (u) => mix3(GUM, FLESH, smooth(0.8, 0.1, u)), C(0xa89a6c));
  jaw.set({ ns: 0.9 });
  cover(jaw, sl, { rows: 15, cols: 11, u0: 0.05, v0: 0.29, v1: 0.71, style: { shape: "round", keel: 0, tilt: 0.15 }, color: (_u, v) => mul3(mix3(C(0xc9b98a), C(0x8a8350), smooth(0.1, 0.2, Math.abs(v - 0.5))), r.range(0.85, 1.08)), edge: (c) => mul3(c, 0.6) });
  toothRow(jaw, sl, 0.235, 0.08, 0.6, 12, (t) => 0.3 - 0.12 * t, 0.05, 1);
  const fang = () => {
    const g = new Geo();
    g.set({ gloss: 0.75 });
    emitHorn(g, [0, 0, 0], [0, -1, 0.05], 1.32, 0.13, [0, 0, -1], 0.75, 14, 11, C(0xcdb98c), C(0xfaf5e6));
    g.set({ gloss: 0.9 });
    emitTube(g, [[0, 0.1, -0.04], [0, -0.1, 0.01], [0, -0.3, 0.03]], [0.12, 0.17, 0.125], 10, () => C(0x8f3b38), 5);
    return g.build();
  };
  const tongue = new Geo();
  tongue.set({ gloss: 0.8 });
  emitTube(tongue, [[0, 0, 0], [0, 0.03, 1], [0, 0, 1.9]], [0.12, 0.1, 0.07], 8, () => C(0x35090f), 6, 0.6);
  for (const s of [-1, 1]) emitTube(tongue, [[0, 0, 1.85], [s * 0.12, 0.02, 2.2], [s * 0.34, 0.12, 2.65]], [0.055, 0.035, 0.006], 6, () => C(0x35090f), 6);
  const fg = fang();
  const parts: Record<string, Part> = {
    skull: { geo: skull.build(), at: [0, 0, 0] },
    jaw: { geo: jaw.build(), at: [0, -0.34, 0.05] },
    tongue: { geo: tongue.build(), at: [0, 0.02, 0.7], parent: "jaw" },
    fangL: { geo: fg, at: [-0.5, 0.0, 2.8], parent: "skull" },
    fangR: { geo: fg, at: [0.5, 0.0, 2.8], parent: "skull" },
    eyeL: { geo: eyeBall(0.27), at: [-0.97, 0.46, 2.02], parent: "skull", eye: true },
    eyeR: { geo: eyeBall(0.27), at: [0.97, 0.46, 2.02], parent: "skull", eye: true },
  };
  return {
    parts,
    mouth: [0, -0.2, 2.6],
    length: 3.6,
    eye: { iris: 0xc98a12, inner: 0xf0d060, slit: true },
    pose: (o, p) => {
      o.skull.rotation.x = -0.42 * p.gape + 0.12 * p.snap;
      o.jaw.rotation.x = 0.02 + 0.86 * p.gape;
      const f = 1.35 * (1 - smooth(0.12, 0.6, p.gape));
      o.fangL.rotation.x = o.fangR.rotation.x = f;
      const flick = smooth(0.78, 0.98, Math.sin(p.time * 1.9) * 0.6 + Math.sin(p.time * 0.73) * 0.4) * (1 - p.gape);
      o.tongue.position.z = 0.4 + 1.5 * flick;
      o.tongue.rotation.x = -0.1 + 0.16 * Math.sin(p.time * 17) * flick;
      for (const s of [-1, 1]) {
        const e = s < 0 ? o.eyeL : o.eyeR;
        e.rotation.set(-0.12 - p.lookY * 0.3, s * (0.92 - 0.25 * p.alert) + p.lookX * 0.35, 0);
      }
    },
  };
}

// --------------------------------------------------------------------------- Scolopendra
function scolopendra(): HeadDef {
  const red = C(0x7d1e0a),
    dark = C(0x2a0b07),
    amber = C(0xc4611f);
  const capsule: Sec[] = [
    [1.95, 0, 0.3, 0.1, 0.08],
    [1.8, 0.02, 0.74, 0.27, 0.2],
    [1.3, 0.05, 1.12, 0.46, 0.32],
    [0.5, 0.05, 1.36, 0.58, 0.42],
    [-0.4, 0.02, 1.38, 0.62, 0.5],
    [-1.1, 0, 1.28, 0.58, 0.5],
  ];
  const su = loft(capsule),
    skull = new Geo();
  skull.set({ gloss: 0.62, ns: 0 });
  emitSkin(skull, su, 44, 60, 0, 1, -0.5, 0.5, (u, v) => {
    const a = Math.abs(v),
      sulcus = Math.exp(-(((a - 0.075 - 0.05 * u) / 0.008) ** 2)) + Math.exp(-(((u - 0.42 - 0.12 * Math.cos(v * 9)) / 0.012) ** 2)) * (a < 0.2 ? 1 : 0);
    let c = mix3(red, dark, smooth(0.35, 1, u) * 0.7);
    c = mix3(c, amber, smooth(0.16, 0.27, a) * 0.7);
    return mul3(c, 1 - 0.72 * Math.min(1, sulcus));
  });
  // Ocelli: four beads a side on a raised mound.
  for (const s of [-1, 1]) {
    skull.set({ gloss: 0.6 });
    emitBall(skull, s * 0.98, 0.34, 1.12, 0.26, 0.2, 0.32, C(0x3a1008), 8, 12);
    skull.set({ gloss: 1 });
    for (const [x, y, z, r] of [
      [1.08, 0.46, 1.28, 0.125],
      [1.16, 0.4, 1.0, 0.115],
      [1.13, 0.27, 1.22, 0.105],
      [1.18, 0.23, 0.98, 0.095],
    ])
      emitBall(skull, s * x, y, z, r, r, r, C(0x0b0706), 8, 12);
    // Maxillary palps reach under the jaws.
    skull.set({ gloss: 0.5 });
    emitTube(skull, [[s * 0.42, -0.34, 1.1], [s * 0.72, -0.62, 1.7], [s * 0.42, -0.72, 2.3], [s * 0.2, -0.6, 2.62]], [0.16, 0.14, 0.1, 0.02], 9, (t) => mix3(amber, dark, smooth(0.6, 1, t)), 7);
  }
  // Coxosternal plate with its toothed margin.
  const plate: Sec[] = [
    [1.55, -0.36, 0.5, 0.06, 0.1],
    [1.2, -0.42, 0.84, 0.1, 0.2],
    [0.4, -0.46, 1.16, 0.12, 0.3],
    [-0.7, -0.42, 1.2, 0.12, 0.34],
  ];
  skull.set({ gloss: 0.55 });
  emitSkin(skull, loft(plate), 16, 34, 0, 1, -0.5, 0.5, (u, v) => mul3(mix3(amber, red, u), Math.abs(((v + 1) % 1) - 0.5) < 0.006 ? 0.3 : 1));
  for (let k = -3; k <= 3; k++) if (k) emitHorn(skull, [k * 0.13, -0.36, 1.5], [k * 0.05, 0.05, 1], 0.24, 0.075, [0, 1, 0], 0.2, 4, 6, dark, C(0x0d0504));
  const mandible = (s: number) => {
    const g = new Geo();
    g.set({ gloss: 0.6 });
    emitTube(g, [[0, 0, 0], [s * 0.3, 0, 0.36], [s * 0.2, -0.02, 0.82], [-s * 0.1, -0.04, 1.02]], [0.22, 0.26, 0.17, 0.03], 10, (t) => mix3(amber, C(0x140605), smooth(0.35, 0.8, t)), 8, 0.62);
    for (let k = 0; k < 4; k++) emitHorn(g, [s * (0.1 - k * 0.055), -0.02, 0.5 + k * 0.14], [-s, 0, 0.15], 0.2, 0.06, [0, 0, 1], 0.2, 3, 6, C(0x2a0b07), C(0x0c0403));
    return g.build();
  };
  // Forcipules: swollen base, elbow, and a sickle that carries the venom groove.
  const claw = (s: number) => {
    const g = new Geo();
    g.set({ gloss: 0.62 });
    emitTube(g, [[0, 0, 0], [s * 0.42, -0.02, 0.5], [s * 0.62, 0, 1.12], [s * 0.5, 0.02, 1.6]], [0.46, 0.56, 0.42, 0.33], 16, (t) => mix3(mix3(amber, red, 0.3), dark, smooth(0.86, 1, t)), 9, 0.84);
    emitTube(g, [[s * 0.52, 0.02, 1.5], [s * 0.54, 0.02, 1.95], [s * 0.3, 0.0, 2.5], [-s * 0.2, -0.04, 2.92]], [0.35, 0.29, 0.17, 0.006], 14, (t) => mix3(red, C(0x0c0504), smooth(0.12, 0.6, t)), 10, 0.8);
    for (let k = 0; k < 3; k++) emitHorn(g, [s * (0.12 + k * 0.02), 0, 0.85 + k * 0.32], [-s, 0.05, 0.3], 0.3, 0.11, [0, 0, 1], 0.4, 4, 7, dark, C(0x0b0403));
    return g.build();
  };
  const ant = (i: number) => {
    const g = new Geo(),
      r0 = [0.17, 0.115, 0.07][i],
      n = 6;
    g.set({ gloss: 0.5 });
    for (let k = 0; k < n; k++) {
      const r = r0 * (1 - k * 0.055),
        z = k * 0.29;
      emitTube(g, [[0, 0, z], [0, 0, z + 0.14], [0, 0, z + 0.285]], [r * 0.7, r, r * 0.78], 8, (t) => mix3(C(0x9c3a12), C(0x3a1008), t * 0.6 + i * 0.12), 2);
    }
    return g.build();
  };
  const ants = [ant(0), ant(1), ant(2)];
  const parts: Record<string, Part> = {
    skull: { geo: skull.build() },
    mandL: { geo: mandible(-1), at: [-0.3, -0.2, 1.3] },
    mandR: { geo: mandible(1), at: [0.3, -0.2, 1.3] },
    clawL: { geo: claw(-1), at: [-0.86, -0.4, 0.15] },
    clawR: { geo: claw(1), at: [0.86, -0.4, 0.15] },
  };
  for (const s of ["L", "R"]) {
    const k = s === "L" ? -1 : 1;
    parts["a0" + s] = { geo: ants[0], at: [k * 0.44, 0.16, 1.74] };
    parts["a1" + s] = { geo: ants[1], at: [0, 0, 1.74], parent: "a0" + s };
    parts["a2" + s] = { geo: ants[2], at: [0, 0, 1.74], parent: "a1" + s };
  }
  return {
    parts,
    mouth: [0, -0.2, 2.2],
    length: 3,
    eye: { iris: 0x101010, inner: 0x202020, slit: false },
    pose: (o, p) => {
      const open = 0.1 + 0.72 * p.gape - 0.24 * p.snap,
        chew = 0.12 * Math.sin(p.time * 9) * (0.3 + 0.7 * p.gape);
      o.clawL.rotation.set(0, -open, 0.1);
      o.clawR.rotation.set(0, open, -0.1);
      o.mandL.rotation.y = -0.2 - 0.5 * p.gape - chew;
      o.mandR.rotation.y = 0.2 + 0.5 * p.gape + chew;
      for (const [s, k] of [["L", -1], ["R", 1]] as const) {
        const w = p.time * (2.4 + p.alert * 2.2) + k * 0.9;
        const sweep = 0.26 * Math.sin(w) + p.lookX * 0.3;
        o["a0" + s].rotation.set(-0.42 + 0.16 * Math.sin(w * 0.83 + 1), k * 0.62 + sweep, 0);
        o["a1" + s].rotation.set(0.16 + 0.15 * Math.sin(w - 0.9), k * 0.16 + 0.2 * Math.sin(w - 0.8), 0);
        o["a2" + s].rotation.set(0.2 + 0.2 * Math.sin(w - 1.8), k * 0.14 + 0.26 * Math.sin(w - 1.6), 0);
      }
    },
  };
}

// --------------------------------------------------------------------------- Ironmaw
/** Six two-jointed jaws around three counter-rotating crushers and a retracting eye (from the original demo, rebuilt). */
function ironmaw(): HeadDef {
  const r = new Rng(31),
    iron = C(0x2c2729),
    bronze = C(0x57483f),
    bone = C(0xb8a58c);
  const collar = new Geo();
  const cs: Sec[] = [
    [1.15, 0, 1.24, 1.24, 1.24, 1],
    [0.7, 0, 1.3, 1.3, 1.3, 1],
    [0.1, 0, 1.22, 1.22, 1.22, 1],
    [-0.8, 0, 1.04, 1.04, 1.04, 1],
    [-1.5, 0, 0.95, 0.95, 0.95, 1],
  ];
  const cf = loft(cs);
  collar.set({ gloss: 0.2 });
  emitSkin(collar, cf, 14, 48, 0, 1, -0.5, 0.5, () => C(0x120d0d), 0.02);
  collar.set({ ns: 1 });
  cover(collar, cf, { rows: 5, cols: 18, u0: 0.02, u1: 1, v0: -0.5, v1: 0.5, overlap: 1.6, style: { shape: "hex", tilt: 0.2, dome: 0.16, keel: 0.16, thick: 0.17 }, color: (u) => mul3(mix3(bronze, iron, u), r.range(0.75, 1.2)), edge: (c) => mix3(c, bone, 0.4), skip: (_u, v) => v > 0.49 });
  // Gullet: ribbed, wet and dark.
  collar.set({ gloss: 0.8 });
  const gullet: Surf = (u, v, o) => {
    const a = v * TAU,
      R = lerp(1.2, 0.42, Math.pow(u, 0.8)) * (1 + 0.035 * Math.sin(u * 60));
    o[0] = Math.sin(a) * R;
    o[1] = Math.cos(a) * R;
    o[2] = 1.15 - u * 2.1;
    o[3] = -Math.sin(a);
    o[4] = -Math.cos(a);
    o[5] = 0.3;
  };
  emitSkin(collar, gullet, 40, 40, 0, 1, -0.5, 0.5, (u) => mix3(C(0x5a1d18), DARK, smooth(0.05, 0.7, u)));
  // Sensory pits between the jaws.
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU;
    collar.set({ gloss: 0.9, glow: 0.35 });
    emitBall(collar, Math.sin(a) * 1.3, Math.cos(a) * 1.3, 0.86, 0.09, 0.09, 0.12, C(0xc05a20), 6, 9);
  }
  const petal = new Geo(),
    ps: Sec[] = [
      [1.62, -0.02, 0.36, 0.24, 0.18],
      [1.1, 0.02, 0.56, 0.36, 0.22],
      [0.4, 0.05, 0.64, 0.42, 0.24],
      [-0.25, 0, 0.55, 0.34, 0.26],
    ],
    pf = loft(ps);
  petal.set({ gloss: 0.3 });
  emitSkin(petal, pf, 16, 24, 0, 1, -0.26, 0.26, () => C(0x140e0e), 0.012);
  petal.set({ gloss: 0.85 });
  emitSkin(petal, pf, 16, 12, 0, 1, 0.26, 0.74, (u) => mix3(FLESH, GUM, u));
  petal.set({ ns: 1 });
  cover(petal, pf, { rows: 6, cols: 5, u0: 0.02, u1: 0.98, v0: -0.25, v1: 0.25, overlap: 1.6, style: { shape: "hex", tilt: 0.16, dome: 0.16, keel: 0.22, thick: 0.17 }, color: (u) => mul3(mix3(C(0x6b5647), iron, u), r.range(0.78, 1.2)), edge: (c) => mix3(c, bone, 0.4) });
  toothRow(petal, pf, 0.29, 0.1, 0.8, 5, () => 0.34, 0.07, -1, -0.5, C(0x5e4a3c), C(0xd9ccb2));
  for (const s of [-1, 1]) {
    petal.set({ gloss: 0.5 });
    emitTube(petal, [[s * 0.42, 0.16, -0.3], [s * 0.66, 0.2, 0.4], [s * 0.44, 0.12, 1.5]], [0.1, 0.12, 0.08], 9, () => C(0x4e211a), 8);
  }
  const hook = new Geo(),
    hs: Sec[] = [
      [1.3, -0.52, 0.08, 0.06, 0.06],
      [0.95, -0.18, 0.24, 0.17, 0.15],
      [0.45, 0, 0.36, 0.25, 0.18],
      [-0.1, 0, 0.38, 0.26, 0.2],
    ],
    hf = loft(hs);
  hook.set({ gloss: 0.3 });
  emitSkin(hook, hf, 16, 24, 0, 1, -0.5, 0.5, (_u, v) => (Math.abs(v) > 0.26 ? FLESH : C(0x1a1212)));
  hook.set({ ns: 1 });
  cover(hook, hf, { rows: 4, cols: 3, u0: 0.2, u1: 1, v0: -0.24, v1: 0.24, overlap: 1.55, style: { shape: "hex", tilt: 0.16, dome: 0.18, keel: 0.24, thick: 0.18 }, color: () => mul3(C(0x5d4b3f), r.range(0.8, 1.2)), edge: (c) => mix3(c, bone, 0.4) });
  hook.set({ gloss: 0.55 });
  emitHorn(hook, [0, -0.22, 0.86], [0, -0.45, 1], 1.35, 0.27, [0, -1, 0], 0.95, 14, 12, C(0x4b3d34), C(0xded2ba), 0.72, 4);
  toothRow(hook, hf, 0.33, 0.34, 0.82, 3, () => 0.36, 0.075, -1, -0.4, C(0x5e4a3c), C(0xd9ccb2));
  const crusher = (R: number, n: number) => {
    const g = new Geo();
    g.set({ gloss: 0.55 });
    const ring: RGB[] = [];
    for (let i = 0; i <= 24; i++) ring.push([Math.sin((i / 24) * TAU) * R, Math.cos((i / 24) * TAU) * R, 0]);
    emitTube(g, ring, [0.13, 0.13], 9, () => C(0x54211c), 3);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU,
        big = i % 2 ? 0.72 : 1;
      emitHorn(g, [Math.sin(a) * R * 0.97, Math.cos(a) * R * 0.97, 0.03], [-Math.sin(a), -Math.cos(a), 0.55], R * 0.56 * big, R * 0.12, [Math.cos(a), -Math.sin(a), 0], 0.5, 6, 7, C(0x6b5140), i % 2 ? C(0xc9b89a) : C(0xeadfc8));
    }
    return g.build();
  };
  const eyeRing = new Geo();
  eyeRing.set({ gloss: 0.6 });
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * TAU;
    emitHorn(eyeRing, [Math.sin(a) * 0.4, Math.cos(a) * 0.4, -0.08], [-Math.sin(a) * 0.5, -Math.cos(a) * 0.5, 1], 0.3, 0.12, [-Math.sin(a), -Math.cos(a), 0], 0.8, 5, 6, C(0x3b1a16), C(0x7d4a36));
  }
  const pg = petal.build(),
    hg = hook.build();
  const parts: Record<string, Part> = {
    collar: { geo: collar.build() },
    r0: { geo: crusher(1.02, 20), at: [0, 0, 0.92] },
    r1: { geo: crusher(0.78, 16), at: [0, 0, 0.34] },
    r2: { geo: crusher(0.56, 12), at: [0, 0, -0.22] },
    eyeSocket: { geo: eyeRing.build(), at: [0, 0, 0.62] },
    eyeC: { geo: eyeBall(0.36), at: [0, 0, -0.06], parent: "eyeSocket", eye: true },
  };
  for (let i = 0; i < 6; i++) {
    parts["p" + i] = { rotZ: ((i + 0.5) / 6) * TAU };
    parts["a" + i] = { geo: pg, at: [0, 1.06, 0.86], parent: "p" + i };
    parts["h" + i] = { geo: hg, at: [0, 0, 1.56], parent: "a" + i };
  }
  return {
    parts,
    mouth: [0, 0, 1.9],
    length: 3.4,
    eye: { iris: 0xd06a18, inner: 0xffc060, slit: false },
    pose: (o, p) => {
      const g = p.gape;
      for (let i = 0; i < 6; i++) {
        const w = Math.sin(p.time * 1.9 + (i * TAU) / 6),
          w2 = Math.sin(p.time * 1.9 + (i * TAU) / 6 - 0.8);
        o["a" + i].rotation.x = 0.24 - 0.92 * g + 0.045 * w * (1 + g) + 0.1 * p.snap;
        o["h" + i].rotation.x = 0.36 - 0.5 * g + 0.07 * w2 * (1 + g) + 0.25 * p.snap;
      }
      const spin = p.time * (0.5 + 1.5 * p.alert + 2.6 * g);
      o.r0.rotation.z = spin;
      o.r1.rotation.z = -spin * 1.35;
      o.r2.rotation.z = spin * 1.8;
      const shut = 1 - g;
      o.r0.scale.setScalar(1 - 0.14 * shut);
      // The eye scouts from the throat, then retracts before the crushers engage.
      o.eyeSocket.position.z = 0.72 - 1.9 * smooth(0.35, 0.85, g);
      o.eyeC.rotation.set(-p.lookY * 0.5, p.lookX * 0.6, 0);
    },
  };
}

// --------------------------------------------------------------------------- Sump Lamprey
function lamprey(): HeadDef {
  const r = new Rng(47),
    hide = C(0x2f3a33);
  const secs: Sec[] = [
    [1.72, 0, 1.2, 1.24, 1.2, 1],
    [1.45, 0, 1.24, 1.28, 1.22, 1],
    [1.0, 0, 1.16, 1.2, 1.14, 1],
    [0.4, 0, 1.06, 1.1, 1.02, 1],
    [-0.6, 0, 0.98, 1.05, 0.98, 1],
    [-1.4, 0, 0.92, 1, 0.94, 1],
  ];
  const sf = loft(secs),
    skull = new Geo();
  skull.set({ gloss: 0.62 });
  emitSkin(skull, sf, 26, 48, 0, 1, -0.5, 0.5, (_u, v) => mix3(hide, C(0x7d7767), smooth(0.25, 0.42, Math.abs(v))), 0.01);
  skull.set({ ns: 0.9, gloss: 0.55 });
  cover(skull, sf, { rows: 11, cols: 30, u0: 0.12, u1: 1, v0: -0.5, v1: 0.5, style: { shape: "round", keel: 0, dome: 0.12, tilt: 0.13, thick: 0.1, cols: 5, rows: 5 }, color: (u, v, i, j) => mul3(mix3(mix3(C(0x2e3b34), C(0x5d6a5e), smooth(-0.1, 0.8, Math.sin(i * 1.3 + j) * Math.sin(j * 0.7))), C(0xa79f8b), smooth(0.24, 0.42, Math.abs(v))), r.range(0.84, 1.12) * (1 - 0.2 * u)), edge: (c) => mul3(c, 0.7), skip: (_u, v) => v > 0.49 });
  skull.set({ gloss: 1 });
  emitBall(skull, 0, 1.12, 0.95, 0.1, 0.06, 0.16, DARK, 6, 9);
  for (const s of [-1, 1]) {
    skull.set({ gloss: 0.7 });
    emitBall(skull, s * 1.02, 0.46, 0.85, 0.16, 0.24, 0.26, C(0x4c564c), 8, 12);
    skull.set({ gloss: 1 });
    emitBall(skull, s * 1.12, 0.47, 0.88, 0.1, 0.15, 0.17, C(0x9aa39a), 8, 12);
  }
  const lip = new Geo(),
    ring: RGB[] = [];
  for (let i = 0; i <= 28; i++) ring.push([Math.sin((i / 28) * TAU) * 1.36, Math.cos((i / 28) * TAU) * 1.36, 0]);
  lip.set({ gloss: 0.8 });
  emitTube(lip, ring, [0.17, 0.17], 12, () => C(0x7b4a42), 3);
  for (let i = 0; i < 60; i++) {
    // Oral papillae: a fringe of soft feelers.
    const a = (i / 60) * TAU,
      R = 1.42 + (i % 2) * 0.06;
    emitHorn(lip, [Math.sin(a) * R, Math.cos(a) * R, 0.04], [Math.sin(a) * 0.55, Math.cos(a) * 0.55, 1], 0.26 + (i % 3) * 0.07, 0.055, [Math.sin(a), Math.cos(a), 0], 0.7, 4, 6, C(0x7a463f), C(0xc49a88));
  }
  const sleeve: Surf = (u, v, o) => {
    const a = v * TAU,
      R = lerp(1.4, 1.1, smooth(0, 0.8, u)) + 0.022 * Math.sin(u * 40);
    o[0] = Math.sin(a) * R;
    o[1] = Math.cos(a) * R;
    o[2] = -0.02 - u * 1.25;
    o[3] = Math.sin(a);
    o[4] = Math.cos(a);
    o[5] = 0.2;
  };
  lip.set({ gloss: 0.62 });
  emitSkin(lip, sleeve, 26, 52, 0, 1, -0.5, 0.5, (u, v) => mix3(mix3(C(0x7b4a42), C(0x3a453d), smooth(0.02, 0.3, u)), C(0x7d7767), smooth(0.25, 0.42, Math.abs(v)) * 0.7));
  const cone: Surf = (u, v, o) => {
    const a = v * TAU,
      R = lerp(1.34, 0.24, Math.pow(u, 0.72));
    o[0] = Math.sin(a) * R;
    o[1] = Math.cos(a) * R;
    o[2] = 0.02 - 1.55 * Math.pow(u, 1.25);
    o[3] = -Math.sin(a) * 0.7;
    o[4] = -Math.cos(a) * 0.7;
    o[5] = 0.7;
  };
  lip.set({ gloss: 0.9 });
  emitSkin(lip, cone, 26, 56, 0, 1, -0.5, 0.5, (u, v) => mul3(mix3(C(0x8d4038), DARK, smooth(0.3, 1, u)), 0.82 + 0.18 * Math.cos(v * TAU * 28)));
  const whorl = (R: number, n: number, l: number) => {
    const g = new Geo();
    g.set({ gloss: 0.75 });
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU;
      emitBall(g, Math.sin(a) * R, Math.cos(a) * R, 0, l * 0.4, l * 0.4, l * 0.22, C(0x7a3029), 4, 8);
      emitHorn(g, [Math.sin(a) * R, Math.cos(a) * R, 0], [-Math.sin(a) * 0.75, -Math.cos(a) * 0.75, 0.75], l * (0.86 + 0.2 * Math.sin(i * 2.1)), l * 0.27, [-Math.sin(a), -Math.cos(a), -0.4], 0.8, 6, 8, C(0xa8762f), C(0xf0dba2));
    }
    return g.build();
  };
  const tongue = new Geo();
  tongue.set({ gloss: 0.9 });
  emitTube(tongue, [[0, 0, -0.9], [0, 0, -0.2], [0, 0, 0.12]], [0.24, 0.22, 0.17], 12, () => C(0x7a2f2c), 5);
  for (const s of [-1, 1]) for (let k = 0; k < 4; k++) emitHorn(tongue, [s * 0.09, -0.15 + k * 0.1, 0.1], [s * 0.5, 0, 1], 0.24, 0.055, [-s, 0, 0], 0.6, 4, 6, C(0xa8762f), C(0xf0dba2));
  const parts: Record<string, Part> = { skull: { geo: skull.build() }, lip: { geo: lip.build(), at: [0, 0, 2.36] }, tongue: { geo: tongue.build(), at: [0, 0, 1.1] } };
  const R = [1.2, 1.02, 0.84, 0.66, 0.49, 0.34],
    Z = [2.3, 2.16, 1.98, 1.78, 1.54, 1.26],
    N = [26, 24, 20, 16, 12, 8],
    LN = [0.24, 0.27, 0.28, 0.27, 0.24, 0.2];
  R.forEach((q, i) => (parts["w" + i] = { geo: whorl(q, N[i], LN[i]), at: [0, 0, Z[i]] }));
  return {
    parts,
    mouth: [0, 0, 2.2],
    length: 2.6,
    eye: { iris: 0x889088, inner: 0xb0b8b0, slit: false },
    pose: (o, p) => {
      // Relaxed, the disc folds to a vertical slit; it blooms open to strike.
      const open = 0.22 + 0.78 * p.gape,
        beat = 0.02 * Math.sin(p.time * 2.4),
        sx = lerp(0.76, 1.1, open) + beat,
        sy = lerp(0.88, 1.1, open) - beat * 0.5;
      o.lip.scale.set(sx, sy, lerp(1.25, 1, open));
      for (let i = 0; i < 6; i++) {
        const w = o["w" + i],
          t = i / 5,
          k = lerp(sx, 1, t * 0.35),
          grind = p.gape * (0.25 + 0.5 * t);
        w.scale.set(k, lerp(sy, 1, t * 0.35), 1);
        w.rotation.z = (i % 2 ? -1 : 1) * (Math.sin(p.time * 3.1 + i * 0.7) * 0.12 + grind * Math.sin(p.time * 7 + i) * 0.35 + p.snap * 0.4);
        w.position.z = Z[i] + 0.16 * p.snap * (1 - t) - 0.1 * (1 - open);
      }
      o.tongue.position.z = 1.05 + 0.7 * p.snap + 0.12 * Math.sin(p.time * 5) * p.gape;
    },
  };
}

// --------------------------------------------------------------------------- Rimefang
function rimefang(): HeadDef {
  const r = new Rng(59),
    hide = C(0x18222a),
    horn0 = C(0x25333c),
    horn1 = C(0xd6e6ec);
  const up: Sec[] = [
    [3.0, -0.3, 0.08, 0.1, 0.06],
    [2.78, -0.08, 0.36, 0.34, 0.24],
    [2.2, 0.06, 0.66, 0.56, 0.24],
    [1.4, 0.16, 0.98, 0.76, 0.28],
    [0.6, 0.18, 1.28, 0.9, 0.34],
    [-0.2, 0.08, 1.3, 1.06, 0.6],
    [-1.0, 0, 1.06, 1.08, 0.95],
    [-1.7, 0, 0.94, 0.98, 0.88],
  ];
  const paint = (u: number, v: number): RGB => {
    const a = Math.abs(v);
    let c = mix3(C(0x2b4654), C(0xb4c9d3), smooth(0.05, 0.22, a));
    if (Math.abs(a - 0.12) < 0.03 && u > 0.2) c = C(0x101c24);
    return mul3(c, r.range(0.82, 1.14));
  };
  const edge = (c: RGB) => mix3(c, C(0xeef5f7), 0.36);
  const su = loft(up),
    skull = new Geo();
  shell(skull, su, hide, 0.262, true, (u) => mix3(C(0x5d2f3c), C(0x8c5560), smooth(0.6, 0, u)), C(0x5f7a86));
  skull.set({ ns: 1 });
  cover(skull, su, { rows: 15, cols: 12, u0: 0.1, v0: -0.25, v1: 0.25, bias: 1.1, style: { shape: "hex", keel: 0.24, tilt: 0.19, dome: 0.14, thick: 0.15 }, color: paint, edge });
  // Beak ridge and overhung tip.
  skull.set({ gloss: 0.55 });
  emitHorn(skull, [0, 0.36, 2.35], [0, -0.05, 1], 1.35, 0.3, [0, -1, 0], 1.0, 14, 12, C(0x3d4f59), C(0xc9d9df), 0.7, 3);
  toothRow(skull, su, 0.272, 0.1, 0.62, 12, (t) => 0.46 - 0.2 * Math.abs(t - 0.25), 0.06, -1, 0.12, C(0x8d9aa0), C(0xf3f8fa));
  for (const s of [-1, 1]) {
    skull.set({ gloss: 0.5 });
    emitHorn(skull, [s * 0.62, 0.92, 0.25], [s * 0.42, 0.52, -1], 3.4, 0.33, [0, 1, 0.1], 0.85, 22, 13, horn0, horn1, 0.85, 11);
    emitHorn(skull, [s * 1.02, 0.52, 0.2], [s * 0.85, 0.14, -1], 2.3, 0.25, [-s, 0.3, 0], 0.7, 16, 11, horn0, horn1, 0.85, 8);
    emitHorn(skull, [s * 1.12, 0.02, 0.35], [s * 1, -0.25, -0.75], 1.4, 0.19, [-s, -0.2, 0.4], 0.6, 11, 9, horn0, horn1, 0.85, 6);
    emitHorn(skull, [s * 0.5, 0.66, 1.75], [s * 0.45, 0.6, -0.7], 0.8, 0.17, [0, 0, -1], 0.4, 7, 9, horn0, horn1, 0.7, 3);
    for (let k = 0; k < 9; k++) {
      // Ice-quill ruff behind the jaw.
      const a = -0.55 + k * 0.24;
      emitHorn(skull, [s * Math.cos(a) * 1.18, Math.sin(a) * 1.05 + 0.05, -0.35], [s * Math.cos(a), Math.sin(a), -0.75], 1.25 + 0.35 * Math.sin(k * 1.9), 0.075, [0, 0, -1], 0.35, 6, 6, C(0x31505f), C(0xeaf5f9), 0.6);
    }
    skull.set({ gloss: 0.35 });
    emitBall(skull, s * 0.86, 0.5, 1.42, 0.27, 0.24, 0.36, C(0x1b2830), 8, 12);
    emitBall(skull, s * 0.7, 0.48, 1.98, 0.17, 0.15, 0.22, C(0x1b2830), 8, 12);
    skull.set({ gloss: 0.8 });
    emitBall(skull, s * 0.24, 0.22, 2.72, 0.06, 0.05, 0.1, DARK, 6, 8);
  }
  // Each half of the lower jaw is its own bone; they split apart at full gape.
  const half = (s: number) => {
    const g = new Geo();
    const f = loft(
      [
        [2.62, 0.05, 0.09, 0.05, 0.08],
        [2.3, 0, 0.21, 0.09, 0.2],
        [1.5, -0.08, 0.36, 0.12, 0.34],
        [0.6, -0.12, 0.52, 0.13, 0.44],
        [-0.3, -0.06, 0.56, 0.13, 0.5],
        [-0.9, 0, 0.5, 0.1, 0.5],
      ],
      s * 0.36,
    );
    shell(g, f, hide, 0.25, false, () => C(0x5d2f3c));
    g.set({ ns: 1 });
    cover(g, f, { rows: 10, cols: 6, u0: 0.06, v0: 0.27, v1: 0.73, style: { shape: "hex", keel: 0.1, tilt: 0.16, thick: 0.14 }, color: (u) => mul3(mix3(C(0xc3d2d7), C(0x6c8794), u), r.range(0.84, 1.1)), edge });
    const o = new Float64Array(6);
    g.set({ gloss: 0.7 });
    for (let i = 0; i < 9; i++) {
      f(0.07 + i * 0.062, s * 0.16, o);
      emitHorn(g, [o[0], o[1], o[2]], [s * 0.16, 1, 0.1], 0.5 - 0.025 * i, 0.07, [0, 0, -1], 0.4, 6, 7, C(0x8d9aa0), C(0xf3f8fa));
    }
    emitHorn(g, [s * 0.36, 0.08, 2.5], [s * 0.1, 0.65, 0.8], 0.62, 0.11, [0, 1, -0.4], 0.8, 8, 8, C(0x8d9aa0), C(0xf3f8fa));
    // Stretch tissue at the hinge.
    g.set({ gloss: 0.9 });
    emitTube(g, [[s * 0.75, 0.25, 0.1], [s * 0.72, 0.1, 0.7], [s * 0.5, 0.02, 1.35]], [0.22, 0.14, 0.05], 8, () => C(0x5a2834), 6, 0.5);
    return g.build();
  };
  const side = (s: number) => {
    const g = new Geo();
    g.set({ gloss: 0.5 });
    emitTube(g, [[0, 0, 0], [s * 0.42, -0.02, 0.6], [s * 0.42, -0.06, 1.3], [s * 0.05, -0.1, 1.95]], [0.27, 0.28, 0.2, 0.03], 12, (t) => mix3(C(0x33505f), C(0xcadbe2), smooth(0.2, 0.9, t)), 9, 0.75);
    g.set({ gloss: 0.7 });
    for (let k = 0; k < 6; k++) emitHorn(g, [s * (0.3 - k * 0.03), -0.05, 0.55 + k * 0.22], [-s, 0.05, 0.35], 0.36 - k * 0.03, 0.07, [0, 0, 1], 0.4, 5, 7, C(0x8d9aa0), C(0xf3f8fa));
    return g.build();
  };
  const tongue = new Geo();
  tongue.set({ gloss: 0.9 });
  emitTube(tongue, [[0, 0, -0.4], [0, 0.1, 0.6], [0, 0.05, 1.5], [0, 0.12, 2]], [0.24, 0.25, 0.17, 0.02], 11, () => C(0x4d2a44), 7, 0.55);
  return {
    parts: {
      skull: { geo: skull.build() },
      jawL: { geo: half(-1), at: [-0.12, -0.36, 0.1] },
      jawR: { geo: half(1), at: [0.12, -0.36, 0.1] },
      sideL: { geo: side(-1), at: [-1.02, -0.12, 0.5] },
      sideR: { geo: side(1), at: [1.02, -0.12, 0.5] },
      tongue: { geo: tongue.build(), at: [0, -0.34, 0.5] },
      eyeL: { geo: eyeBall(0.2), at: [-0.98, 0.52, 1.5], parent: "skull", eye: true },
      eyeR: { geo: eyeBall(0.2), at: [0.98, 0.52, 1.5], parent: "skull", eye: true },
      eye2L: { geo: eyeBall(0.12), at: [-0.78, 0.49, 2.04], parent: "skull", eye: true },
      eye2R: { geo: eyeBall(0.12), at: [0.78, 0.49, 2.04], parent: "skull", eye: true },
    },
    mouth: [0, -0.25, 2.2],
    length: 3.1,
    eye: { iris: 0x7fc4dc, inner: 0xe6f8ff, slit: true },
    pose: (o, p) => {
      const g = p.gape,
        split = smooth(0.35, 1, g);
      o.skull.rotation.x = -0.36 * g + 0.1 * p.snap;
      o.jawL.rotation.set(0.03 + 0.66 * g, -0.42 * split, -0.36 * split);
      o.jawR.rotation.set(0.03 + 0.66 * g, 0.42 * split, 0.36 * split);
      o.sideL.rotation.set(0.12 * g, -0.06 - 0.72 * g + 0.3 * p.snap, 0);
      o.sideR.rotation.set(0.12 * g, 0.06 + 0.72 * g - 0.3 * p.snap, 0);
      o.tongue.rotation.x = 0.03 + 0.38 * g + 0.05 * Math.sin(p.time * 6) * g;
      for (const s of [-1, 1]) {
        const y = s * (0.86 - 0.2 * p.alert) + p.lookX * 0.35;
        (s < 0 ? o.eyeL : o.eyeR).rotation.set(-0.1 - p.lookY * 0.3, y, 0);
        (s < 0 ? o.eye2L : o.eye2R).rotation.set(-0.1 - p.lookY * 0.3, y * 0.8, 0);
      }
    },
  };
}

// --------------------------------------------------------------------------- Abyssal Gulper
function gulper(): HeadDef {
  const r = new Rng(71),
    hide = C(0x0a1015);
  const up: Sec[] = [
    [4.1, 0.02, 0.07, 0.07, 0.05],
    [3.9, 0.04, 0.4, 0.22, 0.1],
    [3.0, 0.12, 0.74, 0.4, 0.14],
    [1.9, 0.22, 0.96, 0.6, 0.18],
    [0.8, 0.24, 1.1, 0.8, 0.3],
    [-0.2, 0.1, 1.06, 1.0, 0.62],
    [-1.0, 0, 0.98, 1.06, 0.96],
    [-1.7, 0, 0.9, 1, 0.94],
  ];
  const lo: Sec[] = [
    [4.0, 0.06, 0.07, 0.04, 0.07],
    [3.75, 0.03, 0.42, 0.07, 0.15],
    [2.8, -0.03, 0.78, 0.08, 0.27],
    [1.6, -0.08, 0.98, 0.1, 0.4],
    [0.5, -0.1, 1.06, 0.1, 0.56],
    [-0.5, -0.04, 1.0, 0.1, 0.7],
    [-1.1, 0, 0.92, 0.1, 0.7],
  ];
  const paint = (u: number, v: number): RGB => mul3(mix3(C(0x101c24), C(0x34525c), smooth(0.08, 0.24, Math.abs(v)) * (1 - 0.4 * u)), r.range(0.8, 1.2));
  const su = loft(up),
    skull = new Geo();
  shell(skull, su, hide, 0.262, true, (u) => mix3(C(0x1d1220), C(0x54303f), smooth(0.7, 0, u)), C(0x22363e));
  skull.set({ ns: 0.9, gloss: 0.3 });
  cover(skull, su, { rows: 17, cols: 11, u0: 0.05, v0: -0.25, v1: 0.25, style: { shape: "round", keel: 0.04, tilt: 0.13, dome: 0.13, thick: 0.1 }, color: paint, edge: (c) => mix3(c, C(0x6a8d92), 0.22) });
  const glass = C(0x9fc0be),
    pale = C(0xeef8f4);
  toothRow(skull, su, 0.272, 0.05, 0.66, 14, (t) => 0.92 - 0.55 * t, 0.05, -1, 0.2, glass, pale);
  for (const s of [-1, 1]) {
    skull.set({ gloss: 0.5 });
    emitBall(skull, s * 0.76, 0.5, 2.35, 0.21, 0.19, 0.25, C(0x16242b), 8, 12);
    // Sub-ocular light organ.
    skull.set({ gloss: 0.8, glow: 0.9 });
    emitTube(skull, [[s * 0.86, 0.26, 2.75], [s * 0.96, 0.22, 2.35], [s * 1.02, 0.24, 1.9]], [0.02, 0.055, 0.02], 7, () => C(0x4fc4b4), 6);
    skull.set({ gloss: 0.6 });
    for (let k = 0; k < 3; k++) emitTube(skull, [[s * (0.3 + k * 0.2), -0.02 + k * 0.05, 3.7 - k * 0.5], [s * (0.7 + k * 0.3), -0.35, 3.9 - k * 0.6], [s * (0.95 + k * 0.4), -1.1 - k * 0.2, 3.5 - k * 0.8]], [0.05, 0.035, 0.008], 6, (t) => mix3(C(0x1b2b33), C(0x6fa09f), t), 7);
  }
  const jaw = new Geo(),
    sl = loft(lo);
  shell(jaw, sl, hide, 0.24, false, (u) => mix3(C(0x1d1220), C(0x54303f), smooth(0.8, 0.1, u)));
  jaw.set({ ns: 0.8, gloss: 0.3 });
  cover(jaw, sl, { rows: 14, cols: 10, u0: 0.05, v0: 0.28, v1: 0.72, style: { shape: "round", keel: 0, tilt: 0.12, dome: 0.12, thick: 0.1 }, color: (_u, v) => mul3(mix3(C(0x4c5c60), C(0x1b2b33), smooth(0.05, 0.2, Math.abs(v - 0.5))), r.range(0.85, 1.12)), edge: (c) => mix3(c, C(0x6a8d92), 0.2) });
  toothRow(jaw, sl, 0.235, 0.04, 0.62, 13, (t) => 1.02 - 0.62 * t, 0.055, 1, 0.22, glass, pale);
  // Pouch: elastic throat that swells as the jaw drops.
  const pouch = new Geo(),
    pf = loft([
      [2.9, -0.1, 0.5, 0.1, 0.12],
      [2.0, -0.1, 0.8, 0.12, 0.62],
      [0.9, -0.08, 0.96, 0.12, 1.0],
      [-0.2, 0, 0.96, 0.12, 1.04],
      [-1.2, 0.1, 0.8, 0.12, 0.8],
    ]);
  pouch.set({ gloss: 0.75 });
  emitSkin(pouch, pf, 30, 40, 0, 1, 0.24, 0.76, (u, v) => mul3(mix3(C(0x3b2632), C(0x1a2228), u), 0.7 + 0.42 * Math.abs(Math.sin(v * 95 + Math.sin(u * 14)))));
  const rod = new Geo();
  rod.set({ gloss: 0.5 });
  emitTube(rod, [[0, 0, 0], [0, 1.0, 0.3], [0, 1.75, 1.2], [0, 1.72, 2.3]], [0.13, 0.085, 0.06, 0.035], 9, (t) => mix3(C(0x16262e), C(0x4a6b70), t), 8);
  const bulb = new Geo();
  bulb.set({ gloss: 0.9, glow: 1.15 });
  emitBall(bulb, 0, 0, 0, 0.2, 0.24, 0.2, C(0x8fe0d0), 12, 16);
  bulb.set({ gloss: 0.6, glow: 0.25 });
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * TAU;
    emitTube(bulb, [[Math.cos(a) * 0.12, -0.18, Math.sin(a) * 0.12], [Math.cos(a) * 0.32, -0.5, Math.sin(a) * 0.32], [Math.cos(a) * 0.26, -0.95, Math.sin(a) * 0.26]], [0.04, 0.025, 0.004], 5, (t) => mix3(C(0x2e5a5c), C(0x8fe0d0), t), 6);
  }
  return {
    parts: {
      skull: { geo: skull.build() },
      jaw: { geo: jaw.build(), at: [0, -0.28, -0.1] },
      pouch: { geo: pouch.build(), at: [0, -0.2, 0], parent: "jaw" },
      rod: { geo: rod.build(), at: [0, 0.82, 1.55], parent: "skull" },
      bulb: { geo: bulb.build(), at: [0, 1.7, 2.35], parent: "rod" },
      eyeL: { geo: eyeBall(0.155), at: [-0.86, 0.52, 2.42], parent: "skull", eye: true },
      eyeR: { geo: eyeBall(0.155), at: [0.86, 0.52, 2.42], parent: "skull", eye: true },
    },
    mouth: [0, -0.4, 2.6],
    length: 4,
    eye: { iris: 0x9fd8cc, inner: 0xffffff, slit: false },
    pose: (o, p) => {
      const g = p.gape;
      o.skull.rotation.x = -0.34 * g + 0.08 * p.snap;
      o.jaw.rotation.x = 0.03 + 1.12 * g;
      o.pouch.scale.set(1 + 0.12 * g, 0.62 + 0.75 * g + 0.04 * Math.sin(p.time * 1.7), 1);
      o.rod.rotation.set(-0.14 + 0.1 * Math.sin(p.time * 1.1) - 0.5 * g, 0.12 * Math.sin(p.time * 0.8), 0);
      o.bulb.rotation.x = 0.2 * Math.sin(p.time * 1.6);
      for (const s of [-1, 1]) (s < 0 ? o.eyeL : o.eyeR).rotation.set(-0.1 - p.lookY * 0.3, s * 0.85 + p.lookX * 0.35, 0);
    },
  };
}

const BUILD: Record<SpeciesId, () => HeadDef> = { basilisk, scolopendra, ironmaw, lamprey, rimefang, gulper };
const cache = new Map<string, HeadDef>();
export function headDef(id: SpeciesId, low = false): HeadDef {
  const key = id + low;
  let d = cache.get(key);
  if (!d) {
    kit.low = low;
    d = BUILD[id]();
    kit.low = false;
    cache.set(key, d);
  }
  return d;
}

export function assembleHead(id: SpeciesId, hide: T.Material, eye: T.Material) {
  const def = headDef(id),
    far = headDef(id, true),
    root = new T.Group(),
    joints: Record<string, T.Object3D> = {};
  for (const [name, p] of Object.entries(def.parts)) {
    const o = p.geo ? new T.Mesh(p.geo, p.eye ? eye : hide) : new T.Group();
    if (p.at) o.position.set(p.at[0], p.at[1], p.at[2]);
    if (p.rotZ) o.rotation.z = p.rotZ;
    o.castShadow = o.receiveShadow = true;
    joints[name] = o;
    (p.parent ? joints[p.parent] : root).add(o);
  }
  let low = false,
    shade = true;
  /** Swap detail and shadow casting by viewing distance. */
  const range = (d: number) => {
    const l = d > (low ? 62 : 72),
      s = d < 130;
    if (l === low && s === shade) return;
    low = l;
    shade = s;
    for (const [name, p] of Object.entries((low ? far : def).parts))
      if (p.geo) {
        const m = joints[name] as T.Mesh;
        m.geometry = p.geo;
        m.castShadow = shade;
      }
  };
  return { root, joints, def, range };
}
export const clampPose = (v: number) => clamp(v, 0, 1);
