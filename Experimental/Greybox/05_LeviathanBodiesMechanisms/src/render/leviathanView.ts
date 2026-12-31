import * as T from 'three';
import { Kit } from './kit';
import { BODIES } from './bodies';
import { MOUTHS } from './mouths';
import { MOUTH, SKULL, rig, rigDepth, rigMaterial, rigXray } from './rig';
import { clamp, smooth } from '../sim/rng';
import type { Genome, SpeciesDef, SpeciesId } from '../sim/species';

/** What the renderer needs to know. The simulation's Leviathan and the hangar specimen both fit. */
export interface Posed {
  genome: Genome;
  def: SpeciesDef;
  r: number;
  nSeg: number;
  offs: Float32Array;
  segS: Float32Array;
  ping: Float32Array;
  at(o: number, out: number[] | Float32Array, k?: number): void;
  gape: number;
  bite: number;
  alert: number;
  roar: number;
  travel: number;
  lookYaw: number;
  lookPitch: number;
  /** Suction strength, 0–1. */
  draw?: number;
}

const CAP = 640;
/** Invisible in the colour pass; exists so near segments can cast shadows from a lighter mesh. */
const shadowOnly = new T.MeshBasicMaterial({ colorWrite: false, depthWrite: false, depthTest: false });
class Batch {
  mesh: T.Mesh;
  tris: number;
  private geo = new T.InstancedBufferGeometry();
  private attr = new T.InstancedBufferAttribute(new Float32Array(CAP * 2), 2);
  n = 0;
  constructor(src: T.BufferGeometry, mat: T.Material, shadow: boolean) {
    this.geo.index = src.index;
    for (const k in src.attributes) this.geo.setAttribute(k, src.attributes[k]);
    this.attr.setUsage(T.DynamicDrawUsage);
    this.geo.setAttribute('aInst', this.attr);
    this.geo.boundingSphere = new T.Sphere(new T.Vector3(), 1e6);
    this.mesh = new T.Mesh(this.geo, mat);
    this.mesh.frustumCulled = false;
    this.mesh.castShadow = this.mesh.receiveShadow = shadow;
    this.mesh.customDepthMaterial = rigDepth;
    this.mesh.matrixAutoUpdate = false;
    this.tris = src.index!.count / 3;
  }
  add(bone: number, row: number) {
    if (this.n >= CAP) return;
    this.attr.array[this.n * 2] = bone;
    this.attr.array[this.n * 2 + 1] = row;
    this.n++;
  }
  flush() {
    this.geo.instanceCount = this.n;
    this.mesh.visible = this.n > 0;
    if (this.n) {
      this.attr.clearUpdateRanges();
      this.attr.addUpdateRange(0, this.n * 2);
      this.attr.needsUpdate = true;
    }
  }
}

interface Set_ { cast: Batch[]; castHead: Batch; seg: Batch[][]; tail: Batch[]; head: Batch[]; xseg: Batch[]; xtail: Batch; xhead: Batch }
interface Raw { seg: T.BufferGeometry[][]; tail: T.BufferGeometry[]; head: T.BufferGeometry[] }
const RAW = new Map<SpeciesId, Raw>();
function raw(id: SpeciesId): Raw {
  let r = RAW.get(id);
  if (r) return r;
  const B = BODIES[id], M = MOUTHS[id];
  const make = (lod: number, fn: (k: Kit) => void) => {
    const k = new Kit(lod);
    fn(k);
    return k.build();
  };
  r = {
    seg: Array.from({ length: B.variants }, (_, v) => [0, 1, 2].map((l) => make(l, (k) => B.seg(k, v)))),
    tail: [0, 1].map((l) => make(l, (k) => B.tail(k))),
    head: [0, 1].map((l) => make(l, (k) => M.build(k))),
  };
  RAW.set(id, r);
  return r;
}

