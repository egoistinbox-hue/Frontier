/** Racers: hovercraft physics, racing line and evasion AI, abilities, hiding, portals and damage. */
import * as T from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { clamp, damp, lerp, Rng, smooth, TAU, wrap } from "./core";
import { patch } from "./gfx";
import type { Leviathan } from "./leviathan/entity";
import { AIR, BURROW, K } from "./leviathan/spine";
import type { Sim } from "./sim";
import { WATER, type Portal, type Shelter } from "./world";

export type Kit = "shield" | "pulse" | "cloak" | "decoy" | "hop" | "sonar";
export const KIT_LABEL: Record<Kit, string> = {
  shield: "Shield",
  pulse: "Stun pulse",
  cloak: "Silent running",
  decoy: "Noise decoy",
  hop: "Jump jets",
  sonar: "Long sonar",
};
const NAMES = ["Vega", "Okoro", "Lindqvist", "Rook", "Marisol", "Tanaka", "Bram", "Isolde", "Dray", "Petrov", "Nadia", "Cutter", "Yara", "Holt", "Sefu", "Quill", "Ines", "Kestrel", "Moss", "Adair", "Bex", "Rourke", "Zell", "Imani"];
const PAINT = [0xc8401c, 0xe0b23a, 0x2f6f8f, 0xd9d4c5, 0x4d7a3c, 0x8a2f3f, 0x2b3a55, 0xe07a2a, 0x6c5a94, 0x9aa7a0];

// ------------------------------------------------------------------ hull geometry
type P3 = readonly [number, number, number];
function piece(g: T.BufferGeometry, c: P3, mask = 0, fan: P3 = [0, 0, 0]) {
  if (g.index) g = g.toNonIndexed();
  g.deleteAttribute("uv");
  g.computeVertexNormals();
  const n = g.attributes.position.count,
    col = new Float32Array(n * 3),
    m = new Float32Array(n),
    f = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    col.set(c, i * 3);
    m[i] = mask;
    f.set(fan, i * 3);
  }
  g.setAttribute("color", new T.BufferAttribute(col, 3));
  g.setAttribute("aMask", new T.BufferAttribute(m, 1));
  g.setAttribute("aFan", new T.BufferAttribute(f, 3));
  return g;
}
/** Faceted hull from cross sections: z, half width, top, bottom, shoulder ratio. */
function hull(rows: number[][]) {
  const p: number[] = [],
    idx: number[] = [];
  rows.forEach(([z, w, t, b, s], i) => {
    for (const [x, y] of [
      [-w, b * 0.35 + t * 0.1],
      [-w * s, t],
      [w * s, t],
      [w, b * 0.35 + t * 0.1],
      [w * 0.7, b],
      [-w * 0.7, b],
    ])
      p.push(x, y, z);
    if (i)
      for (let j = 0; j < 6; j++) {
        const a = (i - 1) * 6 + j,
          c = (i - 1) * 6 + ((j + 1) % 6);
        idx.push(a, a + 6, c, c, a + 6, c + 6);
      }
  });
  const e = (rows.length - 1) * 6;
  for (let j = 1; j < 5; j++) idx.push(0, j, j + 1, e, e + j + 1, e + j);
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(p, 3));
  g.setIndex(idx);
  return g;
}
const DARK: P3 = [0.05, 0.052, 0.06],
  STEEL: P3 = [0.24, 0.23, 0.22],
  GLASS: P3 = [0.02, 0.026, 0.035],
  WHITE: P3 = [1, 1, 1];

