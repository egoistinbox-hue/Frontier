/**
 * Fungi, Lichen, Cyanobacteria & Bacterial Colony Parameters, Profiles & Palettes.
 *
 * A complete non-vascular / spore-bearing & prokaryote library, organized as:
 *
 *   A. MACROFUNGI — FRUITING BODIES (14 Species):
 *      - `fly_agaric_amanita`      : Amanita muscaria · bulbous volva, skirted annulus, scarlet warted pileus & free white gills
 *      - `death_cap_amanita`       : Amanita phalloides · olive-bronze satin pileus, sac volva, membranous ring & crowded gills
 *      - `golden_chanterelle`      : Cantharellus cibarius · apricot funnel pileus with decurrent forking false-gill ridges
 *      - `morel_esculenta`         : Morchella esculenta · pitted honeycomb ascocarp lattice on a fluted hollow stipe
 *      - `turkey_tail_bracket`     : Trametes versicolor · imbricated velvety shelf rosettes with concentric multi-hue zones
 *      - `lions_mane_hericium`     : Hericium erinaceus · cascading ivory icicle spines from a branched core
 *      - `shaggy_ink_cap`          : Coprinus comatus · shaggy cream shingled cylinder with deliquescing black gill margin
 *      - `giant_puffball`          : Calvatia gigantea · tessellated leathery gasterocarp with apical pore rupture
 *      - `cordyceps_militaris`     : Cordyceps militaris · tangerine club stromata studded with perithecia
 *      - `jack_olantern_biolum`    : Omphalotus olearius · clustered bioluminescent orange caps & glowing lamellae
 *      - `stinkhorn_phallus`       : Phallus impudicus · pitted olive gleba head, reticulate white stipe & volva
 *      - `birds_nest_nidularia`    : Nidularia deformis · peridioles ("eggs") resting in flared splash cups
 *      - `scarlet_elf_cup`         : Sarcoscypha coccinea · brilliant scarlet apothecial cups with cream excipulum
 *      - `coral_fungus_clavaria`   : Ramaria stricta · apricot coral-fungus bough tangle with dichotomous tips
 *
 *   B. LICHEN — SYMBIOTIC MYCOBIONT × PHOTOBIONT THALLI (4 Species):
 *      - `reindeer_lichen_cladonia`   : Cladonia rangiferina · hollow sponge-branching fruticose mat
 *      - `beard_lichen_usnea`         : Usnea barbata · pendulous radial medulla strands with fibril lace
 *      - `map_lichen_rhizocarpon`     : Rhizocarpon geographicum · crustose mosaic areolae with black prothallus seams
 *      - `sunburst_lichen_xanthoria`  : Xanthoria parietina · foliose marigold rosette lobes with apothecial cups
 *
 *   C. CYANOBACTERIA & BACTERIA — MATS, COLONIES & STROMATOLITES (3 Species):
 *      - `cyanobacteria_stromatolite` : Conophyton-like laminated domes with filament turfs
 *      - `nostoc_jelly_globules`      : Nostoc commune · translucent olive jelly globules & coiled trichomes
 *      - `bacterial_colony_swarm`     : Chromobacterium-like spread colony swarm on agar with iridescent sheen
 *
 * Every profile enforces an identical 5-zone pigment contract so the studio swatch
 * rail, inspector pigment fields and preset library stay uniform with the marine,
 * floral, bryophyte and woody generators.
 */

export type FungiSpecies =
  | 'fly_agaric_amanita'
  | 'death_cap_amanita'
  | 'golden_chanterelle'
  | 'morel_esculenta'
  | 'turkey_tail_bracket'
  | 'lions_mane_hericium'
  | 'shaggy_ink_cap'
  | 'giant_puffball'
  | 'cordyceps_militaris'
  | 'jack_olantern_biolum'
  | 'stinkhorn_phallus'
  | 'birds_nest_nidularia'
  | 'scarlet_elf_cup'
  | 'coral_fungus_clavaria'
  | 'reindeer_lichen_cladonia'
  | 'beard_lichen_usnea'
  | 'map_lichen_rhizocarpon'
  | 'sunburst_lichen_xanthoria'
  | 'cyanobacteria_stromatolite'
  | 'nostoc_jelly_globules'
  | 'bacterial_colony_swarm';

