/**
 * Cryptogam & Microbe Species Parameters, Profiles & Curated Pigment Palettes.
 *
 * A "cryptogam" is anything that reproduces by spores, and this studio extends
 * the macrofungi catalog down the evolutionary ladder into the non-vascular
 * and non-eukaryotic kingdoms:
 *
 *   A. LICHENS — SYMBIOSES OF FUNGUS + ALGA/CYANOBACTERIUM (9 Species):
 *      - `cladonia_rangiferina` : Cladonia rangiferina · reindeer lichen, welded dichotomous sponge-tipped cups
 *      - `usnea_barbata`        : Usnea barbata · pendulous beard lichen with a central cord & sorediate fibrils
 *      - `xanthoria_parietina`  : Xanthoria parietina · sunburst orange rosette with cup apothecia
 *      - `cetraria_islandica`   : Cetraria islandica · Iceland moss, upright channeled strap blades & marginal cilia
 *      - `physcia_stellaris`    : Physcia stellaris · narrow-rayed star rosette with pruinose soredia
 *      - `parmelia_sulcata`     : Parmelia sulcata · hammered shield lichen with reticulate crack network
 *      - `lobaria_pulmonaria`   : Lobaria pulmonaria · inflated lungwort with alveolar reticulate ridges
 *      - `peltigera_canina`     : Peltigera canina · felted pelt lobes, dark under-veins & saddle apothecia
 *      - `graphis_scripta`      : Graphis scripta · pale crust lichen scored with black script lirellae
 *
 *   B. BACTERIA & CYANOBACTERIA — PROKARYOTIC COLONIES (5 Species):
 *      - `nostoc_commune`       : Nostoc commune · writhing olive star-jelly gelatinous colonies
 *      - `oscillatoria_princeps`: Oscillatoria princeps · swaying cyanobacterial filament turfs
 *      - `thermus_aquaticus`    : Thermus aquaticus · banded hot-spring sinter terraces & orange mats
 *      - `halobacterium_salinarum`: Halobacterium salinarum · cubic halite crystals in a rose brine bloom
 *      - `bacillus_subtilis`    : Bacillus subtilis · wrinkled dendritic spreading pellicle colony
 *
 *   C. PRIMITIVE EUKARYOTES, DIATOMS & VIRIONS (4 Species):
 *      - `trentepohlia_aurea`   : Trentepohlia aurea · golden-orange felted algal crust
 *      - `chaetoceros_diatom`   : Chaetoceros · glassy silica frustule chain with long setae spines
 *      - `t4_bacteriophage`     : Enterobacteria phage T4 · icosahedral capsid, contractile sheath & tail fibres
 *      - `slime_mold_physarum`  : Physarum polycephalum · plasmodial vein network & stalked sporangia
 *
 * Every species drives the same 5-zone pigment set used by the macrofungi studio
 * (thallus / underside / reproductive / holdfast & substrate / ornament), plus isometric
 * SO(3) wind kinematics: crustose lichens & crystals stay rigid while fruticose straps,
 * beard strands, filament turfs & slime-mould sporangia sway in the breeze.
 */

export type CryptogamSpecies =
  | 'cladonia_rangiferina'
  | 'usnea_barbata'
  | 'xanthoria_parietina'
  | 'cetraria_islandica'
  | 'physcia_stellaris'
  | 'parmelia_sulcata'
  | 'lobaria_pulmonaria'
  | 'peltigera_canina'
  | 'graphis_scripta'
  | 'nostoc_commune'
  | 'oscillatoria_princeps'
  | 'thermus_aquaticus'
  | 'halobacterium_salinarum'
  | 'bacillus_subtilis'
  | 'trentepohlia_aurea'
  | 'chaetoceros_diatom'
  | 't4_bacteriophage'
  | 'slime_mold_physarum';