/** Twin ducted fans with shrouds and pitched vanes, carried over from the original vehicle. */
function duct(x: number, y: number, z: number, r: number, dir: number) {
  const out: T.BufferGeometry[] = [];
  out.push(piece(new T.CylinderGeometry(r, r * 0.92, 0.95, 20, 1, true).rotateX(Math.PI / 2).translate(x, y, z), DARK));
  out.push(piece(new T.TorusGeometry(r, 0.09, 7, 22).translate(x, y, z - 0.46), WHITE, 1));
  out.push(piece(new T.TorusGeometry(r * 0.96, 0.05, 5, 22).translate(x, y, z + 0.46), STEEL));
  out.push(piece(new T.CylinderGeometry(0.15, 0.2, 0.8, 8).rotateX(Math.PI / 2).translate(x, y, z), STEEL));
  for (let j = 0; j < 7; j++) out.push(piece(new T.BoxGeometry(0.15, r * 0.82, 0.05).rotateY(dir * 0.58).translate(0, r * 0.5, 0).rotateZ((j * TAU) / 7).translate(x, y, z - 0.18), [0.42, 0.44, 0.45], 0, [x, y, dir]));
  // Burner: hot core fading to the rim, set into the hub rather than filling the duct.
  const burn = piece(new T.CircleGeometry(r * 0.4, 14).rotateY(Math.PI).translate(x, y, z - 0.42), [0.2, 0.03, 0.01], 2),
    bc = burn.attributes.color;
  for (let i = 0; i < bc.count; i += 1) if (Math.hypot(burn.attributes.position.getX(i) - x, burn.attributes.position.getY(i) - y) < 0.01) bc.setXYZ(i, 1, 0.42, 0.14);
  out.push(burn);
  out.push(piece(new T.TorusGeometry(r * 0.42, 0.06, 5, 18).translate(x, y, z - 0.43), DARK));
  return out;
}
function buildHull(kind: number) {
  const g: T.BufferGeometry[] = [];
  const lamp = (x: number, y: number, z: number, c: P3) => g.push(piece(new T.BoxGeometry(0.34, 0.11, 0.08).translate(x, y, z), c, 2));
  if (kind === 0) {
    g.push(piece(hull([[2.9, 0.16, 0.04, -0.14, 0.6], [2.1, 0.5, 0.22, -0.26, 0.6], [0.6, 0.78, 0.42, -0.34, 0.62], [-1.2, 0.82, 0.46, -0.34, 0.6], [-2.1, 0.56, 0.3, -0.2, 0.6]]), WHITE, 1));
    g.push(piece(hull([[1.25, 0.2, 0.44, 0.3, 0.6], [0.5, 0.43, 0.78, 0.3, 0.55], [-0.5, 0.42, 0.8, 0.3, 0.5], [-1.4, 0.18, 0.5, 0.3, 0.6]]), GLASS));
    for (const s of [-1, 1]) {
      g.push(piece(hull([[1.9, 0.12, 0.06, -0.22, 0.5], [0.8, 0.36, 0.26, -0.32, 0.6], [-1.3, 0.42, 0.3, -0.34, 0.6]]).translate(s * 1.35, -0.02, 0), DARK));
      g.push(piece(new T.BoxGeometry(0.62, 0.08, 2.2).rotateZ(s * -0.18).translate(s * 1.32, 0.3, -0.3), WHITE, 1));
      g.push(piece(new T.BoxGeometry(0.1, 0.95, 0.9).rotateX(-0.35).rotateZ(s * -0.3).translate(s * 1.05, 0.82, -1.75), WHITE, 1));
      g.push(...duct(s * 1.34, 0.12, -1.8, 0.66, s));
      lamp(s * 0.42, 0.02, 2.42, [1, 0.95, 0.8]);
    }
  } else if (kind === 1) {
    g.push(piece(hull([[3.3, 0.08, 0.02, -0.08, 0.7], [2.2, 0.34, 0.16, -0.18, 0.6], [0.4, 0.6, 0.4, -0.3, 0.6], [-1.7, 0.66, 0.5, -0.34, 0.55]]), WHITE, 1));
    g.push(piece(hull([[0.9, 0.16, 0.38, 0.3, 0.6], [0.2, 0.36, 0.72, 0.3, 0.5], [-1.0, 0.32, 0.78, 0.3, 0.5], [-1.9, 0.12, 0.55, 0.3, 0.6]]), GLASS));
    for (const s of [-1, 1]) {
      g.push(piece(hull([[1.5, 0.05, 0.03, -0.05, 0.6], [0.2, 0.7, 0.08, -0.08, 0.8], [-1.5, 0.95, 0.12, -0.1, 0.8]]).translate(s * 1.15, -0.05, 0), WHITE, 1));
      g.push(piece(hull([[0.9, 0.1, 0.1, -0.14, 0.6], [-0.2, 0.26, 0.26, -0.26, 0.6], [-1.6, 0.28, 0.28, -0.28, 0.6]]).translate(s * 1.9, -0.05, 0), DARK));
      g.push(...duct(s * 1.9, 0.02, -1.75, 0.46, s));
      lamp(s * 1.9, 0, 0.92, [1, 0.95, 0.8]);
    }
    g.push(...duct(0, 0.42, -2, 0.62, 1));
    g.push(piece(new T.BoxGeometry(0.09, 1.0, 0.95).rotateX(-0.4).translate(0, 1.25, -1.7), WHITE, 1));
  } else {
    g.push(piece(hull([[2.3, 0.72, 0.02, -0.2, 0.8], [1.5, 1.02, 0.28, -0.32, 0.72], [-0.6, 1.2, 0.5, -0.4, 0.7], [-1.9, 1.05, 0.44, -0.34, 0.7]]), WHITE, 1));
    g.push(piece(hull([[1.35, 0.42, 0.34, 0.2, 0.7], [0.7, 0.62, 0.84, 0.25, 0.7], [-0.6, 0.6, 0.86, 0.3, 0.7], [-1.0, 0.5, 0.5, 0.3, 0.7]]), GLASS));
    g.push(piece(new T.BoxGeometry(2.4, 0.16, 0.5).translate(0, -0.22, 2.25), DARK));
    for (const s of [-1, 1]) {
      g.push(piece(hull([[1.7, 0.2, 0.12, -0.3, 0.7], [0.6, 0.34, 0.24, -0.4, 0.7], [-1.6, 0.36, 0.26, -0.4, 0.7]]).translate(s * 1.42, 0, 0), DARK));
      g.push(piece(new T.CylinderGeometry(0.06, 0.06, 1.5, 6).rotateX(1.1).translate(s * 0.72, 0.9, -1.1), STEEL));
      g.push(...duct(s * 0.78, 0.34, -2.05, 0.7, s));
      lamp(s * 0.8, 0.05, 2.02, [1, 0.95, 0.8]);
    }
    g.push(piece(new T.BoxGeometry(2.9, 0.07, 0.6).rotateX(-0.12).translate(0, 1.28, -2.1), WHITE, 1));
  }
  return mergeGeometries(g);
}

export class Fleet {
  group = new T.Group();
  private meshes: T.InstancedMesh[] = [];
  private slots: { mesh: number; i: number }[] = [];
  constructor(racers: Racer[]) {
    const mat = patch(new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.42, metalness: 0.35, side: T.DoubleSide }), {
      key: "hull",
      vPars: `attribute float aMask; attribute vec3 aFan,iPaint; attribute vec4 iState; varying vec3 vPaint; varying float vMask; varying vec4 vSt; varying vec3 vO; uniform float uTime;`,
      vNormal: `vec3 objectNormal=normal; vec3 fp=position; if(aFan.z!=0.){ float a=aFan.z*uTime*46.; float c=cos(a),s=sin(a); mat2 R=mat2(c,s,-s,c); fp.xy=R*(fp.xy-aFan.xy*step(.001,length(aFan.xy)))+aFan.xy; objectNormal.xy=R*objectNormal.xy; }`,
      vBegin: `vec3 transformed=fp; vPaint=iPaint; vMask=aMask; vSt=iState; vO=position;`,
      fPars: `varying vec3 vPaint; varying float vMask; varying vec4 vSt; varying vec3 vO; uniform sampler2D uDetail; uniform float uTime;`,
      fColor: `if(vSt.y>.01){ float h=fract(sin(dot(floor(gl_FragCoord.xy),vec2(12.9898,78.233)))*43758.5); if(h<vSt.y*.86) discard; }
vec4 wn=texture2D(uDetail,vO.xz*.31+vO.y*.2); float pm=step(.5,vMask)*step(vMask,1.5); diffuseColor.rgb=mix(diffuseColor.rgb,vPaint,pm); 
float stripe=pm*step(abs(vO.x),.13)*step(vO.y,1.); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.82,.8,.74),stripe*.9); diffuseColor.rgb*=mix(1.,.5+.8*wn.b,.55); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.03,.028,.026),clamp(vSt.x*1.3-wn.a*.6,0.,.9)); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.3,.22,.15),smoothstep(.62,.8,wn.a)*.35);`,
      fEmissive: `if(vMask>1.5) totalEmissiveRadiance+=vColor.rgb*(.35+.9*vSt.z); float sh=pow(1.-abs(dot(normal,normalize(vViewPosition))),2.); totalEmissiveRadiance+=vec3(.25,.5,.62)*vSt.w*(.12+sh);`,
    });
    const count = [0, 0, 0];
    for (const r of racers) this.slots.push({ mesh: r.hull, i: count[r.hull]++ });
    for (let k = 0; k < 3; k++) {
      const g = buildHull(k),
        n = Math.max(1, count[k]);
      g.setAttribute("iPaint", new T.InstancedBufferAttribute(new Float32Array(n * 3), 3));
      g.setAttribute("iState", new T.InstancedBufferAttribute(new Float32Array(n * 4), 4));
      const m = new T.InstancedMesh(g, mat, n);
      m.count = count[k];
      m.frustumCulled = false;
      m.castShadow = m.receiveShadow = true;
      this.meshes.push(m);
      this.group.add(m);
    }
    const c = new T.Color();
    racers.forEach((r, i) => {
      c.setHex(r.paint);
      (this.meshes[this.slots[i].mesh].geometry.attributes.iPaint as T.InstancedBufferAttribute).setXYZ(this.slots[i].i, c.r, c.g, c.b);
    });
  }
  sync(racers: Racer[]) {
    racers.forEach((r, i) => {
      const s = this.slots[i],
        m = this.meshes[s.mesh];
      m.setMatrixAt(s.i, r.matrix);
      (m.geometry.attributes.iState as T.InstancedBufferAttribute).setXYZW(s.i, clamp(1 - r.hp / 100, 0, 1), r.cloak > 0 ? smooth(0, 0.5, r.cloak) : 0, r.boosting > 0 ? 1 : clamp(r.speed / 90, 0, 0.6), r.shield > 0 || r.shieldGrace > 0 ? 1 : 0);
    });
    for (const m of this.meshes) {
      m.instanceMatrix.needsUpdate = true;
      (m.geometry.attributes.iState as T.InstancedBufferAttribute).needsUpdate = true;
    }
  }
  dispose() {
    this.meshes.forEach((m) => {
      m.geometry.dispose();
      (m.material as T.Material).dispose();
      m.dispose();
    });
  }
}

