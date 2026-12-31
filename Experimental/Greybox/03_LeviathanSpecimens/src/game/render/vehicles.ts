import * as THREE from "three";
import { sat, TAU } from "../core/util";
import type { Chassis, Vehicle } from "../sim/vehicle";
import { GEAR, TYRES, type GearId, type TyreId } from "../world/data";
import type { Level } from "../world/level";
import { box, cone, cyl, ico, Lo } from "./lowpoly";
import { propMaterial } from "./props";
import { G, patch } from "./shared";

const { PI, cos, sin } = Math;
const DARK = 0x1d2024,
  STEEL = 0x767c82,
  RUB = 0x17181a;

/** Painted parts are white here and take the driver's colour from the instance. */
function hull(c: Chassis) {
  const o = new Lo();
  const lamp = (x: number, y: number, z: number, r = 0.11) => o.add(new THREE.CylinderGeometry(r, r, 0.07, 8), 0xfff3cf, { p: [x, y, z], r: [PI / 2, 0, 0], emit: 3 });
  const tail = (x: number, y: number, z: number) => o.add(box(0.22, 0.09, 0.05), 0xff3020, { p: [x, y, z], emit: 2.5 });
  if (c === "buggy") {
    o.add(box(1.15, 0.36, 2.5), 0xffffff, { sway: 1, p: [0, 0.62, 0] });
    o.add(box(1.0, 0.24, 1.0), 0xffffff, { sway: 1, p: [0, 0.66, 1.45], r: [0.22, 0, 0] });
    o.add(box(1.2, 0.12, 2.9), DARK, { p: [0, 0.42, 0] });
    for (const s of [-1, 1]) {
      o.add(box(0.36, 0.34, 1.15), 0xffffff, { sway: 1, p: [s * 0.74, 0.62, -0.1] });
      o.add(box(0.3, 0.05, 0.8), DARK, { p: [s * 0.74, 0.81, -0.1] });
      o.add(cyl(0.045, 0.045, 1.05, 6), STEEL, { p: [s * 0.52, 0.78, 0.42], r: [-0.42, 0, 0] });
      o.add(cyl(0.045, 0.045, 0.95, 6), STEEL, { p: [s * 0.52, 0.78, -0.62], r: [0.12, 0, 0] });
      o.add(box(0.07, 0.07, 1.0), STEEL, { p: [s * 0.5, 1.72, -0.28] });
      o.add(cyl(0.035, 0.035, 0.9, 5), STEEL, { p: [s * 0.6, 0.5, 1.15], r: [0, 0, -s * 1.35] });
      o.add(cyl(0.05, 0.07, 0.62, 7), STEEL, { p: [s * 0.24, 0.92, -1.32], r: [-0.9, 0, 0] });
      lamp(s * 0.34, 0.74, 1.94);
      tail(s * 0.4, 0.68, -1.42);
    }
    o.add(box(1.08, 0.07, 0.07), STEEL, { p: [0, 1.74, 0.2] }).add(box(1.08, 0.07, 0.07), STEEL, { p: [0, 1.72, -0.74] });
    o.add(box(0.8, 0.12, 0.7), 0xffffff, { sway: 1, p: [0, 1.8, -0.28] });
    o.add(box(0.7, 0.42, 0.72), DARK, { p: [0, 0.86, -1.05] }).add(box(0.5, 0.3, 0.12), 0x30353a, { p: [0, 1.0, 0.52], r: [-0.5, 0, 0] });
    for (const x of [-0.27, 0.27]) o.add(box(0.34, 0.55, 0.16), 0x2b2320, { p: [x, 1.0, -0.42], r: [-0.18, 0, 0] });
  } else if (c === "rover") {
    o.add(box(1.5, 0.5, 3.3), 0xffffff, { sway: 1, p: [0, 0.78, 0] });
    o.add(box(1.4, 0.62, 1.25), 0xffffff, { sway: 1, p: [0, 1.32, 0.62] }).add(box(1.28, 0.4, 0.1), 0x24323a, { p: [0, 1.36, 1.26], r: [-0.22, 0, 0] });
    o.add(box(1.46, 0.36, 0.9), 0x24323a, { p: [0, 1.38, 0.55] });
    o.add(box(1.5, 0.16, 3.6), DARK, { p: [0, 0.48, 0] });
    o.add(box(1.36, 0.46, 1.3), 0x4c5148, { p: [0, 1.24, -0.86] }).add(box(1.4, 0.05, 1.34), DARK, { p: [0, 1.5, -0.86] });
    o.add(box(0.5, 0.3, 0.5), 0x7a5b34, { p: [-0.35, 1.68, -0.7], r: [0, 0.2, 0] }).add(box(0.42, 0.24, 0.6), 0x4f6a5a, { p: [0.32, 1.65, -0.95] });
    o.add(box(1.7, 0.2, 0.18), DARK, { p: [0, 0.62, 1.78] });
    for (const s of [-1, 1]) {
      o.add(box(0.16, 0.12, 3.1), DARK, { p: [s * 0.82, 0.98, 0] });
      o.add(cyl(0.05, 0.05, 1.1, 6), STEEL, { p: [s * 0.8, 1.0, -0.1] });
      lamp(s * 0.52, 0.86, 1.7, 0.13);
      lamp(s * 0.3, 1.72, 1.0, 0.09);
      tail(s * 0.55, 0.85, -1.68);
    }
    o.add(cyl(0.02, 0.03, 1.5, 4), STEEL, { p: [-0.6, 1.6, 0.1] });
  } else {
    // twin-fan skimmer, reworked from the original Leviathan demo's hovercraft
    const d = new THREE.DodecahedronGeometry(1);
    o.add(d, DARK, { p: [0, 0.62, 0], s: [0.86, 0.36, 1.75] });
    o.add(d, 0xffffff, { sway: 1, p: [0, 0.82, 0.1], s: [0.66, 0.36, 1.5] });
    o.add(d, 0x191f26, { p: [0, 1.06, 0.12], s: [0.42, 0.24, 0.66] });
    for (const s of [-1, 1]) {
      o.add(d, STEEL, { p: [s * 0.98, 0.62, 0.2], s: [0.42, 0.42, 1.5] });
      o.add(box(0.5, 0.2, 1.3), 0xffffff, { sway: 1, p: [s * 0.98, 0.94, 0.2] });
      o.add(new THREE.CylinderGeometry(0.6, 0.54, 0.62, 18, 1, true), 0x17191e, { p: [s * 0.98, 0.72, -1.4], r: [PI / 2, 0, 0] });
      o.add(new THREE.TorusGeometry(0.58, 0.075, 6, 20), 0xffffff, { sway: 1, p: [s * 0.98, 0.72, -1.7] });
      o.add(new THREE.TorusGeometry(0.5, 0.025, 5, 20), 0xff7a28, { p: [s * 0.98, 0.72, -1.72], emit: 2.2 });
      o.add(box(0.12, 0.66, 0.66), DARK, { p: [s * 0.98, 1.24, -0.75], r: [0, 0, -s * 0.35] });
      lamp(s * 0.4, 0.78, 1.72, 0.1);
      tail(s * 0.98, 1.28, -1.66);
    }
    o.add(new THREE.CylinderGeometry(1.15, 1.35, 0.32, 14), RUB, { p: [0, 0.2, 0], s: [1, 1, 1.35] });
  }
  return o.build();
}