export type FungiFamily = 'Macrofungi' | 'Lichen' | 'Cyanobacteria';

export const FUNGI_SPECIES_FAMILY: Record<FungiSpecies, FungiFamily> = {
  fly_agaric_amanita: 'Macrofungi',
  death_cap_amanita: 'Macrofungi',
  golden_chanterelle: 'Macrofungi',
  morel_esculenta: 'Macrofungi',
  turkey_tail_bracket: 'Macrofungi',
  lions_mane_hericium: 'Macrofungi',
  shaggy_ink_cap: 'Macrofungi',
  giant_puffball: 'Macrofungi',
  cordyceps_militaris: 'Macrofungi',
  jack_olantern_biolum: 'Macrofungi',
  stinkhorn_phallus: 'Macrofungi',
  birds_nest_nidularia: 'Macrofungi',
  scarlet_elf_cup: 'Macrofungi',
  coral_fungus_clavaria: 'Macrofungi',
  reindeer_lichen_cladonia: 'Lichen',
  beard_lichen_usnea: 'Lichen',
  map_lichen_rhizocarpon: 'Lichen',
  sunburst_lichen_xanthoria: 'Lichen',
  cyanobacteria_stromatolite: 'Cyanobacteria',
  nostoc_jelly_globules: 'Cyanobacteria',
  bacterial_colony_swarm: 'Cyanobacteria',
};

export const FUNGI_SPECIES_NAMES: Record<FungiSpecies, string> = {
  fly_agaric_amanita: 'Scarlet Fly Agaric (Amanita muscaria)',
  death_cap_amanita: 'Olive Death Cap (Amanita phalloides)',
  golden_chanterelle: 'Golden Chanterelle (Cantharellus)',
  morel_esculenta: 'Honeycomb Morel (Morchella)',
  turkey_tail_bracket: 'Zonate Turkey Tail Bracket (Trametes)',
  lions_mane_hericium: 'Lion’s Mane Icicle Fungus (Hericium)',
  shaggy_ink_cap: 'Shaggy Mane Ink Cap (Coprinus)',
  giant_puffball: 'Giant Tessellated Puffball (Calvatia)',
  cordyceps_militaris: 'Tangerine Cordyceps Club (Cordyceps)',
  jack_olantern_biolum: 'Bioluminescent Jack-o’-Lantern (Omphalotus)',
  stinkhorn_phallus: 'Reticulate Stinkhorn (Phallus)',
  birds_nest_nidularia: 'Splash-Cup Bird’s Nest Fungus (Nidularia)',
  scarlet_elf_cup: 'Scarlet Elf Cup (Sarcoscypha)',
  coral_fungus_clavaria: 'Apricot Coral Fungus (Ramaria)',
  reindeer_lichen_cladonia: 'Reindeer Sponge Lichen (Cladonia)',
  beard_lichen_usnea: 'Pendulous Beard Lichen (Usnea)',
  map_lichen_rhizocarpon: 'Map Lichen Crust (Rhizocarpon)',
  sunburst_lichen_xanthoria: 'Marigold Sunburst Lichen (Xanthoria)',
  cyanobacteria_stromatolite: 'Laminated Cyanobacteria Stromatolite',
  nostoc_jelly_globules: 'Nostoc Jelly Globule Colony (Nostoc)',
  bacterial_colony_swarm: 'Iridescent Bacterial Colony Swarm',
};

export type FungiColorPalette =
  | 'fly_agaric_scarlet'
  | 'death_cap_olive'
  | 'chanterelle_apricot'
  | 'morel_umber'
  | 'turkey_tail_zonate'
  | 'lions_mane_ivory'
  | 'ink_cap_cream'
  | 'puffball_parchment'
  | 'cordyceps_tangerine'
  | 'jack_olantern_biolum'
  | 'stinkhorn_olive'
  | 'birds_nest_cinnamon'
  | 'elf_cup_scarlet'
  | 'coral_fungus_apricot'
  | 'reindeer_lichen_frost'
  | 'beard_lichen_sage'
  | 'map_lichen_mosaic'
  | 'sunburst_lichen_marigold'
  | 'stromatolite_cyan_layers'
  | 'nostoc_jelly_olive'
  | 'bacterial_agar_cobalt'
  | 'abyssal_spore_biolum'
  | 'albino_ivory_spore'
  | 'custom';