const UPV = new T.Vector3(),
  FW = new T.Vector3(),
  RT = new T.Vector3(),
  SC = new T.Vector3(),
  NN = { x: 0, y: 1, z: 0 };

export class Racer {
  readonly name: string;
  readonly hull: number;
  readonly paint: number;
  readonly kit: Kit;
  readonly skill: number;
  readonly matrix = new T.Matrix4();
  x = 0;
  y = 0;
  z = 0;
  vx = 0;
  vy = 0;
  vz = 0;
  yaw = 0;
  yawRate = 0;
  up = new T.Vector3(0, 1, 0);
  tumble = 0;
  speed = 0;
  along = 0;
  grounded = true;
  route = 0;
  s = 0;
  lane = 0;
  laneGoal = 0;
  mainS = 0;
  lap = 0;
  progress = 0;
  place = 0;
  hp = 100;
  alive = true;
  respawn = 0;
  held: Leviathan | null = null;
  hidden = false;
  hiding: Shelter | null = null;
  private hideFor = 0;
  noise = 1;
  hunters = 0;
  threat = 0;
  cloak = 0;
  shield = 0;
  shieldGrace = 0;
  boosting = 0;
  energy = 1;
  private cool = 3;
  private pingCool = 8;
  private think = 0;
  private brake = 1;
  private choice = new Map<number, boolean>();
  private portal: Portal | null = null;
  private portalCool = 0;
  private emit = 0;
  private wobble: number;
  wrecks = 0;
  escapes = 0;
  private wasHunted = 0;
  private stuck = 0;
  private rng: Rng;

  constructor(
    readonly id: number,
    rng: Rng,
    kit: Kit,
  ) {
    this.rng = rng;
    this.name = NAMES[id % NAMES.length];
    this.hull = rng.int(0, 2);
    this.paint = PAINT[id % PAINT.length];
    this.kit = kit;
    this.skill = rng.range(0.93, 1.05);
    this.wobble = rng.range(0, 100);
  }

  start(sim: Sim, s: number, lane: number) {
    const w = sim.world,
      p = w.at(w.main, s, lane);
    this.x = p.x;
    this.z = p.z;
    this.y = w.surface(p.x, p.z) + 1.25;
    this.yaw = w.yawAt(w.main, s);
    this.vx = this.vy = this.vz = 0;
    this.route = 0;
    this.s = ((s % w.main.length) + w.main.length) % w.main.length;
    this.mainS = this.s;
    this.lane = this.laneGoal = lane;
    this.hp = 100;
    this.alive = true;
    this.held = null;
    this.hiding = null;
    this.hidden = false;
    this.cloak = this.shield = this.tumble = 0;
    this.energy = 1;
    this.choice.clear();
    this.pose(sim, 1);
  }

  /** Predicted position in t seconds, following the road when it curves. */
  ahead(t: number): { x: number; z: number } {
    const a = this.yaw + this.yawRate * t * 0.5,
      h = Math.hypot(this.vx, this.vz),
      k = h > 1 ? 1 : 0;
    return { x: this.x + lerp(this.vx, Math.sin(a) * h, 0.6 * k) * t, z: this.z + lerp(this.vz, Math.cos(a) * h, 0.6 * k) * t };
  }

