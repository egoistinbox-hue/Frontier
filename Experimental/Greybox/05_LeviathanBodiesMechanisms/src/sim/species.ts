import { Rng } from './rng';
import type { BiomeId } from './biomes';

// Six mechanical lineages. Lengths are in body radii so one design scales cleanly.

export type SpeciesId = 'hexjaw' | 'lotus' | 'tricone' | 'sawjaw' | 'stag' | 'iris' | 'centipede';
export type Ability = 'breach' | 'coil' | 'constrict' | 'roar' | 'echo' | 'sprint' | 'shroud' | 'encircle' | 'vacuum';

export const ABILITIES: Record<Ability, { name: string; what: string }> = {
  breach: { name: 'Breach', what: 'Launches out of the ground beneath a target' },
  coil: { name: 'Coil', what: 'Climbs cliffs and towers to scout from above' },
  constrict: { name: 'Constrict', what: 'Crushes the tower it is wrapped around' },
  roar: { name: 'Roar', what: 'Jams vehicle modules and sonar nearby' },
  echo: { name: 'Echolocation', what: 'Pulses to find players who are out of sight' },
  sprint: { name: 'Sprint', what: 'Short burst of extra speed' },
  encircle: { name: 'Encircle', what: 'Loops its whole body around racers and closes the ring' },
  vacuum: { name: 'Vacuum', what: 'Inhales cars, cores, smoke and rubble in front of its mouth' },
  shroud: { name: 'Shroud', what: 'Vents a dust cloud to hide itself' },
};

export interface SpeciesDef {
  id: SpeciesId;
  name: string;
  mouth: string;
  body: string;
  r: [number, number];
  /** Body length ÷ radius. */
  ratio: [number, number];
  /** Radius including fins, spines and legs. Used for every clearance test. */
  ext: number;
  headR: number;
  openR: number;
  /** Distance from the neck joint to the mouth centre. */
  headLen: number;
  seg: number;
  turn: number;
  speed: number;
  burrow: number;
  swim: number;
  vision: number;
  fov: number;
  hearing: number;
  seismic: number;
  demolish: number;
  likes: Partial<Record<BiomeId, number>>;
  base: Ability[];
  pool: Ability[];
}