const v0 = new T.Vector3(), X = new T.Vector3(), Y = new T.Vector3(), Z = new T.Vector3(), M4 = new T.Matrix4(), Q = new T.Quaternion(), Q2 = new T.Quaternion(), E = new T.Euler();
const A = [0, 0, 0, 0, 0, 0], B = [0, 0, 0, 0, 0, 0], C = [0, 0, 0, 0, 0, 0];
const col = new T.Color();

/** Per-animal presentation state: turns the sampled centreline into bones. */
export class LevView {
  pos: Float32Array;
  wet: Float32Array;
  /** Minimum highlight, for the tracker toggle. The simulation's own sonar returns are left alone. */
  reveal = 0;
  head = new T.Vector3();
  headQ = new T.Quaternion();
  private spin = 0;
  private flare = 0;
  private pose = new Float32Array(32 * 4);
  private jp: T.Vector3[];
  private jq: T.Quaternion[];

  constructor(public src: Posed, public row: number) {
    this.pos = new Float32Array((src.nSeg + 1) * 3);
    this.wet = new Float32Array(src.nSeg + 1);
    const n = MOUTHS[src.genome.species].joints.length;
    this.jp = Array.from({ length: n }, () => new T.Vector3());
    this.jq = Array.from({ length: n }, () => new T.Quaternion());
    const { livery: l } = src.genome;
    [l.a, l.b, l.steel, l.accent, l.glow].forEach((h, i) => {
      col.set(h);
      rig.global(row, 3 + i, col.r, col.g, col.b, 2.2);
    });
  }

  private frame(o: number, h: number) {
    const s = this.src;
    s.at(Math.max(0, o - h), A);
    s.at(o + h, B);
    s.at(o, C);
    Z.set(A[0] - B[0], A[1] - B[1], A[2] - B[2]).normalize();
    X.set(C[3], C[4], C[5]).cross(Z);
    if (X.lengthSq() < 1e-6) X.set(1, 0, 0);
    X.normalize();
    Y.crossVectors(Z, X);
    Q.setFromRotationMatrix(M4.makeBasis(X, Y, Z));
  }

  update(t: number, dt: number, wetAt?: (x: number, y: number, z: number) => boolean) {
    const s = this.src, { row } = this, mouth = MOUTHS[s.genome.species], alert = clamp(s.alert, 0, 1);
    this.spin += dt * (0.7 + 4.5 * alert + (s.bite > 0 ? 9 : 0) + 16 * (s.draw ?? 0));
    this.flare += (clamp(alert * 0.75 + (s.roar > 0 ? 0.5 : 0), 0, 1.1) - this.flare) * (1 - Math.exp(-dt * 3));
    for (let i = 0; i <= s.nSeg; i++) {
      const last = i === s.nSeg, k = Math.min(i, s.nSeg - 1), sc = s.segS[k] * s.r;
      const o = last ? s.offs[k] + s.def.seg * sc : s.offs[i];
      this.frame(o, 0.42 * sc);
      this.pos[i * 3] = C[0];
      this.pos[i * 3 + 1] = C[1];
      this.pos[i * 3 + 2] = C[2];
      this.wet[i] = wetAt?.(C[0], C[1], C[2]) ? 1 : Math.max(0, this.wet[i] - dt * 0.22);
      rig.bone(row, i, C[0], C[1], C[2], sc, Q, smooth(0, 0.4, Math.max(this.reveal, s.ping[i] ?? 0)), 0, this.wet[i]);
    }
    // Skull, then the jaw joints hanging off it.
    this.frame(s.offs[0] - 0.42 * s.r, 0.3 * s.r);
    Q.multiply(Q2.setFromEuler(E.set(-clamp(s.lookPitch, -0.45, 0.45), clamp(s.lookYaw, -0.5, 0.5), 0, 'YXZ')));
    this.head.set(C[0], C[1], C[2]);
    this.headQ.copy(Q);
    const ping = smooth(0, 0.4, Math.max(this.reveal, s.ping[0]));
    rig.bone(row, SKULL, C[0], C[1], C[2], s.r, Q, ping, 0, this.wet[0]);
    const chew = s.bite > 0 ? 0.06 + 0.34 * (0.5 + 0.5 * Math.sin(t * 17)) : s.gape;
    this.pose.fill(0);
    mouth.pose(this.pose, { t, gape: chew, bite: s.bite, alert });
    mouth.joints.forEach((j, i) => {
      const pp = j.parent < 0 ? this.head : this.jp[j.parent], pq = j.parent < 0 ? this.headQ : this.jq[j.parent];
      this.jp[i].set(j.p[0], j.p[1], j.p[2] + this.pose[i * 4 + 3]).multiplyScalar(s.r).applyQuaternion(pq).add(pp);
      this.jq[i].copy(pq).multiply(Q.setFromAxisAngle(v0.set(0, 0, 1), j.rz)).multiply(Q2.setFromEuler(E.set(this.pose[i * 4], this.pose[i * 4 + 1], this.pose[i * 4 + 2], 'XYZ')));
      const p = this.jp[i];
      rig.bone(row, MOUTH + i, p.x, p.y, p.z, s.r, this.jq[i], ping, 0, this.wet[0]);
    });
    rig.global(row, 0, this.spin, s.travel / s.r, chew, this.flare);
    rig.global(row, 1, t, Math.max(s.bite > 0 ? 1 : 0, (s.draw ?? 0) * 0.8), alert, 0);
  }
}