export const FUNGI_PALETTE_NAMES: Record<FungiColorPalette, string> = {
  fly_agaric_scarlet: 'Fly Agaric Scarlet & Ivory Warts',
  death_cap_olive: 'Death Cap Olive-Bronze Satin',
  chanterelle_apricot: 'Chanterelle Apricot & Egg-Yolk',
  morel_umber: 'Morel Umber Honeycomb & Pale Stipe',
  turkey_tail_zonate: 'Turkey Tail Slate & Rust Zones',
  lions_mane_ivory: 'Lion’s Mane Pearl Ivory Cascade',
  ink_cap_cream: 'Shaggy Ink Cap Cream & Jet Ink',
  puffball_parchment: 'Puffball Parchment & Dust Ochre',
  cordyceps_tangerine: 'Cordyceps Tangerine Stroma',
  jack_olantern_biolum: 'Jack-o’-Lantern Solar Orange Biolum',
  stinkhorn_olive: 'Stinkhorn Olive Gleba & Bone Stipe',
  birds_nest_cinnamon: 'Bird’s Nest Cinnamon & Cream Eggs',
  elf_cup_scarlet: 'Elf Cup Crimson & Apricot Excipulum',
  coral_fungus_apricot: 'Coral Fungus Apricot Boughs',
  reindeer_lichen_frost: 'Reindeer Lichen Frost Silver',
  beard_lichen_sage: 'Beard Lichen Pale Sage Lace',
  map_lichen_mosaic: 'Map Lichen Chartreuse Mosaic',
  sunburst_lichen_marigold: 'Xanthoria Marigold Sunburst',
  stromatolite_cyan_layers: 'Stromatolite Teal & Ochre Laminae',
  nostoc_jelly_olive: 'Nostoc Translucent Olive Jelly',
  bacterial_agar_cobalt: 'Agar Cobalt & Cream Colonies',
  abyssal_spore_biolum: 'Abyssal Ultraviolet Spore Glow',
  albino_ivory_spore: 'Bleached Albino Spore Ivory',
  custom: 'Custom 5-Zone Fungal Pigments',
};

export interface FungiPaletteSwatch {
  /** Pileus / cup / shelf / thallus dermal zone. */
  hueCap: string;
  /** Hymenial zone: gills, pores, ridges, gleba lamellae. */
  hueHymenium: string;
  /** Stipe, stalk, medulla or shelf attachment. */
  hueStipe: string;
  /** Warts, spines, perithecia, apothecia, prothallus seams. */
  hueOrnament: string;
  /** Spore dust, bioluminescent glow, jelly sheen. */
  hueSpore: string;
}

