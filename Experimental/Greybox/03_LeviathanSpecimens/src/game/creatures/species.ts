import { clamp, Rng } from "../core/util";
import type { BiomeId, Difficulty } from "../world/data";

export type SpeciesId = "reaver" | "kraken" | "scyther" | "bloom" | "titan" | "lamprey" | "maelstrom" | "pyre";
/** Attack a species is built around. */
export type Signature = "fire" | "vacuum" | null;
export type AbilityId = "seismic" | "thermal" | "echo" | "lure" | "quake" | "cloak" | "jam" | "call";

export const ABILITIES: Record<AbilityId, { label: string; note: string }> = {
  seismic: { label: "Seismic plate", note: "Feels wheels through the ground. Standing still defeats it." },
  thermal: { label: "Thermal eyes", note: "Sees through smoke. Cover still works." },
  echo: { label: "Echo pulse", note: "Periodic ping that finds parked vehicles in the open." },
  lure: { label: "Mimic lure", note: "Dangles a fake pickup above its hiding place." },
  quake: { label: "Quake slam", note: "Shockwave that cracks the ground and throws vehicles." },
  cloak: { label: "Optical hide", note: "Runs dark and nearly invisible while it waits." },
  jam: { label: "Jamming roar", note: "Knocks out sonar and gear for a few seconds." },
  call: { label: "Pack call", note: "Shares what it sees across the whole level." },
};

export interface Species {
  id: SpeciesId;
  name: string;
  maw: string;
  body: string;
  segs: [number, number];
  radius: [number, number];
  /** Segment pitch in body radii. */
  pitch: number;
  headScale: number;
  neck: number;
  taper: number;
  /** m/s on the surface, underground, in water */
  speed: [number, number, number];
  turn: number;
  /** Tightest bend in body radii before plates would meet. */
  bend: number;
  burrow: number;
  swim: number;
  climb: number;
  smash: number;
  weave: number;
  /** Ride height above ground in radii. */
  ride: number;
  fov: number;
  sight: number;
  hearing: number;
  aggression: number;
  patience: number;
  social: number;
  curiosity: number;
  affinity: Partial<Record<BiomeId, number>>;
  signature: Signature;
  abilities: AbilityId[];
  jaws: [number, number];
  plates: [number, number];
  /** armour, accent, frame, steel, rubber, teeth, glow, throat */
  paints: number[][];
}

