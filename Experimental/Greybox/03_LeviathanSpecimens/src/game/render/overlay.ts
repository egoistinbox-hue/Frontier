import * as THREE from "three";
import { clamp, TAU } from "../core/util";
import { BN } from "../sim/belief";
import type { Leviathan } from "../sim/leviathan";
import type { Pack } from "../sim/pack";
import type { Runner } from "../sim/runner";
import type { Level } from "../world/level";

const RAYS = 40,
  RINGS = 9,
  LINES = 2400;

/** Makes the hunters' minds visible: true occluded vision cones, memory ghosts, routes and belief. */
export class Overlay {
  readonly group = new THREE.Group();
  private fans: { mesh: THREE.Mesh; pos: THREE.BufferAttribute; mat: THREE.ShaderMaterial; d: Float32Array }[] = [];
  private lines: THREE.LineSegments;
  private lp = new THREE.BufferAttribute(new Float32Array(LINES * 6), 3);
  private lc = new THREE.BufferAttribute(new Float32Array(LINES * 6), 3);
  private n = 0;
  readonly belief: THREE.DataTexture;
  private bd = new Uint8Array(BN * BN);
  private turn = 0;
  constructor() {
    const ix: number[] = [],
      uv: number[] = [];
    for (let i = 0; i <= RAYS; i++) for (let j = 0; j <= RINGS; j++) uv.push(i / RAYS, j / RINGS);
    for (let i = 0; i < RAYS; i++)
      for (let j = 0; j < RINGS; j++) {
        const a = i * (RINGS + 1) + j;
        ix.push(a, a + 1, a + RINGS + 1, a + 1, a + RINGS + 2, a + RINGS + 1);
      }
    for (let k = 0; k < 8; k++) {
      const g = new THREE.BufferGeometry(),
        pos = new THREE.BufferAttribute(new Float32Array((RAYS + 1) * (RINGS + 1) * 3), 3).setUsage(THREE.DynamicDrawUsage) as THREE.BufferAttribute;
      g.setAttribute("position", pos);
      g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
      g.setIndex(ix);
      const mat = new THREE.ShaderMaterial({
        uniforms: { c: { value: new THREE.Color() }, a: { value: 1 } },
        vertexShader: `varying vec2 u; void main(){ u = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
        fragmentShader: `uniform vec3 c; uniform float a; varying vec2 u; void main(){ float e = max(smoothstep(.035, 0., min(u.x, 1. - u.x)), smoothstep(.94, 1., u.y)); gl_FragColor = vec4(c, (.13 + .13 * (1. - u.y) + .7 * e) * a); }`,
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        polygonOffset: true,
        polygonOffsetFactor: -4,
        polygonOffsetUnits: -4,
      });
      const mesh = new THREE.Mesh(g, mat);
      mesh.frustumCulled = false;
      mesh.visible = false;
      mesh.renderOrder = 7;
      this.group.add(mesh);
      this.fans.push({ mesh, pos, mat, d: new Float32Array(RAYS + 1) });
    }
    const lg = new THREE.BufferGeometry();
    lg.setAttribute("position", this.lp.setUsage(THREE.DynamicDrawUsage));
    lg.setAttribute("color", this.lc.setUsage(THREE.DynamicDrawUsage));
    this.lines = new THREE.LineSegments(lg, new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.85, depthTest: false }));
    this.lines.frustumCulled = false;
    this.lines.renderOrder = 20;
    this.group.add(this.lines);
    this.belief = new THREE.DataTexture(this.bd, BN, BN, THREE.RedFormat);
    this.belief.magFilter = this.belief.minFilter = THREE.LinearFilter;
  }
  private seg(ax: number, ay: number, az: number, bx: number, by: number, bz: number, r: number, g: number, b: number) {
    if (this.n >= LINES) return;
    const k = this.n++ * 6;
    this.lp.array.set([ax, ay, az, bx, by, bz], k);
    this.lc.array.set([r, g, b, r, g, b], k);
  }
  /** Polyline draped over the terrain. */
  private drape(L: Level, pts: number[], r: number, g: number, b: number, from = 0, dash = false) {
    for (let i = from; i < pts.length - 2; i += 2) {
      const d = Math.hypot(pts[i + 2] - pts[i], pts[i + 3] - pts[i + 1]),
        n = Math.max(1, Math.round(d / 3));
      for (let k = 0; k < n; k++) {
        if (dash && k % 2) continue;
        const u = k / n,
          v = (k + 1) / n,
          ax = pts[i] + (pts[i + 2] - pts[i]) * u,
          az = pts[i + 1] + (pts[i + 3] - pts[i + 1]) * u,
          bx = pts[i] + (pts[i + 2] - pts[i]) * v,
          bz = pts[i + 1] + (pts[i + 3] - pts[i + 1]) * v;
        this.seg(ax, L.coverAt(ax, az) + 0.7, az, bx, L.coverAt(bx, bz) + 0.7, bz, r, g, b);
      }
    }
  }
  private circle(L: Level, x: number, z: number, rad: number, r: number, g: number, b: number, dash = false) {
    const n = 72;
    for (let i = 0; i < n; i++) {
      if (dash && i % 2) continue;
      const a = (i / n) * TAU,
        c = ((i + 1) / n) * TAU;
      const ax = x + Math.cos(a) * rad,
        az = z + Math.sin(a) * rad,
        bx = x + Math.cos(c) * rad,
        bz = z + Math.sin(c) * rad;
      if (Math.max(Math.abs(ax), Math.abs(az), Math.abs(bx), Math.abs(bz)) > 236) continue;
      this.seg(ax, L.coverAt(ax, az) + 0.8, az, bx, L.coverAt(bx, bz) + 0.8, bz, r, g, b);
    }
  }
  private ghost(L: Level, x: number, z: number, r: number, g: number, b: number, s = 1.6) {
    const y = L.coverAt(x, z) + 1.6;
    const p = [[s, 0, 0], [0, 0, s], [-s, 0, 0], [0, 0, -s]];
    for (let i = 0; i < 4; i++) {
      const a = p[i],
        c = p[(i + 1) % 4];
      this.seg(x + a[0], y, z + a[2], x + c[0], y, z + c[2], r, g, b);
      this.seg(x + a[0], y, z + a[2], x, y + s * 1.3, z, r, g, b);
      this.seg(x + a[0], y, z + a[2], x, y - s, z, r, g, b);
    }
  }

  update(L: Level, pack: Pack, runners: Runner[], sel: { lev: number; run: number }, on: { sight: boolean; mind: boolean; belief: boolean }) {
    this.n = 0;
    this.turn++;
    const act = on.sight || on.mind;
    this.fans.forEach((f, i) => {
      const l: Leviathan | undefined = pack.members[i];
      const show = on.sight && l && !l.under && l.stun <= 0;
      f.mesh.visible = !!show;
      if (!show || !l) return;
      const half = (l.fovNow() * Math.PI) / 360,
        range = l.sightNow(),
        gaze = l.gaze(),
        ey = l.eyeY();
      const lvl = Math.max(0, ...[...l.tracks.values()].map((t) => (t.seen ? 1.2 : t.aware * 0.8)));
      f.mat.uniforms.c.value.setRGB(1, lvl > 0.95 ? 0.12 : lvl > 0.35 ? 0.5 : 0.86, lvl > 0.95 ? 0.08 : 0.32);
      f.mat.uniforms.a.value = (l.id === sel.lev ? 1.2 : 0.62) * (lvl > 0.35 ? 1.35 : 0.8);
      const fresh = (this.turn + i) % 3 === 0 || f.d[0] === 0;
      for (let r = 0; r <= RAYS; r++) {
        const a = gaze + (r / RAYS - 0.5) * 2 * half,
          sx = Math.sin(a),
          sz = Math.cos(a);
        if (fresh) {
          // same occluder march the perception system uses, so the drawing never lies
          let d = 4;
          for (; d < range; d += 3.2) {
            const x = l.x + sx * d,
              z = l.z + sz * d;
            if (Math.abs(x) > 238 || Math.abs(z) > 238) break;
            const c = L.nav.idx(x, z),
              line = ey + (L.nav.hgt[c] + 1.1 - ey) * 0.96;
            if (L.nav.top[c] > line + 0.9) break;
          }
          f.d[r] = Math.min(d, range);
        }
        for (let j = 0; j <= RINGS; j++) {
          const d = 2 + (f.d[r] - 2) * (j / RINGS),
            x = clamp(l.x + sx * d, -239, 239),
            z = clamp(l.z + sz * d, -239, 239);
          f.pos.setXYZ(r * (RINGS + 1) + j, x, L.coverAt(x, z) + 0.45, z);
        }
      }
      f.pos.needsUpdate = true;
    });
    if (act)
      for (const l of pack.members) {
        const s = l.id === sel.lev;
        if (on.sight && s) this.circle(L, l.x, l.z, clamp(62 * l.hearingNow(), 0, 200), 0.35, 0.75, 1, true);
        if (!on.mind) continue;
        for (const t of l.tracks.values()) {
          const held = l.lock?.id === t.id;
          if (t.aware < 0.35 || (!held && !s && L.time - t.t > 4)) continue;
          const c = t.seen ? [1, 0.15, 0.1] : t.src === "pack" ? [0.75, 0.45, 1] : t.src === "seismic" || t.src === "ruts" ? [1, 0.7, 0.2] : t.src === "sound" ? [0.35, 0.75, 1] : [1, 0.45, 0.3];
          this.ghost(L, t.x, t.z, c[0], c[1], c[2], held ? 1.2 + t.conf * 0.8 : 0.7);
          if (!held) continue;
          // the prey it has locked on to
          const y = L.coverAt(t.x, t.z) + 2;
          for (const o of [0, 0.12]) this.seg(l.x, l.eyeY() + o, l.z, t.x, y + o, t.z, 1, 0.22, 0.12);
          this.circle(L, t.x, t.z, 4.2, 1, 0.22, 0.12);
          // tremor of turning wheels, as felt from below
          if (l.under && t.src === "seismic" && L.time - t.t < 0.5) for (let k = 0; k < 3; k++) { const u = (L.time * 1.1 + k / 3) % 1; this.circle(L, t.x, t.z, 4 + u * 13, 1 - u * 0.7, 0.7 * (1 - u * 0.7), 0.2); }
        }
        if (l.goal) {
          this.drape(L, [l.x, l.z, l.goal.x, l.goal.z], 0.9, 0.85, 0.55, 0, true);
          this.circle(L, l.goal.x, l.goal.z, 3.5, 0.9, 0.85, 0.55);
        }
      }
    if (on.mind)
      for (const [, r] of pack.roles) {
        if (!r.arc) continue;
        // stretch of the ring each blocker has been given
        const q = r.arc,
          pts: number[] = [];
        for (let k = 0; k <= 18; k++) {
          const a = q.a + (q.span * k) / 18;
          pts.push(clamp(q.x + Math.cos(a) * q.r, -236, 236), clamp(q.z + Math.sin(a) * q.r, -236, 236));
        }
        this.drape(L, pts, 1, 0.5, 0.15);
      }
    const r = runners.find((q) => q.v.id === sel.run);
    if (r && r.v.level === L.spec.id && r.v.alive && r.path.length > 2) this.drape(L, r.path, 0.3, 0.95, 0.85, 0, true);
    this.lines.visible = this.n > 0;
    this.lines.geometry.setDrawRange(0, this.n * 2);
    if (this.n) this.lp.needsUpdate = this.lc.needsUpdate = true;
    if (on.belief) {
      const p = pack.belief.p;
      for (let i = 0; i < p.length; i++) this.bd[i] = Math.min(255, Math.sqrt(p[i]) * 330);
      this.belief.needsUpdate = true;
    }
  }
}