  kick(x: number, y: number, z: number) {
    this.vx += x;
    this.vy = Math.max(this.vy, y);
    this.vz += z;
    this.tumble = Math.min(1.4, this.tumble + Math.hypot(x, z) * 0.018);
  }
  /** kind 0 silent, 1 collision, 2 thrown. */
  hit(sim: Sim, dmg: number, by: string, kind: number) {
    if (!this.alive || this.shieldGrace > 0) return;
    if (this.shield > 0 && dmg > 5) {
      this.shield = 0;
      sim.fx.sparks(this.x, this.y + 0.4, this.z, 14, 20, [0.6, 0.85, 1]);
      return;
    }
    this.hp -= dmg;
    if (this.hp <= 0) this.wreck(sim, by || "Wrecked", kind);
  }
  wreck(sim: Sim, by: string, kind = 0) {
    if (!this.alive) return;
    this.alive = false;
    this.held = null;
    this.hiding = null;
    this.hidden = false;
    this.respawn = 4.5 + sim.difficulty * 0.5;
    this.wrecks++;
    sim.stats.wrecks++;
    sim.fx.explosion(this.x, this.y, this.z, sim.fx.biomeDust(this.x, this.z));
    sim.quake(this.x, this.z, 0.35);
    sim.onCue?.("crash", this.x, this.z, 1.1);
    sim.feed("wreck", kind === 2 ? `${by} ${this.name} off the road` : by === "Wrecked" ? `${this.name} is wrecked` : `${this.name} ${by}`);
    this.matrix.makeScale(0, 0, 0);
  }
  swallow(sim: Sim, l: Leviathan) {
    if (!this.alive) return;
    this.alive = false;
    this.held = null;
    this.respawn = 5 + sim.difficulty * 0.5;
    this.wrecks++;
    sim.stats.wrecks++;
    sim.fx.sparks(l.mouth.x, l.mouth.y, l.mouth.z, 24, 18);
    sim.fx.chunks(l.mouth.x, l.mouth.y, l.mouth.z, 6, 1, 13, [0.1, 0.1, 0.11], 0.3);
    sim.feed("wreck", `${l.sp.name} swallows ${this.name}`);
    this.matrix.makeScale(0, 0, 0);
  }

  update(sim: Sim, dt: number) {
    const w = sim.world;
    if (!this.alive) {
      this.respawn -= dt;
      if (this.respawn <= 0) {
        // Rejoin behind the tail of the field, never on top of a hunter.
        const s = this.mainS - 30;
        this.start(sim, s, this.rng.range(-7, 7));
        this.vx = Math.sin(this.yaw) * 34;
        this.vz = Math.cos(this.yaw) * 34;
        this.shieldGrace = 3;
        this.cool = 3;
      }
      return;
    }
    this.cool = Math.max(0, this.cool - dt);
    this.pingCool -= dt;
    this.portalCool = Math.max(0, this.portalCool - dt);
    this.cloak = Math.max(0, this.cloak - dt);
    this.shield = Math.max(0, this.shield - dt);
    this.shieldGrace = Math.max(0, this.shieldGrace - dt);
    this.boosting = Math.max(0, this.boosting - dt);
    this.tumble = damp(this.tumble, 0, 1.5, dt);
    this.threat = damp(this.threat, clamp(this.hunters * 0.8, 0, 1), 4, dt);
    if (this.threat > 0.55) this.wasHunted = sim.time;
    else if (this.wasHunted && sim.time - this.wasHunted > 4) {
      this.wasHunted = 0;
      this.escapes++;
      sim.stats.escapes++;
    }
    if (this.held) {
      const l = this.held,
        m = l.mouth;
      this.vx = (m.x - this.x) / Math.max(dt, 0.008);
      this.vz = (m.z - this.z) / Math.max(dt, 0.008);
      this.x = m.x;
      this.y = m.y - 0.4;
      this.z = m.z;
      const c = 40;
      const q = Math.hypot(this.vx, this.vz);
      if (q > c) {
        this.vx *= c / q;
        this.vz *= c / q;
      }
      this.yaw = l.yaw + 1.35;
      this.up.set(Math.sin(sim.time * 7) * 0.5, 0.7, Math.cos(sim.time * 5) * 0.5).normalize();
      if (this.rng.next() < dt * 20) sim.fx.sparks(this.x, this.y, this.z, 3, 12);
      this.basis();
      return;
    }
    this.think -= dt;
    if (this.think <= 0) {
      this.think = 0.11 + this.rng.next() * 0.04;
      this.decide(sim);
    }
    const r = w.routes[this.route];
    // --- steering: pure pursuit on the chosen lane
    this.lane = damp(this.lane, this.laneGoal, 2.6, dt);
    const look = 15 + this.speed * 0.42,
      tgt = w.at(r, this.s + look, clamp(this.lane, -r.half + 1, r.half - 1));
    if (!r.closed && this.s + look > r.length) w.at(w.main, r.s1 + (this.s + look - r.length), this.lane, tgt);
    const des = Math.atan2(tgt.x - this.x, tgt.z - this.z),
      err = wrap(des - this.yaw);
    const grip = this.grounded ? 1 : 0.25;
    this.yawRate = damp(this.yawRate, clamp(err * 3.6, -1.9, 1.9) * grip * (1 - 0.7 * Math.min(1, this.tumble)), 8, dt);
    this.yaw = wrap(this.yaw + this.yawRate * dt);
    const fx = Math.sin(this.yaw),
      fz = Math.cos(this.yaw);
    let vf = this.vx * fx + this.vz * fz,
      vl = -this.vx * fz + this.vz * fx;
    // --- speed target
    let kmax = 0;
    for (let q = 10; q < 75; q += 13) kmax = Math.max(kmax, Math.abs(w.curvature(r, Math.min(this.s + q, r.closed ? 1e9 : r.length - 1))));
    let vt = (55 + 1.6 * sim.difficulty) * this.skill * (1 + 0.025 * Math.sin(sim.time * 0.4 + this.wobble));
    vt = Math.min(vt, Math.sqrt(56 / Math.max(kmax, 0.004)));
    if (r.hazard) vt *= 0.93;
    vt *= this.brake;
    vt *= clamp(1 - w.gap(sim.midS, this.mainS) * 0.00022, 0.93, 1.1);
    if (this.boosting > 0) vt += 19;
    if (this.cloak > 0) vt *= 0.9;
    if (sim.countdown > 0) vt = 0;
    if (this.hiding) {
      const g = w.gap(this.mainS, this.hiding.s);
      vt = g > 4 ? Math.min(vt, 6 + g * 0.75) : 0;
      if (Math.abs(g) < 24 && this.speed < 7) {
        this.hideFor -= dt;
        this.noise = 0.05;
      }
      if (this.hideFor <= 0 || g < -16) this.hiding = null;
    }
    const inS = this.inShelter(sim);
    this.hidden = inS && this.speed < 13;
    const acc = vf < vt ? (this.boosting > 0 ? 38 : 21) : -34;
    if (this.grounded) vf = acc > 0 ? Math.min(vt, vf + acc * dt) : Math.max(vt, vf + acc * dt);
    vl *= Math.exp(-(this.grounded ? 2.9 : 0.3) * (1 - 0.6 * Math.min(1, this.tumble)) * dt);
    this.vx = fx * vf - fz * vl;
    this.vz = fz * vf + fx * vl;
    // --- cliffs and canyon walls are walls: slide along them instead of climbing
    if (this.speed > 2) {
      const e = 2.4,
        hx = w.height(this.x + e, this.z) - w.height(this.x - e, this.z),
        hz = w.height(this.x, this.z + e) - w.height(this.x, this.z - e),
        sl = Math.hypot(hx, hz) / (2 * e);
      if (sl > 0.8) {
        const nx = -hx / (sl * 2 * e),
          nz = -hz / (sl * 2 * e),
          into = this.vx * nx + this.vz * nz;
        const k = smooth(0.8, 1.15, sl);
        if (into < 0 && this.y < w.height(this.x, this.z) + 3.2) {
          this.vx -= nx * into * 1.12 * k;
          this.vz -= nz * into * 1.12 * k;
          if (into < -15 && k > 0.5) {
            sim.fx.sparks(this.x, this.y, this.z, 6, 12);
            this.hit(sim, (-into - 15) * 0.4, "hit the canyon wall", 1);
            if (!this.alive) return;
          }
        }
        // Slide back down towards the road.
        this.vx += nx * 13 * k * dt;
        this.vz += nz * 13 * k * dt;
      }
    }
    // --- integrate with a hover spring
    this.x += this.vx * dt;
    this.z += this.vz * dt;
    const g = w.surface(this.x, this.z) + 1.25;
    this.vy -= 23 * dt;
    this.y += this.vy * dt;
    if (this.y <= g) {
      const climb = (g - this.y) / Math.max(dt, 0.004);
      if (this.vy < -13) {
        sim.fx.dust(this.x, g - 1, this.z, 5, 1.6, 6, sim.fx.biomeDust(this.x, this.z), 3.5, 0.45);
        this.hit(sim, Math.max(0, (-this.vy - 19) * 2.4), "came down hard", 1);
        if (!this.alive) return;
      }
      this.y = damp(this.y, g, 26, dt);
      this.vy = clamp(climb * 0.55, 0, 7.5);
      this.grounded = true;
    } else this.grounded = this.y < g + 0.7;
    this.speed = Math.hypot(this.vx, this.vz);
    // Wedged against rock or a body: hop clear and point back down the road.
    this.stuck = this.speed < 7 && !this.hiding && sim.countdown <= 0 ? this.stuck + dt : 0;
    if (this.stuck > 1.7) {
      this.stuck = 0;
      const p = w.at(r, Math.min(this.s + 24, r.closed ? 1e9 : r.length), 0),
        a = Math.atan2(p.x - this.x, p.z - this.z);
      this.yaw = a;
      this.vx = Math.sin(a) * 25;
      this.vz = Math.cos(a) * 25;
      this.vy = 10;
      this.y += 0.5;
    }
    this.noise = this.hiding && this.speed < 8 ? 0.05 : (0.55 + 0.5 * clamp(this.speed / 60, 0, 1) + (this.boosting > 0 ? 0.6 : 0)) * (this.cloak > 0 ? 0.12 : 1);
    this.contacts(sim, dt);
    if (!this.alive) return;
    this.follow(sim);
    this.pose(sim, dt);
    this.trail(sim, dt);
  }