export const SPECIES: Record<SpeciesId, Species> = {
  reaver: {
    id: "reaver",
    name: "Reaver",
    maw: "Radial claw maw: hinged grab arms close over three counter-rotating grinder rings",
    body: "Overlapping ring armour on an exposed hydraulic spine",
    segs: [46, 58],
    radius: [2.3, 2.9],
    pitch: 0.76,
    headScale: 1.12,
    neck: 0.84,
    taper: 2.6,
    speed: [16.5, 22, 12],
    turn: 1.5,
    bend: 5,
    burrow: 1,
    swim: 0.35,
    climb: 0.55,
    smash: 0.8,
    weave: 0.5,
    ride: 0.86,
    fov: 100,
    sight: 78,
    hearing: 0.8,
    aggression: 0.8,
    patience: 0.45,
    social: 0.7,
    curiosity: 0.6,
    affinity: { dunes: 1.4, desert: 1.2, canyon: 1, volcanic: 0.9, city: 0.7, forest: 0.5, tundra: 0.6, isles: 0.4, swamp: 0.3 },
    signature: null,
    abilities: ["seismic", "quake", "call", "echo", "thermal"],
    jaws: [5, 7],
    plates: [7, 9],
    paints: [
      [0x6a3a22, 0xc98a3c, 0x24211f, 0xb9b2a6, 0x141212, 0xcabfa6, 0xff6a1a, 0x3a1510],
      [0x4a4f45, 0x9c5a2a, 0x1e2020, 0xa9aba6, 0x121312, 0xd1c6ab, 0xffa02a, 0x3a1812],
      [0x7a6a52, 0x3a2f28, 0x232120, 0xb7ad9c, 0x151311, 0xd8ccb0, 0xff4a1e, 0x44160f],
    ],
  },
  kraken: {
    id: "kraken",
    name: "Drownhand Kraken",
    maw: "Crown of grasping arms, lined with magnetic clamps, that drags prey onto a shearing beak",
    body: "Mantle plates over a row of oar fins that ripple when it swims",
    segs: [42, 52],
    radius: [2.2, 2.8],
    pitch: 0.7,
    headScale: 1.14,
    neck: 0.9,
    taper: 2,
    speed: [14.5, 18, 25],
    turn: 1.5,
    bend: 4.4,
    burrow: 0.65,
    swim: 1,
    climb: 0.6,
    smash: 0.5,
    weave: 0.6,
    ride: 0.84,
    fov: 130,
    sight: 72,
    hearing: 0.9,
    aggression: 0.7,
    patience: 0.85,
    social: 0.75,
    curiosity: 0.5,
    affinity: { swamp: 1.9, isles: 1.9, tundra: 0.8, forest: 0.7, city: 0.5 },
    signature: null,
    abilities: ["lure", "cloak", "call", "echo", "jam"],
    jaws: [7, 9],
    plates: [5, 5],
    paints: [
      [0x23435f, 0xd9775a, 0x1a2026, 0xa9b6bd, 0x11161b, 0xe9dcc2, 0x5df0ff, 0x6a1f3a],
      [0x5e3050, 0xe0b35c, 0x201a22, 0xb3adb5, 0x141016, 0xeadfc6, 0x8dffcf, 0x7a2038],
      [0x2f5f52, 0xc9d2b0, 0x18201d, 0xa7b3ad, 0x0f1513, 0xe6dcc0, 0xffd24a, 0x5f1d2c],
    ],
  },
  scyther: {
    id: "scyther",
    name: "Scythe Centipede",
    maw: "Lateral sickle mandibles feed a pair of horizontal crusher rollers",
    body: "Flat tergite plates on dozens of independently stepping legs",
    segs: [40, 52],
    radius: [1.7, 2.2],
    pitch: 0.92,
    headScale: 1.2,
    neck: 0.92,
    taper: 5,
    speed: [21, 17, 9],
    turn: 2.15,
    bend: 4.8,
    burrow: 0.55,
    swim: 0.2,
    climb: 1,
    smash: 0.25,
    weave: 1,
    ride: 0.92,
    fov: 150,
    sight: 84,
    hearing: 0.6,
    aggression: 0.85,
    patience: 0.55,
    social: 0.85,
    curiosity: 0.8,
    affinity: { forest: 1.6, canyon: 1.5, city: 1.4, volcanic: 0.8, desert: 0.7, tundra: 0.8, dunes: 0.3, isles: 0.4 },
    signature: null,
    abilities: ["call", "thermal", "jam", "echo", "cloak"],
    jaws: [2, 2],
    plates: [1, 1],
    paints: [
      [0xb98a1c, 0x1c1c1e, 0x26262a, 0xb4b6ba, 0x121214, 0xe8e2cf, 0xff2a1a, 0x4a1414],
      [0xd4d0c4, 0x8c1f1a, 0x2a2a2d, 0xc0c2c6, 0x141416, 0x3a3634, 0xff3b2a, 0x511512],
      [0x23302b, 0xd0702a, 0x1f2324, 0xaab0ae, 0x101213, 0xe6ddc6, 0xffb21a, 0x4b1d12],
    ],
  },
  bloom: {
    id: "bloom",
    name: "Bloom Stalker",
    maw: "Closed lance that splits into toothed petals around a telescoping inner jaw",
    body: "Bladed shingles that lie flat to hide and flare when it commits",
    segs: [48, 62],
    radius: [1.7, 2.25],
    pitch: 0.72,
    headScale: 1.1,
    neck: 0.8,
    taper: 2.2,
    speed: [18, 19, 15],
    turn: 1.95,
    bend: 4.8,
    burrow: 0.75,
    swim: 0.6,
    climb: 0.85,
    smash: 0.3,
    weave: 0.95,
    ride: 0.82,
    fov: 90,
    sight: 92,
    hearing: 1,
    aggression: 0.55,
    patience: 1,
    social: 0.35,
    curiosity: 0.7,
    affinity: { city: 1.2, forest: 1.3, tundra: 1.1, canyon: 1, volcanic: 1, swamp: 0.9, isles: 0.6, dunes: 0.6, desert: 0.7 },
    signature: null,
    abilities: ["cloak", "echo", "thermal", "jam", "seismic"],
    jaws: [3, 5],
    plates: [3, 3],
    paints: [
      [0x17181d, 0x4c2f6b, 0x16161a, 0x9aa0ac, 0x0b0b0d, 0xd9cfd8, 0xc04dff, 0x5a1238],
      [0x20262b, 0x7c1f2c, 0x17191c, 0xa4abb2, 0x0c0d0e, 0xe2d8cd, 0xff2d55, 0x641022],
      [0x2c2f2a, 0x2f6a5e, 0x191b19, 0xa9ada6, 0x0d0e0d, 0xdcd8c4, 0x3dffb0, 0x43212e],
    ],
  },
  titan: {
    id: "titan",
    name: "Bore Titan",
    maw: "Tri-cone rock bit that swings apart to expose an auger-fed crusher throat",
    body: "Octagonal drum segments with hydraulic gripper shoes and exhaust stacks",
    segs: [30, 38],
    radius: [3, 3.7],
    pitch: 0.98,
    headScale: 1.08,
    neck: 0.96,
    taper: 6,
    speed: [13.5, 19, 8],
    turn: 1.05,
    bend: 6,
    burrow: 1,
    swim: 0.1,
    climb: 0.25,
    smash: 1,
    weave: 0,
    ride: 0.94,
    fov: 80,
    sight: 60,
    hearing: 1.15,
    aggression: 0.75,
    patience: 0.35,
    social: 0.5,
    curiosity: 0.45,
    affinity: { city: 1.7, volcanic: 1.4, tundra: 1.1, canyon: 0.9, desert: 1, dunes: 0.8, forest: 0.4 },
    signature: null,
    abilities: ["seismic", "quake", "jam", "call", "thermal"],
    jaws: [3, 4],
    plates: [4, 4],
    paints: [
      [0xc7781a, 0x1d1d1f, 0x2b2b2d, 0xaeb0b2, 0x131314, 0xb9b4a4, 0xffc04a, 0x2f1a10],
      [0x8f9394, 0xc23a1c, 0x2a2b2d, 0xb8babc, 0x131314, 0xc4bfae, 0xff7a2a, 0x331611],
      [0x55603f, 0xd9a52a, 0x25271f, 0xa8aa9c, 0x121310, 0xc9c2a8, 0xfff0a0, 0x2f1d10],
    ],
  },
  lamprey: {
    id: "lamprey",
    name: "Vortex Lamprey",
    maw: "Flared suction disc, ringed with hooked teeth, sealed by an iris shutter",
    body: "Ribbed bellows between clamp rings, with working gill louvres",
    segs: [50, 64],
    radius: [1.9, 2.5],
    pitch: 0.6,
    headScale: 1.1,
    neck: 0.8,
    taper: 1.7,
    speed: [14.5, 19, 21],
    turn: 1.7,
    bend: 4.4,
    burrow: 0.85,
    swim: 0.95,
    climb: 0.6,
    smash: 0.4,
    weave: 0.75,
    ride: 0.8,
    fov: 70,
    sight: 44,
    hearing: 1.4,
    aggression: 0.7,
    patience: 0.7,
    social: 0.6,
    curiosity: 0.75,
    affinity: { swamp: 1.4, tundra: 1.4, isles: 1.2, dunes: 0.9, volcanic: 0.6, forest: 0.6, desert: 0.6 },
    signature: null,
    abilities: ["seismic", "echo", "call", "lure", "quake"],
    jaws: [8, 11],
    plates: [8, 8],
    paints: [
      [0x5b6a72, 0xb0473a, 0x262a2d, 0xb2bac0, 0x15181a, 0xe4dcc8, 0x58c8ff, 0x7a1f2a],
      [0x70604e, 0x2d4c55, 0x272420, 0xb5ada2, 0x161412, 0xe9dfc6, 0xffd24a, 0x7d2620],
      [0x3b3f52, 0xc9a35a, 0x22232a, 0xaeb2c0, 0x121318, 0xe2dccb, 0x7a8bff, 0x6d1a36],
    ],
  },
  maelstrom: {
    id: "maelstrom",
    name: "Maelstrom",
    maw: "Telescoping intake with a flared bell and two contra-rotating fans. It swallows whatever the airflow lifts",
    body: "Stacked cowls over a ribbed hose, broken up by filter drums that vent what it breathes in",
    segs: [40, 50],
    radius: [2.4, 3],
    pitch: 0.74,
    headScale: 1.16,
    neck: 0.94,
    taper: 3,
    speed: [14.5, 19, 13],
    turn: 1.35,
    bend: 5,
    burrow: 0.8,
    swim: 0.5,
    climb: 0.4,
    smash: 0.7,
    weave: 0.2,
    ride: 0.92,
    fov: 100,
    sight: 74,
    hearing: 1,
    aggression: 0.75,
    patience: 0.5,
    social: 0.7,
    curiosity: 0.6,
    affinity: { desert: 1.6, forest: 1.4, dunes: 1.2, city: 1.2, tundra: 1, canyon: 0.8, isles: 0.8, swamp: 0.6 },
    signature: "vacuum",
    abilities: ["seismic", "call", "echo", "jam", "quake"],
    jaws: [11, 14],
    plates: [6, 6],
    paints: [
      [0xd8d3c4, 0x2f6f7d, 0x2a2d30, 0xc2c6c9, 0x17191b, 0xcfcabb, 0x6fd8ff, 0x2b3338],
      [0xb5452c, 0xe2ddd0, 0x2a2828, 0xbdbdbb, 0x171616, 0xd0c8b4, 0xffb84a, 0x33231f],
      [0x51603d, 0xd7a93c, 0x23261f, 0xadb0a3, 0x13150f, 0xcbc4ab, 0x9dff6a, 0x272b20],
    ],
  },
  pyre: {
    id: "pyre",
    name: "Cinder Wyrm",
    maw: "Clamshell blast doors swing clear of a gimballed flame nozzle ringed with pilot burners",
    body: "Radiator fins and fuel drums. A pressure glow runs up the body before every breath",
    segs: [40, 50],
    radius: [2.4, 3],
    pitch: 0.82,
    headScale: 1.14,
    neck: 0.9,
    taper: 3.2,
    speed: [15.5, 19, 7],
    turn: 1.45,
    bend: 5.2,
    burrow: 0.85,
    swim: 0,
    climb: 0.55,
    smash: 0.7,
    weave: 0.25,
    ride: 0.9,
    fov: 112,
    sight: 88,
    hearing: 0.8,
    aggression: 0.9,
    patience: 0.4,
    social: 0.75,
    curiosity: 0.55,
    affinity: { volcanic: 2.2, canyon: 1.3, desert: 1.2, forest: 1.2, city: 1, dunes: 0.9, tundra: 0.9 },
    signature: "fire",
    abilities: ["thermal", "seismic", "call", "quake", "jam"],
    jaws: [5, 7],
    plates: [6, 6],
    paints: [
      [0x403937, 0xc9541f, 0x221f1f, 0xa8a09a, 0x131111, 0xb7a58a, 0xff8a2a, 0x3a120a],
      [0x74211a, 0x2f2a29, 0x241f1e, 0xada49b, 0x141110, 0xc9b594, 0xffc23a, 0x42140a],
      [0x5c5852, 0xd9a43a, 0x262321, 0xb3aba2, 0x151311, 0xc2b08e, 0xff5a22, 0x38150c],
    ],
  },
};
export const SPECIES_IDS = Object.keys(SPECIES) as SpeciesId[];