export const CRYPTOGAM_SPECIES_NAMES: Record<CryptogamSpecies, string> = {
  cladonia_rangiferina: 'Reindeer Lichen (Cladonia rangiferina)',
  usnea_barbata: 'Beard Lichen (Usnea barbata)',
  xanthoria_parietina: 'Sunburst Orange Lichen (Xanthoria parietina)',
  cetraria_islandica: 'Iceland Moss Lichen (Cetraria islandica)',
  physcia_stellaris: 'Star Rosette Lichen (Physcia stellaris)',
  parmelia_sulcata: 'Hammered Shield Lichen (Parmelia sulcata)',
  lobaria_pulmonaria: 'Lungwort Lichen (Lobaria pulmonaria)',
  peltigera_canina: 'Felt Pelt Lichen (Peltigera canina)',
  graphis_scripta: 'Script Lichen (Graphis scripta)',
  nostoc_commune: 'Star Jelly Cyanobacterium (Nostoc commune)',
  oscillatoria_princeps: 'Oscillatoria Cyanobacterial Turf',
  thermus_aquaticus: 'Hot-Spring Sinter Terrace (Thermus aquaticus)',
  halobacterium_salinarum: 'Rose Brine Salt Bloom (Halobacterium salinarum)',
  bacillus_subtilis: 'Wrinkled Pellicle Colony (Bacillus subtilis)',
  trentepohlia_aurea: 'Golden Felt Algal Crust (Trentepohlia aurea)',
  chaetoceros_diatom: 'Silica Diatom Setae Chain (Chaetoceros)',
  t4_bacteriophage: 'T4 Bacteriophage Virion',
  slime_mold_physarum: 'Plasmodial Slime Mould (Physarum polycephalum)',
};

export type CryptogamColorPalette =
  | 'reindeer_lichen_ash'
  | 'beard_lichen_sage'
  | 'xanthoria_sunburst'
  | 'islandica_frost'
  | 'physcia_star_grey'
  | 'parmelia_shield'
  | 'lobaria_lungwort'
  | 'peltigera_apricot'
  | 'graphis_script_ink'
  | 'nostoc_olive_jelly'
  | 'oscillatoria_teal'
  | 'thermus_hotspring'
  | 'halobacterium_rose_brine'
  | 'bacillus_cream_pellicle'
  | 'trentepohlia_gold_dust'
  | 'diatom_glass_amber'
  | 'phage_viridian'
  | 'physarum_saffron'
  | 'custom';

export const CRYPTOGAM_PALETTE_NAMES: Record<CryptogamColorPalette, string> = {
  reindeer_lichen_ash: 'Reindeer Lichen Ash & Bone',
  beard_lichen_sage: 'Beard Lichen Sage & Lichen Grey',
  xanthoria_sunburst: 'Xanthoria Sunburst Marigold',
  islandica_frost: 'Iceland Moss Frost Olive & Chestnut',
  physcia_star_grey: 'Physcia Star Slate & Chalk',
  parmelia_shield: 'Parmelia Shield Celadon & Graphite',
  lobaria_lungwort: 'Lungwort Wet Emerald & Rust Ribs',
  peltigera_apricot: 'Pelt Lichen Apricot & Umber Veins',
  graphis_script_ink: 'Script Lichen Ivory Crust & Ink',
  nostoc_olive_jelly: 'Nostoc Olive Gelatin & Amber',
  oscillatoria_teal: 'Oscillatoria Petrol Teal Filaments',
  thermus_hotspring: 'Thermus Sinter White & Rust Mats',
  halobacterium_rose_brine: 'Halobacterium Rose Brine & Halite',
  bacillus_cream_pellicle: 'Bacillus Cream Pellicle & Iridescence',
  trentepohlia_gold_dust: 'Trentepohlia Gold-Dust Felt',
  diatom_glass_amber: 'Diatom Silica Glass & Amber Seta',
  phage_viridian: 'T4 Phage Viridian Capsid & Steel Tail',
  physarum_saffron: 'Physarum Saffron Veins & Spore Umber',
  custom: 'Custom 5-Zone Cryptogam Pigments',
};

export interface CryptogamPaletteSwatch {
  /** Thallus / colony / capsid body. */
  huePrimary: string;
  /** Underside, medulla, cytoplasm or pore interior. */
  hueSecondary: string;
  /** Apothecia, soredia, spores, bioluminescence or crystal facets. */
  hueAccent: string;
  /** Holdfast, substrate crust, crystal base or stalk. */
  hueHoldfast: string;
  /** Ridges, cilia, setae, tail fibres and cortical ornament. */
  huePolyp: string;
}