  private inShelter(sim: Sim) {
    for (const s of sim.world.shelters) {
      const dx = this.x - s.x,
        dz = this.z - s.z;
      if (dx * dx + dz * dz > 900) continue;
      const sn = Math.sin(s.yaw),
        cs = Math.cos(s.yaw),
        a = dx * sn + dz * cs,
        c = dx * cs - dz * sn;
      if (Math.abs(a) < s.half && Math.abs(c) < 13) {
        // Tunnel walls are solid.
        const lim = 10;
        if (Math.abs(c) > lim) {
          const p = (Math.abs(c) - lim) * Math.sign(c);
          this.x -= cs * p;
          this.z += sn * p;
        }
        return true;
      }
    }
    return false;
  }

  /** Track progress, route switching at forks, laps and portals. */
  private follow(sim: Sim) {
    const w = sim.world,
      r = w.routes[this.route],
      before = this.mainS;
    const q = w.project(r, this.x, this.z, this.s, 9);
    const adv = r.closed ? wrapGap(this.s, q.s, r.length) : q.s - this.s;
    this.s = q.s;
    this.along = this.speed * (adv >= -0.5 ? 1 : -0.3);
    // The route is whichever road the car is actually on, not the one it meant to take.
    if (Math.abs(q.lane) > r.half + 5) {
      if (this.route) {
        const m = w.project(w.main, this.x, this.z, this.mainS, 40);
        if (Math.abs(m.lane) < w.main.half + 3) {
          this.route = 0;
          this.s = m.s;
          this.lane = this.laneGoal = clamp(m.lane, -11, 11);
        }
      } else
        for (const b of w.routes) {
          if (!b.hazard || w.gap(b.s0, this.s) < 0 || w.gap(this.s, b.s1) < 0) continue;
          const m = w.project(b, this.x, this.z);
          if (Math.abs(m.lane) < b.half + 2) {
            this.route = b.id;
            this.s = m.s;
            this.lane = this.laneGoal = clamp(m.lane, -8, 8);
            break;
          }
        }
      if (Math.abs(q.lane) > 70) this.s = w.project(w.routes[this.route], this.x, this.z).s;
    }
    if (this.route === 0) {
      for (const b of w.routes)
        if (b.hazard) {
          const g = w.gap(this.s, b.s0);
          if (g < 85 && g > 10 && !this.choice.has(b.id)) this.choice.set(b.id, this.chooseBranch(sim, b.id));
          if (g <= 0 && g > -12 && this.choice.get(b.id)) {
            this.route = b.id;
            this.s = -g;
            this.choice.delete(b.id);
            break;
          }
          if (g < -60) this.choice.delete(b.id);
        }
    } else if (this.s >= r.length - 5) {
      this.route = 0;
      this.s = r.s1 % w.main.length;
    }
    this.mainS = w.toMain(w.routes[this.route], this.s);
    const d = w.gap(before, this.mainS);
    this.progress += d;
    const lap = Math.floor(this.progress / w.main.length);
    if (lap > this.lap) {
      this.lap = lap;
      sim.onLap(this);
    }
    if (this.portal && this.portalCool <= 0) {
      const p = this.portal,
        dx = this.x - p.x,
        dz = this.z - p.z;
      if (dx * dx + dz * dz < 26) {
        sim.fx.sparks(this.x, this.y, this.z, 16, 14, [0.7, 0.95, 0.9]);
        const e = p.exit;
        this.x = e.x;
        this.z = e.z;
        this.y = e.y + 2;
        const v = Math.max(38, this.speed);
        this.yaw = e.yaw;
        this.vx = Math.sin(e.yaw) * v;
        this.vz = Math.cos(e.yaw) * v;
        this.progress += w.gap(this.mainS, e.s);
        this.s = this.mainS = e.s;
        this.route = 0;
        this.lane = this.laneGoal = 0;
        this.portal = null;
        this.portalCool = 12;
        sim.stats.portals++;
        sim.fx.dust(e.x, e.y + 1, e.z, 6, 3, 9, [0.7, 0.82, 0.8], 4, 0.3);
      } else if (w.gap(this.mainS, p.s) < -14) this.portal = null;
    }
  }

