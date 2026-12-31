import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import type { GrowthClient } from "../flora/client";
import type { GrowthSettings, SpeciesEntry, Specimen } from "../flora/growth";
import { HABITATS, WATERS, type Habitat, type Triple } from "../flora/habitats";
import { groundHeight, GrowthRandom, latticeNoise, type GroundPlan } from "../flora/noise";
import * as GLSL from "./shaders";

export interface FreeArea {
  left: number;
  right: number;
  top: number;
  bottom: number;
}

export interface StageFacts {
  triangles: number;
  vertices: number;
  parts: number;
  openEdges: number;
  genus: number;
  height: number;
  milliseconds: number;
}

type Shared = Record<string, THREE.IUniform>;

const SHADOW_EDGE = 2048;
const PORTRAIT_SUN: Triple = [-0.34, -0.42, 0.841];

function target(width: number, height: number, options: THREE.RenderTargetOptions = {}) {
  return new THREE.WebGLRenderTarget(width, height, { type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false, ...options });
}

/**
 * Copies per species that fit a triangle budget. Light species keep every copy; the heaviest give up copies first.
 * The CPU tracer has no such limit, so its pictures hold more of the hair-fine species.
 */
function shareBudget(rows: number, crops: { grown: Specimen; row: number; variants: number; count: number }[], budget: number): number[] {
  const weights = new Array<number>(rows).fill(0);
  const counts = new Array<number>(rows).fill(0);
  for (const crop of crops) {
    weights[crop.row] += crop.grown.triangles / crop.variants;
    counts[crop.row] = crop.count;
  }
  const deal = (share: number) => weights.map((weight, row) => Math.max(1, Math.min(counts[row], Math.floor(share / weight))));
  let lower = 0, upper = budget;
  for (let turn = 0; turn < 40; turn++) {
    const middle = (lower + upper) / 2;
    const total = deal(middle).reduce((sum, count, row) => sum + count * weights[row], 0);
    if (total > budget) upper = middle; else lower = middle;
  }
  return deal(lower);
}