/** Shape genes, shared by every individual of a species within a run (one geometry per strain). */
export interface Strain {
  species: SpeciesId;
  key: string;
  label: string;
  jaws: number;
  plates: number;
  spikes: number;
  crest: number;
  eyes: number;
  /** every n-th segment is the heavy variant */
  cadence: number;
}
export interface Genome {
  strain: Strain;
  name: string;
  segs: number;
  R: number;
  paint: number[];
  abilities: AbilityId[];
  fov: number;
  hearing: number;
  speed: number;
  aggression: number;
  patience: number;
  social: number;
  curiosity: number;
  phase: number;
}

const EPITHETS = ["Ferric", "Pale", "Barbed", "Sullen", "Greater", "Hollow", "Scoured", "Royal", "Blunt", "Riven", "Glass", "Old"];
export function makeStrain(species: SpeciesId, r: Rng): Strain {
  const s = SPECIES[species];
  return {
    species,
    key: species + ":" + r.key,
    label: r.pick(EPITHETS) + " " + s.name,
    jaws: r.int(s.jaws[0], s.jaws[1]),
    plates: r.int(s.plates[0], s.plates[1]),
    spikes: r.int(1, 3),
    crest: r.range(0.6, 1.3),
    eyes: r.int(2, 4),
    cadence: r.int(3, 5),
  };
}

