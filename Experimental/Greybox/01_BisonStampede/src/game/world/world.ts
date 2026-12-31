import * as THREE from 'three';
import type { Assets } from '../assets';
import { Clods, Dust, Marks } from '../fx/particles';
import { ColliderGrid } from './route';
import { Rocks } from './rocks';
import { Props } from './props';
import { FOG_COLOR, SUN, createLights, createSky, installHaze } from './sky';
import { Flora, Terrain } from './terrain';

export interface Quality { name: 'low' | 'medium' | 'high'; ratio: number; samples: number; shadow: number; dust: number; dustScale: number; flora: number; far: number; herd: number }
export const QUALITY: Record<Quality['name'], Quality> = {
  low: { name: 'low', ratio: 0.8, samples: 0, shadow: 1024, dust: 900, dustScale: 0.34, flora: 0.35, far: 520, herd: 120 },
  medium: { name: 'medium', ratio: 1, samples: 2, shadow: 2048, dust: 1900, dustScale: 0.42, flora: 0.8, far: 720, herd: 205 },
  high: { name: 'high', ratio: 1.5, samples: 4, shadow: 3072, dust: 3200, dustScale: 0.5, flora: 1.15, far: 900, herd: 250 },
};

/** Everything that exists whether or not a race is running. */
export class World {
  readonly scene = new THREE.Scene();
  readonly grid = new ColliderGrid();
  readonly terrain: Terrain;
  readonly rocks: Rocks;
  readonly props: Props;
  readonly flora: Flora;
  readonly dust: Dust;
  readonly clods: Clods;
  readonly marks: Marks;
  readonly sun: THREE.DirectionalLight;
  private sky = createSky();
  private snap = new THREE.Matrix4();
  private far: number;

  constructor(assets: Assets, q: Quality) {
    installHaze();
    this.far = q.far;
    this.scene.fog = new THREE.FogExp2(FOG_COLOR, 0.0024);
    const { sun, hemi, fill } = createLights();
    sun.shadow.mapSize.set(q.shadow, q.shadow);
    Object.assign(sun.shadow.camera, { left: -62, right: 62, top: 62, bottom: -62, near: 1, far: 330 });
    this.sun = sun;
    this.terrain = new Terrain(assets);
    this.rocks = new Rocks(assets, this.grid);
    this.props = new Props(this.grid);
    this.flora = new Flora(q.flora);
    this.dust = new Dust(q.dust);
    this.clods = new Clods(q.name === 'low' ? 700 : 1500);
    this.marks = new Marks(q.name === 'low' ? 700 : 1600);
    this.scene.add(sun, sun.target, hemi, fill, this.sky.mesh, this.terrain.group, this.rocks.group, this.props.group, this.flora.group, this.clods.mesh, this.marks.mesh);
  }
  /** Keeps the single shadow map centred ahead of the action, snapped to texels so edges never crawl. */
  private aimSun(x: number, y: number, z: number) {
    const s = this.sun, texel = 124 / s.shadow.mapSize.x, m = this.snap.lookAt(SUN, new THREE.Vector3(), THREE.Object3D.DEFAULT_UP);
    const p = new THREE.Vector3(x, y, z).applyMatrix4(m.clone().transpose());
    p.x = Math.round(p.x / texel) * texel; p.y = Math.round(p.y / texel) * texel;
    p.applyMatrix4(m);
    s.target.position.copy(p); s.position.copy(p).addScaledVector(SUN, 170);
  }
  update(dt: number, focus: THREE.Vector3, aheadX: number, aheadZ: number, camera: THREE.PerspectiveCamera, viewZ = focus.z, floraBudget = 1) {
    this.sky.uniforms.uTime.value += dt;
    this.terrain.update(viewZ, this.far); this.rocks.update(dt, viewZ, this.far); this.props.update(dt);
    this.flora.update(dt, focus.z, floraBudget);
    this.aimSun(focus.x + aheadX * 30, focus.y, focus.z + aheadZ * 30);
    camera.updateMatrixWorld();
    this.dust.update(dt, camera); this.clods.update(dt); this.marks.update(dt);
  }
}
