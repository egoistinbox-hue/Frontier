/** Six Leviathan species: body plans, scale coats, colour and hunting temperament. */
import * as T from "three";
import { clamp, lerp, Rng, smooth, TAU } from "../core";
import { emitHorn, emitScale, emitSkin, Geo, hex3, mix3, mul3, RGB, ScaleStyle, Shape, Surf } from "./geo";

export type SpeciesId = "basilisk" | "scolopendra" | "ironmaw" | "lamprey" | "rimefang" | "gulper";
export type Ability = "roar" | "quake" | "spit" | "quills" | "surge" | "veil";

export const ABILITY_LABEL: Record<Ability, string> = {
  roar: "Pressure roar",
  quake: "Ground quake",
  spit: "Venom lob",
  quills: "Quill volley",
  surge: "Arc surge",
  veil: "Dust veil",
};

export interface Species {
  id: SpeciesId;
  name: string;
  latin: string;
  note: string;
  mouth: string;
  length: number;
  radius: number;
  /** Relative radius along the body, 0 = neck. */
  profile: (s: number) => number;
  /** Half width, dorsal rise, ventral drop, squareness. */
  section: [number, number, number, number];
  biomes: number[];
  aquatic: boolean;
  burrow: boolean;
  climb: boolean;
  legs: number;
  pack: [number, number];
  speed: number;
  patrol: number;
  turn: number;
  /** Serpentine heading swing (radians) and wavelength (body radii). */
  weave: [number, number];
  /** Senses: sight, hearing, ground vibration. */
  senses: [number, number, number];
  abilities: Ability[];
  tilt: number;
  rough: number;
  metal: number;
  glow: RGB;
  spit: RGB;
  chart: string;
}

const neck = (s: number, n: number, full: number) => lerp(n, 1, smooth(0, full, s));
const tail = (s: number, from: number, end: number, p = 1) => lerp(1, end, Math.pow(smooth(from, 1, s), p));