const all = (s: Set_) => [...s.seg.flat(), ...s.tail, ...s.head, ...s.xseg, s.xtail, s.xhead, ...s.cast, s.castHead];

export class LevRenderer {
  group = new T.Group();
  xray = new T.Group();
  tris = 0;
  detail = 1;
  private sets = new Map<SpeciesId, Set_>();
  private sphere = new T.Sphere();

  /** Building one species takes a few tens of milliseconds; the engine does all six while loading. */
  prepare(id: SpeciesId): Set_ {
    let s = this.sets.get(id);
    if (s) return s;
    const r = raw(id), solid = (g: T.BufferGeometry) => {
      const b = new Batch(g, rigMaterial, true);
      this.group.add(b.mesh);
      return b;
    }, ghost = (g: T.BufferGeometry) => {
      const b = new Batch(g, rigXray, false);
      b.mesh.renderOrder = 20;
      this.xray.add(b.mesh);
      return b;
    };
    const caster = (g: T.BufferGeometry) => {
      const b = new Batch(g, shadowOnly, true);
      this.group.add(b.mesh);
      return b;
    }, lit = (g: T.BufferGeometry, i: number) => {
      const b = solid(g);
      if (i === 0) b.mesh.castShadow = false;
      return b;
    };
    s = { cast: r.seg.map((v) => caster(v[1])), castHead: caster(r.head[1]), seg: r.seg.map((v) => v.map(lit)), tail: r.tail.map(solid), head: r.head.map(lit), xseg: r.seg.map((v) => ghost(v[1])), xtail: ghost(r.tail[1]), xhead: ghost(r.head[1]) };
    this.sets.set(id, s);
    return s;
  }