export class WaterStage {
  private readonly renderer: THREE.WebGLRenderer;
  private readonly camera = new THREE.PerspectiveCamera(28, 1, 0.01, 60);
  private readonly controls: OrbitControls;
  private readonly scene = new THREE.Scene();
  private readonly shadowScene = new THREE.Scene();
  private readonly snowScene = new THREE.Scene();
  private readonly quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2));
  private readonly quadScene = new THREE.Scene();
  private readonly quadCamera = new THREE.Camera();
  private readonly shared: Shared;
  private readonly shadow: THREE.WebGLRenderTarget;
  private readonly caustic: THREE.WebGLRenderTarget;
  private sceneTarget: THREE.WebGLRenderTarget;
  private shaftTarget: THREE.WebGLRenderTarget;
  private glareTargets: [THREE.WebGLRenderTarget, THREE.WebGLRenderTarget];
  private readonly passes: Record<"caustic" | "backdrop" | "shaft" | "glare" | "finish", THREE.ShaderMaterial>;
  private readonly snow: THREE.Points;
  private plants: { mesh: THREE.Mesh; shadow: THREE.Mesh; full: number }[] = [];
  private ground: THREE.Object3D[] = [];
  private groundPlan?: GroundPlan;
  private specimen?: Specimen;
  private span = 1;
  private area: FreeArea = { left: 0, right: 0, top: 0, bottom: 0 };
  private fov = 0.5;
  private ticket = 0;
  private handle = 0;
  private elapsed = 0;
  private last = 0;
  private growth = 1;
  private flight?: { from: THREE.Vector3; to: THREE.Vector3; focusFrom: THREE.Vector3; focusTo: THREE.Vector3; at: number; duration: number };
  private quality = 1;
  private slow = 0;
  // `?density=0.3` in the address plants fewer copies from the start
  private density = Math.min(1, Math.max(0.1, Number(new URLSearchParams(window.location.search).get("density")) || 1));
  private frames = 0;
  private disposed = false;
  private idle = 0;
  private readonly still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  private habitatMilliseconds = 0;
  /** Called when slow hardware makes the stage plant fewer copies. */
  onPlanting?: (facts: StageFacts) => void;
  surge = 0.45;
  wire = false;
  groundVisible = true;

  constructor(private readonly canvas: HTMLCanvasElement, private readonly client: GrowthClient, private readonly species: SpeciesEntry[]) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: "high-performance" });
    this.renderer.autoClear = false;
    this.renderer.toneMapping = THREE.NoToneMapping;
    this.renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
    this.camera.up.set(0, 0, 1);
    this.camera.position.set(0, -5, 1);
    this.controls = new OrbitControls(this.camera, canvas);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.06;
    this.controls.minDistance = 0.08;
    this.controls.maxDistance = 9;
    this.controls.maxPolarAngle = Math.PI * 0.62;
    this.controls.addEventListener("start", () => { this.flight = undefined; this.idle = -1; });
    this.controls.addEventListener("end", () => { this.idle = 0; });

    const depth = new THREE.DepthTexture(SHADOW_EDGE, SHADOW_EDGE, THREE.UnsignedIntType);
    depth.minFilter = depth.magFilter = THREE.NearestFilter;
    this.shadow = new THREE.WebGLRenderTarget(SHADOW_EDGE, SHADOW_EDGE, { depthTexture: depth, depthBuffer: true });
    this.caustic = target(512, 512, { wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter });
    this.caustic.texture.anisotropy = 8;

    this.shared = {
      uSun: { value: new THREE.Vector3(...PORTRAIT_SUN).normalize() },
      uSunlight: { value: new THREE.Vector3() },
      uZenith: { value: new THREE.Vector3() },
      uLevel: { value: new THREE.Vector3() },
      uDepths: { value: new THREE.Vector3() },
      uExtinction: { value: new THREE.Vector3() },
      uCaustic: { value: this.caustic.texture },
      uShadow: { value: depth },
      uShadowMatrix: { value: new THREE.Matrix4() },
      uShadowBias: { value: 0.0006 },
      uClear: { value: 2 },
      uTime: { value: 0 },
      uShafts: { value: 1 },
      uUnproject: { value: new THREE.Matrix4() },
      uEye: { value: this.camera.position },
      uSpan: { value: 1 },
      uStrength: { value: this.surge },
      uGrowth: { value: 1 },
      uWire: { value: 0 },
    };

    const pass = (fragmentShader: string, uniforms: Shared = {}) =>
      new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: GLSL.FULLSCREEN_VERTEX, fragmentShader, uniforms: { ...this.shared, ...uniforms }, depthTest: false, depthWrite: false });
    this.sceneTarget = target(4, 4);
    this.shaftTarget = target(4, 4);
    this.glareTargets = [target(4, 4), target(4, 4)];
    this.passes = {
      caustic: pass(GLSL.CAUSTIC_FRAGMENT),
      backdrop: pass(GLSL.BACKDROP_FRAGMENT),
      shaft: pass(GLSL.SHAFT_FRAGMENT, { uDepth: { value: null } }),
      glare: pass(GLSL.GLARE_FRAGMENT, { uSource: { value: null }, uStep: { value: new THREE.Vector2() }, uThreshold: { value: 0 } }),
      finish: pass(GLSL.FINISH_FRAGMENT, { uScene: { value: null }, uShaftMap: { value: null }, uGlare: { value: null }, uExposure: { value: 1 }, uShaftTexel: { value: new THREE.Vector2() } }),
    };
    this.quad.frustumCulled = false;
    this.quadScene.add(this.quad);

    const count = 1500;
    const seats = new Float32Array(count * 3);
    const sizes = new Float32Array(count);
    const random = new GrowthRandom(77);
    for (let i = 0; i < count; i++) {
      seats.set([random.unit() * 5, random.unit() * 5, random.unit() * 5], i * 3);
      sizes[i] = 0.0010 + 0.0026 * random.unit() ** 3;
    }
    const snow = new THREE.BufferGeometry();
    snow.setAttribute("position", new THREE.BufferAttribute(seats, 3));
    snow.setAttribute("aSize", new THREE.BufferAttribute(sizes, 1));
    this.snow = new THREE.Points(snow, new THREE.ShaderMaterial({
      glslVersion: THREE.GLSL3, vertexShader: GLSL.SNOW_VERTEX, fragmentShader: GLSL.SNOW_FRAGMENT,
      uniforms: { uTime: this.shared.uTime, uPixels: { value: 1000 }, uTint: { value: new THREE.Vector3(0.6, 0.8, 0.75) } },
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    }));
    this.snow.frustumCulled = false;
    this.snowScene.add(this.snow);
    this.applyWater(1, 1, PORTRAIT_SUN);
    this.resize();
    this.last = performance.now();
    this.handle = requestAnimationFrame(this.tick);
  }

  // ---------------------------------------------------------------- setting

  private applyWater(zone: number, shafts: number, sun: Triple) {
    const water = WATERS[zone];
    this.shared.uZenith.value.set(...water.zenith);
    this.shared.uLevel.value.set(...water.level);
    this.shared.uDepths.value.set(...water.depths);
    this.shared.uExtinction.value.set(...water.extinction);
    this.shared.uSunlight.value.set(...water.sunlight);
    this.shared.uShafts.value = water.shafts * shafts;
    this.shared.uSun.value.set(...sun).normalize();
    (this.snow.material as THREE.ShaderMaterial).uniforms.uTint.value.set(...water.zenith).lerp(new THREE.Vector3(1, 1, 0.9), 0.45);
  }

  private aimSun(centre: THREE.Vector3, radius: number) {
    const sun = this.shared.uSun.value as THREE.Vector3;
    const lamp = new THREE.OrthographicCamera(-radius, radius, radius, -radius, 0.1, radius * 6);
    lamp.up.set(0, 1, 0);
    lamp.position.copy(centre).addScaledVector(sun, radius * 3);
    lamp.lookAt(centre);
    lamp.updateMatrixWorld();
    (this.shared.uShadowMatrix.value as THREE.Matrix4).multiplyMatrices(lamp.projectionMatrix, lamp.matrixWorldInverse);
    this.shared.uShadowBias.value = 0.0035 / (radius * 6);
  }

  private clearPlants() {
    for (const { mesh, shadow } of this.plants) {
      this.scene.remove(mesh);
      this.shadowScene.remove(shadow);
      mesh.geometry.dispose();
      (mesh.material as THREE.Material).dispose();
      (shadow.material as THREE.Material).dispose();
    }
    this.plants = [];
  }

  private clearGround() {
    for (const entry of this.ground) {
      this.scene.remove(entry);
      this.shadowScene.remove(entry);
      const mesh = entry as THREE.Mesh;
      mesh.geometry.dispose();
      (mesh.material as THREE.Material).dispose();
    }
    this.ground = [];
    this.groundPlan = undefined;
  }

  private addPlants(grown: Specimen, pliancy: number, seats: Float32Array, turns: Float32Array) {
    const geometry = new THREE.InstancedBufferGeometry();
    geometry.setAttribute("position", new THREE.BufferAttribute(grown.positions, 3));
    geometry.setAttribute("aNormal", new THREE.BufferAttribute(grown.normals, 2, true));
    geometry.setAttribute("aPigment", new THREE.BufferAttribute(grown.pigments, 4, true));
    geometry.setAttribute("aMisc", new THREE.BufferAttribute(grown.misc, 2, false));
    geometry.setAttribute("aPlace", new THREE.InstancedBufferAttribute(seats, 4));
    geometry.setAttribute("aTurn", new THREE.InstancedBufferAttribute(turns, 1));
    geometry.setIndex(new THREE.BufferAttribute(grown.indices, 1));
    geometry.instanceCount = Math.max(1, Math.round(turns.length * this.density));
    const uniforms = { ...this.shared, uPliancy: { value: pliancy }, uStature: { value: grown.stature } };
    const mesh = new THREE.Mesh(geometry, new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: GLSL.PLANT_VERTEX, fragmentShader: GLSL.PLANT_FRAGMENT, uniforms }));
    const shadow = new THREE.Mesh(geometry, new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: GLSL.PLANT_VERTEX, fragmentShader: GLSL.SHADOW_FRAGMENT, uniforms, defines: { SHADOW_ONLY: "" }, colorWrite: false, side: THREE.DoubleSide }));
    mesh.frustumCulled = shadow.frustumCulled = false;
    this.scene.add(mesh);
    this.shadowScene.add(shadow);
    this.plants.push({ mesh, shadow, full: turns.length });
  }

  private addSurface(positions: Float32Array, normals: Float32Array, indices: Uint32Array, tint: Triple, rock: boolean) {
    const geometry = new THREE.BufferGeometry();
    const count = positions.length / 3;
    const tints = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) tints.set(tint, i * 3);
    geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    geometry.setAttribute("normal", new THREE.BufferAttribute(normals, 3));
    geometry.setAttribute("aTint", new THREE.BufferAttribute(tints, 3));
    geometry.setAttribute("aRock", new THREE.BufferAttribute(new Float32Array(count).fill(rock ? 1 : 0), 1));
    geometry.setIndex(new THREE.BufferAttribute(indices, 1));
    const mesh = new THREE.Mesh(geometry, new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: GLSL.GROUND_VERTEX, fragmentShader: GLSL.GROUND_FRAGMENT, uniforms: this.shared }));
    const shadow = new THREE.Mesh(geometry, new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: GLSL.GROUND_VERTEX, fragmentShader: GLSL.SHADOW_FRAGMENT, uniforms: this.shared, defines: { SHADOW_ONLY: "" }, colorWrite: false }));
    mesh.frustumCulled = shadow.frustumCulled = false;
    this.scene.add(mesh);
    this.shadowScene.add(shadow);
    this.ground.push(mesh, shadow);
  }

  private addGround(kind: number, reach: number, clearing: number, relief: number, seed: number) {
    const plan: GroundPlan = { rocky: kind === 0, mud: kind === 2, reach, clearing, relief, seed };
    this.groundPlan = plan;
    const edge = 260;
    const side = edge + 1;
    const line = new Float64Array(side);
    for (let i = 0; i < side; i++) {
      const u = (2 * i) / edge - 1;
      line[i] = reach * (0.3 * u + 0.7 * u * u * u);
    }
    const positions = new Float32Array(side * side * 3);
    for (let row = 0; row < side; row++) for (let column = 0; column < side; column++) {
      positions.set([line[column] / this.span, line[row] / this.span, groundHeight(plan, line[column], line[row]) / this.span], (row * side + column) * 3);
    }
    const normals = new Float32Array(positions.length);
    const z = (row: number, column: number) => positions[(Math.min(edge, Math.max(0, row)) * side + Math.min(edge, Math.max(0, column))) * 3 + 2];
    for (let row = 0; row < side; row++) for (let column = 0; column < side; column++) {
      const dx = (line[Math.min(edge, column + 1)] - line[Math.max(0, column - 1)]) / this.span;
      const dy = (line[Math.min(edge, row + 1)] - line[Math.max(0, row - 1)]) / this.span;
      const nx = (z(row, column - 1) - z(row, column + 1)) / dx;
      const ny = (z(row - 1, column) - z(row + 1, column)) / dy;
      const l = Math.hypot(nx, ny, 1);
      normals.set([nx / l, ny / l, 1 / l], (row * side + column) * 3);
    }
    const indices = new Uint32Array(edge * edge * 6);
    let at = 0;
    for (let row = 0; row < edge; row++) for (let column = 0; column < edge; column++) {
      const c = row * side + column;
      indices.set([c, c + 1, c + side + 1, c, c + side + 1, c + side], at);
      at += 6;
    }
    this.addSurface(positions, normals, indices, kind === 0 ? [0.15, 0.135, 0.115] : kind === 2 ? [0.2, 0.165, 0.115] : [0.42, 0.36, 0.26], kind === 0);
  }

  private addBoulder(cx: number, cy: number, cz: number, radius: number, seed: number) {
    const rings = 56, columns = 90;
    const positions = new Float32Array((rings + 1) * columns * 3);
    for (let ring = 0; ring <= rings; ring++) for (let column = 0; column < columns; column++) {
      const polar = 0.001 + (Math.PI - 0.002) * (ring / rings);
      const azimuth = (2 * Math.PI * column) / columns;
      const x = Math.sin(polar) * Math.cos(azimuth), y = Math.sin(polar) * Math.sin(azimuth), z = Math.cos(polar);
      const bulge = 1 + 0.34 * latticeNoise(x * 1.4, y * 1.4, z * 1.4, seed) + 0.16 * (0.4 - Math.abs(latticeNoise(x * 3.4, y * 3.4, z * 3.4, seed + 1))) + 0.05 * latticeNoise(x * 9, y * 9, z * 9, seed + 2) + 0.018 * latticeNoise(x * 26, y * 26, z * 26, seed + 3);
      positions.set([(cx + x * radius * bulge) / this.span, (cy + y * radius * bulge) / this.span, (cz + z * 0.72 * radius * bulge) / this.span], (ring * columns + column) * 3);
    }
    const indices: number[] = [];
    for (let ring = 0; ring < rings; ring++) for (let column = 0; column < columns; column++) {
      const low = ring * columns, next = (column + 1) % columns;
      indices.push(low + column, low + columns + column, low + columns + next, low + column, low + columns + next, low + next);
    }
    const helper = new THREE.BufferGeometry();
    helper.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    helper.setIndex(indices);
    helper.computeVertexNormals();
    const normals = (helper.getAttribute("normal").array as Float32Array).slice();
    helper.dispose();
    this.addSurface(positions, normals, new Uint32Array(indices), [0.15, 0.135, 0.115], true);
  }

  // ---------------------------------------------------------------- content

  /** Grow one species. The lens moves to the whole plant when the species changed. */
  async showSpecies(entry: SpeciesEntry, settings: GrowthSettings, reframe: boolean): Promise<StageFacts | undefined> {
    const ticket = ++this.ticket;
    const grown = await this.client.grow(entry.index, settings);
    if (ticket !== this.ticket || this.disposed) return undefined;
    const habit = grown.vantages[0];
    const span = Math.max(habit.extent, 0.02);
    const changed = reframe || !this.specimen;
    this.clearPlants();
    this.specimen = grown;
    if (changed || !this.groundPlan) {
      this.span = span;
      this.shared.uSpan.value = span;
      this.clearGround();
      this.applyWater(entry.zone, 1, PORTRAIT_SUN);
      if (entry.ground !== 3) {
        let anchor = 0;
        const p = grown.positions;
        for (let i = 0; i < p.length; i += 3) if (Math.abs(p[i + 2]) < 0.03 * span) anchor = Math.max(anchor, Math.hypot(p[i], p[i + 1]));
        this.addGround(entry.ground, 14 * span, Math.min(anchor, 1.2 * span), 0.32 * span, 11);
        if (entry.ground === 0) {
          this.addBoulder(-1.55 * span, 1.9 * span, 0, 0.55 * span, 5);
          this.addBoulder(1.75 * span, 2.6 * span, 0, 0.8 * span, 23);
        }
      }
      this.growth = this.still ? 1 : 0.55;
    }
    this.addPlants(grown, entry.pliancy, new Float32Array([0, 0, 0, 1]), new Float32Array([0]));
    this.passes.finish.uniforms.uExposure.value = 1;
    this.fov = 0.5;
    this.aimSun(new THREE.Vector3(...habit.focus).divideScalar(this.span), 1.9);
    this.setGroundVisible(this.groundVisible);
    if (changed) this.fly(0, false);
    return { triangles: grown.triangles, vertices: grown.vertices, parts: grown.parts, openEdges: grown.openEdges, genus: grown.genus, height: grown.upper[2], milliseconds: grown.milliseconds };
  }

  /** Plant a whole habitat with the random stream of the C++ tool, so both show the same arrangement. */
  async showHabitat(plan: Habitat, onProgress: (share: number) => void): Promise<StageFacts | undefined> {
    const ticket = ++this.ticket;
    const groundPlan: GroundPlan = { rocky: plan.ground === 0, mud: false, reach: plan.reach, clearing: 0.02 * plan.reach, relief: plan.relief, seed: 17 };
    const random = new GrowthRandom(5);
    const boulders: [number, number, number, number, number][] = [];
    for (let i = 0; i < plan.boulders; i++) {
      const azimuth = random.between(0.15, 0.85) * Math.PI;
      const away = plan.span * random.between(0.45, 2.6);
      const radius = plan.boulderRadius * random.between(0.5, 1.5);
      const x = away * Math.cos(azimuth), y = away * Math.sin(azimuth);
      boulders.push([x, y, groundHeight(groundPlan, x, y) + 0.12 * radius, radius, 40 + i * 7]);
    }
    const crops: { grown: Specimen; pliancy: number; seats: number[]; turns: number[]; row: number; variant: number; variants: number; count: number }[] = [];
    let milliseconds = 0;
    let done = 0;
    for (const planting of plan.plantings) {
      const entry = this.species.find((candidate) => candidate.token === planting.token)!;
      const variants: { seats: number[]; turns: number[] }[] = Array.from({ length: Math.min(3, planting.count) }, () => ({ seats: [], turns: [] }));
      for (let copy = 0; copy < planting.count; copy++) {
        const azimuth = random.between(-0.08, 1.08) * Math.PI;
        const share = random.unit();
        const away = Math.sqrt(planting.inner ** 2 + (planting.outer ** 2 - planting.inner ** 2) * share);
        const x = away * Math.cos(azimuth), y = away * Math.sin(azimuth);
        const turn = random.signed() * 0.7;
        const scale = planting.scale * random.between(0.75, 1.2);
        const slot = variants[copy % variants.length];
        slot.seats.push(x, y, groundHeight(groundPlan, x, y) - 0.002 * plan.span, scale);
        slot.turns.push(turn);
      }
      for (let seed = 1; seed <= variants.length; seed++) {
        const grown = await this.client.grow(entry.index, { seed, detail: 0.3, maturity: 1, fertility: 0.6, current: planting.current, wear: 0.2 });
        if (ticket !== this.ticket || this.disposed) return undefined;
        milliseconds += grown.milliseconds;
        crops.push({ grown, pliancy: entry.pliancy, ...variants[seed - 1], row: done, variant: seed - 1, variants: variants.length, count: planting.count });
      }
      onProgress(++done / plan.plantings.length);
    }
    this.clearPlants();
    this.clearGround();
    this.specimen = undefined;
    this.span = plan.span;
    this.shared.uSpan.value = plan.span;
    this.applyWater(plan.zone, plan.shafts, plan.sun);
    this.addGround(plan.ground, plan.reach, groundPlan.clearing, plan.relief, 17);
    for (const boulder of boulders) this.addBoulder(...boulder);
    const copies = shareBudget(plan.plantings.length, crops, window.innerWidth < 1000 ? 1.4e6 : 3.0e6);
    for (const crop of crops) {
      // Copies were dealt to the variants in turn, so the first ones of every variant are the first ones of the C++ planting
      const kept = Math.ceil((copies[crop.row] - crop.variant) / crop.variants);
      if (kept > 0) this.addPlants(crop.grown, crop.pliancy, new Float32Array(crop.seats.slice(0, kept * 4)), new Float32Array(crop.turns.slice(0, kept)));
    }
    this.growth = 1;
    this.fov = plan.fov;
    this.passes.finish.uniforms.uExposure.value = plan.exposure;
    this.setGroundVisible(true);
    const focus = new THREE.Vector3(...plan.focus).divideScalar(plan.span);
    this.aimSun(new THREE.Vector3(focus.x, focus.y + 0.7, focus.z), 2.7);
    const eye = focus.clone().addScaledVector(new THREE.Vector3(...plan.outward).normalize(), plan.distance / plan.span);
    this.shared.uClear.value = (0.55 * plan.distance) / plan.span;
    this.controls.target.copy(focus);
    this.camera.position.copy(eye);
    this.flight = undefined;
    if (!this.still) {
      const start = eye.clone().add(new THREE.Vector3(-0.35, -0.55, 0.16));
      this.flight = { from: start, to: eye, focusFrom: focus.clone(), focusTo: focus, at: 0, duration: 4.5 };
    }
    this.resize();
    this.habitatMilliseconds = milliseconds;
    return this.countPlanting();
  }

  private countPlanting(): StageFacts {
    let triangles = 0, vertices = 0, parts = 0;
    for (const { mesh } of this.plants) {
      const geometry = mesh.geometry as THREE.InstancedBufferGeometry;
      parts += geometry.instanceCount;
      triangles += (geometry.index!.count / 3) * geometry.instanceCount;
      vertices += geometry.getAttribute("position").count * geometry.instanceCount;
    }
    return { triangles, vertices, parts, openEdges: 0, genus: 0, height: 0, milliseconds: this.habitatMilliseconds };
  }

  private reportPlanting() {
    if (!this.specimen) this.onPlanting?.(this.countPlanting());
  }

  setGroundVisible(visible: boolean) {
    this.groundVisible = visible;
    for (const entry of this.ground) entry.visible = visible;
  }

  setArea(area: FreeArea) {
    this.area = area;
    this.resize();
  }

  /** Move the lens to a vantage of the C++ specimen. */
  fly(index: number, smooth = true) {
    const grown = this.specimen;
    if (!grown) return;
    const vantage = grown.vantages[Math.min(index, grown.vantages.length - 1)];
    const outward = new THREE.Vector3(...vantage.outward).normalize();
    const focus = new THREE.Vector3(...vantage.focus).divideScalar(this.span);
    const { clientWidth: width, clientHeight: height } = this.canvas;
    const freeWidth = Math.max(120, width - this.area.left - this.area.right);
    const freeHeight = Math.max(120, height - this.area.top - this.area.bottom);
    const tall = Math.tan(this.fov / 2);
    let distance: number;
    if (index === 0) {
      const ahead = outward.clone().negate();
      const right = new THREE.Vector3().crossVectors(ahead, new THREE.Vector3(0, 0, 1)).normalize();
      const up = new THREE.Vector3().crossVectors(right, ahead);
      const point = new THREE.Vector3();
      distance = 0;
      const p = grown.positions;
      for (let i = 0; i < p.length; i += 9) {
        if (p[i + 2] < -0.004) continue;
        point.set(p[i], p[i + 1], p[i + 2]).divideScalar(this.span).sub(focus);
        distance = Math.max(distance, point.dot(outward) + Math.max(Math.abs(point.dot(right)) / (tall * (freeWidth / height)), Math.abs(point.dot(up)) / (tall * (freeHeight / height))));
      }
      distance *= 1.1;
    } else {
      distance = (vantage.extent / this.span / Math.tan(0.25)) * Math.max(1, height / freeHeight / 1.2);
    }
    this.shared.uClear.value = Math.max(0.92 * distance, 1.2);
    const eye = focus.clone().addScaledVector(outward, distance);
    if (!smooth || this.still) {
      this.camera.position.copy(eye);
      this.controls.target.copy(focus);
      this.flight = undefined;
    } else {
      this.flight = { from: this.camera.position.clone(), to: eye, focusFrom: this.controls.target.clone(), focusTo: focus, at: 0, duration: 1.7 };
    }
    this.resize();
  }

  // ---------------------------------------------------------------- frame

  resize() {
    const width = Math.max(1, this.canvas.clientWidth);
    const height = Math.max(1, this.canvas.clientHeight);
    const ratio = Math.min(window.devicePixelRatio || 1, 1.75) * this.quality;
    this.renderer.setPixelRatio(ratio);
    this.renderer.setSize(width, height, false);
    this.camera.fov = THREE.MathUtils.radToDeg(this.fov);
    this.camera.aspect = width / height;
    // Centre the subject in the part of the window that no panel covers
    const shiftX = (this.area.right - this.area.left) / 2;
    const shiftY = (this.area.bottom - this.area.top) / 2;
    this.camera.setViewOffset(width, height, shiftX, shiftY, width, height);
    const w = Math.max(2, Math.floor(width * ratio)), h = Math.max(2, Math.floor(height * ratio));
    if (this.sceneTarget.width !== w || this.sceneTarget.height !== h) {
      this.sceneTarget.dispose();
      this.sceneTarget.depthTexture?.dispose();
      this.shaftTarget.dispose();
      this.glareTargets.forEach((entry) => entry.dispose());
      const depth = new THREE.DepthTexture(w, h, THREE.UnsignedIntType);
      this.sceneTarget = target(w, h, { depthBuffer: true, depthTexture: depth, samples: 4 });
      this.shaftTarget = target(Math.ceil(w / 2), Math.ceil(h / 2));
      this.glareTargets = [target(Math.ceil(w / 4), Math.ceil(h / 4)), target(Math.ceil(w / 4), Math.ceil(h / 4))];
      this.passes.shaft.uniforms.uDepth.value = depth;
      this.passes.finish.uniforms.uScene.value = this.sceneTarget.texture;
      this.passes.finish.uniforms.uShaftMap.value = this.shaftTarget.texture;
      this.passes.finish.uniforms.uGlare.value = this.glareTargets[1].texture;
      this.passes.finish.uniforms.uShaftTexel.value.set(2 / w, 2 / h);
    }
    (this.snow.material as THREE.ShaderMaterial).uniforms.uPixels.value = h / Math.tan(this.fov / 2);
  }

  private runPass(material: THREE.ShaderMaterial, into: THREE.WebGLRenderTarget | null) {
    this.quad.material = material;
    this.renderer.setRenderTarget(into);
    this.renderer.render(this.quadScene, this.quadCamera);
  }

  private readonly tick = (now: number) => {
    if (this.disposed) return;
    this.handle = requestAnimationFrame(this.tick);
    const raw = (now - this.last) / 1000;
    this.last = now;
    const step = Math.min(raw, 0.05);
    this.advance(step);
    this.render();
    // Trade resolution for a steady picture on slow graphics hardware
    if (this.plants.length > 0 && ++this.frames > 30) {
      this.slow = raw > 0.03 && raw < 1 ? this.slow + 1 : Math.max(0, this.slow - 1);
      if (this.slow > 40 && this.quality > 0.5) {
        this.quality = Math.max(0.5, this.quality - 0.17);
        this.slow = 0;
        this.resize();
      } else if (this.slow > 80 && this.density > 0.35) {
        // Then thin out the planting; every array is in random order, so no gap opens
        this.density *= 0.75;
        this.slow = 0;
        for (const { mesh, full } of this.plants) (mesh.geometry as THREE.InstancedBufferGeometry).instanceCount = Math.max(1, Math.round(full * this.density));
        this.reportPlanting();
      }
    }
  };

  private advance(step: number) {
    this.elapsed += this.still ? 0 : step;
    this.growth += (1 - this.growth) * Math.min(1, step * 4.5);
    this.shared.uTime.value = this.elapsed;
    this.shared.uGrowth.value = this.growth;
    this.shared.uStrength.value = this.surge;
    this.shared.uWire.value = this.wire ? 1 : 0;
    for (const { mesh } of this.plants) (mesh.material as THREE.ShaderMaterial).wireframe = this.wire;
    if (this.flight) {
      const flight = this.flight;
      flight.at = Math.min(1, flight.at + step / flight.duration);
      const t = 1 - (1 - flight.at) ** 3;
      this.camera.position.lerpVectors(flight.from, flight.to, t);
      this.controls.target.lerpVectors(flight.focusFrom, flight.focusTo, t);
      if (flight.at >= 1) this.flight = undefined;
    } else if (this.idle >= 0 && !this.still) {
      // The lens hangs in the same swell as the plants
      this.idle += step;
      const sway = Math.min(1, this.idle / 3) * step;
      const reach = this.camera.position.distanceTo(this.controls.target);
      const right = new THREE.Vector3().setFromMatrixColumn(this.camera.matrixWorld, 0);
      this.camera.position.addScaledVector(right, Math.sin(this.elapsed * 0.42) * 0.014 * reach * sway * 4);
      this.camera.position.z += Math.cos(this.elapsed * 0.31) * 0.006 * reach * sway * 4;
    }
    this.controls.update();
    if (this.groundPlan && this.groundVisible) {
      const floor = groundHeight(this.groundPlan, this.camera.position.x * this.span, this.camera.position.y * this.span) / this.span + 0.05;
      if (this.camera.position.z < floor) this.camera.position.z = floor;
    }
    this.camera.updateMatrixWorld();
    this.camera.updateProjectionMatrix();
    (this.shared.uUnproject.value as THREE.Matrix4).multiplyMatrices(this.camera.matrixWorld, this.camera.projectionMatrixInverse);
  }

  private render() {
    const renderer = this.renderer;
    this.runPass(this.passes.caustic, this.caustic);
    renderer.setRenderTarget(this.shadow);
    renderer.clear(true, true, false);
    renderer.render(this.shadowScene, this.quadCamera);

    renderer.setRenderTarget(this.sceneTarget);
    renderer.clear(true, true, false);
    this.quad.material = this.passes.backdrop;
    renderer.render(this.quadScene, this.quadCamera);
    renderer.render(this.scene, this.camera);
    renderer.render(this.snowScene, this.camera);

    this.runPass(this.passes.shaft, this.shaftTarget);
    const glare = this.passes.glare.uniforms;
    const [first, second] = this.glareTargets;
    glare.uSource.value = this.sceneTarget.texture;
    glare.uThreshold.value = 0.9;
    glare.uStep.value.set(1.6 / first.width, 0);
    this.runPass(this.passes.glare, first);
    glare.uSource.value = first.texture;
    glare.uThreshold.value = 0;
    glare.uStep.value.set(0, 1.6 / first.height);
    this.runPass(this.passes.glare, second);
    this.runPass(this.passes.finish, null);
  }

  dispose() {
    this.disposed = true;
    cancelAnimationFrame(this.handle);
    this.controls.dispose();
    this.clearPlants();
    this.clearGround();
    this.snow.geometry.dispose();
    [this.shadow, this.caustic, this.sceneTarget, this.shaftTarget, ...this.glareTargets].forEach((entry) => entry.dispose());
    Object.values(this.passes).forEach((entry) => entry.dispose());
    this.renderer.dispose();
  }
}

export { HABITATS };