  private danger(sim: Sim, x: number, z: number, r: number) {
    let d = 0;
    for (const l of sim.levis) {
      if (l.medium === BURROW && sim.time > l.mind.wakeAt && l.reveal <= 0) continue;
      if (l.mind.state === "dormant" && l.reveal <= 0) continue;
      const q = Math.hypot(l.H.x - x, l.H.z - z);
      if (q < r) d += 1 - q / r;
    }
    return d;
  }
  private chooseBranch(sim: Sim, id: number) {
    const w = sim.world,
      b = w.routes[id],
      mid = b.s0 + (b.s1 - b.s0) * 0.35,
      a = w.at(w.main, mid, 0),
      c = w.at(b, b.length * 0.4, 0);
    const main = this.danger(sim, a.x, a.z, 130),
      cut = this.danger(sim, c.x, c.z, 110);
    const short = (b.s1 - b.s0 - b.length) / 60;
    const p = clamp(0.3 + main * 0.75 - cut * 0.7 + short * 0.12, 0.04, 0.95);
    const yes = this.rng.chance(p);
    if (yes && main > 0.3) sim.stats.diverted++;
    return yes;
  }

  /** Sampled-lane planner: scores lanes at several distances against rocks, bodies and traffic. */
  private decide(sim: Sim) {
    const w = sim.world,
      r = w.routes[this.route],
      half = r.half - 2.2;
    let best = 1e9,
      bl = this.laneGoal;
    const L = 9,
      kv = w.curvature(r, this.s + 30);
    for (let i = 0; i < L; i++) {
      const lane = lerp(-half, half, i / (L - 1));
      let c = 0.045 * Math.abs(lane - this.lane) + 0.02 * Math.abs(lane) - kv * lane * 7 * -1;
      for (let j = 0; j < 4; j++) {
        const t = 0.28 + j * 0.34,
          ds = 6 + this.speed * t;
        if (!r.closed && this.s + ds > r.length) break;
        const p = w.at(r, this.s + ds, lane),
          near = 1 - j * 0.17;
        w.near(p.x, p.z, 2.6, () => (c += 5 * near));
        for (const l of sim.levis) {
          if (l.medium === BURROW) continue;
          const q = l.spine;
          if (p.x < q.minX - 9 || p.x > q.maxX + 9 || p.z < q.minZ - 9 || p.z > q.maxZ + 9) continue;
          const y = p.y + 1.5;
          for (let k = 0; k < K; k += 3) {
            const dx = q.nx[k] - p.x,
              dz = q.nz[k] - p.z,
              rr = q.r[k] + 4.6;
            if (q.ny[k] - q.r[k] > y + 3.2) continue;
            const d2 = dx * dx + dz * dz;
            if (d2 < rr * rr) c += 5.5 * near * (1.25 - Math.sqrt(d2) / rr);
          }
          const hx = l.H.x + l.F.x * l.v * t * 0.8 - p.x,
            hz = l.H.z + l.F.z * l.v * t * 0.8 - p.z,
            hd = hx * hx + hz * hz;
          if (hd < 196 && l.mind.state !== "dormant") c += 3.4 * near * (1 - Math.sqrt(hd) / 14);
        }
        if (j < 2)
          for (const o of sim.racers) {
            if (o === this || !o.alive) continue;
            const dx = o.x + o.vx * t - p.x,
              dz = o.z + o.vz * t - p.z;
            if (dx * dx + dz * dz < 15) c += 1.3;
          }
      }
      if (c < best) {
        best = c;
        bl = lane;
      }
    }
    this.laneGoal = bl;
    this.brake = best > 7 ? 0.42 : best > 4.5 ? 0.66 : 1;
    // Jink when something is right behind.
    if (this.threat > 0.5) this.laneGoal = clamp(this.laneGoal + 5.5 * Math.sin(sim.time * 2.3 + this.wobble), -half, half);
    // Line up for a fork well before the roads split.
    if (this.route === 0)
      for (const b of w.routes)
        if (b.hazard && this.choice.has(b.id)) {
          const g = w.gap(this.s, b.s0);
          if (g < 90 && g > -15) this.laneGoal = this.choice.get(b.id) ? b.side * (half - 0.5) : clamp(this.laneGoal, b.side > 0 ? -half : -2, b.side > 0 ? 2 : half);
        }
    // Portals: tempting, exposed at the exit.
    if (this.route === 0 && this.portalCool <= 0) {
      if (!this.portal)
        for (const p of w.portals) {
          const g = w.gap(this.mainS, p.s);
          if (g > 40 && g < 110 && this.rng.chance(0.045 + this.threat * 0.1)) this.portal = p;
        }
      if (this.portal && w.gap(this.mainS, this.portal.s) < 62) this.laneGoal = this.portal.lane;
    }
    // Hide: cut the engine inside a culvert and wait the hunter out.
    if (!this.hiding && this.route === 0 && this.threat > 0.6 && this.hp < 75)
      for (const s of w.shelters) {
        const g = w.gap(this.mainS, s.s);
        if (g > 25 && g < 130 && this.rng.chance(0.16)) {
          this.hiding = s;
          this.hideFor = this.rng.range(2.5, 4.5);
          sim.stats.hides++;
          break;
        }
      }
    if (this.hiding) this.laneGoal = clamp(this.laneGoal, -6, 6);
    // Patch up slowly while nothing is attacking.
    if (this.threat < 0.2) this.hp = Math.min(100, this.hp + 0.35);
    this.energy = Math.min(1, this.energy + 0.011);
    if (this.boosting <= 0 && this.energy > 0.55 && !this.hiding && (this.threat > 0.5 || (this.brake === 1 && this.rng.chance(0.02)))) {
      this.boosting = 1.7;
      this.energy = 0;
    }
    if (sim.countdown <= 0) this.useKit(sim);
  }