export const FUNGI_PALETTES: Record<Exclude<FungiColorPalette, 'custom'>, FungiPaletteSwatch> = {
  fly_agaric_scarlet: {
    hueCap: '#cf1f2b',
    hueHymenium: '#f1e8d2',
    hueStipe: '#efe6cd',
    hueOrnament: '#fdfbf3',
    hueSpore: '#ffe9b4',
  },
  death_cap_olive: {
    hueCap: '#79863f',
    hueHymenium: '#f3efdd',
    hueStipe: '#e7e0c9',
    hueOrnament: '#cdd7a4',
    hueSpore: '#f4f0bf',
  },
  chanterelle_apricot: {
    hueCap: '#e0842a',
    hueHymenium: '#f3b154',
    hueStipe: '#eec075',
    hueOrnament: '#ffd889',
    hueSpore: '#ffe9b6',
  },
  morel_umber: {
    hueCap: '#bb8a43',
    hueHymenium: '#6f4c22',
    hueStipe: '#ecdfc1',
    hueOrnament: '#4f3518',
    hueSpore: '#ffeac4',
  },
  turkey_tail_zonate: {
    hueCap: '#6f95a2',
    hueHymenium: '#eef2ec',
    hueStipe: '#3d4f4d',
    hueOrnament: '#dc9c54',
    hueSpore: '#9cf0de',
  },
  lions_mane_ivory: {
    hueCap: '#ece6d4',
    hueHymenium: '#fcf9ef',
    hueStipe: '#e0d7bf',
    hueOrnament: '#fffdf6',
    hueSpore: '#ffeeca',
  },
  ink_cap_cream: {
    hueCap: '#dcd4c0',
    hueHymenium: '#241f1b',
    hueStipe: '#eae2d0',
    hueOrnament: '#372c24',
    hueSpore: '#d9cdae',
  },
  puffball_parchment: {
    hueCap: '#e8dfc6',
    hueHymenium: '#c8b795',
    hueStipe: '#c4b490',
    hueOrnament: '#faf3e2',
    hueSpore: '#e9ddc0',
  },
  cordyceps_tangerine: {
    hueCap: '#e0631d',
    hueHymenium: '#f0a049',
    hueStipe: '#d7531b',
    hueOrnament: '#f6c069',
    hueSpore: '#ffd9a0',
  },
  jack_olantern_biolum: {
    hueCap: '#e17916',
    hueHymenium: '#ffb84c',
    hueStipe: '#c7630e',
    hueOrnament: '#fff2b4',
    hueSpore: '#7dffb2',
  },
  stinkhorn_olive: {
    hueCap: '#7d9138',
    hueHymenium: '#4b5b23',
    hueStipe: '#f1ead8',
    hueOrnament: '#9aab44',
    hueSpore: '#d6dca2',
  },
  birds_nest_cinnamon: {
    hueCap: '#c5985d',
    hueHymenium: '#a77a45',
    hueStipe: '#b78850',
    hueOrnament: '#f1e5c7',
    hueSpore: '#ffedc9',
  },
  elf_cup_scarlet: {
    hueCap: '#d52538',
    hueHymenium: '#f2d8c4',
    hueStipe: '#e7cab3',
    hueOrnament: '#ffe5d6',
    hueSpore: '#ffd0d8',
  },
  coral_fungus_apricot: {
    hueCap: '#ee9f47',
    hueHymenium: '#ffc786',
    hueStipe: '#e5893b',
    hueOrnament: '#ffd8a6',
    hueSpore: '#ffe6bf',
  },
  reindeer_lichen_frost: {
    hueCap: '#ccd6ca',
    hueHymenium: '#aab6a8',
    hueStipe: '#96a294',
    hueOrnament: '#e8efe2',
    hueSpore: '#cfe0d4',
  },
  beard_lichen_sage: {
    hueCap: '#aab99c',
    hueHymenium: '#c8d3b6',
    hueStipe: '#8b9a7d',
    hueOrnament: '#eef4e4',
    hueSpore: '#dcf0d2',
  },
  map_lichen_mosaic: {
    hueCap: '#aadd4c',
    hueHymenium: '#3a332a',
    hueStipe: '#89a838',
    hueOrnament: '#221e18',
    hueSpore: '#def58a',
  },
  sunburst_lichen_marigold: {
    hueCap: '#f08516',
    hueHymenium: '#ffaf49',
    hueStipe: '#d7720e',
    hueOrnament: '#ffcf88',
    hueSpore: '#ffdfa6',
  },
  stromatolite_cyan_layers: {
    hueCap: '#41b0a2',
    hueHymenium: '#2b7f7a',
    hueStipe: '#7fad7d',
    hueOrnament: '#dcbc7c',
    hueSpore: '#a8ffe9',
  },
  nostoc_jelly_olive: {
    hueCap: '#5f7a40',
    hueHymenium: '#4a5b28',
    hueStipe: '#3a4720',
    hueOrnament: '#9ad06d',
    hueSpore: '#b8ffd8',
  },
  bacterial_agar_cobalt: {
    hueCap: '#f0ead4',
    hueHymenium: '#dde6ea',
    hueStipe: '#e4dbc2',
    hueOrnament: '#3f86e8',
    hueSpore: '#8fe3ff',
  },
  abyssal_spore_biolum: {
    hueCap: '#5a2a88',
    hueHymenium: '#9859d6',
    hueStipe: '#381e56',
    hueOrnament: '#79ffd6',
    hueSpore: '#b279ff',
  },
  albino_ivory_spore: {
    hueCap: '#f1ebde',
    hueHymenium: '#e5dbc5',
    hueStipe: '#ebe2ce',
    hueOrnament: '#fffdf6',
    hueSpore: '#f5efe0',
  },
};

