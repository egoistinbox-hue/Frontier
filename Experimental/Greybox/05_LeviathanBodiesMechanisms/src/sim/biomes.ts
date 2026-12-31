// Biome data shared by the simulation (surfaces, props) and the renderer (palette, light).

export type BiomeId = 'city' | 'forest' | 'swamp' | 'dunes' | 'canyon' | 'glacier' | 'ashlands' | 'coast';

export const SAND = 0, ROCK = 1, MUD = 2, ICE = 3, ASPHALT = 4, GRASS = 5, ASH = 6;
export const SURFACE_NAMES = ['sand', 'rock', 'mud', 'ice', 'asphalt', 'grass', 'ash'];

export type TyreId = 'all' | 'slick' | 'paddle' | 'mud' | 'crawler' | 'studded';
/** Grip per surface: sand, rock, mud, ice, asphalt, grass, ash. */
export const TYRES: Record<TyreId, { name: string; grip: number[] }> = {
  all: { name: 'All-terrain', grip: [0.74, 0.78, 0.68, 0.54, 0.86, 0.86, 0.76] },
  slick: { name: 'Slicks', grip: [0.5, 0.66, 0.44, 0.42, 1.16, 0.66, 0.56] },
  paddle: { name: 'Sand paddles', grip: [1.1, 0.68, 0.76, 0.52, 0.7, 0.78, 1.04] },
  mud: { name: 'Mud terrains', grip: [0.78, 0.76, 1.06, 0.54, 0.74, 1.0, 0.82] },
  crawler: { name: 'Rock crawlers', grip: [0.72, 1.1, 0.82, 0.6, 0.76, 0.88, 0.84] },
  studded: { name: 'Ice studs', grip: [0.64, 0.84, 0.68, 1.1, 0.68, 0.82, 0.78] },
};

export type ModId = 'winch' | 'fans' | 'boost' | 'decoy' | 'smoke' | 'cloak' | 'flare' | 'armour' | 'deepsonar';
export const MODS: Record<ModId, { name: string; cd: number; use: string }> = {
  winch: { name: 'Winch', cd: 5, use: 'Climbs cliffs, slings the car clear, or hauls it over a closed ring' },
  fans: { name: 'Lift fans', cd: 0, use: 'Crosses water and leaves no ground vibration' },
  boost: { name: 'Booster', cd: 9, use: 'Burst of speed that can jump a closed ring, but very loud' },
  decoy: { name: 'Noise decoy', cd: 15, use: 'Lures anything that hunts by sound' },
  smoke: { name: 'Smoke screen', cd: 14, use: 'Breaks line of sight' },
  cloak: { name: 'Optic cloak', cd: 18, use: 'Nearly invisible while moving slowly' },
  flare: { name: 'Blinding flare', cd: 17, use: 'Blinds a leviathan that is looking at it' },
  armour: { name: 'Bite armour', cd: 0, use: 'Absorbs one bite, then breaks' },
  deepsonar: { name: 'Deep sonar', cd: 0, use: 'Longer range, faster recharge' },
};

export interface Biome {
  id: BiomeId;
  name: string;
  names: string[];
  surf: number;
  alt: number;
  water: number | null;
  lava?: boolean;
  sky: { top: number; mid: number; low: number; sun: number; sunI: number; el: number; amb: number; fog: number; fogD: number; cloud: number };
  ground: { a: number; b: number; c: number; cliff: number; deep: number };
  dust: number;
  facet: number;
  waterCol: number;
  column: 'rock' | 'tree' | 'tower' | 'ice' | 'basalt' | 'stack';
  tree: 'pine' | 'cypress' | 'palm' | 'cactus' | 'dead' | 'none';
  trees: number;
  rocks: number;
  houses: number;
  hide: 'thicket' | 'arch' | 'garage';
  tyre: TyreId;
}