  private useKit(sim: Sim) {
    if (this.pingCool <= 0) this.ping(sim, this.kit === "sonar" ? 215 : 135, this.kit === "sonar" ? 9 : 24);
    if (this.cool > 0) return;
    const near = sim.nearestLeviathan(this.x, this.z),
      d = near ? Math.hypot(near.H.x - this.x, near.H.z - this.z) : 999;
    switch (this.kit) {
      case "shield":
        if (this.threat > 0.55 && d < 45) {
          this.shield = 4;
          this.cool = 15;
        }
        break;
      case "cloak":
        if (this.threat > 0.5) {
          this.cloak = 4.6;
          this.cool = 15;
        }
        break;
      case "decoy":
        if (this.threat > 0.5) {
          sim.decoy(this);
          this.cool = 14;
        }
        break;
      case "pulse":
        if (near && d < 25 && near.medium !== BURROW) {
          sim.fx.ping(this.x, this.z, 32, 75, [0.35, 0.55, 0.6]);
          near.stun = Math.max(near.stun, 1.35);
          near.shove(0, near.H.x - this.x > 0 ? 0.5 : -0.5, 0.25, near.H.z - this.z > 0 ? 0.5 : -0.5, 1.2, 14);
          this.cool = 16;
          sim.stats.stuns++;
        }
        break;
      case "hop":
        if (this.brake < 1 && this.grounded && d < 70) {
          for (const l of sim.levis) {
            const q = l.spine;
            for (let k = 2; k < K; k += 3)
              if (Math.hypot(q.nx[k] - (this.x + this.vx * 0.45), q.nz[k] - (this.z + this.vz * 0.45)) < q.r[k] + 2.5 && q.ny[k] < this.y + 6) {
                this.vy = 15.5;
                this.y += 0.8;
                this.grounded = false;
                this.cool = 9;
                sim.fx.dust(this.x, this.y - 1, this.z, 5, 1.5, 7, sim.fx.biomeDust(this.x, this.z), 3.4, 0.45);
                return;
              }
          }
        }
        break;
      default:
        break;
    }
  }
  /** Sonar reveals buried hunters to the field - and tells them where it came from. */
  private ping(sim: Sim, range: number, cool: number) {
    this.pingCool = cool * this.rng.range(0.8, 1.25);
    sim.fx.ping(this.x, this.z, range, 135, [0.2, 0.42, 0.44]);
    sim.onCue?.("ping", this.x, this.z);
    sim.stats.pings++;
    this.noise = 1.8;
    for (const l of sim.levis) {
      if (Math.hypot(l.H.x - this.x, l.H.z - this.z) > range) continue;
      l.reveal = 1;
      if (l.mind.state === "dormant" && this.rng.chance(0.3)) l.mind.rouse(sim);
    }
  }

  /** Solid contacts: rocks, towers, other racers and Leviathan bodies. */
  private contacts(sim: Sim, dt: number) {
    const w = sim.world;
    w.near(this.x, this.z, 1.7, (c) => {
      if (this.y - 0.6 > c.top) return;
      const dx = this.x - c.x,
        dz = this.z - c.z,
        d = Math.hypot(dx, dz) || 1,
        pen = c.r * 0.94 + 1.7 - d;
      if (pen <= 0) return;
      const nx = dx / d,
        nz = dz / d;
      this.x += nx * pen;
      this.z += nz * pen;
      const vn = this.vx * nx + this.vz * nz;
      if (vn < 0) {
        this.vx -= nx * vn * 1.35;
        this.vz -= nz * vn * 1.35;
        if (vn < -9) {
          sim.fx.sparks(this.x - nx * 1.4, this.y, this.z - nz * 1.4, 8, 14);
          this.tumble = Math.min(1, this.tumble - vn * 0.012);
          this.hit(sim, (-vn - 12) * 0.45, "hit the rocks", 1);
        }
      }
    });
    if (!this.alive) return;
    for (const o of sim.racers) {
      if (o.id <= this.id || !o.alive || o.held) continue;
      const dx = this.x - o.x,
        dz = this.z - o.z,
        d2 = dx * dx + dz * dz;
      if (d2 > 11.5 || Math.abs(this.y - o.y) > 2) continue;
      const d = Math.sqrt(d2) || 1,
        p = (3.4 - d) * 0.5,
        nx = dx / d,
        nz = dz / d;
      if (p <= 0) continue;
      this.x += nx * p;
      this.z += nz * p;
      o.x -= nx * p;
      o.z -= nz * p;
      const vn = (this.vx - o.vx) * nx + (this.vz - o.vz) * nz;
      if (vn < 0) {
        const j = -vn * 0.62;
        this.vx += nx * j;
        this.vz += nz * j;
        o.vx -= nx * j;
        o.vz -= nz * j;
        if (vn < -5) sim.fx.sparks((this.x + o.x) / 2, this.y, (this.z + o.z) / 2, 4, 9);
      }
    }
    for (const l of sim.levis) this.against(sim, l, dt);
  }