function wheel(t: TyreId) {
  const o = new Lo(),
    rim = TYRES[t].color;
  const drum = (r: number, w: number, c = RUB) => o.add(new THREE.CylinderGeometry(r, r, w, 14), c, { r: [0, 0, PI / 2] });
  const hub = (w: number) => {
    o.add(new THREE.CylinderGeometry(0.27, 0.27, w, 9), rim, { r: [0, 0, PI / 2] });
    o.add(new THREE.CylinderGeometry(0.1, 0.1, w + 0.06, 6), STEEL, { r: [0, 0, PI / 2] });
  };
  const lugs = (n: number, r: number, w: number, h: number, d: number, c = 0x222326, slant = 0) => {
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU;
      o.add(box(w, h, d), c, { p: [0, cos(a) * r, sin(a) * r], r: [a, slant * (i % 2 ? 1 : -1), 0] });
    }
  };
  if (t === "terrain") (drum(0.47, 0.34), lugs(13, 0.49, 0.36, 0.07, 0.1), hub(0.36));
  else if (t === "paddle") (drum(0.45, 0.42), lugs(9, 0.53, 0.46, 0.18, 0.06, 0x2c2621), hub(0.44));
  else if (t === "claw") (drum(0.46, 0.3), lugs(16, 0.52, 0.34, 0.14, 0.07, 0x1c1d1c, 0.5), hub(0.33));
  else if (t === "stud") {
    drum(0.47, 0.34);
    for (let i = 0; i < 18; i++) {
      const a = (i / 18) * TAU;
      o.add(cone(0.035, 0.12, 4), 0xd8e4ea, { p: [((i % 3) - 1) * 0.11, cos(a) * 0.46, sin(a) * 0.46], r: [a, 0, 0] });
    }
    hub(0.36);
  } else if (t === "slick") (drum(0.45, 0.46, 0x101012), hub(0.48));
  else if (t === "float") {
    o.add(new THREE.TorusGeometry(0.38, 0.24, 7, 14), 0x2c5a63, { r: [0, PI / 2, 0] });
    hub(0.34);
    lugs(10, 0.6, 0.3, 0.07, 0.08, 0x1f3f46);
  } else {
    // triangular track unit: stays upright instead of rolling
    o.add(new THREE.CylinderGeometry(0.66, 0.66, 0.34, 3), 0x26241f, { r: [0, PI / 6, PI / 2], p: [0, 0.02, 0] });
    for (let i = 0; i < 9; i++) o.add(box(0.4, 0.07, 0.07), 0x15140f, { p: [0, -0.34, -0.55 + i * 0.138] });
    for (const z of [-0.42, 0, 0.42]) o.add(new THREE.CylinderGeometry(0.15, 0.15, 0.4, 8), rim, { p: [0, -0.18, z], r: [0, 0, PI / 2] });
    hub(0.4);
  }
  return o.build();
}

