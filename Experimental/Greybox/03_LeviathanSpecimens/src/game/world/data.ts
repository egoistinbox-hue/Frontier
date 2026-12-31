/** Static tables: world metrics, surfaces, tyres, vehicle gear, biomes. */

export const WORLD = 480;
export const HALF = WORLD / 2;
export const GRID = 241;
export const CELL = WORLD / (GRID - 1);
export const NAV = 120;
export const NAV_CELL = WORLD / NAV;

export enum Surf {
  Sand,
  Rock,
  Grass,
  Mud,
  Shallow,
  Deep,
  Ice,
  Snow,
  Road,
  Lava,
  Salt,
  Ash,
}
export const SURF_NAMES = [
  "Sand",
  "Rock",
  "Soil",
  "Mud",
  "Shallows",
  "Deep water",
  "Ice",
  "Snow",
  "Asphalt",
  "Lava",
  "Salt",
  "Ash",
];

export type TyreId = "terrain" | "paddle" | "claw" | "stud" | "slick" | "float" | "crawler";
export interface Tyre {
  id: TyreId;
  label: string;
  note: string;
  color: number;
  /** Traction per Surf entry; 0 means the tyre cannot cross that surface. */
  grip: number[];
  top: number;
  climb: number;
  noise: number;
}
//                                sand rock grass mud  shal deep ice  snow road lava salt ash
export const TYRES: Record<TyreId, Tyre> = {
  terrain: { id: "terrain", label: "All-terrain", note: "Balanced everywhere", color: 0x8b9096, grip: [0.74, 0.85, 0.9, 0.52, 0.5, 0, 0.36, 0.62, 0.98, 0, 0.92, 0.72], top: 1, climb: 0.62, noise: 1 },
  paddle: { id: "paddle", label: "Sand paddle", note: "Floats over loose sand and ash", color: 0xe0a04a, grip: [1.14, 0.62, 0.78, 0.7, 0.58, 0, 0.3, 0.92, 0.66, 0, 0.8, 1.08], top: 1.02, climb: 0.8, noise: 1.15 },
  claw: { id: "claw", label: "Mud claw", note: "Self-cleaning lugs for swamp and soil", color: 0x7d9a4c, grip: [0.8, 0.76, 1.06, 1.06, 0.86, 0, 0.32, 0.8, 0.74, 0, 0.8, 0.86], top: 0.97, climb: 0.72, noise: 1.1 },
  stud: { id: "stud", label: "Ice stud", note: "Carbide pins bite ice and packed snow", color: 0x9fd0e6, grip: [0.68, 0.9, 0.86, 0.55, 0.5, 0, 1.04, 1.06, 0.76, 0, 0.88, 0.7], top: 1, climb: 0.74, noise: 1.2 },
  slick: { id: "slick", label: "Road slick", note: "Fastest on asphalt and salt, useless in mud", color: 0xd6473a, grip: [0.48, 0.8, 0.62, 0.3, 0.34, 0, 0.18, 0.34, 1.26, 0, 1.22, 0.46], top: 1.14, climb: 0.5, noise: 0.85 },
  float: { id: "float", label: "Pontoon", note: "Amphibious: crosses deep water", color: 0x3f9fb5, grip: [0.76, 0.66, 0.8, 0.94, 1.06, 0.86, 0.4, 0.78, 0.76, 0, 0.8, 0.74], top: 0.93, climb: 0.55, noise: 0.95 },
  crawler: { id: "crawler", label: "Crawler track", note: "Slow, climbs almost anything", color: 0xb9854c, grip: [0.96, 1.04, 0.98, 0.94, 0.8, 0, 0.7, 0.96, 0.84, 0, 0.9, 0.96], top: 0.84, climb: 1.25, noise: 1.25 },
};
export const TYRE_IDS = Object.keys(TYRES) as TyreId[];

