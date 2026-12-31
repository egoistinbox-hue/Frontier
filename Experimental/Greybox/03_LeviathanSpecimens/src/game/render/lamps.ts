import * as THREE from "three";
import type { SpineRig } from "../creatures/rig";
import { GROUND } from "./ground.glsl";
import { G, NOISE } from "./shared";
import type { Actor } from "./leviathans";

const MAXG = 220,
  MAXC = 24;

/** Distant eye-shine, search beams, and a couple of pooled real spotlights. */
export class Lamps {
  readonly group = new THREE.Group();
  readonly spots: THREE.SpotLight[] = [];
  private gp = new THREE.InstancedBufferAttribute(new Float32Array(MAXG * 4), 4);
  private gc = new THREE.InstancedBufferAttribute(new Float32Array(MAXG * 4), 4);
  private cp = new THREE.InstancedBufferAttribute(new Float32Array(MAXC * 4), 4);
  private cd = new THREE.InstancedBufferAttribute(new Float32Array(MAXC * 4), 4);
  private cc = new THREE.InstancedBufferAttribute(new Float32Array(MAXC * 4), 4);
  private glow: THREE.Mesh;
  private cone: THREE.Mesh;
  private ng = 0;
  private nc = 0;
  private cand: { d: number; x: number; y: number; z: number; dx: number; dy: number; dz: number; r: number; g: number; b: number; p: number }[] = [];
  /** Beam strength multiplier: beams read best at dusk and in fog. */
  haze = 0.5;
  private p = new THREE.Vector3();
  private f = new THREE.Vector3();
  private col = new THREE.Color();
  private hot = new THREE.Color(1, 0.16, 0.06);
  private warm = new THREE.Color(1, 0.72, 0.38);