export const SPECIES: Record<SpeciesId, Species> = {
  basilisk: {
    id: "basilisk",
    name: "Basilisk",
    latin: "Coluber regnans",
    note: "Ambush climber. Coils on towers, reads the field, then strikes along the shortest line.",
    mouth: "Hinged skull with folding fangs",
    length: 88,
    radius: 2.35,
    profile: (s) => neck(s, 0.66, 0.16) * tail(s, 0.42, 0.05, 0.9),
    section: [1, 1, 0.86, 0.94],
    biomes: [1, 0, 4],
    aquatic: false,
    burrow: true,
    climb: true,
    legs: 0,
    pack: [2, 3],
    speed: 1.03,
    patrol: 15,
    turn: 4.2,
    weave: [0.6, 17],
    senses: [250, 120, 90],
    abilities: ["spit", "veil", "roar"],
    tilt: 0.19,
    rough: 0.42,
    metal: 0.06,
    glow: [0, 0, 0],
    spit: [0.62, 0.74, 0.2],
    chart: "#9fb04a",
  },
  scolopendra: {
    id: "scolopendra",
    name: "Scolopendra",
    latin: "Myriapoda gigas",
    note: "Armoured pursuit runner. Forty-four planted legs, no terrain slows it down.",
    mouth: "Venom forcipules over paired mandibles",
    length: 74,
    radius: 1.95,
    profile: (s) => neck(s, 0.86, 0.06) * tail(s, 0.72, 0.5, 1),
    section: [1.42, 0.62, 0.5, 0.8],
    biomes: [4, 1, 0],
    aquatic: false,
    burrow: true,
    climb: true,
    legs: 22,
    pack: [2, 4],
    speed: 1.1,
    patrol: 17,
    turn: 4,
    weave: [0.42, 21],
    senses: [170, 150, 200],
    abilities: ["spit", "surge"],
    tilt: 0.1,
    rough: 0.3,
    metal: 0.04,
    glow: [0, 0, 0],
    spit: [0.9, 0.5, 0.12],
    chart: "#d2622a",
  },
  ironmaw: {
    id: "ironmaw",
    name: "Ironmaw",
    latin: "Vermis ferratus",
    note: "Deep borer. Feels engines through bedrock and comes up underneath them.",
    mouth: "Six jointed jaws around counter-rotating crushers",
    length: 98,
    radius: 3,
    profile: (s) => neck(s, 0.94, 0.08) * tail(s, 0.5, 0.2, 1.1),
    section: [1, 1, 0.96, 0.98],
    biomes: [0, 4, 3],
    aquatic: false,
    burrow: true,
    climb: false,
    legs: 0,
    pack: [1, 3],
    speed: 0.98,
    patrol: 13,
    turn: 4.4,
    weave: [0.4, 19],
    senses: [120, 160, 280],
    abilities: ["quake", "roar"],
    tilt: 0.16,
    rough: 0.5,
    metal: 0.32,
    glow: [1, 0.3, 0.06],
    spit: [0.6, 0.45, 0.3],
    chart: "#b9865a",
  },
  lamprey: {
    id: "lamprey",
    name: "Sump Lamprey",
    latin: "Petromyzon fossor",
    note: "Blind. Holds under shallow water, tracks pressure waves, clamps on and does not let go.",
    mouth: "Funnel disc of nested tooth whorls",
    length: 66,
    radius: 2.1,
    profile: (s) => neck(s, 0.96, 0.05) * tail(s, 0.46, 0.07, 0.95),
    section: [0.94, 1.02, 0.98, 1],
    biomes: [2],
    aquatic: true,
    burrow: false,
    climb: false,
    legs: 0,
    pack: [2, 4],
    speed: 1.04,
    patrol: 12,
    turn: 4,
    weave: [0.5, 16],
    senses: [60, 210, 240],
    abilities: ["veil", "roar"],
    tilt: 0.13,
    rough: 0.2,
    metal: 0.02,
    glow: [0, 0, 0],
    spit: [0.3, 0.42, 0.36],
    chart: "#6f9a92",
  },
  rimefang: {
    id: "rimefang",
    name: "Rimefang",
    latin: "Draco pruinosus",
    note: "Pack tactician. Herds racers off the main line and into its partners.",
    mouth: "Beaked skull with a splitting four-part jaw",
    length: 84,
    radius: 2.5,
    profile: (s) => neck(s, 0.7, 0.18) * tail(s, 0.45, 0.06, 0.95),
    section: [1, 1.06, 0.88, 0.9],
    biomes: [3, 0],
    aquatic: false,
    burrow: true,
    climb: true,
    legs: 0,
    pack: [2, 4],
    speed: 1.05,
    patrol: 15,
    turn: 4.2,
    weave: [0.52, 18],
    senses: [230, 150, 110],
    abilities: ["quills", "roar"],
    tilt: 0.2,
    rough: 0.36,
    metal: 0.05,
    glow: [0, 0, 0],
    spit: [0.72, 0.88, 1],
    chart: "#a9c4d6",
  },
  gulper: {
    id: "gulper",
    name: "Abyssal Gulper",
    latin: "Eurypharynx rex",
    note: "Trails a lit lure at the surface. The jaw is a third of what you can see.",
    mouth: "Unhinging pouch jaw with needle teeth",
    length: 78,
    radius: 2.3,
    profile: (s) => neck(s, 0.95, 0.05) * tail(s, 0.16, 0.05, 0.72),
    section: [0.88, 1.06, 1, 1],
    biomes: [2],
    aquatic: true,
    burrow: false,
    climb: false,
    legs: 0,
    pack: [1, 2],
    speed: 1,
    patrol: 11,
    turn: 4,
    weave: [0.5, 17],
    senses: [200, 160, 160],
    abilities: ["surge", "veil"],
    tilt: 0.12,
    rough: 0.28,
    metal: 0.05,
    glow: [0.32, 0.85, 0.75],
    spit: [0.4, 0.9, 0.85],
    chart: "#4f8f9c",
  },
};