function kit(g: GearId) {
  const o = new Lo(),
    c = GEAR[g].color;
  switch (g) {
    case "winch":
      o.add(new THREE.CylinderGeometry(0.17, 0.17, 0.5, 9), STEEL, { r: [0, 0, PI / 2] }).add(box(0.66, 0.1, 0.34), c, { p: [0, -0.17, 0] }).add(cone(0.08, 0.36, 5), c, { p: [0, 0, 0.12], r: [PI / 2, 0, 0] });
      break;
    case "boost":
      for (const s of [-1, 1]) o.add(new THREE.CylinderGeometry(0.13, 0.19, 0.55, 9), c, { p: [s * 0.24, 0, 0], r: [PI / 2, 0, 0] }).add(new THREE.CylinderGeometry(0.12, 0.12, 0.05, 9), 0xffb060, { p: [s * 0.24, 0, -0.28], r: [PI / 2, 0, 0], emit: 2 });
      break;
    case "smoke":
      for (let i = 0; i < 4; i++) o.add(cyl(0.08, 0.08, 0.36, 7), i % 2 ? c : DARK, { p: [(i - 1.5) * 0.19, 0, 0], r: [-0.7, 0, 0] });
      break;
    case "decoy":
      o.add(ico(0.2, 0), c, { p: [0, 0.16, 0] });
      for (let i = 0; i < 4; i++) o.add(box(0.36, 0.03, 0.05), DARK, { p: [cos(i * 1.57) * 0.2, 0.26, sin(i * 1.57) * 0.2], r: [0, i * 1.57, 0] });
      break;
    case "emp":
      o.add(cyl(0.1, 0.16, 0.34, 8), DARK).add(new THREE.TorusGeometry(0.17, 0.045, 5, 12), c, { p: [0, 0.34, 0], r: [PI / 2, 0, 0], emit: 1.6 });
      break;
    case "cloak":
      for (const s of [-1, 1]) o.add(box(0.04, 0.4, 0.8), c, { p: [s * 0.3, 0.1, 0], r: [0, 0, -s * 0.3], emit: 0.35 });
      break;
    case "jump":
      for (const [x, z] of [[-0.7, 0.7], [0.7, 0.7], [-0.7, -0.7], [0.7, -0.7]]) o.add(new THREE.CylinderGeometry(0.1, 0.17, 0.3, 8), c, { p: [x, 0, z] });
      break;
    case "amp":
      o.add(new THREE.ConeGeometry(0.34, 0.2, 10, 1, true), c, { p: [0, 0.34, 0], r: [2.4, 0, 0] }).add(cyl(0.035, 0.05, 0.3, 5), STEEL).add(ico(0.06, 0), 0xb8f6ff, { p: [0, 0.4, 0.16], emit: 2 });
      break;
    default:
      for (const s of [-1, 1]) for (let i = 0; i < 3; i++) o.add(box(0.06, 0.34, 0.5), c, { p: [s * 0.98, 0, (i - 1) * 0.56], r: [0, 0, s * 0.12] });
  }
  return o.build();
}
/** Hardpoints per chassis: [x, y, z]. */
const MOUNT: Record<Chassis, Record<GearId, [number, number, number]>> = {
  buggy: { winch: [0, 0.6, 2.02], boost: [0, 0.78, -1.5], smoke: [0, 1.84, -0.6], decoy: [0.26, 1.86, -0.1], emp: [-0.28, 1.86, -0.1], cloak: [0, 1.0, -0.3], jump: [0, 0.4, 0], shield: [0, 0.66, 0], amp: [0, 1.86, -0.28] },
  rover: { winch: [0, 0.74, 1.96], boost: [0, 0.84, -1.78], smoke: [0, 1.66, 0.9], decoy: [0.35, 1.64, 0.4], emp: [-0.35, 1.64, 0.4], cloak: [0, 1.5, -0.4], jump: [0, 0.42, 0], shield: [0, 0.9, 0], amp: [0, 1.66, 0.35] },
  skimmer: { winch: [0, 0.72, 1.9], boost: [0, 1.02, -1.3], smoke: [0, 1.2, -0.62], decoy: [0, 1.28, 0.1], emp: [0, 1.12, 0.75], cloak: [0, 1.0, -0.4], jump: [0, 0.42, 0], shield: [0, 0.75, 0.2], amp: [0, 1.26, -0.2] },
};
const AXLES: Record<Chassis, [number, number, number][]> = {
  buggy: [[-1.02, 0.48, 1.22], [1.02, 0.48, 1.22], [-1.04, 0.48, -1.12], [1.04, 0.48, -1.12]],
  rover: [[-1.02, 0.48, 1.28], [1.02, 0.48, 1.28], [-1.04, 0.48, 0], [1.04, 0.48, 0], [-1.02, 0.48, -1.28], [1.02, 0.48, -1.28]],
  skimmer: [],
};