export type GearId = "winch" | "boost" | "smoke" | "decoy" | "emp" | "cloak" | "jump" | "shield" | "amp";
export interface Gear {
  id: GearId;
  label: string;
  note: string;
  color: number;
  cooldown: number;
  charges: number;
}
export const GEAR: Record<GearId, Gear> = {
  winch: { id: "winch", label: "Harpoon winch", note: "Hauls up cliffs, out of pits, or tows a stuck ally", color: 0xe7c25a, cooldown: 4, charges: 99 },
  boost: { id: "boost", label: "Afterburner", note: "Hard acceleration, very loud", color: 0xff7a35, cooldown: 7, charges: 5 },
  smoke: { id: "smoke", label: "Smoke canister", note: "Blocks line of sight, useless against thermal eyes", color: 0xb7bcc2, cooldown: 9, charges: 3 },
  decoy: { id: "decoy", label: "Decoy drone", note: "Drives off making engine noise; packs learn to ignore it", color: 0x8fd15b, cooldown: 12, charges: 2 },
  emp: { id: "emp", label: "EMP mine", note: "Stalls a leviathan's drive for a few seconds", color: 0x63b6ff, cooldown: 14, charges: 2 },
  cloak: { id: "cloak", label: "Silent running", note: "Lights off, motor muted, hard to see", color: 0x8d86d8, cooldown: 14, charges: 3 },
  jump: { id: "jump", label: "Jump jets", note: "Clears bodies, walls and fissures", color: 0xffd37d, cooldown: 6, charges: 5 },
  shield: { id: "shield", label: "Reactive plate", note: "Survives one bite", color: 0x4fd8c0, cooldown: 0, charges: 1 },
  amp: { id: "amp", label: "Sonar amplifier", note: "Longer, quieter sonar pulses", color: 0x46e0ff, cooldown: 0, charges: 99 },
};
export const GEAR_IDS = Object.keys(GEAR) as GearId[];

export type BiomeId =
  | "dunes"
  | "desert"
  | "canyon"
  | "city"
  | "forest"
  | "swamp"
  | "tundra"
  | "volcanic"
  | "isles";
export type TreeKind = "pine" | "broad" | "palm" | "cypress" | "dead" | "cactus" | "snowpine";
export type PillarKind = "mesa" | "hoodoo" | "elder" | "ice" | "basalt" | "stack";
export type CoverKind = "reed" | "fern" | "rockarch" | "drift" | "wreck" | "scrub";

export interface Biome {
  id: BiomeId;
  label: string;
  /** Ground colours: low, mid, high, rock, trail. */
  ground: [number, number, number, number, number];
  dust: number;
  debris: number;
  zenith: number;
  horizon: number;
  fog: number;
  fogDensity: number;
  sun: number;
  sunPower: number;
  hemi: [number, number, number];
  water: [number, number];
  trees: TreeKind[];
  pillar: PillarKind | null;
  cover: CoverKind[];
  portal: number;
  ambient: "sand" | "snow" | "ash" | "pollen" | "mist" | "none";
  names: string[];
}