// ---------------------------------------------------------------------------- colour
interface Coat {
  scale: (s: number, v: number, i: number, r: Rng) => RGB;
  edge: (c: RGB) => RGB;
  belly: RGB;
  skin: RGB;
}
const C = (h: number) => hex3(h);
const COATS: Record<SpeciesId, Coat> = {
  basilisk: {
    scale: (s, v, i, r) => {
      const a = Math.abs(v),
        saddle = Math.cos(i * 0.3 + 0.7 * Math.sin(i * 0.11)) - a * 5.2 + 0.35,
        ring = Math.abs(saddle);
      let c = saddle > 0.1 ? C(0x2a2a1c) : C(0x716c47);
      if (ring < 0.16) c = C(0xb39c66);
      c = mix3(c, C(0xcfc18c), smooth(0.25, 0.36, a) * 0.75);
      c = mix3(c, C(0x1f1f15), smooth(0.7, 1, s) * 0.6);
      return mul3(c, r.range(0.78, 1.18));
    },
    edge: (c) => mix3(mul3(c, 0.6), C(0xb7a877), 0.2),
    belly: C(0xc9b98a),
    skin: C(0x1a1a12),
  },
  scolopendra: {
    scale: (s, v, _i, r) => mul3(mix3(mix3(C(0x5e1609), C(0x2a0b08), smooth(0.1, 0.9, s)), C(0xb0471a), smooth(0.13, 0.27, Math.abs(v)) * 0.75), r.range(0.92, 1.1)),
    edge: (c) => mix3(mul3(c, 0.4), C(0xd08a3a), 0.16),
    belly: C(0xa9672f),
    skin: C(0x3a1d10),
  },
  ironmaw: {
    scale: (s, v, i, r) => mul3(mix3(mix3(C(0x4d423c), C(0x2a2628), clamp(0.5 + 0.5 * Math.sin(i * 1.9) + s * 0.3, 0, 1)), C(0x8d6a45), 0.22 * smooth(0.1, 0.45, Math.abs(v))), r.range(0.8, 1.2)),
    edge: (c) => mix3(c, C(0xa98a68), 0.42),
    belly: C(0x6d5746),
    skin: C(0x150f0e),
  },
  lamprey: {
    scale: (s, v, i, r) => {
      const a = Math.abs(v),
        spot = Math.sin(i * 0.83 + a * 31) * Math.sin(i * 0.31 - a * 17);
      let c = mix3(C(0x2e3b34), C(0x59655a), smooth(-0.2, 0.7, spot));
      c = mix3(c, C(0xa79f8b), smooth(0.24, 0.42, a));
      return mul3(mix3(c, C(0x20271f), s * 0.35), r.range(0.86, 1.12));
    },
    edge: (c) => mul3(c, 0.72),
    belly: C(0xb3a692),
    skin: C(0x2a2f28),
  },
  rimefang: {
    scale: (s, v, i, r) => {
      const a = Math.abs(v);
      let c = mix3(C(0x35505f), C(0xb9cdd6), smooth(0.06, 0.3, a));
      const bar = smooth(0.35, 0.8, Math.sin(i * 0.42 + a * 4));
      c = mix3(c, C(0x16252f), bar * 0.7 * (1 - smooth(0.24, 0.36, a)));
      return mul3(mix3(c, C(0xdfeaee), smooth(0.8, 1, s) * 0.5), r.range(0.84, 1.14));
    },
    edge: (c) => mix3(c, C(0xeef5f7), 0.38),
    belly: C(0xd3dcdc),
    skin: C(0x18222a),
  },
  gulper: {
    scale: (s, v, i, r) => mul3(mix3(mix3(C(0x0f1a22), C(0x263f49), smooth(0.2, 0.9, Math.sin(i * 0.37 + v * 9) * 0.5 + 0.5)), C(0x5d6f70), smooth(0.28, 0.44, Math.abs(v)) * 0.6), r.range(0.82, 1.18) * (1 - 0.3 * s)),
    edge: (c) => mix3(c, C(0x6a8d92), 0.2),
    belly: C(0x59666a),
    skin: C(0x080c10),
  },
};

