// Motion Lab: inspect the rebuilt bison on a treadmill plain, scrub speed continuously,
// trigger one-shot actions and flip back to the original R65 curves for comparison.
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import skel from '../bison/skeleton.json';
import { Bison } from '../bison/animator';
import { clamp, gaitAt, makeGait } from '../bison/gait';
import { HerdRenderer, type BisonAssets } from '../bison/renderer';
import { Effects } from '../game/fx';
import type { Pipeline } from '../game/post';
import { G, SUN, damp } from '../game/shared';
import type { Sky } from '../game/sky';

export type LabMode = 'Idle' | 'Graze' | 'Walk' | 'Trot' | 'Gallop' | 'Charge';
export type LabAction = 'Hook' | 'Leap' | 'Stumble' | 'Tumble' | 'Head shake';
export const LAB_MODES: LabMode[] = ['Idle', 'Graze', 'Walk', 'Trot', 'Gallop', 'Charge'];
export const LAB_ACTIONS: LabAction[] = ['Hook', 'Leap', 'Stumble', 'Tumble', 'Head shake'];
export const LAB_VIEWS = ['Side', 'Hero', 'Front', 'Rear', 'Low'] as const;
const SPEED: Record<LabMode, number> = { Idle: 0, Graze: 0, Walk: 1.5, Trot: 4.2, Gallop: 13.5, Charge: 17 };
const OLD: Record<LabMode, number> = { Idle: 0, Graze: 0, Walk: 0.73, Trot: 1.23, Gallop: 4.28, Charge: 5.2 };
const EYE: Record<string, [number, number, number]> = { Side: [6.4, 1.15, 0.1], Hero: [4.1, 1.35, 4.6], Front: [0.5, 1.1, 6.4], Rear: [2.0, 1.7, -5.6], Low: [3.0, 0.45, 2.5] };

