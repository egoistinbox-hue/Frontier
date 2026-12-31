import * as THREE from "three";
import { buildSegment, buildTail } from "../creatures/bodies";
import { buildHead, type HeadRig } from "../creatures/heads";
import { detailMaps, levUniforms, MAX_BONES, MAX_LEV, mechDepth, mechMaterial, TPB, xrayMaterial } from "../creatures/material";
import { SpineRig, type GroundProbe, type RigSource } from "../creatures/rig";
import type { Strain } from "../creatures/species";
import { Lamps } from "./lamps";

const PER = 72;

/** One instanced draw: a part at a level of detail, fed by (row, first bone) pairs. */
class Batch {
  readonly mesh: THREE.Mesh;
  private attr: THREE.InstancedBufferAttribute;
  private geo: THREE.InstancedBufferGeometry;
  n = 0;
  constructor(src: THREE.BufferGeometry, mat: THREE.Material, depth: THREE.Material | null, cap: number) {
    this.geo = new THREE.InstancedBufferGeometry();
    this.geo.index = src.index;
    for (const k in src.attributes) this.geo.setAttribute(k, src.attributes[k]);
    this.attr = new THREE.InstancedBufferAttribute(new Float32Array(cap * 2), 2);
    this.attr.setUsage(THREE.DynamicDrawUsage);
    this.geo.setAttribute("iSeg", this.attr);
    this.geo.instanceCount = 0;
    this.mesh = new THREE.Mesh(this.geo, mat);
    this.mesh.frustumCulled = false;
    this.mesh.castShadow = this.mesh.receiveShadow = !!depth;
    if (depth) this.mesh.customDepthMaterial = depth;
    this.mesh.visible = false;
  }
  add(row: number, base: number) {
    const a = this.attr.array as Float32Array;
    if (this.n * 2 + 1 >= a.length) return;
    a[this.n * 2] = row;
    a[this.n * 2 + 1] = base;
    this.n++;
  }
  flush() {
    this.mesh.visible = this.n > 0;
    this.geo.instanceCount = this.n;
    if (this.n) {
      this.attr.clearUpdateRanges();
      this.attr.addUpdateRange(0, this.n * 2);
      this.attr.needsUpdate = true;
    }
    this.n = 0;
  }
  dispose() {
    this.geo.dispose();
  }
}

class StrainKit {
  readonly rig: HeadRig;
  readonly head: Batch[];
  readonly seg: Batch[][];
  readonly tail: Batch[];
  readonly xHead: Batch;
  readonly xSeg: Batch;
  readonly all: Batch[] = [];
  readonly tris: { head: number; seg: number };
  private sources: THREE.BufferGeometry[] = [];
  constructor(st: Strain, mat: THREE.Material, depth: THREE.Material, xray: THREE.Material) {
    const h0 = buildHead(st, 0),
      h1 = buildHead(st, 1);
    this.rig = h0.rig;
    const keep = (g: THREE.BufferGeometry) => {
      this.sources.push(g);
      return g;
    };
    const mk = (g: THREE.BufferGeometry, m: THREE.Material, d: THREE.Material | null, cap: number) => {
      const b = new Batch(g, m, d, cap);
      this.all.push(b);
      return b;
    };
    const g1 = keep(h1.forge.build());
    this.head = [mk(keep(h0.forge.build()), mat, depth, MAX_LEV), mk(g1, mat, depth, MAX_LEV)];
    this.xHead = mk(g1, xray, null, MAX_LEV);
    const s0 = buildSegment(st, false, 0);
    this.tris = { head: h0.forge.tris, seg: s0.tris };
    const mid = keep(buildSegment(st, false, 1).build());
    this.seg = [
      [mk(keep(s0.build()), mat, depth, MAX_LEV * PER), mk(mid, mat, depth, MAX_LEV * PER), mk(keep(buildSegment(st, false, 2).build()), mat, depth, MAX_LEV * PER)],
      [0, 1, 2].map((d) => mk(keep(buildSegment(st, true, d).build()), mat, depth, MAX_LEV * PER)),
    ];
    this.xSeg = mk(mid, xray, null, MAX_LEV * PER);
    this.tail = [0, 1].map((d) => mk(keep(buildTail(st, d).build()), mat, depth, MAX_LEV));
    this.xHead.mesh.renderOrder = this.xSeg.mesh.renderOrder = 8;
  }
  dispose() {
    for (const b of this.all) b.dispose();
    for (const g of this.sources) g.dispose();
  }
}

export interface Actor extends RigSource {
  id: number;
}

/** Owns the frame texture and draws every leviathan of the viewed level with a few instanced calls. */
export class LeviathanView {
  readonly group = new THREE.Group();
  readonly rigs = new Map<number, SpineRig>();
  readonly lamps: Lamps;
  private kits = new Map<string, StrainKit>();
  private mat: THREE.MeshStandardMaterial;
  private depth: THREE.MeshDepthMaterial;
  private xray: THREE.ShaderMaterial;
  private frames = new Float32Array(MAX_BONES * TPB * 4 * MAX_LEV);
  private paint = new Float32Array(8 * 4 * MAX_LEV);
  private tFrames: THREE.DataTexture;
  private tPaint: THREE.DataTexture;
  private painted: (object | null)[] = Array(MAX_LEV).fill(null);
  private frustum = new THREE.Frustum();
  private pm = new THREE.Matrix4();
  private sph = new THREE.Sphere();
  lodScale = 1;
  private tick = 0;
  drawn = { hero: 0, mid: 0, far: 0 };