// ---------------------------------------------------------------------------- bodies
function bodySurface(sp: Species): { surf: Surf; around: (u: number) => number; r: (u: number) => number } {
  // Arc-length table keeps plate widths equal around non-circular sections.
  const N = 256,
    [sx, st, sb, pw] = sp.section,
    ang = new Float64Array(N + 1),
    S = (x: number) => Math.sign(x) * Math.pow(Math.abs(x), pw);
  const X = (a: number) => sx * S(Math.sin(a)),
    Y = (a: number) => (Math.cos(a) > 0 ? st : sb) * S(Math.cos(a));
  const cum = [0];
  for (let i = 1; i <= 2048; i++) {
    const a = ((i - 1) / 2048) * Math.PI,
      b = (i / 2048) * Math.PI;
    cum.push(cum[i - 1] + Math.hypot(X(b) - X(a), Y(b) - Y(a)));
  }
  const half = cum[2048];
  for (let i = 0, j = 0; i <= N; i++) {
    const t = (i / N) * half;
    while (j < 2047 && cum[j + 1] < t) j++;
    ang[i] = ((j + (t - cum[j]) / Math.max(1e-9, cum[j + 1] - cum[j])) / 2048) * Math.PI;
  }
  const angle = (v: number) => {
    const w = (((v + 0.5) % 1) + 1) % 1 - 0.5,
      a = Math.min(1, Math.abs(w) * 2) * N,
      i = Math.min(N - 1, Math.floor(a));
    return Math.sign(w) * lerp(ang[i], ang[i + 1], a - i);
  };
  const r = (u: number) => sp.radius * sp.profile(clamp(u / sp.length, 0, 1));
  const surf: Surf = (u, v, o) => {
    const R = r(u),
      a = angle(v),
      e = 0.02;
    const x = X(a),
      y = Y(a);
    let nx = Y(a - e) - Y(a + e),
      ny = X(a + e) - X(a - e);
    const l = Math.hypot(nx, ny) || 1;
    nx /= l;
    ny /= l;
    const dr = (r(u + 0.4) - r(u - 0.4)) / 0.8,
      m = Math.sqrt(1 + dr * dr);
    o[0] = x * R;
    o[1] = y * R;
    o[2] = -u;
    o[3] = nx / m;
    o[4] = ny / m;
    o[5] = dr / m;
  };
  return { surf, around: (u) => 2 * half * r(u), r };
}

interface CoatPlan {
  /** Scale length in metres at full girth. */
  size: number;
  shape: Shape;
  cols: number;
  overlap: number;
  dome: number;
  keel: number;
  thick: number;
  span: number;
  scutes: number;
}
const PLAN: Record<Exclude<SpeciesId, "scolopendra">, CoatPlan> = {
  basilisk: { size: 1.3, shape: "lance", cols: 21, overlap: 1.78, dome: 0.12, keel: 0.17, thick: 0.13, span: 0.365, scutes: 1 },
  ironmaw: { size: 2.5, shape: "hex", cols: 14, overlap: 1.55, dome: 0.16, keel: 0.13, thick: 0.16, span: 0.5, scutes: 0 },
  lamprey: { size: 1.08, shape: "round", cols: 24, overlap: 1.7, dome: 0.1, keel: 0, thick: 0.08, span: 0.5, scutes: 0 },
  rimefang: { size: 1.75, shape: "hex", cols: 17, overlap: 1.7, dome: 0.12, keel: 0.2, thick: 0.13, span: 0.37, scutes: 1 },
  gulper: { size: 1.45, shape: "round", cols: 19, overlap: 1.62, dome: 0.12, keel: 0.05, thick: 0.08, span: 0.42, scutes: 1 },
};