export const SPECIES: Record<SpeciesId, SpeciesDef> = {
  hexjaw: {
    id: 'hexjaw', name: 'Hexjaw', mouth: 'Six articulated claws closing over three contra-rotating crusher rings',
    body: 'Staggered ring armour with raked thorns', r: [2.5, 3.1], ratio: [40, 45], ext: 1.3, headR: 1.55, openR: 2.35, headLen: 1.5, seg: 0.74, turn: 2.0,
    speed: 1, burrow: 1.2, swim: 0.75, vision: 0.8, fov: 84, hearing: 0.9, seismic: 1.35, demolish: 0.6,
    likes: { dunes: 3, canyon: 2, ashlands: 2, forest: 1, glacier: 1 }, base: ['breach'], pool: ['coil', 'roar', 'sprint', 'shroud', 'vacuum', 'encircle'],
  },
  lotus: {
    id: 'lotus', name: 'Lotus', mouth: 'Four armoured petals that split open around a telescoping inner jaw',
    body: 'Overlapping scutes that flare when it is threatened', r: [2.2, 2.8], ratio: [44, 50], ext: 1.2, headR: 1.45, openR: 2.6, headLen: 1.5, seg: 0.72, turn: 1.95,
    speed: 1.08, burrow: 1, swim: 0.95, vision: 1.15, fov: 100, hearing: 0.7, seismic: 0.7, demolish: 0.25,
    likes: { forest: 3, swamp: 2, glacier: 2, coast: 1, city: 1 }, base: ['coil', 'encircle'], pool: ['breach', 'sprint', 'vacuum', 'shroud', 'roar'],
  },
  tricone: {
    id: 'tricone', name: 'Tricone', mouth: 'Three rolling cutter cones on splayed legs, feeding twin shredder drums',
    body: 'Square hull driven by crawler tracks on every segment', r: [2.7, 3.3], ratio: [36, 40], ext: 1.34, headR: 1.6, openR: 2.3, headLen: 1.45, seg: 0.86, turn: 2.1,
    speed: 0.86, burrow: 1.35, swim: 0.55, vision: 0.65, fov: 72, hearing: 0.5, seismic: 1.6, demolish: 1,
    likes: { city: 4, canyon: 3, ashlands: 2, dunes: 1 }, base: ['breach', 'constrict'], pool: ['coil', 'roar', 'shroud', 'sprint'],
  },
  sawjaw: {
    id: 'sawjaw', name: 'Sawjaw', mouth: 'Long hinged snout with driven chainsaw tooth-tracks in both jaws',
    body: 'Keeled swimmer with a sail of dorsal blades', r: [2.3, 2.9], ratio: [44, 50], ext: 1.62, headR: 1.45, openR: 2.3, headLen: 2.0, seg: 0.78, turn: 2.15,
    speed: 1.15, burrow: 0.85, swim: 1.45, vision: 1.1, fov: 112, hearing: 0.8, seismic: 0.5, demolish: 0.45,
    likes: { coast: 4, swamp: 3, glacier: 2, forest: 1, city: 1 }, base: ['sprint'], pool: ['breach', 'roar', 'coil', 'encircle'],
  },
  stag: {
    id: 'stag', name: 'Stag', mouth: 'Two scissor mandibles over folding maxillae and a rotary grinder',
    body: 'Flat plated trunk carried on walking legs', r: [2.2, 2.7], ratio: [42, 48], ext: 1.72, headR: 1.6, openR: 2.45, headLen: 1.5, seg: 0.82, turn: 2.2,
    speed: 1.05, burrow: 0.8, swim: 0.6, vision: 1.3, fov: 150, hearing: 0.6, seismic: 0.8, demolish: 0.4,
    likes: { forest: 3, city: 2, canyon: 2, swamp: 1, ashlands: 1 }, base: ['coil', 'constrict'], pool: ['breach', 'sprint', 'roar', 'echo'],
  },
  iris: {
    id: 'iris', name: 'Iris', mouth: 'Ten-blade shutter over an intake of turning hooks that inhales whatever is in front of it',
    body: 'Ribbed pressure hull with lit fluid windows', r: [2.3, 3.0], ratio: [42, 47], ext: 1.2, headR: 1.55, openR: 2.3, headLen: 1.45, seg: 0.72, turn: 1.95,
    speed: 0.96, burrow: 1.05, swim: 1.2, vision: 0.55, fov: 64, hearing: 1.6, seismic: 1.1, demolish: 0.3,
    likes: { swamp: 3, glacier: 3, coast: 2, ashlands: 2, dunes: 1 }, base: ['vacuum', 'echo'], pool: ['breach', 'shroud', 'coil', 'encircle'],
  },
  centipede: {
    id: 'centipede', name: 'Centipede', mouth: 'Armoured hood that lifts off a slot of toothed rollers, with two jointed venom claws sweeping in from below',
    body: 'Long, low chain of alternating plates on a running wave of legs', r: [2.0, 2.5], ratio: [60, 70], ext: 1.8, headR: 1.65, openR: 2.4, headLen: 1.45, seg: 0.66, turn: 2.25,
    speed: 1.16, burrow: 0.95, swim: 0.6, vision: 0.85, fov: 120, hearing: 0.8, seismic: 1.2, demolish: 0.35,
    likes: { forest: 3, canyon: 3, dunes: 2, swamp: 2, city: 2, ashlands: 1 }, base: ['encircle', 'coil'], pool: ['sprint', 'breach', 'constrict', 'shroud'],
  },
};
export const SPECIES_IDS = Object.keys(SPECIES) as SpeciesId[];

/** Paint: primary, secondary, structural steel, accent, glow. */
export interface Livery { name: string; a: number; b: number; steel: number; accent: number; glow: number }
const LIVERIES: Record<SpeciesId, Livery[]> = {
  hexjaw: [
    { name: 'Burnt iron', a: 0x4f443d, b: 0x8a4a26, steel: 0x3a3634, accent: 0xb98a4a, glow: 0xff6a1c },
    { name: 'Desert bronze', a: 0x7b6547, b: 0x3d3733, steel: 0x413c39, accent: 0xc99a56, glow: 0xffa02e },
    { name: 'Slag black', a: 0x2b2a2d, b: 0x6d2a1c, steel: 0x35343a, accent: 0x9a7c5a, glow: 0xff3d14 },
  ],
  lotus: [
    { name: 'Bone ceramic', a: 0xc9c0ac, b: 0x3a3f3d, steel: 0x3b3d3e, accent: 0xa98b4e, glow: 0xff4a2a },
    { name: 'Deep jade', a: 0x2f5a4c, b: 0xb7a878, steel: 0x33393a, accent: 0xc2a35c, glow: 0xffc24a },
    { name: 'Wet slate', a: 0x46525a, b: 0x9c3b28, steel: 0x303438, accent: 0x9fa5a0, glow: 0x7fe0c8 },
  ],
  tricone: [
    { name: 'Works yellow', a: 0xc58b1f, b: 0x2c2b2a, steel: 0x45433f, accent: 0x8c8a82, glow: 0xffb03a },
    { name: 'Mine red', a: 0x8f3222, b: 0x3b3936, steel: 0x4a4743, accent: 0xc7a767, glow: 0xffd27a },
    { name: 'Bare plate', a: 0x6e716f, b: 0xb8651c, steel: 0x3d3f41, accent: 0xa3a19a, glow: 0xff7a1f },
  ],
  sawjaw: [
    { name: 'Abyss blue', a: 0x2a4a60, b: 0x9aa39e, steel: 0x2f363c, accent: 0xb87842, glow: 0x59d8ff },
    { name: 'Gunmetal', a: 0x4b5054, b: 0xa1361f, steel: 0x34383b, accent: 0x9d8d6a, glow: 0xff5a24 },
    { name: 'Verdigris', a: 0x3f6b5e, b: 0x7a4a2c, steel: 0x343a38, accent: 0xb9824a, glow: 0xd8ff6a },
  ],
  stag: [
    { name: 'Oxblood lacquer', a: 0x641c1a, b: 0x26221f, steel: 0x3b3431, accent: 0xb48c4c, glow: 0xffc65a },
    { name: 'Beetle green', a: 0x274a2c, b: 0x1f2423, steel: 0x343a36, accent: 0xb39a52, glow: 0xb8ff58 },
    { name: 'Black glass', a: 0x232428, b: 0x8a6a34, steel: 0x3a3b3f, accent: 0xc09a50, glow: 0xff4b2e },
  ],
  iris: [
    { name: 'Pale hull', a: 0xa9a797, b: 0x3e4a4a, steel: 0x3a4040, accent: 0x9b7c4c, glow: 0x6affc4 },
    { name: 'Rust bloom', a: 0x7c4a30, b: 0x2f3334, steel: 0x3f3c39, accent: 0xb08a55, glow: 0xffb24a },
    { name: 'Tar and amber', a: 0x33302e, b: 0x8b7a55, steel: 0x393735, accent: 0xa4824a, glow: 0xff8a1e },
  ],
  centipede: [
    { name: 'Dark plate, amber legs', a: 0x2c211d, b: 0xb8691c, steel: 0x383431, accent: 0xc08a3c, glow: 0xffa62e },
    { name: 'Rust and bone', a: 0x7a2f1c, b: 0xb9a888, steel: 0x3b3532, accent: 0xb28e58, glow: 0xff5a24 },
    { name: 'Steel blue', a: 0x2b4354, b: 0xa3522a, steel: 0x32383c, accent: 0xa89a78, glow: 0x7ff0d0 },
  ],
};

