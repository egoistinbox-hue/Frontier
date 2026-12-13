import {
  createDefaultRock2Document,
  createRock2Layer,
  createRock2Generator
} from '../../../TerrainWorldEditor/Engine/RockCliff/RockFormationStackEngine.js';

export { createDefaultRock2Document, createRock2Layer, createRock2Generator };

export const UNDERWATER_GEOLOGY_VARIANTS = [
  {
    key: 'v1',
    index: 0,
    code: 'V1',
    sizeTag: 'XS',
    label: 'XS · Compact',
    seedOffset: 733,
    spanScale: 0.46,
    resScale: 0.78,
    minRes: 58
  },
  {
    key: 'v2',
    index: 1,
    code: 'V2',
    sizeTag: 'S',
    label: 'S · Asymmetric',
    seedOffset: 1597,
    spanScale: 0.70,
    resScale: 0.85,
    minRes: 64
  },
  {
    key: 'v3',
    index: 2,
    code: 'V3',
    sizeTag: 'M',
    label: 'M · Canonical',
    seedOffset: 0,
    spanScale: 1.00,
    resScale: 1.00,
    minRes: 76
  },
  {
    key: 'v4',
    index: 3,
    code: 'V4',
    sizeTag: 'L',
    label: 'L · Broad Massif',
    seedOffset: 2819,
    spanScale: 1.32,
    resScale: 0.96,
    minRes: 72
  },
  {
    key: 'v5',
    index: 4,
    code: 'V5',
    sizeTag: 'XL',
    label: 'XL · Monumental',
    seedOffset: 4211,
    spanScale: 1.64,
    resScale: 1.00,
    minRes: 76
  }
];

export function resolveVariantIndex(variantOrKey) {
  if (!variantOrKey) return 2;
  if (typeof variantOrKey === 'number') {
    return Math.max(0, Math.min(4, variantOrKey));
  }
  if (typeof variantOrKey === 'object' && typeof variantOrKey.index === 'number') {
    return Math.max(0, Math.min(4, variantOrKey.index));
  }
  const k = String(variantOrKey).toLowerCase();
  const found = UNDERWATER_GEOLOGY_VARIANTS.find((v) => v.key === k || v.sizeTag.toLowerCase() === k);
  return found ? found.index : 2;
}

export function buildVariantDoc(seed, variant, builders) {
  const idx = resolveVariantIndex(variant);
  const fn = builders[idx] || builders[2];
  return fn(seed);
}