export class Lab {
  readonly scene = new THREE.Scene(); readonly camera = new THREE.PerspectiveCamera(33, 1.6, 0.1, 400); readonly controls: OrbitControls; readonly bison = new Bison(); mode: LabMode = 'Gallop'; speed = SPEED.Gallop; rate = 1; turn = 0; rig = false; running = true; view = 'Hero';
  private herd: HerdRenderer; private fx = new Effects(0.4); private bones: THREE.LineSegments; private dots: THREE.Points; private joints = new Float32Array(skel.bones.length * 3); private flat = { height: () => 0 }; private n = new THREE.Vector3(0, 1, 0); private prev = new THREE.Vector3(); private g = makeGait(); private sun: THREE.DirectionalLight; private dust = 0;
  constructor(assets: BisonAssets, private pipe: Pipeline, _r: THREE.WebGLRenderer, sky: Sky, dom: HTMLElement) {
    const s = this.scene; s.environment = sky.env; s.environmentIntensity = 0.8; this.herd = new HerdRenderer(assets, 2, 0, 12); this.herd.range = [30, 60, 120]; this.herd.uniforms.uSun.value = SUN; this.herd.uniforms.uSunColor.value.setRGB(2.6, 1.6, 0.8); this.herd.uniforms.uDustColor.value.setRGB(0.5, 0.33, 0.2); this.bison.joints = this.joints; this.bison.dust = 0.16; this.bison.scale = 1.05; this.bison.humpS = 1.03;
    const ground = new THREE.MeshStandardMaterial({ color: 0xc9a878, roughness: 1 }); ground.onBeforeCompile = (sh) => { sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW;').replace('#include <project_vertex>', '#include <project_vertex>\nvW = (modelMatrix * vec4(transformed, 1.)).xyz;'); sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vW; float gl(vec2 p, float s, float w){ vec2 q = p / s, f = fwidth(q); vec2 g = abs(fract(q - .5) - .5) / max(f, vec2(1e-5)); return (1. - min(min(g.x, g.y) / w, 1.)) * (1. - smoothstep(.25, .8, max(f.x, f.y))); }').replace('#include <map_fragment>', 'diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.42, .29, .18), gl(vW.xz, .5, 1.) * .28 + gl(vW.xz, 5., 1.6) * .5);'); };
    const plane = new THREE.Mesh(new THREE.CircleGeometry(300, 64).rotateX(-Math.PI / 2), ground); plane.receiveShadow = true; plane.name = 'floor'; const dome = new THREE.Mesh(new THREE.SphereGeometry(280, 32, 16), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, vertexShader: 'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: 'varying vec3 vP; void main(){ float y = max(vP.y, 0.); vec3 c = mix(vec3(.86, .55, .33), vec3(.60, .47, .40), smoothstep(0., .25, y)); gl_FragColor = vec4(mix(c, vec3(.22, .22, .26), smoothstep(.1, .9, y)), 1.); }' })); s.add(plane, dome);
    this.sun = new THREE.DirectionalLight(0xffd2a0, 4.6); this.sun.castShadow = true; this.sun.shadow.mapSize.set(2048, 2048); const c = this.sun.shadow.camera; c.left = -5; c.right = 5; c.top = 5; c.bottom = -5; c.near = 1; c.far = 40; this.sun.shadow.normalBias = 0.02; s.add(this.sun, this.sun.target, new THREE.HemisphereLight(0xb9c8e4, 0x8a6238, 0.9), this.herd.group, this.fx.clods.mesh, this.fx.marks.mesh);
    const pairs: number[] = []; skel.bones.forEach((b, i) => { if (b.parent >= 0) pairs.push(b.parent, i); }); const lg = new THREE.BufferGeometry(); lg.setAttribute('position', new THREE.BufferAttribute(this.joints, 3)); lg.setIndex(pairs); this.bones = new THREE.LineSegments(lg, new THREE.LineBasicMaterial({ color: new THREE.Color(0.2, 2.6, 3.4), depthTest: false, transparent: true })); this.dots = new THREE.Points(lg, new THREE.PointsMaterial({ color: new THREE.Color(5, 2.2, 0.3), size: 6, sizeAttenuation: false, depthTest: false, transparent: true })); for (const o of [this.bones, this.dots]) { o.frustumCulled = false; o.renderOrder = 10; o.visible = false; s.add(o); }
    this.controls = new OrbitControls(this.camera, dom); this.controls.enableDamping = true; this.controls.maxPolarAngle = 1.56; this.controls.minDistance = 2.2; this.controls.maxDistance = 16; this.controls.enablePan = false; this.controls.enabled = false; this.look('Hero');
  }
  private inset = 0;
  /** Fraction of the window covered by the control panel; the view re-centres above it. */
  setInset(f: number) { if (Math.abs(f - this.inset) > 0.004) { this.inset = f; this.resize(this.camera.aspect); } }
  resize(aspect: number) { this.camera.aspect = aspect; const h = 1000, w = h * aspect; this.camera.setViewOffset(w, h, 0, this.inset * h * 0.5, w, h); this.camera.updateProjectionMatrix(); }
  enter() { this.controls.enabled = true; this.look(this.view); }
  leave() { this.controls.enabled = false; }
  look(view: string) { this.view = view; const e = EYE[view], k = Math.max(1, 1.25 / this.camera.aspect) * (1 + this.inset * 0.42); this.controls.target.set(this.bison.x, 0.98, this.bison.z); this.camera.position.set(this.bison.x + e[0] * k, e[1] * (k > 1 ? 1.2 : 1), this.bison.z + e[2] * k); this.controls.update(); this.prev.set(this.bison.x, 0, this.bison.z); }
  setMode(m: LabMode) { this.mode = m; this.speed = (this.bison.legacy ? OLD : SPEED)[m]; }
  setLegacy(on: boolean) { this.bison.legacy = on; this.setMode(this.mode); }
  act(a: LabAction) { const b = this.bison; if (a === 'Hook') b.hook(Math.random() < 0.5 ? 1 : -1, 1.05); else if (a === 'Leap') b.leap(1.15, 0.7); else if (a === 'Stumble') b.stumbleT = 0; else if (a === 'Head shake') b.shakeT = 0; else if (!b.fall) { b.tumble(Math.random() < 0.5 ? 1 : -1, b.speed > 8 ? 1.25 : 0.25, 2.6); } }
  get info() { const b = this.bison, g = gaitAt(b.speed, b.lead, this.g), L = b.legacy; const name = L ? `${this.mode}, as shipped in R65` : b.fall ? 'Tumble' : b.leapT >= 0 ? 'Leap' : b.speed < 0.3 ? (this.mode === 'Graze' ? 'Graze' : 'Idle') : g.gallop > 0.5 ? (this.mode === 'Charge' ? 'Charge' : 'Transverse gallop') : g.trot > 0.5 ? 'Trot' : 'Lateral walk'; const T = L ? (g.gallop > 0.5 || b.speed > 3 ? 0.72 : 0.92) : g.period; return { name, speed: b.speed, cadence: b.speed > 0.3 ? 60 / T : 0, stride: b.speed * T, duty: L ? 0.25 : g.duty, phase: b.phase }; }
  frame(raw: number) {
    const b = this.bison, dt = this.running ? raw * this.rate : 0; G.uTime.value += dt; const steps = Math.max(1, Math.ceil(dt / 0.0168)), h = dt / steps;
    for (let i = 0; i < steps; i++) {
      const want = b.fall ? 0 : this.speed; b.speed += clamp(want - b.speed, -h * (b.fall ? 7 : 6), h * 5.2); if (Math.abs(want - b.speed) < 0.02) b.speed = want; b.yawRate = damp(b.yawRate, this.turn * clamp(b.speed / 6) * 0.75, 4, h || 0.001); if (Math.abs(b.yawRate) > 0.12) b.lead = b.yawRate > 0 ? -1 : 1; b.heading += b.yawRate * h; b.x += Math.sin(b.heading) * b.speed * h; b.z += Math.cos(b.heading) * b.speed * h; const ch = this.mode === 'Charge' && !b.legacy; b.charge = ch ? 1 : 0; b.tailUp = ch ? 1 : 0; b.graze = this.mode === 'Graze' ? 1 : 0;
      b.update(h, this.flat, b.legacy ? 1 : 0, this.herd.data, 0, (_b, leg, x, y, z, p) => { if (b.legacy) return; this.fx.hoof(x, y, z, Math.sin(b.heading) * b.speed, Math.cos(b.heading) * b.speed, p, 0.9, 0); this.fx.print(x, y, z, this.n, b.heading, b.scale * (leg < 2 ? 1.08 : 1)); });
    }
    if (dt && b.speed > 7 && (this.dust += dt * b.speed * 0.10) > 1) { this.dust = 0; this.fx.wake(b.x - Math.sin(b.heading) * 1.9, 0, b.z - Math.cos(b.heading) * 1.9, 0, 0, 1.6, 0.13); }
    const dx = b.x - this.prev.x, dz = b.z - this.prev.z; this.camera.position.x += dx; this.camera.position.z += dz; this.controls.target.x += dx; this.controls.target.z += dz; this.controls.target.y = damp(this.controls.target.y, 0.98, 4, raw); this.prev.set(b.x, 0, b.z); this.controls.update();
    const floor = this.scene.getObjectByName('floor')!; floor.position.set(b.x, 0, b.z); this.scene.children.forEach((o) => { if (o instanceof THREE.Mesh && o.geometry instanceof THREE.SphereGeometry) o.position.set(b.x, 0, b.z); }); this.sun.target.position.set(b.x, 0.8, b.z); this.sun.position.set(b.x + 7, 9, b.z + 6.5);
    this.herd.begin(); this.herd.add(0, 1, true); if (!b.legacy) this.herd.fur(0, this.camera.position.distanceTo(this.controls.target) - 1.2); this.herd.end(); this.bones.visible = this.dots.visible = this.rig; if (this.rig) this.bones.geometry.attributes.position.needsUpdate = true; this.fx.flush();
    const L = this.pipe.look; L.haze = 0.1; L.blur = 0; L.aberration = 0; L.vignette = 0.3; L.exposure = 1.0; L.saturation = 1.05; L.dustGain = 0.8; G.uFlash.value = 0; this.camera.updateMatrixWorld(); this.pipe.render(this.scene, this.camera, this.fx.dust);
  }
}