export const CRYPTOGAM_PALETTES: Record<Exclude<CryptogamColorPalette, 'custom'>, CryptogamPaletteSwatch> = {
  reindeer_lichen_ash: {
    huePrimary: '#c4c2b0',
    hueSecondary: '#9a9c8c',
    hueAccent: '#e3e1d2',
    hueHoldfast: '#8e8a76',
    huePolyp: '#a9a795',
  },
  beard_lichen_sage: {
    huePrimary: '#9fa98c',
    hueSecondary: '#6f7a60',
    hueAccent: '#cfd6b8',
    hueHoldfast: '#6b6350',
    huePolyp: '#b9c19f',
  },
  xanthoria_sunburst: {
    huePrimary: '#e79219',
    hueSecondary: '#c96d0c',
    hueAccent: '#ffc247',
    hueHoldfast: '#7d6a4b',
    huePolyp: '#f3b03a',
  },
  islandica_frost: {
    huePrimary: '#7c7a45',
    hueSecondary: '#565633',
    hueAccent: '#9aa065',
    hueHoldfast: '#5f4a2c',
    huePolyp: '#6b3f1d',
  },
  physcia_star_grey: {
    huePrimary: '#c9cfd2',
    hueSecondary: '#9aa4aa',
    hueAccent: '#eef2f4',
    hueHoldfast: '#5f6468',
    huePolyp: '#3b3f42',
  },
  parmelia_shield: {
    huePrimary: '#b4c2ab',
    hueSecondary: '#7d8f74',
    hueAccent: '#dfe8d6',
    hueHoldfast: '#54574f',
    huePolyp: '#4a4d47',
  },
  lobaria_lungwort: {
    huePrimary: '#7d9d52',
    hueSecondary: '#4e6c33',
    hueAccent: '#a8c47a',
    hueHoldfast: '#6a5230',
    huePolyp: '#8a5a2b',
  },
  peltigera_apricot: {
    huePrimary: '#8e7a5c',
    hueSecondary: '#5f523d',
    hueAccent: '#d9a86a',
    hueHoldfast: '#c8a67a',
    huePolyp: '#4a3b28',
  },
  graphis_script_ink: {
    huePrimary: '#d9d4c4',
    hueSecondary: '#b8b3a2',
    hueAccent: '#1d1a17',
    hueHoldfast: '#8a7f6a',
    huePolyp: '#2b2723',
  },
  nostoc_olive_jelly: {
    huePrimary: '#7c8c44',
    hueSecondary: '#3c4720',
    hueAccent: '#b78a3c',
    hueHoldfast: '#7d6a44',
    huePolyp: '#8fae4a',
  },
  oscillatoria_teal: {
    huePrimary: '#2f9186',
    hueSecondary: '#1a5c58',
    hueAccent: '#7fe8d6',
    hueHoldfast: '#4a5a4c',
    huePolyp: '#45c4b4',
  },
  thermus_hotspring: {
    huePrimary: '#e8e2d4',
    hueSecondary: '#c8b9a1',
    hueAccent: '#d2612a',
    hueHoldfast: '#9a8f7c',
    huePolyp: '#b8905a',
  },
  halobacterium_rose_brine: {
    huePrimary: '#f2e6e0',
    hueSecondary: '#dcc6bd',
    hueAccent: '#c94f74',
    hueHoldfast: '#b9a89c',
    huePolyp: '#8a3f5c',
  },
  bacillus_cream_pellicle: {
    huePrimary: '#f0e6c8',
    hueSecondary: '#d8c9a0',
    hueAccent: '#8fd8c0',
    hueHoldfast: '#a89878',
    huePolyp: '#c4b189',
  },
  trentepohlia_gold_dust: {
    huePrimary: '#e8991c',
    hueSecondary: '#a8620f',
    hueAccent: '#ffc85c',
    hueHoldfast: '#7d6039',
    huePolyp: '#f0ad38',
  },
  diatom_glass_amber: {
    huePrimary: '#a9cbdb',
    hueSecondary: '#6f97a8',
    hueAccent: '#d9a04a',
    hueHoldfast: '#6a8a96',
    huePolyp: '#f0dca4',
  },
  phage_viridian: {
    huePrimary: '#4fae94',
    hueSecondary: '#2f7364',
    hueAccent: '#a6f2d4',
    hueHoldfast: '#7a8a90',
    huePolyp: '#a8b8bd',
  },
  physarum_saffron: {
    huePrimary: '#f2cf45',
    hueSecondary: '#b89418',
    hueAccent: '#5c4a22',
    hueHoldfast: '#8a7440',
    huePolyp: '#f6dc72',
  },
};

export interface CryptogamParams {
  species: CryptogamSpecies;
  /** Poly budget / density tier: 1 = Light, 2 = Standard, 3 = High-Poly, 4 = Cinema Macro. */
  detailTier: number;