export const BIOMES: Record<BiomeId, Biome> = {
  dunes: {
    id: "dunes",
    label: "Dune sea",
    ground: [0xb98350, 0xd79f63, 0xeec488, 0x8a5a3c, 0xc99461],
    dust: 0xdcae78,
    debris: 0xc58d55,
    zenith: 0x3f6d9e,
    horizon: 0xf2c68e,
    fog: 0xe4b683,
    fogDensity: 0.0036,
    sun: 0xffd9a0,
    sunPower: 4.4,
    hemi: [0xffe3bd, 0x9a6238, 1.1],
    water: [0x2c7a78, 0x0d3a40],
    trees: ["palm", "cactus"],
    pillar: "mesa",
    cover: ["scrub", "wreck"],
    portal: 0xffb04a,
    ambient: "sand",
    names: ["The Long Slip", "Barchan Reach", "Sifting Basin", "Emberless Dunes", "Drownsand", "Crescent Waste"],
  },
  desert: {
    id: "desert",
    label: "Badland desert",
    ground: [0xc9a98a, 0xb9764c, 0xa65a38, 0x7f4530, 0xd2a277],
    dust: 0xc9956b,
    debris: 0xa9643f,
    zenith: 0x3a78b4,
    horizon: 0xf0d3ac,
    fog: 0xdcae86,
    fogDensity: 0.0029,
    sun: 0xffe6bd,
    sunPower: 4.8,
    hemi: [0xe5e6ea, 0x9a5c3a, 1.05],
    water: [0x3b8a86, 0x15474d],
    trees: ["cactus"],
    pillar: "mesa",
    cover: ["scrub", "rockarch", "wreck"],
    portal: 0xff7d4a,
    ambient: "sand",
    names: ["Saltmarrow Flats", "Redglass Pan", "Kiln Country", "Bonewhite Playa", "Rustwater Wash"],
  },
  canyon: {
    id: "canyon",
    label: "Slot canyon",
    ground: [0xd29a68, 0xb5653f, 0x93452e, 0x86422d, 0xd8a878],
    dust: 0xc88557,
    debris: 0x9a5033,
    zenith: 0x3c79bd,
    horizon: 0xf6c99a,
    fog: 0xd69a70,
    fogDensity: 0.0033,
    sun: 0xffdca8,
    sunPower: 4.8,
    hemi: [0xcfdcf0, 0xa35431, 1.15],
    water: [0x3c8f8a, 0x174c50],
    trees: ["cactus", "dead"],
    pillar: "hoodoo",
    cover: ["rockarch", "scrub"],
    portal: 0xff6a3d,
    ambient: "sand",
    names: ["Echo Narrows", "Copper Bend", "The Split Prow", "Rust Gorge", "Needle Row"],
  },
  city: {
    id: "city",
    label: "Abandoned city",
    ground: [0x5a5d5c, 0x6b6d69, 0x7a7a73, 0x66645f, 0x3b3e42],
    dust: 0xa8a297,
    debris: 0x8d8982,
    zenith: 0x4c6278,
    horizon: 0xd7b99a,
    fog: 0xa9a097,
    fogDensity: 0.0039,
    sun: 0xffd2a1,
    sunPower: 3.9,
    hemi: [0xb9c8da, 0x5b534b, 1.15],
    water: [0x3b5f5e, 0x152b30],
    trees: ["broad"],
    pillar: null,
    cover: ["wreck", "fern"],
    portal: 0x7fb7ff,
    ambient: "none",
    names: ["Vantage Nine", "The Drowned Quarter", "Halden Terminus", "Port Meridian", "Sector Aldous"],
  },
  forest: {
    id: "forest",
    label: "Old-growth forest",
    ground: [0x4a5a2e, 0x5a7038, 0x6d8145, 0x6c675c, 0x7d6545],
    dust: 0x8a7a5a,
    debris: 0x5e4b33,
    zenith: 0x4680a8,
    horizon: 0xdfe3c2,
    fog: 0xa9b79a,
    fogDensity: 0.0044,
    sun: 0xffedc2,
    sunPower: 4.0,
    hemi: [0xbfd8e0, 0x4a5030, 1.2],
    water: [0x3d7f77, 0x12393c],
    trees: ["pine", "broad"],
    pillar: "elder",
    cover: ["fern", "scrub"],
    portal: 0x9be35c,
    ambient: "pollen",
    names: ["Hollowpine", "Greywolf Timber", "The Undergrowth", "Mossgate", "Thornwald"],
  },
  swamp: {
    id: "swamp",
    label: "Blackwater swamp",
    ground: [0x3d3c28, 0x4c5230, 0x5d6638, 0x55524a, 0x6a5b40],
    dust: 0x6f6b52,
    debris: 0x4a4230,
    zenith: 0x4d6a6a,
    horizon: 0xb9c0a0,
    fog: 0x87917a,
    fogDensity: 0.0072,
    sun: 0xf1e6b4,
    sunPower: 2.7,
    hemi: [0xa9bba6, 0x3c3e28, 1.35],
    water: [0x4a5636, 0x161d15],
    trees: ["cypress", "dead"],
    pillar: "elder",
    cover: ["reed", "fern"],
    portal: 0x5fe0b0,
    ambient: "mist",
    names: ["Tarn Hollow", "Gullet Fen", "Slowwater", "The Sump", "Lanternmire"],
  },
  tundra: {
    id: "tundra",
    label: "Shelf ice",
    ground: [0xb8cbd6, 0xdde6ea, 0xf3f6f6, 0x6f7a82, 0xc4d0d6],
    dust: 0xe6eef2,
    debris: 0xcfdde4,
    zenith: 0x35618c,
    horizon: 0xe9d8cf,
    fog: 0xc3d0da,
    fogDensity: 0.0042,
    sun: 0xffe2c8,
    sunPower: 3.3,
    hemi: [0xc4dcf2, 0x8b99a4, 1.0],
    water: [0x6fb4cc, 0x1c4d68],
    trees: ["snowpine"],
    pillar: "ice",
    cover: ["drift", "wreck"],
    portal: 0x86e4ff,
    ambient: "snow",
    names: ["Cold Harbour", "The Calving Line", "Whiteout Shelf", "Station Kestrel", "Blueglass"],
  },
  volcanic: {
    id: "volcanic",
    label: "Volcanic field",
    ground: [0x453e3b, 0x5a504b, 0x6f625a, 0x4a4446, 0x7f6e61],
    dust: 0x7a6a61,
    debris: 0x4a4240,
    zenith: 0x2a2c38,
    horizon: 0xc4663a,
    fog: 0x75564a,
    fogDensity: 0.0046,
    sun: 0xffb987,
    sunPower: 3.1,
    hemi: [0x9a8a90, 0x5a2a18, 1.25],
    water: [0xff5a14, 0x5a0f04],
    trees: ["dead"],
    pillar: "basalt",
    cover: ["rockarch", "wreck"],
    portal: 0xff4a2a,
    ambient: "ash",
    names: ["Cinder Shelf", "The Forge Mouth", "Obsidian Run", "Ashfall Caldera", "Blackglass"],
  },
  isles: {
    id: "isles",
    label: "Drowned isles",
    ground: [0xdcc79a, 0x86a05a, 0x9db26a, 0x77736a, 0xd9bd8a],
    dust: 0xd9c9a4,
    debris: 0xa79a7c,
    zenith: 0x2f7fc0,
    horizon: 0xd9ecee,
    fog: 0xaed0d8,
    fogDensity: 0.0032,
    sun: 0xfff0cf,
    sunPower: 4.4,
    hemi: [0xc6e6f4, 0x6f7a58, 1.1],
    water: [0x2fb0ac, 0x0b4560],
    trees: ["palm", "broad"],
    pillar: "stack",
    cover: ["scrub", "wreck", "fern"],
    portal: 0x4fd8ff,
    ambient: "none",
    names: ["Lowtide Chain", "The Teeth", "Harrow Sound", "Shoalbreak", "Anchorlost"],
  },
};
export const BIOME_IDS = Object.keys(BIOMES) as BiomeId[];