  constructor() {
    this.mat = mechMaterial(detailMaps(512));
    this.depth = mechDepth();
    this.xray = xrayMaterial();
    this.tFrames = new THREE.DataTexture(this.frames, MAX_BONES * TPB, MAX_LEV, THREE.RGBAFormat, THREE.FloatType);
    this.tPaint = new THREE.DataTexture(this.paint, 8, MAX_LEV, THREE.RGBAFormat, THREE.FloatType);
    this.tFrames.needsUpdate = this.tPaint.needsUpdate = true;
    levUniforms.uFrames.value = this.tFrames;
    levUniforms.uPaint.value = this.tPaint;
    this.lamps = new Lamps();
    this.group.add(this.lamps.group);
  }
  set explode(v: number) {
    levUniforms.uExplode.value = v;
  }
  kit(st: Strain) {
    let k = this.kits.get(st.key);
    if (!k) {
      k = new StrainKit(st, this.mat, this.depth, this.xray);
      this.kits.set(st.key, k);
      for (const b of k.all) this.group.add(b.mesh);
    }
    return k;
  }
  has(st: Strain) {
    return this.kits.has(st.key);
  }
  /** Drop geometry for strains that are not in the current cast. */
  retain(keys: Set<string>) {
    for (const [k, kit] of this.kits)
      if (!keys.has(k)) {
        for (const b of kit.all) this.group.remove(b.mesh);
        kit.dispose();
        this.kits.delete(k);
      }
  }
  clearRigs() {
    this.rigs.clear();
  }
  rigOf(a: Actor) {
    let r = this.rigs.get(a.id);
    if (!r || r.src !== a) {
      r = new SpineRig(a, this.kit(a.genome.strain).rig);
      this.rigs.set(a.id, r);
    }
    return r;
  }

  /** `reveal` draws one creature even where it is buried (-1 for none, Infinity for all). */
  update(list: Actor[], dt: number, cam: THREE.PerspectiveCamera, ground: GroundProbe, reveal: number) {
    this.pm.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse);
    this.frustum.setFromProjectionMatrix(this.pm);
    const c = cam.position;
    const zoom = Math.tan((cam.fov * Math.PI) / 360) / 0.52;
    const near = (36 * this.lodScale) / zoom,
      mid = (118 * this.lodScale) / zoom;
    this.drawn.hero = this.drawn.mid = this.drawn.far = 0;
    const live = new Set<number>();
    this.tick++;
    list.slice(0, MAX_LEV).forEach((a, row) => {
      live.add(a.id);
      const showAll = reveal === Infinity || reveal === a.id;
      const g = a.genome,
        kit = this.kit(g.strain),
        rig = this.rigOf(a);
      if (this.painted[row] !== g) {
        this.painted[row] = g;
        const col = new THREE.Color();
        g.paint.forEach((h, i) => col.set(h).toArray(this.paint, (row * 8 + i) * 4));
        this.tPaint.needsUpdate = true;
      }
      rig.update(dt, this.frames, row, ground);
      const P = rig.pts,
        n = g.segs,
        nh = rig.nHead;
      const lod = (d: number) => (d < near ? 0 : d < mid ? 1 : 2);
      const vis = (i: number, r: number) => {
        this.sph.center.set(P[i * 6], P[i * 6 + 1], P[i * 6 + 2]);
        this.sph.radius = r;
        return this.frustum.intersectsSphere(this.sph);
      };
      const dist = (i: number) => Math.hypot(P[i * 6] - c.x, P[i * 6 + 1] - c.y, P[i * 6 + 2] - c.z);
      if ((showAll || !rig.under[0]) && vis(0, g.R * 6)) kit.head[dist(0) < near * 1.7 ? 0 : 1].add(row, 0);
      // The hologram is only for what the eye cannot see: buried, or behind rock and walls.
      if (rig.sonarPeak > 0.02)
        for (let i = (this.tick + row) % 5; i <= n; i += 5) {
          const h = ground.los && !rig.under[i] ? (ground.los(c.x, c.y, c.z, P[i * 6], P[i * 6 + 1] + a.genome.R * 0.8, P[i * 6 + 2], true, true) < 0.5 ? 1 : 0) : rig.under[i];
          for (let k = i; k < Math.min(n + 1, i + 5); k++) rig.hidden[k] = h;
        }
      if (rig.sonar[0] > 0.02 && (rig.under[0] || rig.hidden[0])) kit.xHead.add(row, 0);
      const cad = g.strain.cadence;
      for (let i = 0; i < n; i++) {
        const last = i === n - 1;
        if (rig.sonar[i + 1] > 0.02 && (rig.under[i + 1] || rig.hidden[i + 1])) kit.xSeg.add(row, nh + i);
        if (rig.under[i + 1] && !showAll) continue;
        if (!vis(i + 1, rig.rad[i] * 2.6 + 9)) continue;
        const l = lod(dist(i + 1) * (3.2 / (rig.rad[i] + 0.9)));
        if (last) {
          kit.tail[Math.min(1, l)].add(row, nh + i);
          continue;
        }
        kit.seg[i % cad === cad - 1 ? 1 : 0][l].add(row, nh + i);
        if (l === 0) this.drawn.hero++;
        else if (l === 1) this.drawn.mid++;
        else this.drawn.far++;
      }
      this.lamps.push(a, rig);
    });
    for (const k of this.rigs.keys()) if (!live.has(k)) this.rigs.delete(k);
    for (const kit of this.kits.values()) for (const b of kit.all) b.flush();
    this.tFrames.needsUpdate = true;
    this.lamps.flush(cam);
  }
}