  // Colony Architecture
  /** Overall thallus / colony stature in metres. */
  colonyHeight: number;
  /** Number of thalli, stands, fruiting bodies or placental lobes. */
  colonyCount: number;
  /** Thallus / rosette spread multiplier. */
  canopySpread: number;
  /** Organ length: lobe, spine, seta, filament or tail-fibre reach. */
  organLength: number;
  /** Lobe / blade / filament gauge factor. */
  organWidth: number;
  /** Lobe, filament, crystal or pore density multiplier. */
  organDensity: number;
  /** Margin undulation, reticulate crinkle and ruffle factor. */
  ruffleWave: number;
  /** Soredia, isidia, gemmae, crystals, spore or ornament abundance. */
  vesicleAbundance: number;
  /** Branch / fork order for fruticose lichens and colony dendrites. */
  branchOrder: number;

  // Terrestrial Wind Biomechanics (isometric SO(3) Rodrigues kernel)
  /** Prevailing breeze lean of the colony in degrees. */
  windLeanDeg: number;
  /** Breeze sway compliance — rigid crusts vs. dancing beard strands. */
  windSway: number;
  /** Subsurface/gelatinous translucency [0.05..0.95]. */
  translucency: number;

  // 5-Zone Cryptogam Pigments
  colorPalette: CryptogamColorPalette;
  /** Thallus / colony body. */
  huePrimary: string;
  /** Underside / medulla / cytoplasm. */
  hueSecondary: string;
  /** Apothecia / soredia / spores / facets. */
  hueAccent: string;
  /** Holdfast / substrate crust / stalk. */
  hueHoldfast: string;
  /** Ridges / cilia / setae / tail fibres. */
  huePolyp: string;
}

export const DEFAULT_CRYPTOGAM_PARAMS: CryptogamParams = {
  species: 'cladonia_rangiferina',
  detailTier: 3,

  colonyHeight: 0.12,
  colonyCount: 5,
  canopySpread: 1.0,
  organLength: 0.02,
  organWidth: 0.3,
  organDensity: 1.1,
  ruffleWave: 0.55,
  vesicleAbundance: 1.0,
  branchOrder: 3,

  windLeanDeg: 6,
  windSway: 0.9,
  translucency: 0.5,

  colorPalette: 'reindeer_lichen_ash',
  huePrimary: '#c4c2b0',
  hueSecondary: '#9a9c8c',
  hueAccent: '#e3e1d2',
  hueHoldfast: '#8e8a76',
  huePolyp: '#a9a795',
};