  draw(views: LevView[], cam: T.Vector3, frustum: T.Frustum) {
    for (const s of this.sets.values()) for (const b of all(s)) b.n = 0;
    for (const v of views) {
      const { src } = v, set = this.prepare(src.genome.species), def = BODIES[src.genome.species], n = src.nSeg;
      const near = 14 * src.r * this.detail, mid = 58 * src.r * this.detail;
      for (let i = 0; i <= n; i++) {
        this.sphere.center.set(v.pos[i * 3], v.pos[i * 3 + 1], v.pos[i * 3 + 2]);
        const d = this.sphere.center.distanceTo(cam), hot = Math.max(v.reveal, src.ping[Math.min(i, n)]) > 0.01, vi = i === n ? 0 : def.pick(i, n, src.genome.vents);
        // Wide margin: segments just off-screen still cast shadows into view.
        this.sphere.radius = src.r * 2 + 16;
        if (!frustum.intersectsSphere(this.sphere)) continue;
        if (i === n) set.tail[d < near ? 0 : 1].add(i, v.row);
        else {
          set.seg[vi][d < near ? 0 : d < mid ? 1 : 2].add(i, v.row);
          if (d < near) set.cast[vi].add(i, v.row);
        }
        if (hot) (i === n ? set.xtail : set.xseg[vi]).add(i, v.row);
      }
      this.sphere.center.copy(v.head);
      this.sphere.radius = src.r * 3 + 16;
      if (frustum.intersectsSphere(this.sphere)) {
        const close = v.head.distanceTo(cam) < near * 1.9;
        set.head[close ? 0 : 1].add(0, v.row);
        if (close) set.castHead.add(0, v.row);
        if (Math.max(v.reveal, src.ping[0]) > 0.01) set.xhead.add(0, v.row);
      }
    }
    this.tris = 0;
    for (const s of this.sets.values()) for (const b of all(s)) (b.flush(), (this.tris += b.n * b.tris));
    rig.tex.needsUpdate = true;
  }
}

/** A posed animal for the hangar: head raised, body laid out in a loose S on the floor. */
export class Specimen implements Posed {
  def: SpeciesDef;
  r: number;
  nSeg = 0;
  offs = new Float32Array(160);
  segS = new Float32Array(160);
  ping = new Float32Array(160);
  gape = 0;
  bite = 0;
  alert = 0.3;
  roar = 0;
  draw = 0;
  travel = 0;
  lookYaw = 0;
  lookPitch = 0;
  private p: number[] = [];
  private ds = 0.25;

  constructor(public genome: Genome, def: SpeciesDef, segments = 34) {
    this.def = def;
    this.r = genome.r;
    const r = this.r;
    let o = def.headLen * r;
    for (; this.nSeg < segments; this.nSeg++) {
      const u = this.nSeg / segments, s = (0.85 + 0.15 * smooth(0, 0.12, u)) * (1 - 0.66 * smooth(0.45, 1.02, u) ** 1.15);
      this.offs[this.nSeg] = o;
      this.segS[this.nSeg] = s;
      o += def.seg * r * s;
    }
    let x = 0, y = 0, z = 0;
    for (let i = 0; i * this.ds < o + 8; i++) {
      const u = (i * this.ds) / r, pitch = -0.1 + 1.02 * smooth(1.2, 3.6, u) * (1 - smooth(4.4, 7.4, u)), yaw = 0.95 * Math.sin((u - 1.5) * 0.3) * smooth(4, 11, u);
      const c = Math.cos(pitch), fx = Math.sin(yaw) * c, fy = Math.sin(pitch), fz = Math.cos(yaw) * c;
      this.p.push(x, y, z);
      x -= fx * this.ds;
      y -= fy * this.ds;
      z -= fz * this.ds;
    }
    let low = 1e9;
    for (let i = 1; i < this.p.length; i += 3) low = Math.min(low, this.p[i]);
    const lift = r * (genome.species === 'stag' ? 0.98 : genome.species === 'centipede' ? 0.8 : genome.species === 'sawjaw' ? 1.02 : 1.08) - low;
    for (let i = 1; i < this.p.length; i += 3) this.p[i] += lift;
  }
  at(o: number, out: number[] | Float32Array, k = 0) {
    const u = o / this.ds, i = Math.min(u | 0, this.p.length / 3 - 2), f = u - i, p = this.p;
    for (let j = 0; j < 3; j++) out[k + j] = p[i * 3 + j] + (p[i * 3 + 3 + j] - p[i * 3 + j]) * f;
    out[k + 3] = 0;
    out[k + 4] = 1;
    out[k + 5] = 0;
  }
}
