// Wrapper around the engine's C++ marine library compiled to WebAssembly.

export interface SpeciesEntry {
  index: number;
  token: string;
  name: string;
  botanical: string;
  taxon: string;
  group: string;
  range: string;
  diagnosis: string;
  zone: number;
  ground: number;
  shallow: number;
  deep: number;
  pliancy: number;
}

export interface GrowthSettings {
  seed: number;
  detail: number;
  maturity: number;
  fertility: number;
  current: number;
  wear: number;
}

export interface Vantage {
  feature: number;
  focus: [number, number, number];
  outward: [number, number, number];
  extent: number;
}

export interface Specimen {
  positions: Float32Array;
  normals: Int16Array;
  pigments: Uint8Array;
  misc: Uint16Array;
  indices: Uint32Array;
  triangles: number;
  vertices: number;
  parts: number;
  openEdges: number;
  disputedEdges: number;
  genus: number;
  stature: number;
  lower: [number, number, number];
  upper: [number, number, number];
  vantages: Vantage[];
  milliseconds: number;
}

export const DEFAULT_SETTINGS: GrowthSettings = {
  seed: 1,
  detail: 1,
  maturity: 1,
  fertility: 0.6,
  current: 0.35,
  wear: 0.15,
};

interface MarineExports {
  memory: WebAssembly.Memory;
  _initialize?: () => void;
  register_address(): number;
  register_length(): number;
  grow_specimen(species: number, seed: number, detail: number, maturity: number, fertility: number, current: number, wear: number): number;
  vertex_address(): number;
  vertex_count(): number;
  index_address(): number;
  index_count(): number;
  measure_address(): number;
  measure_count(): number;
  release_specimen(): void;
}

export class MarineModule {
  private constructor(private readonly native: MarineExports) {}

  static async load(bytes: ArrayBuffer): Promise<MarineModule> {
    const compiled = await WebAssembly.compile(bytes);
    // The growth code neither reads nor writes files; the C++ runtime only wants the entries to exist.
    const imports: Record<string, Record<string, () => number>> = {};
    for (const entry of WebAssembly.Module.imports(compiled)) {
      (imports[entry.module] ??= {})[entry.name] = () => 0;
    }
    const instance = await WebAssembly.instantiate(compiled, imports);
    const native = instance.exports as unknown as MarineExports;
    native._initialize?.();
    return new MarineModule(native);
  }

  readRegister(): SpeciesEntry[] {
    const address = this.native.register_address();
    const text = new TextDecoder().decode(new Uint8Array(this.native.memory.buffer, address, this.native.register_length()));
    return (JSON.parse(text) as Omit<SpeciesEntry, "index">[]).map((entry, index) => ({ ...entry, index }));
  }

  grow(species: number, settings: GrowthSettings): Specimen {
    const started = performance.now();
    const { seed, detail, maturity, fertility, current, wear } = settings;
    if (!this.native.grow_specimen(species, seed, detail, maturity, fertility, current, wear)) throw new Error("Unknown species");
    const milliseconds = performance.now() - started;
    const buffer = this.native.memory.buffer;
    const count = this.native.vertex_count();
    const address = this.native.vertex_address();
    const floats = new Float32Array(buffer, address, count * 6);
    const shorts = new Int16Array(buffer, address, count * 12);
    const bytes = new Uint8Array(buffer, address, count * 24);
    const positions = new Float32Array(count * 3);
    const normals = new Int16Array(count * 2);
    const pigments = new Uint8Array(count * 4);
    const misc = new Uint16Array(count * 2);
    for (let i = 0; i < count; i++) {
      positions[i * 3] = floats[i * 6];
      positions[i * 3 + 1] = floats[i * 6 + 1];
      positions[i * 3 + 2] = floats[i * 6 + 2];
      normals[i * 2] = shorts[i * 12 + 6];
      normals[i * 2 + 1] = shorts[i * 12 + 7];
      pigments[i * 4] = bytes[i * 24 + 16];
      pigments[i * 4 + 1] = bytes[i * 24 + 17];
      pigments[i * 4 + 2] = bytes[i * 24 + 18];
      pigments[i * 4 + 3] = bytes[i * 24 + 19];
      misc[i * 2] = shorts[i * 12 + 10];
      misc[i * 2 + 1] = shorts[i * 12 + 11] & 0xffff;
    }
    const indices = new Uint32Array(buffer, this.native.index_address(), this.native.index_count()).slice();
    const m = new Float32Array(buffer, this.native.measure_address(), this.native.measure_count()).slice();
    this.native.release_specimen();
    const vantages: Vantage[] = [];
    for (let at = 14; at + 8 <= m.length; at += 8) {
      vantages.push({ feature: m[at], focus: [m[at + 1], m[at + 2], m[at + 3]], outward: [m[at + 4], m[at + 5], m[at + 6]], extent: m[at + 7] });
    }
    return {
      positions, normals, pigments, misc, indices, vantages, milliseconds,
      triangles: m[0], vertices: m[1], parts: m[2], openEdges: m[3], disputedEdges: m[4], genus: m[5], stature: m[7],
      lower: [m[8], m[9], m[10]], upper: [m[11], m[12], m[13]],
    };
  }
}