export const CRYPTOGAM_SPECIES_PROFILES: Record<CryptogamSpecies, Partial<CryptogamParams>> = {
  cladonia_rangiferina: {
    colorPalette: 'reindeer_lichen_ash',
    colonyHeight: 0.13,
    colonyCount: 9,
    canopySpread: 1.15,
    organLength: 0.02,
    organWidth: 0.3,
    organDensity: 1.2,
    ruffleWave: 0.45,
    vesicleAbundance: 0.8,
    branchOrder: 3,
    windLeanDeg: 5,
    windSway: 0.85,
    translucency: 0.45,
    ...CRYPTOGAM_PALETTES.reindeer_lichen_ash,
  },
  usnea_barbata: {
    colorPalette: 'beard_lichen_sage',
    colonyHeight: 0.3,
    colonyCount: 5,
    canopySpread: 0.85,
    organLength: 0.018,
    organWidth: 0.2,
    organDensity: 1.35,
    ruffleWave: 0.6,
    vesicleAbundance: 1.15,
    branchOrder: 2,
    windLeanDeg: 9,
    windSway: 1.35,
    translucency: 0.55,
    ...CRYPTOGAM_PALETTES.beard_lichen_sage,
  },
  xanthoria_parietina: {
    colorPalette: 'xanthoria_sunburst',
    colonyHeight: 0.035,
    colonyCount: 3,
    canopySpread: 1.25,
    organLength: 0.026,
    organWidth: 0.4,
    organDensity: 1.1,
    ruffleWave: 0.35,
    vesicleAbundance: 1.0,
    branchOrder: 1,
    windLeanDeg: 2,
    windSway: 0.3,
    translucency: 0.4,
    ...CRYPTOGAM_PALETTES.xanthoria_sunburst,
  },
  cetraria_islandica: {
    colorPalette: 'islandica_frost',
    colonyHeight: 0.1,
    colonyCount: 6,
    canopySpread: 0.9,
    organLength: 0.014,
    organWidth: 0.28,
    organDensity: 1.15,
    ruffleWave: 0.7,
    vesicleAbundance: 1.0,
    branchOrder: 2,
    windLeanDeg: 4,
    windSway: 0.6,
    translucency: 0.42,
    ...CRYPTOGAM_PALETTES.islandica_frost,
  },
  physcia_stellaris: {
    colorPalette: 'physcia_star_grey',
    colonyHeight: 0.026,
    colonyCount: 4,
    canopySpread: 1.1,
    organLength: 0.016,
    organWidth: 0.26,
    organDensity: 1.3,
    ruffleWave: 0.3,
    vesicleAbundance: 1.3,
    branchOrder: 1,
    windLeanDeg: 2,
    windSway: 0.26,
    translucency: 0.38,
    ...CRYPTOGAM_PALETTES.physcia_star_grey,
  },
  parmelia_sulcata: {
    colorPalette: 'parmelia_shield',
    colonyHeight: 0.03,
    colonyCount: 3,
    canopySpread: 1.2,
    organLength: 0.022,
    organWidth: 0.5,
    organDensity: 1.15,
    ruffleWave: 0.55,
    vesicleAbundance: 1.25,
    branchOrder: 1,
    windLeanDeg: 2,
    windSway: 0.22,
    translucency: 0.34,
    ...CRYPTOGAM_PALETTES.parmelia_shield,
  },
  lobaria_pulmonaria: {
    colorPalette: 'lobaria_lungwort',
    colonyHeight: 0.055,
    colonyCount: 3,
    canopySpread: 1.3,
    organLength: 0.03,
    organWidth: 0.55,
    organDensity: 1.1,
    ruffleWave: 0.85,
    vesicleAbundance: 0.95,
    branchOrder: 1,
    windLeanDeg: 3,
    windSway: 0.42,
    translucency: 0.5,
    ...CRYPTOGAM_PALETTES.lobaria_lungwort,
  },
  peltigera_canina: {
    colorPalette: 'peltigera_apricot',
    colonyHeight: 0.045,
    colonyCount: 3,
    canopySpread: 1.25,
    organLength: 0.026,
    organWidth: 0.52,
    organDensity: 1.1,
    ruffleWave: 0.5,
    vesicleAbundance: 1.05,
    branchOrder: 1,
    windLeanDeg: 3,
    windSway: 0.4,
    translucency: 0.42,
    ...CRYPTOGAM_PALETTES.peltigera_apricot,
  },
  graphis_scripta: {
    colorPalette: 'graphis_script_ink',
    colonyHeight: 0.02,
    colonyCount: 4,
    canopySpread: 1.1,
    organLength: 0.03,
    organWidth: 0.22,
    organDensity: 1.5,
    ruffleWave: 0.2,
    vesicleAbundance: 1.2,
    branchOrder: 1,
    windLeanDeg: 1,
    windSway: 0.1,
    translucency: 0.26,
    ...CRYPTOGAM_PALETTES.graphis_script_ink,
  },
  nostoc_commune: {
    colorPalette: 'nostoc_olive_jelly',
    colonyHeight: 0.045,
    colonyCount: 7,
    canopySpread: 1.15,
    organLength: 0.02,
    organWidth: 0.42,
    organDensity: 1.2,
    ruffleWave: 0.9,
    vesicleAbundance: 1.1,
    branchOrder: 1,
    windLeanDeg: 2,
    windSway: 0.34,
    translucency: 0.85,
    ...CRYPTOGAM_PALETTES.nostoc_olive_jelly,
  },
  oscillatoria_princeps: {
    colorPalette: 'oscillatoria_teal',
    colonyHeight: 0.06,
    colonyCount: 14,
    canopySpread: 1.1,
    organLength: 0.05,
    organWidth: 0.18,
    organDensity: 1.6,
    ruffleWave: 0.75,
    vesicleAbundance: 0.8,
    branchOrder: 1,
    windLeanDeg: 7,
    windSway: 1.5,
    translucency: 0.7,
    ...CRYPTOGAM_PALETTES.oscillatoria_teal,
  },
  thermus_aquaticus: {
    colorPalette: 'thermus_hotspring',
    colonyHeight: 0.14,
    colonyCount: 3,
    canopySpread: 1.2,
    organLength: 0.03,
    organWidth: 0.6,
    organDensity: 1.15,
    ruffleWave: 0.65,
    vesicleAbundance: 1.0,
    branchOrder: 1,
    windLeanDeg: 1,
    windSway: 0.16,
    translucency: 0.28,
    ...CRYPTOGAM_PALETTES.thermus_hotspring,
  },
  halobacterium_salinarum: {
    colorPalette: 'halobacterium_rose_brine',
    colonyHeight: 0.06,
    colonyCount: 6,
    canopySpread: 1.3,
    organLength: 0.03,
    organWidth: 0.4,
    organDensity: 1.35,
    ruffleWave: 0.4,
    vesicleAbundance: 1.5,
    branchOrder: 1,
    windLeanDeg: 1,
    windSway: 0.12,
    translucency: 0.6,
    ...CRYPTOGAM_PALETTES.halobacterium_rose_brine,
  },
  bacillus_subtilis: {
    colorPalette: 'bacillus_cream_pellicle',
    colonyHeight: 0.04,
    colonyCount: 3,
    canopySpread: 1.35,
    organLength: 0.022,
    organWidth: 0.44,
    organDensity: 1.4,
    ruffleWave: 1.0,
    vesicleAbundance: 1.0,
    branchOrder: 2,
    windLeanDeg: 1,
    windSway: 0.14,
    translucency: 0.72,
    ...CRYPTOGAM_PALETTES.bacillus_cream_pellicle,
  },
  trentepohlia_aurea: {
    colorPalette: 'trentepohlia_gold_dust',
    colonyHeight: 0.05,
    colonyCount: 8,
    canopySpread: 1.2,
    organLength: 0.03,
    organWidth: 0.16,
    organDensity: 1.55,
    ruffleWave: 0.5,
    vesicleAbundance: 1.2,
    branchOrder: 1,
    windLeanDeg: 4,
    windSway: 0.8,
    translucency: 0.55,
    ...CRYPTOGAM_PALETTES.trentepohlia_gold_dust,
  },
  chaetoceros_diatom: {
    colorPalette: 'diatom_glass_amber',
    colonyHeight: 0.045,
    colonyCount: 6,
    canopySpread: 1.0,
    organLength: 0.05,
    organWidth: 0.34,
    organDensity: 1.2,
    ruffleWave: 0.3,
    vesicleAbundance: 1.1,
    branchOrder: 1,
    windLeanDeg: 3,
    windSway: 0.5,
    translucency: 0.88,
    ...CRYPTOGAM_PALETTES.diatom_glass_amber,
  },
  t4_bacteriophage: {
    colorPalette: 'phage_viridian',
    colonyHeight: 0.07,
    colonyCount: 3,
    canopySpread: 1.0,
    organLength: 0.035,
    organWidth: 0.36,
    organDensity: 1.2,
    ruffleWave: 0.2,
    vesicleAbundance: 1.0,
    branchOrder: 1,
    windLeanDeg: 4,
    windSway: 0.55,
    translucency: 0.45,
    ...CRYPTOGAM_PALETTES.phage_viridian,
  },
  slime_mold_physarum: {
    colorPalette: 'physarum_saffron',
    colonyHeight: 0.06,
    colonyCount: 9,
    canopySpread: 1.3,
    organLength: 0.022,
    organWidth: 0.24,
    organDensity: 1.4,
    ruffleWave: 0.7,
    vesicleAbundance: 1.15,
    branchOrder: 2,
    windLeanDeg: 3,
    windSway: 0.65,
    translucency: 0.66,
    ...CRYPTOGAM_PALETTES.physarum_saffron,
  },
};

export function applyCryptogamPalette(target: CryptogamParams, palette: CryptogamColorPalette): void {
  target.colorPalette = palette;
  if (palette === 'custom') return;
  const sw = CRYPTOGAM_PALETTES[palette];
  target.huePrimary = sw.huePrimary;
  target.hueSecondary = sw.hueSecondary;
  target.hueAccent = sw.hueAccent;
  target.hueHoldfast = sw.hueHoldfast;
  target.huePolyp = sw.huePolyp;
}

export function applyCryptogamSpeciesDefaults(target: CryptogamParams, species: CryptogamSpecies): void {
  const prof = CRYPTOGAM_SPECIES_PROFILES[species];
  const keepTier = target.detailTier;
  Object.assign(target, prof, { species, detailTier: keepTier });
}
