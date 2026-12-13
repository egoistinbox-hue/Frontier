import * as THREE from '../../../Tools/StudioKitViewer/vendor/three/three.module.js';
import { SHOWCASE_EXHIBITS, bakeExhibitBufferGeometry } from './RockShowcaseCatalog.js?v=17';
import {
  createShowcaseRockMaterial,
  createGalleryFloorMaterial,
  createStudioDomeMaterial
} from './RockShowcaseShaders.js?v=17';

const yieldFrame = () => new Promise((resolve) => setTimeout(resolve, 0));

export async function createRockShowcaseWorldAsync(sharedUniforms, config = {}, onProgress = null) {
  const seed = Number(config.seed ?? 4107) || 4107;
  const group = new THREE.Group();

  // 1. Studio Obsidian Gradient Backdrop Dome + Architectural Floor
  const domeGeo = new THREE.SphereGeometry(420, 32, 20);
  const domeMat = createStudioDomeMaterial(sharedUniforms);
  const domeMesh = new THREE.Mesh(domeGeo, domeMat);
  group.add(domeMesh);

  const floorGeo = new THREE.PlaneGeometry(360, 360, 1, 1);
  floorGeo.rotateX(-Math.PI / 2);
  const floorMat = createGalleryFloorMaterial(sharedUniforms);
  const floorMesh = new THREE.Mesh(floorGeo, floorMat);
  floorMesh.receiveShadow = true;
  floorMesh.position.y = 0;
  group.add(floorMesh);

  // 2. Shared Rock Material & Chamfered Plinth Ring Material
  const rockMat = createShowcaseRockMaterial(sharedUniforms);
  const plinthMat = new THREE.MeshStandardMaterial({
    color: 0x1a202b,
    roughness: 0.72,
    metalness: 0.22
  });
  const rimMat = new THREE.MeshStandardMaterial({
    color: 0x3b485e,
    roughness: 0.45,
    metalness: 0.55
  });

  const plinthGeo = new THREE.CylinderGeometry(7.2, 7.6, 0.30, 56);
  const rimGeo = new THREE.TorusGeometry(7.35, 0.055, 8, 64);
  rimGeo.rotateX(Math.PI / 2);

  // 3. 4x4 Gallery Layout (Spacing = 24m -> 72m x 72m Courtyard)
  const spacing = 24.0;
  const cols = 4;
  const exhibits = [];

  for (let i = 0; i < SHOWCASE_EXHIBITS.length; i++) {
    const spec = SHOWCASE_EXHIBITS[i];
    const col = i % cols;
    const row = Math.floor(i / cols);
    const px = (col - 1.5) * spacing;
    const pz = (row - 1.5) * spacing;

    const exGroup = new THREE.Group();
    exGroup.position.set(px, 0, pz);

    const plinth = new THREE.Mesh(plinthGeo, plinthMat);
    plinth.position.y = 0.15;
    plinth.receiveShadow = true;
    plinth.castShadow = false;
    exGroup.add(plinth);

    const rim = new THREE.Mesh(rimGeo, rimMat);
    rim.position.y = 0.305;
    exGroup.add(rim);

    const rockHolder = new THREE.Group();
    rockHolder.position.y = 0.30;
    exGroup.add(rockHolder);

    group.add(exGroup);

    exhibits.push({
      index: i,
      spec,
      x: px,
      z: pz,
      group: exGroup,
      rockHolder,
      mesh: null,
      ready: false,
      triangles: 0,
      bakeMs: 0,
      centerOffset: new THREE.Vector3(0, 3.2, 0),
      radius: 5.2
    });
  }

  function installBakedExhibit(ex, baked) {
    const mesh = new THREE.Mesh(baked.geometry, rockMat);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    ex.rockHolder.add(mesh);

    const bb = baked.geometry.boundingBox;
    if (bb) {
      ex.centerOffset.set(
        0.5 * (bb.min.x + bb.max.x),
        0.48 * (bb.min.y + bb.max.y) + 0.30,
        0.5 * (bb.min.z + bb.max.z)
      );
      ex.radius = Math.max(3.8, 0.55 * Math.hypot(bb.max.x - bb.min.x, bb.max.y - bb.min.y, bb.max.z - bb.min.z));
    }

    ex.mesh = mesh;
    ex.triangles = baked.triangles;
    ex.bakeMs = baked.bakeMs;
    ex.ready = true;
  }

  // Bake Exhibit #0 immediately so initial render is live in < 2s
  if (onProgress) onProgress(`Sculpting ${exhibits[0].spec.code} · ${exhibits[0].spec.name}...`, 0.25);
  await yieldFrame();
  installBakedExhibit(exhibits[0], bakeExhibitBufferGeometry(exhibits[0].spec, seed));

  let cancelled = false;
  let onExhibitReadyCb = null;

  const allReadyPromise = (async () => {
    for (let i = 1; i < exhibits.length; i++) {
      if (cancelled) break;
      await yieldFrame();
      if (cancelled) break;
      const ex = exhibits[i];
      if (!ex.ready) {
        installBakedExhibit(ex, bakeExhibitBufferGeometry(ex.spec, seed));
        if (onExhibitReadyCb) onExhibitReadyCb(ex, i, exhibits.length);
      }
    }
  })();

  function setSoloStage(solo, activeIndex) {
    for (let i = 0; i < exhibits.length; i++) {
      exhibits[i].group.visible = !solo || i === activeIndex;
    }
  }

  function dispose() {
    cancelled = true;
    exhibits.forEach((ex) => {
      if (ex.mesh && ex.mesh.geometry) ex.mesh.geometry.dispose();
    });
    plinthGeo.dispose();
    rimGeo.dispose();
    floorGeo.dispose();
    domeGeo.dispose();
    rockMat.dispose();
    plinthMat.dispose();
    rimMat.dispose();
    floorMat.dispose();
    domeMat.dispose();
  }

  return {
    seed,
    group,
    exhibits,
    spacing,
    setSoloStage,
    onExhibitReady(cb) { onExhibitReadyCb = cb; },
    whenAllReady: () => allReadyPromise,
    dispose
  };
}