export type DifficultyId = "drift" | "hunt" | "apex" | "nightmare";
export interface Difficulty {
  id: DifficultyId;
  label: string;
  note: string;
  /** Leviathans per level, before stage scaling. */
  count: [number, number];
  sight: number;
  fov: number;
  hearing: number;
  /** Seconds from first detection to commitment. */
  reaction: number;
  /** 0 = aims where you are, 1 = perfect lead. */
  lead: number;
  speed: number;
  memory: number;
  /** Seconds it keeps hold of a chosen target without sensing it. */
  grip: number;
  /** Extra burrow strikes before it changes approach. */
  persist: number;
  tokens: number;
  telegraph: number;
  damage: number;
  abilities: [number, number];
  coordination: number;
}
export const DIFFICULTIES: Record<DifficultyId, Difficulty> = {
  drift: { id: "drift", label: "Drift", note: "Small groups, short memory, long warnings", count: [2, 3], sight: 0.75, fov: 0.85, hearing: 0.7, reaction: 1.5, lead: 0.35, speed: 0.86, memory: 9, grip: 9, persist: 0, tokens: 1, telegraph: 1.5, damage: 0.55, abilities: [1, 1], coordination: 0.15 },
  hunt: { id: "hunt", label: "Hunt", note: "Small packs that share sightings", count: [3, 4], sight: 1, fov: 1, hearing: 1, reaction: 0.9, lead: 0.62, speed: 1, memory: 16, grip: 14, persist: 1, tokens: 1, telegraph: 1.05, damage: 0.8, abilities: [1, 2], coordination: 0.55 },
  apex: { id: "apex", label: "Apex", note: "They ring you in, take turns and rarely let go", count: [4, 5], sight: 1.15, fov: 1.08, hearing: 1.2, reaction: 0.55, lead: 0.82, speed: 1.1, memory: 26, grip: 20, persist: 1, tokens: 2, telegraph: 0.75, damage: 1, abilities: [2, 3], coordination: 0.85 },
  nightmare: { id: "nightmare", label: "Nightmare", note: "Full packs, long memory, counters to your habits", count: [5, 6], sight: 1.3, fov: 1.15, hearing: 1.45, reaction: 0.3, lead: 0.95, speed: 1.18, memory: 40, grip: 28, persist: 2, tokens: 3, telegraph: 0.55, damage: 1.15, abilities: [3, 4], coordination: 1 },
};