/** Long animals can ring a wide area; titans are also thicker. */
export type Size = 'normal' | 'long' | 'titan';
const SCALE: Record<Size, [number, number]> = { normal: [1, 1], long: [1, 1.45], titan: [1.34, 1.3] };

export interface Genome {
  species: SpeciesId;
  size: Size;
  name: string;
  r: number;
  len: number;
  livery: Livery;
  abilities: Ability[];
  /** Per-animal variation on the senses. */
  vision: number;
  hearing: number;
  seismic: number;
  temper: number;
  patience: number;
  /** Shape variation the renderer reads: spine height and vent frequency. */
  crest: number;
  vents: number;
  hide: number;
}

const FIRST = ['Old', 'Red', 'Blind', 'Low', 'Iron', 'Pale', 'Slow', 'Mother', 'Deep', 'Long', 'Broken', 'Hollow', 'Quiet', 'Grinning', 'Lame'];
const LAST = ['Marrow', 'Anvil', 'Tamsin', 'Gallows', 'Hester', 'Ballast', 'Ossian', 'Tithe', 'Cobble', 'Mordant', 'Pike', 'Ferrous', 'Latch', 'Undertow', 'Kiln', 'Bellows', 'Harrow'];

export function makeGenome(rng: Rng, biome: BiomeId, used: Set<string>, prefer?: SpeciesId, size: Size = 'normal'): Genome {
  const species = prefer ?? rng.weighted(SPECIES_IDS, (id) => (SPECIES[id].likes[biome] ?? 0) + 0.25);
  const s = SPECIES[species];
  let name = '';
  do name = rng.pick(FIRST) + ' ' + rng.pick(LAST);
  while (used.has(name));
  used.add(name);
  const extra = rng.shuffle([...s.pool]).slice(0, rng.int(1, 2));
  const r = rng.range(...s.r) * SCALE[size][0];
  // Anything with length to spare learns to use it as a noose.
  if (size !== 'normal' && !s.base.includes('encircle') && !extra.includes('encircle')) extra.push('encircle');
  return {
    species, size, name, r, len: Math.min(300, r * rng.range(...s.ratio) * SCALE[size][1]), livery: rng.pick(LIVERIES[species]),
    abilities: [...s.base, ...extra],
    vision: rng.range(0.88, 1.14), hearing: rng.range(0.8, 1.2), seismic: rng.range(0.85, 1.2),
    temper: rng.f(), patience: rng.f(), crest: rng.range(0.75, 1.15), vents: rng.int(3, 6), hide: rng.f(),
  };
}

export function specimen(species: SpeciesId, livery = 0): Genome {
  const s = SPECIES[species], r = (s.r[0] + s.r[1]) / 2;
  return {
    species, size: 'normal', name: s.name, r, len: r * s.ratio[0], livery: LIVERIES[species][livery % LIVERIES[species].length], abilities: [...s.base, ...s.pool],
    vision: 1, hearing: 1, seismic: 1, temper: 0.5, patience: 0.5, crest: 1, vents: 4, hide: 0.5,
  };
}
export const liveryCount = (s: SpeciesId) => LIVERIES[s].length;