export interface FungiParams {
  species: FungiSpecies;
  colorPalette: FungiColorPalette;
  /** 1 = Preview, 2 = Standard, 3 = Hero, 4 = Cinema Ultra. */
  detailTier: number;
  /** Fruiting body / thallus mat height in metres. */
  fruitingHeight: number;
  /** Number of fruiting bodies, shelves, lobes, cups or colonies. */
  specimenCount: number;
  /** Horizontal spread of the fairy ring / bracket tier / crust patch [0.25..2.2]. */
  colonySpread: number;
  /** Pileus / cup / shelf diameter in metres. */
  capDiameter: number;
  /** Stipe gauge as a fraction of cap diameter [0.04..0.35]. */
  stipeGauge: number;
  /** Gill / pore / ridge / spine / lattice density multiplier [0.35..2]. */
  gillDensity: number;
  /** Pileus doming, cup depth, funnel flare or shelf waviness [0..1.25]. */
  capCurvature: number;
  /** Warts / spines / perithecia / apothecia abundance [0..1.6]. */
  ornamentAbundance: number;
  /** Cellular subdivision of the honeycomb, pore layer or mosaic [1..4]. */
  latticeOrder: number;
  /** Damp-air sway compliance of soft fruiting bodies [0..1.6]. */
  swayCompliance: number;
  /** Waxy / gelatinous subsurface transmission [0..1]. */
  translucency: number;
  /** Bioluminescent emission strength of gills, spores or colonies [0..1]. */
  bioluminescence: number;
  // 5-zone fungal pigments
  hueCap: string;
  hueHymenium: string;
  hueStipe: string;
  hueOrnament: string;
  hueSpore: string;
}

export const DEFAULT_FUNGI_PARAMS: FungiParams = {
  species: 'fly_agaric_amanita',
  colorPalette: 'fly_agaric_scarlet',
  detailTier: 3,
  fruitingHeight: 0.24,
  specimenCount: 3,
  colonySpread: 0.34,
  capDiameter: 0.22,
  stipeGauge: 0.09,
  gillDensity: 1.0,
  capCurvature: 1.0,
  ornamentAbundance: 1.0,
  latticeOrder: 2,
  swayCompliance: 0.55,
  translucency: 0.32,
  bioluminescence: 0.0,
  ...FUNGI_PALETTES.fly_agaric_scarlet,
};