const NAMES = ["Ashmaw", "Tidebreaker", "Old Hunger", "Kessandra", "Vex", "Grindle", "Morrow", "Low Bell", "Sable", "Thresher", "Undertow", "Cairn", "Hush", "Marrowline", "Ironsong", "Widow Nine", "Skarn", "Oblique", "Dredge", "Lantern", "Quarrel", "Nadir", "Brack", "Tumult", "Gallows", "Perdita", "Slag", "Wormwood", "Kindly", "Srepth"];
export function makeGenome(strain: Strain, d: Difficulty, r: Rng, taken: Set<string>): Genome {
  const s = SPECIES[strain.species];
  let name = r.pick(NAMES);
  for (let k = 0; taken.has(name) && k < 60; k++) name = r.pick(NAMES);
  taken.add(name);
  const paint = [...r.pick(s.paints)];
  // Individual hue drift on the two armour colours.
  for (const k of [0, 1]) paint[k] = drift(paint[k], r);
  const pool = r.shuffle([...s.abilities]);
  const j = (v: number, a = 0.14) => clamp(v * (1 + r.gauss() * a), 0, 2);
  return {
    strain,
    name,
    segs: r.int(s.segs[0], s.segs[1]),
    R: r.range(s.radius[0], s.radius[1]),
    paint,
    abilities: pool.slice(0, r.int(d.abilities[0], d.abilities[1])),
    fov: clamp(s.fov * (1 + r.gauss() * 0.08), 40, 200),
    hearing: j(s.hearing),
    speed: r.range(0.92, 1.1),
    aggression: j(s.aggression, 0.2),
    patience: j(s.patience, 0.2),
    social: j(s.social, 0.25),
    curiosity: j(s.curiosity, 0.2),
    phase: r.range(0, 100),
  };
}
function drift(c: number, r: Rng) {
  const k = 1 + r.gauss() * 0.16,
    w = r.gauss() * 0.08;
  const f = (v: number, m: number) => clamp(Math.round(v * k * m), 0, 255);
  return (f((c >> 16) & 255, 1 + w) << 16) | (f((c >> 8) & 255, 1) << 8) | f(c & 255, 1 - w);
}

/** How far a rearing or turning neck carries the head from its resting place, in metres. */
export function neckPose(raise: number, gaze: number, R: number) {
  const a = Math.abs(gaze),
    k = Math.min(1, Math.max(0, (a - 0.12) / 0.4));
  return { up: raise * R * 3.6, back: raise * R * 2.2, side: Math.sin(gaze) * R * 4.2 * k * k * (3 - 2 * k) };
}
/** Radius along the body, 0 = neck, 1 = tail tip. */
export function bodyProfile(s: Species, u: number) {
  const neck = s.neck + (1 - s.neck) * Math.min(1, u / 0.14);
  return neck * (1 - 0.8 * Math.pow(u, s.taper));
}

/** Arc-length offsets of every body segment behind the head. */
export function segmentOffsets(g: Genome) {
  const s = SPECIES[g.strain.species],
    off = new Float32Array(g.segs),
    rad = new Float32Array(g.segs);
  let d = g.R * s.headScale * 0.86;
  for (let i = 0; i < g.segs; i++) {
    const r = g.R * bodyProfile(s, i / (g.segs - 1));
    rad[i] = r;
    const half = (r * s.pitch) / 2;
    d += half;
    off[i] = d;
    d += half;
  }
  return { off, rad, length: d };
}
