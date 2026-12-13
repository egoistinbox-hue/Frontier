import * as THREE from '../../../Tools/StudioKitViewer/vendor/three/three.module.js';
import {
  compileRock2Stack,
  bakeRock2StackQefMesh
} from '../../TerrainWorldEditor/Engine/RockCliff/RockFormationStackEngine.js';
import { UNDERWATER_GEOLOGY_VARIANTS, attachWideVariants } from './catalog/catalogHelpers.js';
import { FORMATIONS_01_08 } from './catalog/formations01_08.js';
import { FORMATIONS_09_16 } from './catalog/formations09_16.js';
import { FORMATIONS_17_25 } from './catalog/formations17_25.js';
import { WIDE_VARIANTS_01_08 } from './catalog/wideVariants01_08.js';
import { WIDE_VARIANTS_09_16 } from './catalog/wideVariants09_16.js';
import { WIDE_VARIANTS_17_25 } from './catalog/wideVariants17_25.js';

/**
 * 25 Master Underwater Geological Formations × 10 Distinct Architectural Variations (250 total):
 * - V1–V5 (XS–XL): Compact to Monumental single-massif formations (~5–20 m)
 * - V6–V10 (W1–W5): Wide spread-out macro reef/volcanic complexes (~23–40 m)
 */
export const UNDERWATER_GEOLOGY_EXHIBITS = attachWideVariants(
  [
    ...FORMATIONS_01_08,
    ...FORMATIONS_09_16,
    ...FORMATIONS_17_25
  ],
  {
    ...WIDE_VARIANTS_01_08,
    ...WIDE_VARIANTS_09_16,
    ...WIDE_VARIANTS_17_25
  }
);

export { UNDERWATER_GEOLOGY_VARIANTS };

export function getGeologyVariant(variantOrKey = 'v3') {
  if (variantOrKey && typeof variantOrKey === 'object') return variantOrKey;
  if (typeof variantOrKey === 'number') {
    return UNDERWATER_GEOLOGY_VARIANTS[Math.max(0, Math.min(UNDERWATER_GEOLOGY_VARIANTS.length - 1, variantOrKey))] || UNDERWATER_GEOLOGY_VARIANTS[2];
  }
  const key = String(variantOrKey || 'v3').toLowerCase();
  return UNDERWATER_GEOLOGY_VARIANTS.find((v) => v.key === key || v.sizeTag.toLowerCase() === key) || UNDERWATER_GEOLOGY_VARIANTS[2];
}

export function getGeologyAssetFilename(spec, variantOrKey = 'v3') {
  const v = getGeologyVariant(variantOrKey);
  return v.key === 'v3' ? `${spec.id}.bin` : `${spec.id}-${v.key}.bin`;
}

export async function loadPrebakedGeologyGeometry(spec, variantOrSignal = 'v3', maybeSignal = undefined) {
  let variant = UNDERWATER_GEOLOGY_VARIANTS[2];
  let signal = maybeSignal;
  if (variantOrSignal && typeof variantOrSignal === 'object' && 'aborted' in variantOrSignal) {
    signal = variantOrSignal;
  } else if (variantOrSignal !== undefined) {
    variant = getGeologyVariant(variantOrSignal);
  }

  const filename = getGeologyAssetFilename(spec, variant);
  const url = `./assets/geology/${filename}?v=27`;
  const resp = await fetch(url, { signal });
  if (!resp.ok) throw new Error(`HTTP ${resp.status} loading ${url}`);
  const ab = await resp.arrayBuffer();
  const header = new Float32Array(ab, 0, 10);
  const vertCount = Math.round(header[0]);
  const idxCount = Math.round(header[1]);
  const triangles = Math.round(header[8]);

  let offset = 40;
  const pos = new Float32Array(ab, offset, vertCount * 3); offset += pos.byteLength;
  const nrm = new Float32Array(ab, offset, vertCount * 3); offset += nrm.byteLength;
  const col = new Float32Array(ab, offset, vertCount * 3); offset += col.byteLength;
  const ao = new Float32Array(ab, offset, vertCount); offset += ao.byteLength;
  const idx = new Uint32Array(ab, offset, idxCount);

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(nrm, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  geo.setAttribute('aAO', new THREE.BufferAttribute(ao, 1));
  geo.setIndex(new THREE.BufferAttribute(idx, 1));
  geo.boundingBox = new THREE.Box3(
    new THREE.Vector3(header[2], header[3], header[4]),
    new THREE.Vector3(header[5], header[6], header[7])
  );
  geo.computeBoundingSphere();

  return {
    geometry: geo,
    triangles,
    bakeMs: 0,
    resolution: Math.round(header[9]),
    variant
  };
}

export function bakeGeologyExhibitGeometry(spec, seed = 4107, variantOrKey = null) {
  const variant = variantOrKey ? getGeologyVariant(variantOrKey) : UNDERWATER_GEOLOGY_VARIANTS[2];
  const effectiveSeed = seed + (variant.seedOffset || 0);
  const effectiveRes = Math.max(
    variant.minRes || 58,
    Math.round((spec.resolution || 76) * (variant.resScale ?? 1.0))
  );

  const doc = spec.buildDoc(effectiveSeed, variant);
  const compiled = compileRock2Stack(doc);
  const { mesh, sdfStats } = bakeRock2StackQefMesh(compiled, {
    resolution: effectiveRes,
    taubinPasses: spec.taubinPasses ?? 0
  });

  const posArr = mesh.positions;
  const nrmArr = mesh.normals;
  const vertCount = posArr.length / 3;

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(posArr, 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(nrmArr, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(mesh.albedos, 3));

  const aoAttr = new Float32Array(vertCount);
  if (mesh.colors && mesh.colors.length >= vertCount * 4) {
    for (let i = 0; i < vertCount; i++) aoAttr[i] = mesh.colors[i * 4];
  } else {
    aoAttr.fill(0.9);
  }
  geo.setAttribute('aAO', new THREE.BufferAttribute(aoAttr, 1));
  geo.setIndex(new THREE.BufferAttribute(mesh.indices, 1));
  geo.computeBoundingBox();

  const bb = geo.boundingBox;
  if (bb) {
    const sizeX = Math.max(0.1, bb.max.x - bb.min.x);
    const sizeY = Math.max(0.1, bb.max.y - bb.min.y);
    const sizeZ = Math.max(0.1, bb.max.z - bb.min.z);
    const maxSpan = Math.max(sizeX, sizeY, sizeZ);
    const spanScale = variant.spanScale ?? 1.0;
    const scale = ((spec.targetSpan || 11.2) * spanScale) / maxSpan;
    const cx = 0.5 * (bb.min.x + bb.max.x);
    const cz = 0.5 * (bb.min.z + bb.max.z);
    geo.translate(-cx, -bb.min.y, -cz);
    geo.scale(scale, scale, scale);
    geo.translate(0, -(spec.embedDepth ?? 0.40) * Math.max(0.68, spanScale), 0);
    geo.computeBoundingBox();
  }
  geo.computeBoundingSphere();

  return {
    geometry: geo,
    triangles: sdfStats.triangles,
    bakeMs: sdfStats.bakeMs,
    resolution: effectiveRes,
    variant
  };
}