export function buildBody(id: SpeciesId, level: number): T.BufferGeometry {
  const high = level > 1,
    some = level > 0,
    sp = SPECIES[id],
    g = new Geo(),
    coat = COATS[id],
    rng = new Rng(4242 + id.length * 77),
    { surf, r } = bodySurface(sp),
    L = sp.length;
  const S = new Float64Array(6);
  // Interstitial skin: seen between plates and where rows spread on the outside of a bend.
  g.set({ gloss: id === "lamprey" ? 0.7 : 0.25 });
  emitSkin(g, surf, high ? 130 : some ? 100 : 60, high ? 30 : some ? 20 : 14, 0, L, -0.5, 0.5, (_u, v) => mix3(coat.skin, mul3(coat.belly, 0.42), smooth(0.3, 0.45, Math.abs(v))), 0.03, true);

  const base: ScaleStyle = { cols: high ? 7 : some ? 5 : 3, rows: high ? 6 : some ? 4 : 3, shape: "lance", tilt: sp.tilt, dome: 0.1, keel: 0.1, thick: 0.1, rim: some, base: 0.012 };

  if (id === "scolopendra") buildCentipede(g, surf, base, coat, some, rng);
  else {
    const p = PLAN[id];
    let u = 0.15,
      i = 0;
    while (u < L * 0.985) {
      const k = clamp(r(u) / sp.radius, 0.12, 1),
        len = p.size * lerp(0.42, 1, k),
        pitch = len / p.overlap,
        s = u / L;
      const step = (p.span * 2) / p.cols,
        off = i & 1 ? 0.5 : 0;
      const wid = (Math.PI * 2 * r(u) * sp.section[0] * step) / 2;
      const st: ScaleStyle = { ...base, shape: p.shape, dome: p.dome, keel: p.keel, thick: p.thick };
      const n = p.span >= 0.5 ? p.cols : p.cols + (i & 1 ? 0 : 1);
      g.set({ ns: 1, gloss: id === "lamprey" ? 0.55 : id === "gulper" ? 0.3 : 0 });
      for (let j = 0; j < n; j++) {
        const v = p.span >= 0.5 ? -0.5 + step * (j + off) : -p.span + step * (j + (i & 1 ? 0.5 : 0));
        let c = coat.scale(s, v, i, rng);
        // Photophores along the lateral line of the deep-water species.
        const lit = id === "gulper" && i % 3 === 0 && Math.abs(Math.abs(v) - 0.27) < step * 0.5;
        if (lit) {
          g.glow = 0.9;
          c = [0.3, 0.8, 0.72];
        }
        const mid = Math.abs(v) < step * 0.55;
        const big = mid && (id === "rimefang" || id === "ironmaw");
        emitScale(g, surf, u, v, len, step * 0.488, len, wid, big ? { ...st, keel: st.keel * 1.7 } : st, c, coat.edge(c), rng.int(0, 3), true);
        g.glow = 0;
      }
      if (p.scutes) {
        // One broad ventral shield per row, overlapping rearwards.
        const v = 0.5,
          dv = 0.5 - p.span + 0.004;
        g.set({ ns: 0.6, gloss: 0.18 });
        const c = mul3(coat.belly, rng.range(0.82, 1.06));
        emitScale(g, surf, u, v, len, dv, len, wid * 1.4, { ...st, cols: high ? 11 : some ? 9 : 5, shape: "plate", keel: 0, dome: 0.03, thick: 0.08 }, c, mul3(c, 0.62), i & 3, true);
      }
      u += pitch;
      i++;
    }
  }

  // Species furniture. Everything is anchored to one spine station, so nothing shears.
  const at = (u: number, v: number) => {
    surf(u, v, S);
    g.s = u;
    g.f = 0;
    return S;
  };
  if (id === "ironmaw")
    for (let u = 4, i = 0; u < L * 0.94; u += 3.4, i++)
      for (let j = 0; j < 4; j++) {
        const v = j * 0.25 + 0.0625 + (i & 1 ? 0.125 : 0) - 0.5;
        at(u, v);
        g.set({ gloss: 0.2 });
        const k = r(u) * (j === 1 || j === 2 ? 0.52 : 0.3);
        emitHorn(g, [S[0], S[1], S[2]], [S[3], S[4], -1.15], k * 1.7, k * 0.3, [S[3], S[4], 0.4], -0.5, some ? 6 : 3, some ? 7 : 4, C(0x3b3130), C(0xb39e86), 0.8, 3);
      }
  if (id === "rimefang")
    for (let u = 2.2, i = 0; u < L * 0.9; u += 1.55, i++) {
      const k = r(u) * (0.75 + 0.35 * Math.sin(i * 1.3)) * lerp(1.25, 0.8, u / L);
      for (const o of i % 2 ? [-0.035, 0.035] : [0]) {
        at(u, o);
        g.set({ gloss: 0.62 });
        emitHorn(g, [S[0], S[1] - 0.05, S[2]], [S[3] + o * 6, S[4], -1.05], k * (o ? 0.85 : 1.25), k * 0.1, [0, 0, -1], 0.35, some ? 7 : 3, some ? 6 : 4, C(0x2c4552), C(0xe6f2f7), 0.7);
      }
    }
  if (id === "basilisk")
    for (let u = 1, i = 0; u < L * 0.5; u += 1.46, i++) {
      at(u, 0);
      g.set({ gloss: 0.2 });
      const k = r(u) * 0.3 * (1 - 0.5 * smooth(0, 0.5, u / L));
      emitHorn(g, [0, S[1], S[2]], [0, 1, -1.3], k * 1.6, k * 0.42, [0, 0, -1], 0.5, some ? 6 : 3, some ? 6 : 4, C(0x2a2f1a), C(0x9a8a55), 0.42);
    }
  if (id === "gulper" || id === "lamprey") {
    // Continuous fin fold. Negative hinge distance tells the shader to ripple it.
    const fin = (v: number, a: number, b: number, h: (t: number) => number, c0: RGB, c1: RGB) => {
      const n = some ? 90 : 36,
        rows = some ? 5 : 2,
        first = g.p.length / 3;
      g.set({ gloss: 0.5 });
      for (let i = 0; i <= n; i++) {
        const t = i / n,
          u = lerp(a, b, t) * L;
        surf(u, v, S);
        g.s = u;
        for (let j = 0; j <= rows; j++) {
          const q = j / rows,
            H = h(t) * (0.9 + 0.1 * Math.cos(i * 1.9)) * q;
          g.f = -H;
          const rib = i % 3 === 0 ? 1.5 : 1;
          g.v(S[0] + S[3] * (H - 0.1), S[1] + S[4] * (H - 0.1), S[2] - H * 0.55, mix3(c0, c1, q), rib);
        }
      }
      for (let i = 1; i <= n; i++)
        for (let j = 1; j <= rows; j++) {
          const q = first + (i - 1) * (rows + 1) + j - 1;
          g.quad(q, q + 1, q + rows + 2, q + rows + 1);
        }
    };
    const arch = (t: number) => Math.sin(Math.PI * clamp(t, 0, 1)) ** 0.6;
    if (id === "gulper") {
      fin(0, 0.1, 0.99, (t) => 2.7 * arch(t) * (1 - 0.35 * t), C(0x15262e), C(0x4f7f86));
      fin(0.5, 0.3, 0.99, (t) => 1.7 * arch(t), C(0x15262e), C(0x3b636a));
    } else {
      fin(0, 0.42, 0.7, (t) => 1.5 * arch(t), C(0x39443c), C(0x7f8872));
      fin(0, 0.72, 1, (t) => 2.1 * arch(t * 0.85), C(0x39443c), C(0x7f8872));
      fin(0.5, 0.76, 1, (t) => 1.4 * arch(t * 0.85), C(0x39443c), C(0x7f8872));
    }
    if (id === "lamprey")
      for (const side of [-1, 1])
        for (let i = 0; i < 7; i++) {
          at(1.6 + i * 1.5, side * 0.235);
          g.set({ gloss: 0.8 });
          emitBall(g, S, 0.36, C(0x7d6a5c));
          emitBall(g, [S[0] + S[3] * 0.1, S[1] + S[4] * 0.1, S[2] - 0.05], 0.25, C(0x0d0705));
        }
  }
  return g.build();
}
function emitBall(g: Geo, p: ArrayLike<number>, r: number, c: RGB) {
  const first = g.p.length / 3;
  for (let i = 0; i <= 6; i++)
    for (let j = 0; j <= 10; j++) {
      const a = (i / 6) * Math.PI,
        b = (j / 10) * TAU;
      g.v(p[0] + r * 0.55 * Math.sin(a) * Math.cos(b), p[1] + r * Math.cos(a), p[2] + r * 0.8 * Math.sin(a) * Math.sin(b), c);
    }
  for (let i = 1; i <= 6; i++)
    for (let j = 1; j <= 10; j++) {
      const a = first + (i - 1) * 11 + j - 1;
      g.quad(a, a + 1, a + 12, a + 11);
    }
}