const CAP = 72;
/** One draw call for every copy of a part, with paint and cloaking per instance. */
class Fleet {
  readonly mesh: THREE.InstancedMesh;
  private col: THREE.InstancedBufferAttribute;
  n = 0;
  constructor(geo: THREE.BufferGeometry, mat: THREE.Material, cap: number, shadow = true) {
    this.mesh = new THREE.InstancedMesh(geo, mat, cap);
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.col = new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4).setUsage(THREE.DynamicDrawUsage) as THREE.InstancedBufferAttribute;
    geo.setAttribute("iCol", this.col);
    this.mesh.castShadow = this.mesh.receiveShadow = shadow;
    this.mesh.frustumCulled = false;
    this.mesh.count = 0;
    this.mesh.visible = false;
  }
  put(m: THREE.Matrix4, r: number, g: number, b: number, ghost: number) {
    if (this.n >= this.mesh.instanceMatrix.count) return;
    this.mesh.setMatrixAt(this.n, m);
    this.col.setXYZW(this.n++, r, g, b, ghost);
  }
  flush() {
    this.mesh.count = this.n;
    this.mesh.visible = this.n > 0;
    if (this.n) this.mesh.instanceMatrix.needsUpdate = this.col.needsUpdate = true;
    this.n = 0;
  }
}