  /** Capsule-chain contact. The vehicle always ends the step outside the body. */
  private against(sim: Sim, l: Leviathan, dt: number) {
    const s = l.spine,
      m = 3 + l.R * 2;
    if (this.x < s.minX - m || this.x > s.maxX + m || this.z < s.minZ - m || this.z > s.maxZ + m || this.y > s.maxY + m || this.y < s.minY - m) return;
    const rad = 1.65;
    for (let pass = 0; pass < 2; pass++) {
      let bd = 1e9,
        bk = 0,
        bx = 0,
        by = 0,
        bz = 0,
        br = 0;
      for (let k = 0; k < K - 1; k++) {
        const ax = s.nx[k],
          ay = s.ny[k],
          az = s.nz[k],
          ex = s.nx[k + 1] - ax,
          ey = s.ny[k + 1] - ay,
          ez = s.nz[k + 1] - az;
        const t = clamp(((this.x - ax) * ex + (this.y - ay) * ey + (this.z - az) * ez) / (ex * ex + ey * ey + ez * ez || 1), 0, 1);
        const px = ax + ex * t,
          py = ay + ey * t,
          pz = az + ez * t,
          rr = lerp(s.r[k], s.r[k + 1], t) * (k === 0 ? 1.12 : 1);
        const d = Math.hypot(this.x - px, this.y - py, this.z - pz) - rr;
        if (d < bd) {
          bd = d;
          bk = k;
          bx = px;
          by = py;
          bz = pz;
          br = rr;
        }
      }
      if (bd >= rad) return;
      const l0 = Math.hypot(this.x - bx, this.y - by, this.z - bz) || 1;
      let nx = (this.x - bx) / l0,
        ny = (this.y - by) / l0,
        nz = (this.z - bz) / l0;
      const over = by - this.y;
      if (over > br * 0.55 && l.medium === AIR && l.air.y < -4 && pass === 0) {
        // Underneath a falling body.
        this.x += nx * (rad - bd);
        this.z += nz * (rad - bd);
        this.hit(sim, 120, `crushed by ${l.sp.name}`, 1);
        return;
      }
      // Slide out sideways rather than being squeezed into the ground.
      if (ny < 0.35) {
        const h = Math.hypot(nx, nz);
        if (h < 0.15) {
          nx = -l.F.z;
          nz = l.F.x;
        } else {
          nx /= h;
          nz /= h;
        }
        ny = 0;
        const hd = Math.hypot(this.x - bx, this.z - bz),
          vert = Math.abs(this.y - by),
          need = Math.sqrt(Math.max(0, (br + rad) ** 2 - vert * vert)) - hd;
        this.x += nx * Math.max(0, need);
        this.z += nz * Math.max(0, need);
      } else {
        this.x += nx * (rad - bd);
        this.y += ny * (rad - bd);
        this.z += nz * (rad - bd);
        this.vy = Math.max(this.vy, 2);
      }
      const flow = l.v * (bk < 3 ? 1 : 0.85),
        i = Math.min(K - 2, bk),
        tx = (s.nx[i] - s.nx[i + 1]) / s.seg,
        tz = (s.nz[i] - s.nz[i + 1]) / s.seg;
      const rvx = this.vx - tx * flow,
        rvz = this.vz - tz * flow,
        vn = rvx * nx + rvz * nz;
      if (vn < 0 && pass === 0) {
        this.vx -= nx * vn * 1.4;
        this.vz -= nz * vn * 1.4;
        // Being dragged along the flank.
        this.vx += (tx * flow - this.vx) * Math.min(1, dt * 1.6);
        this.vz += (tz * flow - this.vz) * Math.min(1, dt * 1.6);
        const hitv = -vn;
        if (hitv > 6) {
          const px = this.x - nx * rad,
            pz = this.z - nz * rad;
          sim.fx.sparks(px, this.y, pz, Math.min(18, 4 + hitv * 0.4), 9 + hitv * 0.4);
          this.tumble = Math.min(1.2, this.tumble + hitv * 0.016);
          if (hitv > 14) this.vy = Math.max(this.vy, hitv * 0.16);
          l.shove(bk, -nx, 0, -nz, Math.min(0.5, hitv * 0.011), hitv);
          sim.stats.bumps++;
          this.hit(sim, Math.max(0, hitv - 10) * (bk < 4 ? 0.76 : 0.46), `rammed by ${l.sp.name}`, 1);
          if (!this.alive) return;
        }
      }
    }
  }

  private trail(sim: Sim, dt: number) {
    this.emit += dt * (4 + this.speed * 0.22);
    if (this.emit < 1 || !this.grounded || this.speed < 9) return;
    this.emit = 0;
    const fx = Math.sin(this.yaw),
      fz = Math.cos(this.yaw),
      g = sim.world.height(this.x, this.z);
    const bx = this.x - fx * 2.6,
      bz = this.z - fz * 2.6;
    if (g < WATER) {
      sim.fx.splash(bx, bz, 1, 0.8, 4 + this.speed * 0.09);
      sim.fx.stamp(bx, bz, 2.3, 0.6, 2);
    } else {
      const c = sim.fx.biomeDust(bx, bz);
      sim.fx.puff(bx, this.y - 0.8, bz, this.vx * 0.22 + (this.rng.next() - 0.5) * 3, 1.6 + this.rng.next() * 1.6, this.vz * 0.22 + (this.rng.next() - 0.5) * 3, 1 + this.rng.next() * 0.9, 0.9, 3.2 + this.speed * 0.035, c, 0.34, 0.3, 1.8);
      sim.fx.stamp(bx, bz, 2.5, 0.2, 0);
    }
    if (this.hp < 45) sim.fx.puff(this.x, this.y + 0.6, this.z, this.vx * 0.4, 3.5, this.vz * 0.4, 1.5, 0.7, 3.4, [0.09, 0.085, 0.08], 0.5, -0.8, 1.4);
  }

  pose(sim: Sim, dt: number) {
    sim.world.normal(this.x, this.z, NN, 2.6);
    UPV.set(NN.x, NN.y, NN.z);
    if (!this.grounded) UPV.set(0, 1, 0);
    const roll = clamp(-this.yawRate * this.speed * 0.0125, -0.62, 0.62) + Math.sin(sim.time * 11 + this.wobble) * this.tumble * 0.7;
    UPV.x += -Math.cos(this.yaw) * roll;
    UPV.z += Math.sin(this.yaw) * roll;
    if (this.tumble > 0.05) {
      UPV.x += Math.sin(this.yaw) * Math.cos(sim.time * 9 + this.wobble) * this.tumble * 0.4;
      UPV.z += Math.cos(this.yaw) * Math.cos(sim.time * 9 + this.wobble) * this.tumble * 0.4;
    }
    this.up.lerp(UPV.normalize(), 1 - Math.exp(-9 * dt)).normalize();
    this.basis();
  }
  private basis() {
    FW.set(Math.sin(this.yaw), 0, Math.cos(this.yaw));
    if (!this.held) FW.y = clamp(this.vy * 0.012, -0.3, 0.3) * (this.grounded ? 0 : 1);
    FW.addScaledVector(this.up, -FW.dot(this.up)).normalize();
    RT.crossVectors(this.up, FW);
    this.matrix.makeBasis(RT, this.up, FW);
    this.matrix.setPosition(this.x, this.y, this.z);
    this.matrix.scale(SC.setScalar(1.12));
  }
}
function wrapGap(a: number, b: number, L: number) {
  let d = (b - a) % L;
  if (d > L / 2) d -= L;
  if (d < -L / 2) d += L;
  return d;
}