/** Tergites, sternites and pleura. One rigid plate per segment, each sliding under the one ahead. */
function buildCentipede(g: Geo, surf: Surf, base: ScaleStyle, coat: Coat, high: boolean, rng: Rng) {
  const sp = SPECIES.scolopendra,
    n = sp.legs + 2,
    pitch = sp.length / n,
    S = new Float64Array(6);
  for (let i = 0; i < n; i++) {
    const u = i * pitch,
      s = u / sp.length,
      R = sp.radius * sp.profile(s),
      len = pitch * 1.24;
    const c = coat.scale(s, 0, i, rng),
      rim = coat.scale(s, 0.27, i, rng);
    g.set({ ns: 0.55, gloss: 0.42 });
    // Dorsal shield with paired sulci, built from a main plate and two raised lateral margins.
    emitScale(g, surf, u, 0, len, 0.262, len, R * 1.2, { ...base, cols: high ? 19 : 7, rows: high ? 9 : 3, shape: "plate", tilt: 0.105, dome: 0.03, keel: 0.035, thick: 0.095, base: 0.05 }, c, rim, i & 3, true);
    for (const side of [-1, 1]) {
      emitScale(g, surf, u + len * 0.06, side * 0.2, len * 0.86, 0.034, len * 0.86, R * 0.3, { ...base, cols: high ? 7 : 3, rows: high ? 7 : 3, shape: "lance", tilt: 0.12, dome: 0.3, keel: 0, thick: 0.1, base: 0.12 }, mix3(rim, C(0xd0661f), 0.35), rim, (i + 1) & 3, true);
      // Pleural sclerites around the leg sockets.
      g.set({ ns: 0.8, gloss: 0.3 });
      for (let k = 0; k < (high ? 4 : 2); k++)
        emitScale(g, surf, u + pitch * (0.08 + k * (high ? 0.23 : 0.46)), side * (0.292 + (k & 1) * 0.024), pitch * 0.4, 0.024, pitch * 0.4, R * 0.2, { ...base, shape: "round", tilt: 0.14, dome: 0.22, keel: 0, thick: 0.1, base: 0.02 }, mul3(C(0x8a3c17), rng.range(0.7, 1.1)), C(0x33120a), k & 3, true);
      if (i > 0 && i <= sp.legs) {
        surf(u + pitch * 0.5, side * 0.272, S);
        g.s = u + pitch * 0.5;
        g.f = 0;
        g.set({ gloss: 0.5 });
        emitHorn(g, [S[0] * 0.86, S[1], S[2]], [side, -0.18, 0], R * 0.42, R * 0.34, [0, 1, 0], 0.01, 4, high ? 10 : 5, C(0x5a1d0b), C(0xb9511c), 0.9);
      }
      g.set({ ns: 0.55, gloss: 0.42 });
    }
    g.set({ ns: 0.5, gloss: 0.3 });
    const b = mul3(coat.belly, rng.range(0.85, 1.05));
    emitScale(g, surf, u, 0.5, len, 0.165, len, R * 0.8, { ...base, cols: high ? 11 : 5, rows: high ? 6 : 3, shape: "plate", tilt: 0.09, dome: 0.02, keel: 0, thick: 0.08, base: 0.03 }, b, mul3(b, 0.55), (i + 2) & 3, true);
  }
  // Ultimate legs: the raised, spined tail pincers.
  const u = sp.length - 0.8;
  for (const side of [-1, 1]) {
    g.s = u;
    g.f = 0;
    g.set({ gloss: 0.5 });
    emitHorn(g, [side * 0.75, 0.1, -u], [side * 0.55, 0.42, -1], 9.5, 0.52, [side * -0.4, -0.35, 0], 0.55, high ? 14 : 5, high ? 9 : 5, C(0x7a2a0e), C(0x1a0907), 0.85, 5);
    for (let k = 0; k < 5; k++) emitHorn(g, [side * (1.1 + k * 0.46), 0.5 + k * 0.4, -u - 1.1 - k * 1.05], [side * -0.7, 0.5, -0.8], 0.6, 0.12, [0, 1, 0], 0.3, 3, 5, C(0x5a1d0b), C(0x120605));
  }
}