export class VehiclesView {
  readonly group = new THREE.Group();
  private mat: THREE.MeshStandardMaterial;
  private hulls: Record<Chassis, Fleet>;
  private wheels: Record<TyreId, Fleet>;
  private kits: Record<GearId, Fleet>;
  private fans: Fleet;
  private beams: Fleet;
  private beamMat: THREE.ShaderMaterial;
  private cables: { rope: THREE.Mesh; hook: THREE.Mesh }[] = [];
  private drones: THREE.Mesh[] = [];
  private up = new THREE.Vector3(0, 1, 0);
  private a = new THREE.Vector3();
  private e = new THREE.Euler(0, 0, 0, "YXZ");
  private q = new THREE.Quaternion();
  private one = new THREE.Vector3(1, 1, 1);
  private root = new THREE.Matrix4();
  private part = new THREE.Matrix4();
  private col = new THREE.Color();
  dark = 0;
  constructor() {
    this.mat = patch(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5, metalness: 0.35, flatShading: true, side: THREE.DoubleSide }), {
      key: "vehicle",
      vertexPars: "attribute vec2 aEx; attribute vec4 iCol; varying float vEm, vGhost; varying vec3 vPaint;",
      position: "vEm = aEx.y; vGhost = iCol.a; vPaint = mix(vec3(1.), iCol.rgb, clamp(aEx.x, 0., 1.));",
      fragPars: "varying float vEm, vGhost; varying vec3 vPaint; uniform vec3 uDust;",
      color: `if (vGhost > .5 && fract(52.9829 * fract(dot(gl_FragCoord.xy, vec2(.06711, .00584)))) < .74) discard;
        diffuseColor.rgb *= vPaint;
        { float dn = smoothstep(.35, .8, vnoise(vWP.xz * 3.1 + vWP.y * 2.)); diffuseColor.rgb = mix(diffuseColor.rgb, uDust * .75, dn * .32 * (1. - step(.01, vEm))); }`,
      emissive: "totalEmissiveRadiance += vGhost > .5 ? vec3(.1, .11, .3) * pow(1. - abs(dot(normal, normalize(vViewPosition))), 1.5) * 2. : vColor.rgb * vEm;",
    });
    const fleet = (g: THREE.BufferGeometry, cap: number) => {
      const f = new Fleet(g, this.mat, cap);
      this.group.add(f.mesh);
      return f;
    };
    this.hulls = { buggy: fleet(hull("buggy"), CAP), rover: fleet(hull("rover"), CAP), skimmer: fleet(hull("skimmer"), CAP) };
    this.wheels = Object.fromEntries((Object.keys(TYRES) as TyreId[]).map((t) => [t, fleet(wheel(t), CAP * 6)])) as Record<TyreId, Fleet>;
    this.kits = Object.fromEntries((Object.keys(GEAR) as GearId[]).map((t) => [t, fleet(kit(t), CAP)])) as Record<GearId, Fleet>;
    const f = new Lo();
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * TAU;
      f.add(box(0.11, 0.42, 0.04), 0xaebcc2, { p: [-sin(a) * 0.27, cos(a) * 0.27, 0], r: [0, 0.6, a] });
    }
    f.add(ico(0.12, 0), STEEL);
    this.fans = fleet(f.build(), CAP * 2);
    this.beamMat = new THREE.ShaderMaterial({
      uniforms: { k: { value: 0.2 } },
      vertexShader: `varying float z; varying vec3 n, w; void main(){ z = position.z / 15.; mat4 m = modelMatrix * instanceMatrix; n = mat3(m) * normal; vec4 p = m * vec4(position, 1.); w = p.xyz; gl_Position = projectionMatrix * viewMatrix * p; }`,
      fragmentShader: `uniform float k; varying float z; varying vec3 n, w; void main(){ float e = pow(abs(dot(normalize(n), normalize(cameraPosition - w))), 2.); gl_FragColor = vec4(vec3(1., .92, .72) * e * pow(1. - z, 2.2) * k, 1.); }`,
      blending: THREE.AdditiveBlending,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    this.beams = new Fleet(new THREE.CylinderGeometry(3.2, 0.12, 15, 14, 1, true).translate(0, 7.5, 0).rotateX(PI / 2), this.beamMat, CAP, false);
    this.beams.mesh.renderOrder = 6;
    this.group.add(this.beams.mesh);
    const plain = propMaterial();
    const rope = new THREE.CylinderGeometry(0.035, 0.035, 1, 5).translate(0, 0.5, 0),
      rm = new THREE.MeshStandardMaterial({ color: 0xd8c27a, roughness: 0.5, emissive: 0x6b5520 }),
      hk = new Lo().add(cone(0.16, 0.7, 5), GEAR.winch.color, { r: [PI, 0, 0], p: [0, 0.4, 0] }).add(ico(0.16, 0), STEEL, { p: [0, 0.42, 0] }).build();
    for (let i = 0; i < 14; i++) {
      const c = { rope: new THREE.Mesh(rope, rm), hook: new THREE.Mesh(hk, plain) };
      c.rope.castShadow = true;
      c.rope.visible = c.hook.visible = false;
      this.cables.push(c);
      this.group.add(c.rope, c.hook);
    }
    const dg = kit("decoy");
    for (let i = 0; i < 6; i++) {
      const m = new THREE.Mesh(dg, plain);
      m.scale.setScalar(2.2);
      m.visible = false;
      this.drones.push(m);
      this.group.add(m);
    }
  }
  private place(f: Fleet, x: number, y: number, z: number, rx: number, ry: number, rz: number, ghost: number) {
    this.part.compose(this.a.set(x, y, z), this.q.setFromEuler(this.e.set(rx, ry, rz)), this.one).premultiply(this.root);
    f.put(this.part, this.col.r, this.col.g, this.col.b, ghost);
  }
  update(list: Vehicle[], L: Level) {
    this.beamMat.uniforms.k.value = 0.04 + 0.3 * this.dark;
    const t = G.uTime.value;
    let c = 0;
    for (const v of list) {
      if (!v.alive || v.finished >= 0) continue;
      const hover = v.chassis === "skimmer" ? 0.12 * sin(t * 3 + v.id) : 0;
      this.root.compose(this.a.set(v.x, v.y + hover + (v.air ? 0 : 0.03 * sin(v.spin * 2)), v.z), this.q.setFromEuler(this.e.set(v.pitch, v.yaw, v.roll)), this.one);
      const ghost = v.cloakT > 0 ? 1 : 0;
      this.col.set(v.color);
      if (v.burn > 0) this.col.multiplyScalar(0.35);
      this.hulls[v.chassis].put(this.root, this.col.r, this.col.g, this.col.b, ghost);
      const ax = AXLES[v.chassis],
        drop = v.air ? -0.17 : 0;
      for (let i = 0; i < ax.length; i++) {
        const roll = v.tyre === "crawler" ? 0.06 * sin(v.spin * 6 + i) : v.spin;
        this.place(this.wheels[v.tyre], ax[i][0], ax[i][1] + drop + (v.air ? 0 : 0.025 * sin(v.spin * 3 + i * 2) * sat(v.speed / 14)), ax[i][2], roll, i < 2 ? v.steer * 0.42 : 0, 0, ghost);
      }
      if (v.chassis === "skimmer") for (const s of [-1, 1]) this.place(this.fans, s * 0.98, 0.72, -1.55, 0, 0, t * (9 + v.id) + v.spin * 0.8, ghost);
      const m = MOUNT[v.chassis];
      for (const g of v.gear) this.place(this.kits[g.id], ...m[g.id], 0, g.id === "amp" ? t * 1.6 : 0, 0, ghost);
      if (v.shield) this.place(this.kits.shield, ...m.shield, 0, 0, 0, ghost);
      if (v.lights) this.place(this.beams, 0, 0.8, 1.7, 0, 0, 0, 0);
      if (v.winch && c < this.cables.length) {
        const k = this.cables[c++],
          w = v.winch;
        const from = new THREE.Vector3(0, 0.62, w.tow >= 0 ? -1.7 : 1.9).applyMatrix4(this.root),
          to = new THREE.Vector3(w.x, w.y, w.z).sub(from),
          l = to.length() * Math.min(1, w.t * 5 + 0.05);
        k.rope.position.copy(from);
        k.rope.quaternion.setFromUnitVectors(this.up, to.normalize());
        k.rope.scale.set(1, l, 1);
        k.hook.position.copy(from).addScaledVector(to, l);
        k.rope.visible = true;
        k.hook.visible = w.tow < 0;
      }
    }
    for (; c < this.cables.length; c++) this.cables[c].rope.visible = this.cables[c].hook.visible = false;
    this.drones.forEach((m, i) => {
      const d = L.decoys[i];
      m.visible = !!d;
      if (d) {
        m.position.set(d.x, d.y + 0.2 * sin(t * 6 + i), d.z);
        m.rotation.y = t * 7;
      }
    });
    for (const f of [...Object.values(this.hulls), ...Object.values(this.wheels), ...Object.values(this.kits), this.fans, this.beams]) f.flush();
  }
}