export const FUNGI_SPECIES_PROFILES: Record<FungiSpecies, Partial<FungiParams>> = {
  fly_agaric_amanita: {
    colorPalette: 'fly_agaric_scarlet',
    fruitingHeight: 0.24,
    specimenCount: 3,
    colonySpread: 0.32,
    capDiameter: 0.21,
    stipeGauge: 0.1,
    gillDensity: 1.0,
    capCurvature: 1.0,
    ornamentAbundance: 1.0,
    latticeOrder: 2,
    swayCompliance: 0.55,
    translucency: 0.3,
    bioluminescence: 0.0,
    ...FUNGI_PALETTES.fly_agaric_scarlet,
  },
  death_cap_amanita: {
    colorPalette: 'death_cap_olive',
    fruitingHeight: 0.19,
    specimenCount: 2,
    colonySpread: 0.26,
    capDiameter: 0.16,
    stipeGauge: 0.095,
    gillDensity: 1.1,
    capCurvature: 0.82,
    ornamentAbundance: 0.06,
    latticeOrder: 2,
    swayCompliance: 0.5,
    translucency: 0.26,
    bioluminescence: 0.0,
    ...FUNGI_PALETTES.death_cap_olive,
  },
  golden_chanterelle: {
    colorPalette: 'chanterelle_apricot',
    fruitingHeight: 0.13,
    specimenCount: 5,
    colonySpread: 0.34,
    capDiameter: 0.1,
    stipeGauge: 0.16,
    gillDensity: 1.25,
    capCurvature: 1.22,
    ornamentAbundance: 0.35,
    latticeOrder: 2,
    swayCompliance: 0.62,
    translucency: 0.44,
    bioluminescence: 0.0,
    ...FUNGI_PALETTES.chanterelle_apricot,
  },
  morel_esculenta: {
    colorPalette: 'morel_umber',
    fruitingHeight: 0.24,
    specimenCount: 3,
    colonySpread: 0.3,
    capDiameter: 0.1,
    stipeGauge: 0.12,
    gillDensity: 1.1,
    capCurvature: 0.7,
    ornamentAbundance: 0.5,
    latticeOrder: 3,
    swayCompliance: 0.42,
    translucency: 0.28,
    bioluminescence: 0.0,
    ...FUNGI_PALETTES.morel_umber,
  },
  turkey_tail_bracket: {
    colorPalette: 'turkey_tail_zonate',
    fruitingHeight: 0.26,
    specimenCount: 9,
    colonySpread: 0.46,
    capDiameter: 0.19,
    stipeGauge: 0.06,
    gillDensity: 1.35,
    capCurvature: 0.62,
    ornamentAbundance: 0.85,
    latticeOrder: 3,
    swayCompliance: 0.1,
    translucency: 0.14,
    bioluminescence: 0.0,
    ...FUNGI_PALETTES.turkey_tail_zonate,
  },
  lions_mane_hericium: {
    colorPalette: 'lions_mane_ivory',
    fruitingHeight: 0.29,
    specimenCount: 4,
    colonySpread: 0.36,
    capDiameter: 0.18,
    stipeGauge: 0.12,
    gillDensity: 1.5,
    capCurvature: 0.5,
    ornamentAbundance: 1.25,
    latticeOrder: 2,
    swayCompliance: 0.34,
    translucency: 0.36,
    bioluminescence: 0.0,
    ...FUNGI_PALETTES.lions_mane_ivory,
  },
  shaggy_ink_cap: {
    colorPalette: 'ink_cap_cream',
    fruitingHeight: 0.3,
    specimenCount: 3,
    colonySpread: 0.32,
    capDiameter: 0.11,
    stipeGauge: 0.14,
    gillDensity: 1.2,
    capCurvature: 0.42,
    ornamentAbundance: 1.1,
    latticeOrder: 2,
    swayCompliance: 0.68,
    translucency: 0.3,
    bioluminescence: 0.0,
    ...FUNGI_PALETTES.ink_cap_cream,
  },
  giant_puffball: {
    colorPalette: 'puffball_parchment',
    fruitingHeight: 0.3,
    specimenCount: 2,
    colonySpread: 0.38,
    capDiameter: 0.3,
    stipeGauge: 0.05,
    gillDensity: 1.0,
    capCurvature: 1.0,
    ornamentAbundance: 0.7,
    latticeOrder: 3,
    swayCompliance: 0.08,
    translucency: 0.18,
    bioluminescence: 0.0,
    ...FUNGI_PALETTES.puffball_parchment,
  },
  cordyceps_militaris: {
    colorPalette: 'cordyceps_tangerine',
    fruitingHeight: 0.33,
    specimenCount: 7,
    colonySpread: 0.3,
    capDiameter: 0.045,
    stipeGauge: 0.5,
    gillDensity: 1.15,
    capCurvature: 0.3,
    ornamentAbundance: 1.15,
    latticeOrder: 2,
    swayCompliance: 0.72,
    translucency: 0.34,
    bioluminescence: 0.0,
    ...FUNGI_PALETTES.cordyceps_tangerine,
  },
  jack_olantern_biolum: {
    colorPalette: 'jack_olantern_biolum',
    fruitingHeight: 0.26,
    specimenCount: 6,
    colonySpread: 0.4,
    capDiameter: 0.15,
    stipeGauge: 0.12,
    gillDensity: 1.35,
    capCurvature: 0.92,
    ornamentAbundance: 0.45,
    latticeOrder: 2,
    swayCompliance: 0.6,
    translucency: 0.48,
    bioluminescence: 0.85,
    ...FUNGI_PALETTES.jack_olantern_biolum,
  },
  stinkhorn_phallus: {
    colorPalette: 'stinkhorn_olive',
    fruitingHeight: 0.32,
    specimenCount: 2,
    colonySpread: 0.28,
    capDiameter: 0.075,
    stipeGauge: 0.24,
    gillDensity: 1.2,
    capCurvature: 0.35,
    ornamentAbundance: 0.8,
    latticeOrder: 3,
    swayCompliance: 0.5,
    translucency: 0.4,
    bioluminescence: 0.0,
    ...FUNGI_PALETTES.stinkhorn_olive,
  },
  birds_nest_nidularia: {
    colorPalette: 'birds_nest_cinnamon',
    fruitingHeight: 0.05,
    specimenCount: 11,
    colonySpread: 0.28,
    capDiameter: 0.032,
    stipeGauge: 0.1,
    gillDensity: 1.0,
    capCurvature: 1.05,
    ornamentAbundance: 1.3,
    latticeOrder: 2,
    swayCompliance: 0.28,
    translucency: 0.4,
    bioluminescence: 0.0,
    ...FUNGI_PALETTES.birds_nest_cinnamon,
  },
  scarlet_elf_cup: {
    colorPalette: 'elf_cup_scarlet',
    fruitingHeight: 0.06,
    specimenCount: 9,
    colonySpread: 0.3,
    capDiameter: 0.052,
    stipeGauge: 0.18,
    gillDensity: 1.0,
    capCurvature: 1.15,
    ornamentAbundance: 0.6,
    latticeOrder: 2,
    swayCompliance: 0.3,
    translucency: 0.56,
    bioluminescence: 0.0,
    ...FUNGI_PALETTES.elf_cup_scarlet,
  },
  coral_fungus_clavaria: {
    colorPalette: 'coral_fungus_apricot',
    fruitingHeight: 0.22,
    specimenCount: 1,
    colonySpread: 0.32,
    capDiameter: 0.028,
    stipeGauge: 0.42,
    gillDensity: 1.3,
    capCurvature: 0.4,
    ornamentAbundance: 0.5,
    latticeOrder: 3,
    swayCompliance: 0.48,
    translucency: 0.42,
    bioluminescence: 0.0,
    ...FUNGI_PALETTES.coral_fungus_apricot,
  },
  reindeer_lichen_cladonia: {
    colorPalette: 'reindeer_lichen_frost',
    fruitingHeight: 0.15,
    specimenCount: 14,
    colonySpread: 0.44,
    capDiameter: 0.02,
    stipeGauge: 0.3,
    gillDensity: 1.35,
    capCurvature: 0.35,
    ornamentAbundance: 0.4,
    latticeOrder: 3,
    swayCompliance: 0.34,
    translucency: 0.28,
    bioluminescence: 0.0,
    ...FUNGI_PALETTES.reindeer_lichen_frost,
  },
  beard_lichen_usnea: {
    colorPalette: 'beard_lichen_sage',
    fruitingHeight: 0.42,
    specimenCount: 12,
    colonySpread: 0.34,
    capDiameter: 0.016,
    stipeGauge: 0.26,
    gillDensity: 1.5,
    capCurvature: 0.3,
    ornamentAbundance: 0.6,
    latticeOrder: 3,
    swayCompliance: 1.05,
    translucency: 0.42,
    bioluminescence: 0.0,
    ...FUNGI_PALETTES.beard_lichen_sage,
  },
  map_lichen_rhizocarpon: {
    colorPalette: 'map_lichen_mosaic',
    fruitingHeight: 0.02,
    specimenCount: 26,
    colonySpread: 0.62,
    capDiameter: 0.05,
    stipeGauge: 0.04,
    gillDensity: 1.4,
    capCurvature: 0.55,
    ornamentAbundance: 0.75,
    latticeOrder: 4,
    swayCompliance: 0.03,
    translucency: 0.12,
    bioluminescence: 0.0,
    ...FUNGI_PALETTES.map_lichen_mosaic,
  },
  sunburst_lichen_xanthoria: {
    colorPalette: 'sunburst_lichen_marigold',
    fruitingHeight: 0.052,
    specimenCount: 6,
    colonySpread: 0.4,
    capDiameter: 0.075,
    stipeGauge: 0.05,
    gillDensity: 1.2,
    capCurvature: 1.0,
    ornamentAbundance: 1.1,
    latticeOrder: 3,
    swayCompliance: 0.12,
    translucency: 0.3,
    bioluminescence: 0.0,
    ...FUNGI_PALETTES.sunburst_lichen_marigold,
  },
  cyanobacteria_stromatolite: {
    colorPalette: 'stromatolite_cyan_layers',
    fruitingHeight: 0.22,
    specimenCount: 5,
    colonySpread: 0.56,
    capDiameter: 0.16,
    stipeGauge: 0.4,
    gillDensity: 1.3,
    capCurvature: 0.85,
    ornamentAbundance: 0.9,
    latticeOrder: 4,
    swayCompliance: 0.06,
    translucency: 0.3,
    bioluminescence: 0.25,
    ...FUNGI_PALETTES.stromatolite_cyan_layers,
  },
  nostoc_jelly_globules: {
    colorPalette: 'nostoc_jelly_olive',
    fruitingHeight: 0.045,
    specimenCount: 18,
    colonySpread: 0.36,
    capDiameter: 0.042,
    stipeGauge: 0.05,
    gillDensity: 1.0,
    capCurvature: 1.0,
    ornamentAbundance: 0.7,
    latticeOrder: 2,
    swayCompliance: 0.2,
    translucency: 0.82,
    bioluminescence: 0.35,
    ...FUNGI_PALETTES.nostoc_jelly_olive,
  },
  bacterial_colony_swarm: {
    colorPalette: 'bacterial_agar_cobalt',
    fruitingHeight: 0.018,
    specimenCount: 54,
    colonySpread: 0.5,
    capDiameter: 0.03,
    stipeGauge: 0.04,
    gillDensity: 1.0,
    capCurvature: 0.75,
    ornamentAbundance: 0.9,
    latticeOrder: 3,
    swayCompliance: 0.01,
    translucency: 0.62,
    bioluminescence: 0.55,
    ...FUNGI_PALETTES.bacterial_agar_cobalt,
  },
};