  constructor() {
    const q = new THREE.PlaneGeometry(2, 2),
      g = new THREE.InstancedBufferGeometry();
    g.index = q.index;
    g.setAttribute("position", q.attributes.position);
    for (const [n, a] of [["iP", this.gp], ["iC", this.gc]] as const) g.setAttribute(n, a.setUsage(THREE.DynamicDrawUsage) as THREE.InstancedBufferAttribute);
    this.glow = new THREE.Mesh(
      g,
      new THREE.ShaderMaterial({
        vertexShader: `attribute vec4 iP, iC; varying vec2 q; varying vec4 c;
          void main(){ q = position.xy; c = iC; vec4 m = viewMatrix * vec4(iP.xyz, 1.); m.xy += position.xy * max(iP.w, -m.z * .0022); m.z += iP.w * .6; c.a *= smoothstep(45., 95., -m.z); gl_Position = projectionMatrix * m; }`,
        fragmentShader: `varying vec2 q; varying vec4 c; void main(){ float r = length(q); if (r > 1.) discard; gl_FragColor = vec4(c.rgb, c.a * smoothstep(1., .55, r)); }`,
        transparent: true,
        depthWrite: false,
      }),
    );
    const cg = new THREE.CylinderGeometry(1, 0.02, 1, 28, 6, true).translate(0, 0.5, 0).rotateX(Math.PI / 2),
      c = new THREE.InstancedBufferGeometry();
    c.index = cg.index;
    c.setAttribute("position", cg.attributes.position);
    c.setAttribute("normal", cg.attributes.normal);
    for (const [n, a] of [["iP", this.cp], ["iD", this.cd], ["iC", this.cc]] as const) c.setAttribute(n, a.setUsage(THREE.DynamicDrawUsage) as THREE.InstancedBufferAttribute);
    this.cone = new THREE.Mesh(
      c,
      new THREE.ShaderMaterial({
        uniforms: { uHeight: G.uHeight, uTime: G.uTime },
        vertexShader: `attribute vec4 iP, iD, iC; varying vec3 vW, vN; varying float vZ; varying vec4 vC;
          void main(){ vec3 z = iD.xyz, x = normalize(cross(vec3(.01, 1., .02), z)), y = cross(z, x); float L = iP.w, R = L * iD.w;
            vec3 p = x * position.x * R + y * position.y * R + z * position.z * L; vW = iP.xyz + p; vN = x * normal.x + y * normal.y; vZ = position.z; vC = iC; gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.); }`,
        fragmentShader: `uniform float uTime; varying vec3 vW, vN; varying float vZ; varying vec4 vC; ${GROUND} ${NOISE}
          void main(){ vec3 v = normalize(cameraPosition - vW); float e = pow(abs(dot(normalize(vN), v)), 1.7);
            float n = .55 + .6 * vnoise(vW.xz * .32 + vec2(uTime * .5, vW.y * .3)) * vnoise(vW.zy * .5 - uTime * .3);
            float g = smoothstep(0., 2.2, vW.y - groundY(vW.xz));
            float a = pow(1. - vZ, 1.5) * e * n * g * smoothstep(0., .04, vZ) * smoothstep(5., 34., distance(cameraPosition, vW));
            gl_FragColor = vec4(vC.rgb * vC.a * a, 1.); }`,
        blending: THREE.AdditiveBlending,
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
      }),
    );
    for (const m of [this.glow, this.cone]) {
      m.frustumCulled = false;
      m.renderOrder = 6;
      this.group.add(m);
    }
    for (let i = 0; i < 2; i++) {
      const s = new THREE.SpotLight(0xffffff, 0, 74, 0.36, 0.7, 1.35);
      this.spots.push(s);
      this.group.add(s, s.target);
    }
  }
  push(a: Actor, rig: SpineRig) {
    const on = a.lights * (1 - a.cloak);
    const col = this.col;
    const g = a.genome.paint[6];
    col.set(g).lerp(this.warm, 0.35 * (1 - a.threat)).lerp(this.hot, Math.max(0, a.threat * 1.25 - 0.25));
    const flick = 0.92 + 0.08 * Math.sin(G.uTime.value * 23 + a.id);
    rig.forward(0, this.f);
    for (const l of rig.head.lamps) {
      if (this.ng >= MAXG) break;
      rig.bonePoint(l.bone, l.p, this.p);
      const i = this.ng * 4,
        s = l.size * rig.hs * 0.34;
      this.gp.array.set([this.p.x, this.p.y, this.p.z, s], i);
      this.gc.array.set([col.r, col.g, col.b, (0.2 + 0.8 * on) * flick * (rig.under[0] ? 0 : 1)], i);
      this.ng++;
      if (l.main && on > 0.05 && !rig.under[0] && this.nc < MAXC) {
        const k = this.nc++ * 4;
        const L = 34 + 10 * a.threat;
        const n = rig.head.lamps.filter((q) => q.main).length;
        this.cp.array.set([this.p.x, this.p.y, this.p.z, L], k);
        this.cd.array.set([this.f.x, this.f.y, this.f.z, 0.3], k);
        this.cc.array.set([col.r, col.g, col.b, (on * this.haze * 0.42) / Math.sqrt(n)], k);
        this.cand.push({ d: 0, x: this.p.x, y: this.p.y, z: this.p.z, dx: this.f.x, dy: this.f.y, dz: this.f.z, r: col.r, g: col.g, b: col.b, p: on });
      }
    }
  }
  flush(cam: THREE.Camera) {
    for (const [m, n, at] of [
      [this.glow, this.ng, [this.gp, this.gc]],
      [this.cone, this.nc, [this.cp, this.cd, this.cc]],
    ] as [THREE.Mesh, number, THREE.InstancedBufferAttribute[]][]) {
      (m.geometry as THREE.InstancedBufferGeometry).instanceCount = n;
      m.visible = n > 0;
      if (n) for (const a of at) a.needsUpdate = true;
    }
    for (const c of this.cand) c.d = (c.x - cam.position.x) ** 2 + (c.y - cam.position.y) ** 2 + (c.z - cam.position.z) ** 2;
    this.cand.sort((a, b) => a.d - b.d);
    const seen: typeof this.cand = [];
    for (const c of this.cand) if (seen.length < this.spots.length && !seen.some((s) => Math.hypot(s.x - c.x, s.z - c.z) < 5)) seen.push(c);
    this.spots.forEach((s, i) => {
      const c = seen[i];
      s.intensity = c ? 430 * c.p : 0;
      if (!c) return;
      s.color.setRGB(c.r, c.g, c.b).lerp(this.warm, 0.4);
      s.position.set(c.x + c.dx * 2, c.y + c.dy * 2, c.z + c.dz * 2);
      s.target.position.set(c.x + c.dx * 20, c.y + c.dy * 20, c.z + c.dz * 20);
    });
    this.cand.length = 0;
    this.ng = this.nc = 0;
  }
}
