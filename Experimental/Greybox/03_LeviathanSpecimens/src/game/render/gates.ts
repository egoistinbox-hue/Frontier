import * as THREE from "three";
import { TAU } from "../core/util";
import { GEAR, TYRES } from "../world/data";
import type { ItemKind, Level } from "../world/level";
import { box, cone, cyl, Lo } from "./lowpoly";
import { propMaterial } from "./props";
import { G, NOISE } from "./shared";

const { PI, sin, cos } = Math;
const swirl = (big: boolean) =>
  new THREE.ShaderMaterial({
    uniforms: { uTime: G.uTime, c: { value: new THREE.Color() }, on: { value: 1 }, flash: { value: 0 } },
    vertexShader: `varying vec2 q; void main(){ q = uv * 2. - 1.; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
    fragmentShader: `uniform float uTime, on, flash; uniform vec3 c; varying vec2 q; ${NOISE}
      void main(){ float r = length(q); if (r > 1.) discard; float a = atan(q.y, q.x);
        float s = a * ${big ? "1.5" : "1."} + 3.2 / (r + .24) - uTime * 1.5; vec2 p = vec2(cos(s), sin(s)) * (r * 2.6 + .6);
        float n = vnoise(p * 1.7 + 4.) * .6 + vnoise(p * 4.1 - uTime * .6) * .4;
        float arms = smoothstep(.42, .9, n + .22 * sin(s * 3.));
        float rim = smoothstep(.74, .99, r), core = smoothstep(.42, 0., r);
        vec3 col = c * (arms * 1.7 + rim * 2.6 + .1) + mix(c, vec3(1.), .6) * core * 1.1 * (.7 + .3 * sin(uTime * 3.)) + flash * (c + .5) * 3.;
        gl_FragColor = vec4(col * mix(.22, 1., on), mix(.45, .86, max(arms, rim))); }`,
    transparent: true,
    side: THREE.DoubleSide,
    depthWrite: false,
  });

/** Portal gates, arrival rings and pickups. */
export class GatesView {
  readonly group = new THREE.Group();
  private mat = propMaterial();
  private gates: { m: THREE.ShaderMaterial; g: THREE.Group; ring: THREE.Mesh }[] = [];
  private pads: THREE.ShaderMaterial[] = [];
  private items: Record<ItemKind, THREE.InstancedMesh>;
  private halo: THREE.InstancedMesh;
  private frame: THREE.BufferGeometry;
  private spin: THREE.BufferGeometry;
  private disc = new THREE.CircleGeometry(3.75, 48);
  private pad = new THREE.CircleGeometry(4.4, 40).rotateX(-PI / 2);
  private m = new THREE.Matrix4();
  private q = new THREE.Quaternion();
  private e = new THREE.Euler();
  private c = new THREE.Color();
  constructor() {
    const f = new Lo();
    const N = 18;
    for (let i = 0; i < N; i++) {
      const a = (i / N) * TAU;
      f.add(box(1.5, 0.62, 1.15), i % 3 ? 0x3a3f46 : 0x5b626a, { p: [cos(a) * 4.3, sin(a) * 4.3, 0], r: [0, 0, a + PI / 2] });
      if (i % 3 === 0) f.add(box(0.5, 0.2, 1.3), 0xffffff, { p: [cos(a) * 4.72, sin(a) * 4.72, 0], r: [0, 0, a + PI / 2], emit: 1.4 });
    }
    for (const s of [-1, 1]) {
      f.add(box(1.5, 2.6, 2.4), 0x4a5058, { p: [s * 3.9, -3.9, 0], r: [0, 0, s * 0.32] });
      f.add(cone(0.4, 3.4, 5), 0x5b626a, { p: [s * 5.3, -1.6, 0], r: [0, 0, -s * 0.25] });
    }
    f.add(box(9.6, 0.5, 4.4), 0x3a3f46, { p: [0, -4.75, 0] }).add(box(7.4, 0.3, 6), 0x4a5058, { p: [0, -4.85, 0] });
    this.frame = f.build();
    const r = new Lo();
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * TAU;
      r.add(box(0.9, 0.16, 0.34), 0xffffff, { p: [cos(a) * 3.9, sin(a) * 3.9, 0], r: [0, 0, a + PI / 2], emit: 2 });
    }
    this.spin = r.build();
    const inst = (l: Lo) => {
      const m = new THREE.InstancedMesh(l.build(), this.mat, 64);
      m.castShadow = true;
      m.frustumCulled = false;
      m.count = 0;
      m.setColorAt(0, this.c.set(0xffffff));
      this.group.add(m);
      return m;
    };
    const tyre = new Lo().add(new THREE.TorusGeometry(0.62, 0.24, 7, 14), 0x26272a);
    for (let i = 0; i < 12; i++) tyre.add(box(0.2, 0.12, 0.56), 0x1a1b1d, { p: [cos((i / 12) * TAU) * 0.86, sin((i / 12) * TAU) * 0.86, 0], r: [0, 0, (i / 12) * TAU + PI / 2] });
    tyre.add(new THREE.CylinderGeometry(0.4, 0.4, 0.3, 10), 0xffffff, { r: [PI / 2, 0, 0], emit: 0.55 });
    const gear = new Lo().add(box(1.1, 0.9, 1.1), 0x3b4046).add(box(1.18, 0.16, 1.18), 0xffffff, { p: [0, 0.18, 0], emit: 1 }).add(box(0.3, 0.98, 1.16), 0x2b2f34, { p: [0.32, 0, 0] }).add(box(0.3, 0.98, 1.16), 0x2b2f34, { p: [-0.32, 0, 0] });
    const cell = new Lo().add(new THREE.OctahedronGeometry(0.55), 0x8ff4ff, { s: [0.8, 1.35, 0.8], emit: 1.5 }).add(new THREE.TorusGeometry(0.72, 0.06, 5, 16), 0xd8dde0, { r: [PI / 2, 0, 0] });
    const rep = new Lo().add(box(1.1, 0.8, 0.6), 0xe7ebe6).add(box(0.22, 0.56, 0.66), 0x36d06a, { emit: 1.1 }).add(box(0.56, 0.22, 0.66), 0x36d06a, { emit: 1.1 }).add(cyl(0.05, 0.05, 0.4, 5), 0x40464a, { p: [-0.2, 0.42, 0], r: [0, 0, -PI / 2] });
    this.items = { tyre: inst(tyre), gear: inst(gear), cell: inst(cell), repair: inst(rep) };
    this.halo = new THREE.InstancedMesh(
      new THREE.CylinderGeometry(0.75, 0.95, 5.5, 12, 1, true).translate(0, 2.75, 0),
      new THREE.ShaderMaterial({
        vertexShader: `varying float h; varying vec3 c; varying vec3 n, w; void main(){ h = uv.y; c = instanceColor; vec4 p = modelMatrix * instanceMatrix * vec4(position, 1.); w = p.xyz; n = normal; gl_Position = projectionMatrix * viewMatrix * p; }`,
        fragmentShader: `varying float h; varying vec3 c; varying vec3 n, w; void main(){ float e = pow(abs(dot(normalize(n), normalize(cameraPosition - w))), 2.); gl_FragColor = vec4(c * e * pow(1. - h, 2.4) * .42, 1.); }`,
        blending: THREE.AdditiveBlending,
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
      }),
      64,
    );
    this.halo.frustumCulled = false;
    this.halo.setColorAt(0, this.c);
    this.halo.renderOrder = 5;
    this.group.add(this.halo);
  }
  load(L: Level) {
    for (const g of this.gates) {
      this.group.remove(g.g);
      g.m.dispose();
    }
    for (const c of [...this.group.children]) if (c.userData.pad) this.group.remove(c);
    this.pads = [];
    this.gates = L.portals.map((p) => {
      const g = new THREE.Group(),
        m = swirl(true);
      m.uniforms.c.value.set(p.color);
      const fr = new THREE.Mesh(this.frame, this.mat),
        d = new THREE.Mesh(this.disc, m),
        s = new THREE.Mesh(this.spin, this.mat);
      fr.castShadow = fr.receiveShadow = true;
      d.renderOrder = 4;
      g.add(fr, d, s);
      g.position.set(p.x, p.y + 4.6, p.z);
      g.rotation.y = p.yaw;
      this.group.add(g);
      return { m, g, ring: s };
    });
    for (const e of L.entrances) {
      const m = swirl(false);
      m.uniforms.c.value.set(0xbfd4e0);
      const d = new THREE.Mesh(this.pad, m);
      d.position.set(e.x, e.y + 0.35, e.z);
      d.userData.pad = true;
      d.renderOrder = 3;
      this.group.add(d);
      this.pads.push(m);
    }
  }
  update(L: Level) {
    const t = G.uTime.value;
    L.portals.forEach((p, i) => {
      const g = this.gates[i];
      if (!g) return;
      g.m.uniforms.on.value = p.recharge > 0 ? 0.25 : 1;
      g.m.uniforms.flash.value = p.flash;
      g.ring.rotation.z = t * 0.5;
    });
    L.entrances.forEach((e, i) => {
      const m = this.pads[i];
      if (m) {
        m.uniforms.on.value = 0.1 + e.flash;
        m.uniforms.flash.value = e.flash * 0.6;
      }
    });
    const n = { tyre: 0, gear: 0, cell: 0, repair: 0 };
    let h = 0;
    for (const it of L.items) {
      if (it.taken || h >= 64) continue;
      const m = this.items[it.kind],
        i = n[it.kind]++;
      const y = it.y + 1.35 + 0.18 * sin(t * 2 + it.id);
      this.m.compose(new THREE.Vector3(it.x, y, it.z), this.q.setFromEuler(this.e.set(0, t * 1.1 + it.id, 0)), new THREE.Vector3(1, 1, 1));
      m.setMatrixAt(i, this.m);
      this.c.set(it.kind === "tyre" ? TYRES[it.tyre!].color : it.kind === "gear" ? GEAR[it.gear!].color : 0xffffff);
      m.setColorAt(i, this.c);
      if (it.kind === "cell") this.c.set(0x6fe8ff);
      if (it.kind === "repair") this.c.set(0x5dff96);
      this.halo.setMatrixAt(h, this.m.makeTranslation(it.x, it.y, it.z));
      this.halo.setColorAt(h++, this.c);
    }
    for (const k of Object.keys(n) as ItemKind[]) {
      const m = this.items[k];
      m.count = n[k];
      m.visible = n[k] > 0;
      m.instanceMatrix.needsUpdate = true;
      if (m.instanceColor) m.instanceColor.needsUpdate = true;
    }
    this.halo.count = h;
    this.halo.instanceMatrix.needsUpdate = true;
    if (this.halo.instanceColor) this.halo.instanceColor.needsUpdate = true;
  }
}