export function applyFungiPalette(target: FungiParams, palette: FungiColorPalette): void {
  target.colorPalette = palette;
  if (palette === 'custom') return;
  const sw = FUNGI_PALETTES[palette];
  target.hueCap = sw.hueCap;
  target.hueHymenium = sw.hueHymenium;
  target.hueStipe = sw.hueStipe;
  target.hueOrnament = sw.hueOrnament;
  target.hueSpore = sw.hueSpore;
}

export function applyFungiSpeciesDefaults(target: FungiParams, species: FungiSpecies): void {
  const prof = FUNGI_SPECIES_PROFILES[species];
  const keepTier = target.detailTier;
  Object.assign(target, prof, { species, detailTier: keepTier });
}

/** Species grouped for the inspector dropdowns (family headers). */
export function fungiSpeciesOptions(): { value: FungiSpecies; label: string }[] {
  const order: FungiFamily[] = ['Macrofungi', 'Lichen', 'Cyanobacteria'];
  const out: { value: FungiSpecies; label: string }[] = [];
  for (const fam of order) {
    const members = (Object.keys(FUNGI_SPECIES_NAMES) as FungiSpecies[]).filter(
      (k) => FUNGI_SPECIES_FAMILY[k] === fam,
    );
    for (const k of members) {
      out.push({ value: k, label: `${fam === 'Macrofungi' ? 'Fungus' : fam} · ${FUNGI_SPECIES_NAMES[k]}` });
    }
  }
  return out;
}