export const BIOMES: Record<BiomeId, Biome> = {
  dunes: {
    id: 'dunes', name: 'Dune sea', names: ['Glass Erg', 'Long Shadow Dunes', 'The Slipface', 'Barchan Reach'],
    surf: SAND, alt: ROCK, water: null,
    sky: { top: 0x4a73a6, mid: 0xb9b3a4, low: 0xffcf94, sun: 0xffd29a, sunI: 4.4, el: 17, amb: 0xc9b49c, fog: 0xe9bd8c, fogD: 0.0029, cloud: 0.35 },
    ground: { a: 0xd39a5f, b: 0xbd7d47, c: 0xe6b77d, cliff: 0xa4623a, deep: 0x4a2814 },
    dust: 0xdcae7a, facet: 0.12, waterCol: 0x4d7f86, column: 'rock', tree: 'cactus', trees: 34, rocks: 40, houses: 5, hide: 'arch', tyre: 'paddle',
  },
  canyon: {
    id: 'canyon', name: 'Canyon', names: ['Copper Narrows', 'Rust Gorge', 'Echo Pass', 'Split Prow'],
    surf: ROCK, alt: SAND, water: null,
    sky: { top: 0x3f78b2, mid: 0xa9bfca, low: 0xf4d6ab, sun: 0xffebd0, sunI: 4.4, el: 33, amb: 0xb9a490, fog: 0xd8ad86, fogD: 0.0026, cloud: 0.25 },
    ground: { a: 0xb58259, b: 0x9a6846, c: 0xcda57c, cliff: 0x8f5238, deep: 0x33190d },
    dust: 0xcb9468, facet: 0.75, waterCol: 0x4d7f86, column: 'rock', tree: 'dead', trees: 30, rocks: 60, houses: 4, hide: 'arch', tyre: 'crawler',
  },
  forest: {
    id: 'forest', name: 'Old forest', names: ['Hollow Pines', 'Greywood', 'The Antler Woods', 'Moss Cathedral'],
    surf: GRASS, alt: MUD, water: -4.2,
    sky: { top: 0x5f8dab, mid: 0xb3c4bd, low: 0xf0dfb4, sun: 0xffe6b8, sunI: 3.6, el: 27, amb: 0x8fa38f, fog: 0xb6c1ab, fogD: 0.0042, cloud: 0.5 },
    ground: { a: 0x5c6a38, b: 0x46552d, c: 0x7f7b46, cliff: 0x6b665a, deep: 0x21190f },
    dust: 0x8c7b5c, facet: 0.45, waterCol: 0x2f5a5c, column: 'tree', tree: 'pine', trees: 430, rocks: 46, houses: 6, hide: 'thicket', tyre: 'mud',
  },
  swamp: {
    id: 'swamp', name: 'Swamp', names: ['Black Bayou', 'Drowned Mile', 'Gasp Fen', 'Lantern Mire'],
    surf: MUD, alt: GRASS, water: 0,
    sky: { top: 0x56665a, mid: 0x93a083, low: 0xc9c795, sun: 0xf2e5a6, sunI: 2.5, el: 22, amb: 0x7d8a6b, fog: 0x919b78, fogD: 0.0066, cloud: 0.85 },
    ground: { a: 0x575d37, b: 0x43472c, c: 0x6d6c40, cliff: 0x544f3a, deep: 0x15150c },
    dust: 0x716d50, facet: 0.35, waterCol: 0x2f3a22, column: 'tree', tree: 'cypress', trees: 230, rocks: 18, houses: 6, hide: 'thicket', tyre: 'mud',
  },
  city: {
    id: 'city', name: 'Dead city', names: ['Terminal District', 'Sunken Quarter', 'Kessler Heights', 'Ninth Ward'],
    surf: ASPHALT, alt: ROCK, water: -1.4,
    sky: { top: 0x24405f, mid: 0x8a8791, low: 0xf2a56b, sun: 0xffb97e, sunI: 3.7, el: 13, amb: 0x7f8796, fog: 0xa58d80, fogD: 0.0036, cloud: 0.55 },
    ground: { a: 0x827b70, b: 0x6b665e, c: 0x958d80, cliff: 0x665f56, deep: 0x1f1b18 },
    dust: 0xb0a594, facet: 0.2, waterCol: 0x2c4852, column: 'tower', tree: 'pine', trees: 40, rocks: 14, houses: 0, hide: 'garage', tyre: 'slick',
  },
  glacier: {
    id: 'glacier', name: 'Glacier', names: ['Serac Field', 'White Silence', 'Calving Shelf', 'Blue Crevasse'],
    surf: ICE, alt: ROCK, water: null,
    sky: { top: 0x4b7db4, mid: 0xb7cfdf, low: 0xf6e8d8, sun: 0xfff0da, sunI: 3.7, el: 16, amb: 0xa9c0d2, fog: 0xccdde7, fogD: 0.0036, cloud: 0.4 },
    ground: { a: 0xdfe9ee, b: 0xbcd3e0, c: 0xf8fbfc, cliff: 0x86abc2, deep: 0x123a55 },
    dust: 0xeaf3f8, facet: 0.6, waterCol: 0x4a86a6, column: 'ice', tree: 'none', trees: 0, rocks: 70, houses: 5, hide: 'arch', tyre: 'studded',
  },
  ashlands: {
    id: 'ashlands', name: 'Ashlands', names: ['Ember Shelf', 'Cinder Throat', 'The Slag Mile', 'Furnace Flats'],
    surf: ASH, alt: ROCK, water: -4.6, lava: true,
    sky: { top: 0x2a2226, mid: 0x5d3d36, low: 0xd2683a, sun: 0xff9a62, sunI: 3.1, el: 14, amb: 0x7c625c, fog: 0x6b4a40, fogD: 0.0046, cloud: 0.9 },
    ground: { a: 0x4a4441, b: 0x353130, c: 0x67605a, cliff: 0x39312f, deep: 0x0d0807 },
    dust: 0x6f655f, facet: 0.8, waterCol: 0xff5a14, column: 'basalt', tree: 'dead', trees: 46, rocks: 60, houses: 5, hide: 'arch', tyre: 'paddle',
  },
  coast: {
    id: 'coast', name: 'Broken coast', names: ['Wreckers Sound', 'The Skerries', 'Salt Teeth', 'Low Tide Reach'],
    surf: SAND, alt: GRASS, water: 0,
    sky: { top: 0x3c6f98, mid: 0xa8c2c8, low: 0xf1e3c2, sun: 0xffedcb, sunI: 4.0, el: 25, amb: 0x9fb6bd, fog: 0xb4c8c9, fogD: 0.0031, cloud: 0.55 },
    ground: { a: 0xd2bd8c, b: 0x8a955a, c: 0xe8d9ae, cliff: 0x857c6b, deep: 0x3c301f },
    dust: 0xd8c9a2, facet: 0.4, waterCol: 0x1f6473, column: 'stack', tree: 'palm', trees: 90, rocks: 46, houses: 8, hide: 'arch', tyre: 'paddle',
  },
};
export const BIOME_IDS = Object.keys(BIOMES) as BiomeId[];
