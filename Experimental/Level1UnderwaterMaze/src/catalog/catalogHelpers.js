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
    setGroup: 'core',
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
    setGroup: 'core',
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
    setGroup: 'core',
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
    setGroup: 'core',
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
    setGroup: 'core',
    label: 'XL · Monumental',
    seedOffset: 4211,
    spanScale: 1.64,
    resScale: 1.00,
    minRes: 76
  },
  // Wide Spread / Macro Reef Complex Set (V6–V10)
  {
    key: 'v6',
    index: 5,
    code: 'V6',
    sizeTag: 'W1',
    setGroup: 'wide',
    label: 'W1 · Twin Outcrops',
    seedOffset: 5647,
    spanScale: 2.00,
    resScale: 1.12,
    minRes: 84
  },
  {
    key: 'v7',
    index: 6,
    code: 'V7',
    sizeTag: 'W2',
    setGroup: 'wide',
    label: 'W2 · Spread Chain',
    seedOffset: 6991,
    spanScale: 2.30,
    resScale: 1.15,
    minRes: 88
  },
  {
    key: 'v8',
    index: 7,
    code: 'V8',
    sizeTag: 'W3',
    setGroup: 'wide',
    label: 'W3 · Atoll Arc',
    seedOffset: 8179,
    spanScale: 2.60,
    resScale: 1.18,
    minRes: 90
  },
  {
    key: 'v9',
    index: 8,
    code: 'V9',
    sizeTag: 'W4',
    setGroup: 'wide',
    label: 'W4 · Reef Field',
    seedOffset: 9431,
    spanScale: 2.95,
    resScale: 1.22,
    minRes: 94
  },
  {
    key: 'v10',
    index: 9,
    code: 'V10',
    sizeTag: 'W5',
    setGroup: 'wide',
    label: 'W5 · Mega Complex',
    seedOffset: 10883,
    spanScale: 3.30,
    resScale: 1.26,
    minRes: 98
  }
];

export function resolveVariantIndex(variantOrKey) {
  if (!variantOrKey) return 2;
  if (typeof variantOrKey === 'number') {
    return Math.max(0, Math.min(UNDERWATER_GEOLOGY_VARIANTS.length - 1, variantOrKey));
  }
  if (typeof variantOrKey === 'object' && typeof variantOrKey.index === 'number') {
    return Math.max(0, Math.min(UNDERWATER_GEOLOGY_VARIANTS.length - 1, variantOrKey.index));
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

export function attachWideVariants(exhibits, wideMap) {
  return exhibits.map((spec) => {
    const wideBuilders = wideMap[spec.id];
    if (!wideBuilders || !wideBuilders.length) return spec;
    const baseBuild = spec.buildDoc;
    return {
      ...spec,
      buildDoc: (seed, variant) => {
        const idx = resolveVariantIndex(variant);
        if (idx >= 5) {
          const fn = wideBuilders[idx - 5] || wideBuilders[0];
          return fn(seed);
        }
        return baseBuild(seed, variant);
      }
    };
  });
}
