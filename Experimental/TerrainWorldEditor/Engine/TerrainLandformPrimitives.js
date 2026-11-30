/*==========================================================================================================================================
                                                   TERRAINLANDFORMPRIMITIVES.JS
==========================================================================================================================================*/
// Phase L1 · Universal Pure-SDF Basic Landform Primitives ("Generate Any Landform" Foundation)
// 25 Geological Landform Archetypes across 6 Families:
//   1. Peaks, Cones & Volcanoes (Alpine Horn, Stratovolcano + Caldera, Shield Volcano, Granite Batholith Dome, Cinder Cone)
//   2. Plateaus, Mesas, Buttes & Terraces (Flat Mesa / Tepui, Stepped Butte, Tilted Cuesta, Alluvial Fan Bench)
//   3. Valleys, Canyons, Fjords & Grabens (V-Shaped Gorge, U-Shaped Glacial Fjord, True-3D Slot Canyon, Tectonic Rift Graben)
//   4. Linear Ridges, Fault Scarps & Fold Belts (Thrust Fault Scarp, Anticline/Syncline Fold Belt, Hogback Range, Knife-Edge Arête)
//   5. Aeolian, Karst & Impact Forms (Crescent Barchan Dune, Star Dune, Transverse Dune Field, Impact/Maar Crater, True-3D Karst Cenote)
//   6. Coastal & Island Forms (Atoll Ring + Lagoon, True-3D Sea-Cliff Headland + Wave-Notch, Barrier Spit / Tombolo)
//
// Supports 4 Placement Modes (Single 3D Gizmo, Range Array A->B, Scatter Field, 3D Spine Chain),
// Composable SDF Combine Modes (Add, Sub, Smooth Union smin, Smooth Subtract smax_sub, Max, Min, Lerp),
// and True-3D Volumetric SDF Hooks for Overhanging Slot Canyons, Karst Cenotes, and Wave-Cut Sea Cliffs (0 Mesh -> SDF).

const TAU = Math.PI * 2.0;
const DEG2RAD = Math.PI / 180.0;

const Clamp = (V, Lo, Hi) => (V < Lo ? Lo : V > Hi ? Hi : V);
const Mix = (A, B, T) => A + (B - A) * T;
const Smoothstep = (E0, E1, X) =>
{
    const Span = Math.max(1e-5, E1 - E0);
    const T = Clamp((X - E0) / Span, 0.0, 1.0);
    return T * T * (3.0 - 2.0 * T);
};

/*==========================================================================================================================================
                                          DETERMINISTIC MICRO-NOISE & HASH HELPERS
==========================================================================================================================================*/
function Hash1(N, Seed)
{
    let H = Math.imul((N | 0) ^ (Seed | 0), 374761393);
    H = Math.imul(H ^ (H >>> 13), 1274126177);
    return ((H ^ (H >>> 16)) >>> 0) / 4294967295.0;
}

function Hash2(Ix, Iz, Seed)
{
    let H = Math.imul(Ix | 0, 374761393) ^ Math.imul(Iz | 0, 668265263) ^ Math.imul(Seed | 0, 1442695041);
    H = Math.imul(H ^ (H >>> 13), 1274126177);
    return ((H ^ (H >>> 16)) >>> 0) / 4294967295.0;
}

function ValueNoise2D(X, Z, Seed)
{
    const X0 = Math.floor(X), Z0 = Math.floor(Z);
    const Fx = X - X0, Fz = Z - Z0;
    const Ux = Fx * Fx * (3.0 - 2.0 * Fx);
    const Uz = Fz * Fz * (3.0 - 2.0 * Fz);
    const A = Hash2(X0, Z0, Seed);
    const B = Hash2(X0 + 1, Z0, Seed);
    const C = Hash2(X0, Z0 + 1, Seed);
    const D = Hash2(X0 + 1, Z0 + 1, Seed);
    return Mix(Mix(A, B, Ux), Mix(C, D, Ux), Uz);
}

function FastFbm2D(X, Z, Seed, Octaves = 3)
{
    let Sum = 0.0, Amp = 0.5, Freq = 1.0, Norm = 0.0;
    for (let I = 0; I < Octaves; ++I)
    {
        Sum += Amp * (ValueNoise2D(X * Freq, Z * Freq, Seed + I * 97) * 2.0 - 1.0);
        Norm += Amp;
        Freq *= 2.05;
        Amp *= 0.5;
    }
    return Sum / Math.max(1e-5, Norm);
}

function SdfSmoothMin(A, B, K)
{
    if (K <= 1e-4) return Math.min(A, B);
    const H = Clamp(0.5 + (0.5 * (B - A)) / K, 0.0, 1.0);
    return Mix(B, A, H) - K * H * (1.0 - H);
}

function SdfSmoothMax(A, B, K)
{
    return -SdfSmoothMin(-A, -B, K);
}

/*==========================================================================================================================================
                                     LANDFORM FAMILIES, PLACEMENT MODES & 25 ARCHETYPES
==========================================================================================================================================*/
export const LANDFORM_FAMILIES = [
    { id: 'peaks',         label: 'Peaks, Cones & Volcanoes',       glyph: 'Mountain',   accent: '#f0935b' },
    { id: 'plateaus',      label: 'Plateaus, Mesas & Terraces',     glyph: 'Layers',     accent: '#e8c27a' },
    { id: 'valleys',       label: 'Valleys, Canyons & Grabens',     glyph: 'Activity',   accent: '#5ac8fa' },
    { id: 'ridges',        label: 'Ridges, Faults & Fold Belts',    glyph: 'LinearDike', accent: '#d6a2e8' },
    { id: 'aeolian_karst', label: 'Dunes, Craters & Karst',         glyph: 'Sparkles',   accent: '#a3d977' },
    { id: 'coastal',       label: 'Coastal & Island Forms',         glyph: 'Water',      accent: '#3ec46d' }
];

export const LANDFORM_PLACEMENT_MODES = [
    ['Single Landform (3D Gizmo)', 'single'],
    ['Range / Chain Array (A → B)', 'range_array'],
    ['Scatter Field (Multi-Instance)', 'scatter_field'],
    ['3D Path / Spine Chain', 'spline_chain']
];

export const LANDFORM_ARCHETYPES = {
    /*------------------------------------------------ FAMILY 1: PEAKS & VOLCANOES ------------------------------------------------*/
    alpine_horn: {
        id: 'alpine_horn',
        name: 'Alpine Pyramidal Horn',
        family: 'peaks',
        badge: 'HORN',
        glyph: 'Mountain',
        description: 'Matterhorn-style pyramidal peak with converging arête ribs & concave glacial cirque scoops.',
        defaultCombine: 'smin',
        elongated: false,
        volumetric3D: false,
        signed: false,
        defaults: {
            radiusM: 290, heightM: 220, profileCurve: 1.42,
            radialFlutes: 4, fluteDepth: 0.56, ridgeSharpness: 0.72,
            detailRoughness: 0.24, blendK: 28
        },
        activeParams: ['radiusM', 'heightM', 'azimuthDeg', 'profileCurve', 'radialFlutes', 'fluteDepth', 'ridgeSharpness', 'detailRoughness']
    },
    stratovolcano: {
        id: 'stratovolcano',
        name: 'Stratovolcano + Caldera',
        family: 'peaks',
        badge: 'VOLCANO',
        glyph: 'Mountain',
        description: 'Concave volcanic cone with summit caldera bowl, raised rim collar, resurgent dome & radial gullies.',
        defaultCombine: 'smin',
        elongated: false,
        volumetric3D: false,
        signed: true,
        defaults: {
            radiusM: 340, heightM: 235, profileCurve: 1.55,
            radialFlutes: 9, fluteDepth: 0.28,
            craterRadius: 0.24, craterDepth: 0.42, rimLipHeight: 0.16, resurgentDome: 0.18,
            detailRoughness: 0.20, blendK: 34
        },
        activeParams: ['radiusM', 'heightM', 'azimuthDeg', 'profileCurve', 'radialFlutes', 'fluteDepth', 'craterRadius', 'craterDepth', 'rimLipHeight', 'resurgentDome', 'detailRoughness']
    },
    shield_volcano: {
        id: 'shield_volcano',
        name: 'Shield Volcano',
        family: 'peaks',
        badge: 'SHIELD',
        glyph: 'Mountain',
        description: 'Broad, low-angle basaltic dome with radiating lava-flow lobes and central summit pit caldera.',
        defaultCombine: 'smin',
        elongated: false,
        volumetric3D: false,
        signed: true,
        defaults: {
            radiusM: 420, heightM: 135, profileCurve: 0.92,
            radialFlutes: 7, fluteDepth: 0.18,
            craterRadius: 0.16, craterDepth: 0.24,
            detailRoughness: 0.16, blendK: 42
        },
        activeParams: ['radiusM', 'heightM', 'azimuthDeg', 'profileCurve', 'radialFlutes', 'fluteDepth', 'craterRadius', 'craterDepth', 'detailRoughness']
    },
    batholith_dome: {
        id: 'batholith_dome',
        name: 'Granite Batholith Dome',
        family: 'peaks',
        badge: 'DOME',
        glyph: 'Mountain',
        description: 'Yosemite / Half-Dome convex exfoliated pluton with optional sheared glacial cliff face.',
        defaultCombine: 'smin',
        elongated: false,
        volumetric3D: false,
        signed: false,
        defaults: {
            radiusM: 260, heightM: 185, profileCurve: 0.72,
            asymmetry: 0.48, cliffSteepness: 0.86,
            detailRoughness: 0.18, blendK: 26
        },
        activeParams: ['radiusM', 'heightM', 'azimuthDeg', 'profileCurve', 'asymmetry', 'cliffSteepness', 'detailRoughness']
    },
    cinder_cone: {
        id: 'cinder_cone',
        name: 'Cinder Cone + Breached Rim',
        family: 'peaks',
        badge: 'CINDER',
        glyph: 'Mountain',
        description: 'Angle-of-repose 33° pyroclastic cone with circular crater rim and optional breached lava spillway.',
        defaultCombine: 'smin',
        elongated: false,
        volumetric3D: false,
        signed: true,
        defaults: {
            radiusM: 195, heightM: 125, profileCurve: 1.05,
            craterRadius: 0.30, craterDepth: 0.45, rimLipHeight: 0.14,
            breachAngleDeg: 40, asymmetry: 0.42,
            detailRoughness: 0.18, blendK: 20
        },
        activeParams: ['radiusM', 'heightM', 'azimuthDeg', 'profileCurve', 'craterRadius', 'craterDepth', 'rimLipHeight', 'breachAngleDeg', 'asymmetry', 'detailRoughness']
    },

    /*------------------------------------------------ FAMILY 2: PLATEAUS & MESAS ------------------------------------------------*/
    flat_mesa: {
        id: 'flat_mesa',
        name: 'Flat-Topped Mesa / Tepui',
        family: 'plateaus',
        badge: 'MESA',
        glyph: 'Layers',
        description: 'Tabletop sandstone mesa or tepui with superellipse footprint, steep caprock cliff, strata ledges & talus apron.',
        defaultCombine: 'smin',
        elongated: false,
        volumetric3D: false,
        signed: false,
        defaults: {
            radiusM: 310, heightM: 155, footprintPower: 3.4,
            cliffSteepness: 0.86, talusApron: 0.52, strataSteps: 4,
            detailRoughness: 0.22, blendK: 24
        },
        activeParams: ['radiusM', 'heightM', 'azimuthDeg', 'footprintPower', 'cliffSteepness', 'talusApron', 'strataSteps', 'detailRoughness']
    },
    stepped_butte: {
        id: 'stepped_butte',
        name: 'Stepped Grand-Canyon Butte',
        family: 'plateaus',
        badge: 'BUTTE',
        glyph: 'Layers',
        description: 'Concentric multi-tiered monument butte with sharp caprock spire crown and alternating sandstone benches.',
        defaultCombine: 'smin',
        elongated: false,
        volumetric3D: false,
        signed: false,
        defaults: {
            radiusM: 255, heightM: 175, footprintPower: 2.6,
            cliffSteepness: 0.84, talusApron: 0.64, strataSteps: 6,
            detailRoughness: 0.24, blendK: 22
        },
        activeParams: ['radiusM', 'heightM', 'azimuthDeg', 'footprintPower', 'cliffSteepness', 'talusApron', 'strataSteps', 'detailRoughness']
    },
    tilted_cuesta: {
        id: 'tilted_cuesta',
        name: 'Tilted Cuesta / Escarpment',
        family: 'plateaus',
        badge: 'CUESTA',
        glyph: 'Layers',
        description: 'Asymmetric inclined sedimentary table with gentle dip-slope back and sheer cliff scarp front.',
        defaultCombine: 'smin',
        elongated: true,
        volumetric3D: false,
        signed: false,
        defaults: {
            radiusM: 220, lengthM: 390, heightM: 140,
            dipTiltDeg: 18, cliffSteepness: 0.88, talusApron: 0.44,
            detailRoughness: 0.20, blendK: 26
        },
        activeParams: ['radiusM', 'lengthM', 'heightM', 'azimuthDeg', 'dipTiltDeg', 'cliffSteepness', 'talusApron', 'detailRoughness']
    },
    alluvial_bench: {
        id: 'alluvial_bench',
        name: 'Alluvial Fan / Terrace Bench',
        family: 'plateaus',
        badge: 'FAN',
        glyph: 'Layers',
        description: 'Piedmont alluvial fan apron radiating down-slope with braided distributary lobes and smooth gravel toe.',
        defaultCombine: 'smin',
        elongated: true,
        volumetric3D: false,
        signed: false,
        defaults: {
            radiusM: 280, lengthM: 340, heightM: 88,
            radialFlutes: 6, fluteDepth: 0.24,
            detailRoughness: 0.18, blendK: 34
        },
        activeParams: ['radiusM', 'lengthM', 'heightM', 'azimuthDeg', 'radialFlutes', 'fluteDepth', 'detailRoughness']
    },

    /*------------------------------------------------ FAMILY 3: VALLEYS & CANYONS ------------------------------------------------*/
    v_gorge: {
        id: 'v_gorge',
        name: 'V-Shaped Fluvial Gorge',
        family: 'valleys',
        badge: 'GORGE',
        glyph: 'Activity',
        description: 'River-incised V-shaped canyon corridor with sinuous thalweg meanders and controllable wall concavity.',
        defaultCombine: 'smax_sub',
        elongated: true,
        volumetric3D: false,
        signed: false,
        carvesWater: true,
        defaults: {
            radiusM: 125, lengthM: 420, heightM: 115,
            profileCurve: 1.15, meanderAmp: 0.36,
            detailRoughness: 0.20, blendK: 18
        },
        activeParams: ['radiusM', 'lengthM', 'heightM', 'azimuthDeg', 'profileCurve', 'meanderAmp', 'detailRoughness']
    },
    u_glacial_valley: {
        id: 'u_glacial_valley',
        name: 'U-Shaped Glacial Fjord',
        family: 'valleys',
        badge: 'FJORD',
        glyph: 'Activity',
        description: 'Broad parabolic glacial trough with flat valley floor, sheer walls and truncated hanging-valley spurs.',
        defaultCombine: 'smax_sub',
        elongated: true,
        volumetric3D: false,
        signed: false,
        carvesWater: true,
        defaults: {
            radiusM: 165, lengthM: 450, heightM: 130,
            flatFloor: 0.42, meanderAmp: 0.22,
            radialFlutes: 5, fluteDepth: 0.26,
            detailRoughness: 0.18, blendK: 22
        },
        activeParams: ['radiusM', 'lengthM', 'heightM', 'azimuthDeg', 'flatFloor', 'meanderAmp', 'radialFlutes', 'fluteDepth', 'detailRoughness']
    },
    slot_canyon: {
        id: 'slot_canyon',
        name: 'Slot Canyon (3D Overhang)',
        family: 'valleys',
        badge: '3D SLOT',
        glyph: 'Activity',
        description: 'Narrow undulating Navajo slot gorge with true 3D Volumetric SDF overhanging sandstone walls!',
        defaultCombine: 'smax_sub',
        elongated: true,
        volumetric3D: true,
        signed: false,
        carvesWater: false,
        defaults: {
            radiusM: 64, lengthM: 360, heightM: 105,
            flatFloor: 0.24, meanderAmp: 0.58, wallOverhang: 0.62,
            detailRoughness: 0.22, blendK: 10
        },
        activeParams: ['radiusM', 'lengthM', 'heightM', 'azimuthDeg', 'flatFloor', 'meanderAmp', 'wallOverhang', 'detailRoughness']
    },
    rift_graben: {
        id: 'rift_graben',
        name: 'Tectonic Rift Graben',
        family: 'valleys',
        badge: 'GRABEN',
        glyph: 'Activity',
        description: 'Down-dropped tectonic rift valley with flat graben floor, stepped normal-fault walls and uplifted horst shoulders.',
        defaultCombine: 'add',
        elongated: true,
        volumetric3D: false,
        signed: true,
        defaults: {
            radiusM: 185, lengthM: 440, heightM: 110,
            flatFloor: 0.46, cliffSteepness: 0.82, strataSteps: 3, rimLipHeight: 0.34,
            detailRoughness: 0.18, blendK: 20
        },
        activeParams: ['radiusM', 'lengthM', 'heightM', 'azimuthDeg', 'flatFloor', 'cliffSteepness', 'strataSteps', 'rimLipHeight', 'detailRoughness']
    },

    /*------------------------------------------------ FAMILY 4: RIDGES, FAULTS & FOLDS ------------------------------------------------*/
    thrust_scarp: {
        id: 'thrust_scarp',
        name: 'Tectonic Fault / Thrust Scarp',
        family: 'ridges',
        badge: 'FAULT',
        glyph: 'LinearDike',
        description: 'Linear A→B tectonic fault scarp with flat footwall, crisp fault throw face and hanging-wall rollover.',
        defaultCombine: 'add',
        elongated: true,
        volumetric3D: false,
        signed: false,
        defaults: {
            radiusM: 220, lengthM: 440, heightM: 130,
            cliffSteepness: 0.88, profileCurve: 1.25, asymmetry: 0.36,
            detailRoughness: 0.20, blendK: 24
        },
        activeParams: ['radiusM', 'lengthM', 'heightM', 'azimuthDeg', 'cliffSteepness', 'profileCurve', 'asymmetry', 'detailRoughness']
    },
    fold_belt: {
        id: 'fold_belt',
        name: 'Anticline / Syncline Fold Belt',
        family: 'ridges',
        badge: 'FOLDS',
        glyph: 'LinearDike',
        description: 'Parallel folded mountain ridges (Appalachian / Zagros style) with strike bow and fold overturning asymmetry.',
        defaultCombine: 'add',
        elongated: true,
        volumetric3D: false,
        signed: false,
        defaults: {
            radiusM: 290, lengthM: 440, heightM: 110,
            foldCount: 4, asymmetry: 0.32, profileCurve: 1.20, meanderAmp: 0.28,
            detailRoughness: 0.18, blendK: 28
        },
        activeParams: ['radiusM', 'lengthM', 'heightM', 'azimuthDeg', 'foldCount', 'asymmetry', 'profileCurve', 'meanderAmp', 'detailRoughness']
    },
    hogback_range: {
        id: 'hogback_range',
        name: 'Hogback / Flatiron Range',
        family: 'ridges',
        badge: 'HOGBACK',
        glyph: 'LinearDike',
        description: 'Steeply tilted triangular flatiron ribs carved by transverse gullies along a linear strike spine.',
        defaultCombine: 'smin',
        elongated: true,
        volumetric3D: false,
        signed: false,
        defaults: {
            radiusM: 180, lengthM: 420, heightM: 150,
            dipTiltDeg: 28, radialFlutes: 6, fluteDepth: 0.54, ridgeSharpness: 0.78,
            detailRoughness: 0.20, blendK: 22
        },
        activeParams: ['radiusM', 'lengthM', 'heightM', 'azimuthDeg', 'dipTiltDeg', 'radialFlutes', 'fluteDepth', 'ridgeSharpness', 'detailRoughness']
    },
    knife_arete: {
        id: 'knife_arete',
        name: 'Knife-Edge Arête / Spine',
        family: 'ridges',
        badge: 'ARÊTE',
        glyph: 'LinearDike',
        description: 'Razor-sharp sinuous alpine ridge crest with concave glacial walls and serrated col saddles.',
        defaultCombine: 'smin',
        elongated: true,
        volumetric3D: false,
        signed: false,
        defaults: {
            radiusM: 160, lengthM: 420, heightM: 175,
            ridgeSharpness: 0.86, profileCurve: 1.48, meanderAmp: 0.34,
            detailRoughness: 0.22, blendK: 24
        },
        activeParams: ['radiusM', 'lengthM', 'heightM', 'azimuthDeg', 'ridgeSharpness', 'profileCurve', 'meanderAmp', 'detailRoughness']
    },

    /*------------------------------------------------ FAMILY 5: AEOLIAN, KARST & IMPACT ------------------------------------------------*/
    barchan_dune: {
        id: 'barchan_dune',
        name: 'Crescent Barchan Dune',
        family: 'aeolian_karst',
        badge: 'BARCHAN',
        glyph: 'Sparkles',
        description: 'Wind-sculpted crescent sand dune with 12° windward stoss slope, sharp 34° leeward slipface & downwind horns.',
        defaultCombine: 'smin',
        elongated: true,
        volumetric3D: false,
        signed: false,
        defaults: {
            radiusM: 195, lengthM: 225, heightM: 64,
            hornLength: 1.05, ridgeSharpness: 0.76,
            detailRoughness: 0.12, blendK: 20
        },
        activeParams: ['radiusM', 'lengthM', 'heightM', 'azimuthDeg', 'hornLength', 'ridgeSharpness', 'detailRoughness']
    },
    star_dune: {
        id: 'star_dune',
        name: 'Pyramidal Star Dune',
        family: 'aeolian_karst',
        badge: 'STAR DUNE',
        glyph: 'Sparkles',
        description: 'Multi-directional wind dune with 3–6 sinuous razor-sharp radiating crest arms converging at a tall peak.',
        defaultCombine: 'smin',
        elongated: false,
        volumetric3D: false,
        signed: false,
        defaults: {
            radiusM: 240, heightM: 92,
            radialFlutes: 5, fluteDepth: 0.64, ridgeSharpness: 0.80,
            detailRoughness: 0.12, blendK: 24
        },
        activeParams: ['radiusM', 'heightM', 'azimuthDeg', 'radialFlutes', 'fluteDepth', 'ridgeSharpness', 'detailRoughness']
    },
    transverse_dunes: {
        id: 'transverse_dunes',
        name: 'Transverse Dune Field',
        family: 'aeolian_karst',
        badge: 'DUNES',
        glyph: 'Sparkles',
        description: 'Parallel wind-perpendicular desert wave dunes with asymmetric gentle stoss slopes and steep slipfaces.',
        defaultCombine: 'add',
        elongated: true,
        volumetric3D: false,
        signed: false,
        defaults: {
            radiusM: 320, lengthM: 380, heightM: 48,
            foldCount: 6, asymmetry: 0.68, meanderAmp: 0.34,
            detailRoughness: 0.12, blendK: 22
        },
        activeParams: ['radiusM', 'lengthM', 'heightM', 'azimuthDeg', 'foldCount', 'asymmetry', 'meanderAmp', 'detailRoughness']
    },
    impact_crater: {
        id: 'impact_crater',
        name: 'Impact / Maar Crater',
        family: 'aeolian_karst',
        badge: 'CRATER',
        glyph: 'Sparkles',
        description: 'Meteorite or maar explosion crater with excavated bowl, terraced inner rim, raised collar, central peak & ejecta rays.',
        defaultCombine: 'add',
        elongated: false,
        volumetric3D: false,
        signed: true,
        defaults: {
            radiusM: 280, heightM: 120,
            craterRadius: 0.52, craterDepth: 0.78, rimLipHeight: 0.42,
            resurgentDome: 0.24, strataSteps: 2, radialFlutes: 8, fluteDepth: 0.30,
            detailRoughness: 0.18, blendK: 20
        },
        activeParams: ['radiusM', 'heightM', 'azimuthDeg', 'craterRadius', 'craterDepth', 'rimLipHeight', 'resurgentDome', 'strataSteps', 'radialFlutes', 'fluteDepth', 'detailRoughness']
    },
    karst_cenote: {
        id: 'karst_cenote',
        name: 'Karst Cenote / Sinkhole (3D)',
        family: 'aeolian_karst',
        badge: '3D CENOTE',
        glyph: 'Sparkles',
        description: 'Steep limestone collapse sinkhole with true 3D Volumetric SDF overhanging cavern lip and emerald pool.',
        defaultCombine: 'smax_sub',
        elongated: false,
        volumetric3D: true,
        signed: false,
        carvesWater: true,
        defaults: {
            radiusM: 96, heightM: 110, wallOverhang: 0.66,
            detailRoughness: 0.22, blendK: 10
        },
        activeParams: ['radiusM', 'heightM', 'azimuthDeg', 'wallOverhang', 'detailRoughness']
    },

    /*------------------------------------------------ FAMILY 6: COASTAL & ISLAND FORMS ------------------------------------------------*/
    atoll_lagoon: {
        id: 'atoll_lagoon',
        name: 'Atoll Ring + Lagoon',
        family: 'coastal',
        badge: 'ATOLL',
        glyph: 'Water',
        description: 'Annular coral / volcanic island ring enclosing a sheltered turquoise lagoon with navigable tidal pass.',
        defaultCombine: 'smin',
        elongated: false,
        volumetric3D: false,
        signed: true,
        carvesWater: true,
        defaults: {
            radiusM: 340, heightM: 95,
            craterRadius: 0.56, craterDepth: 0.58, rimLipHeight: 0.48,
            breachAngleDeg: 55, asymmetry: 0.38,
            detailRoughness: 0.22, blendK: 28
        },
        activeParams: ['radiusM', 'heightM', 'azimuthDeg', 'craterRadius', 'craterDepth', 'rimLipHeight', 'breachAngleDeg', 'asymmetry', 'detailRoughness']
    },
    sea_cliff_headland: {
        id: 'sea_cliff_headland',
        name: 'Sea-Cliff Headland (3D Notch)',
        family: 'coastal',
        badge: '3D CLIFF',
        glyph: 'Water',
        description: 'Rocky coastal headland promontory with wave-cut shore platform and true 3D Volumetric SDF wave-cut basal notch!',
        defaultCombine: 'smin',
        elongated: true,
        volumetric3D: true,
        signed: false,
        defaults: {
            radiusM: 215, lengthM: 320, heightM: 135,
            footprintPower: 3.2, cliffSteepness: 0.90, talusApron: 0.36, wallOverhang: 0.58,
            detailRoughness: 0.22, blendK: 22
        },
        activeParams: ['radiusM', 'lengthM', 'heightM', 'azimuthDeg', 'footprintPower', 'cliffSteepness', 'talusApron', 'wallOverhang', 'detailRoughness']
    },
    barrier_spit: {
        id: 'barrier_spit',
        name: 'Barrier Spit / Tombolo',
        family: 'coastal',
        badge: 'SPIT',
        glyph: 'Water',
        description: 'Curving coastal sandbar spit or tombolo connecting headlands with asymmetric surf face and recurved hook tip.',
        defaultCombine: 'smin',
        elongated: true,
        volumetric3D: false,
        signed: false,
        defaults: {
            radiusM: 95, lengthM: 420, heightM: 42,
            profileCurve: 1.15, asymmetry: 0.48, meanderAmp: 0.52,
            detailRoughness: 0.16, blendK: 24
        },
        activeParams: ['radiusM', 'lengthM', 'heightM', 'azimuthDeg', 'profileCurve', 'asymmetry', 'meanderAmp', 'detailRoughness']
    }
};

export const LANDFORM_ARCHETYPE_LIST = Object.values(LANDFORM_ARCHETYPES);

export function GetLandformArchetype(ArchetypeId)
{
    return LANDFORM_ARCHETYPES[ArchetypeId] || LANDFORM_ARCHETYPES.stratovolcano;
}

/**
 * Returns default parameter bag for a new `landform_primitive` layer.
 */
export function CreateDefaultLandformParams(ArchetypeId = 'stratovolcano', Overrides = {})
{
    const Spec = GetLandformArchetype(ArchetypeId);
    const D = Spec.defaults || {};
    return {
        archetype: Spec.id,
        placementMode: Overrides.placementMode || 'single',
        centerX: Overrides.centerX ?? 0.0,
        centerZ: Overrides.centerZ ?? 0.0,
        radiusM: Overrides.radiusM ?? D.radiusM ?? 260.0,
        lengthM: Overrides.lengthM ?? D.lengthM ?? Math.round((D.radiusM ?? 260.0) * 1.45),
        heightM: Overrides.heightM ?? D.heightM ?? 160.0,
        azimuthDeg: Overrides.azimuthDeg ?? 25.0,
        blendK: Overrides.blendK ?? D.blendK ?? 24.0,
        detailRoughness: Overrides.detailRoughness ?? D.detailRoughness ?? 0.20,
        // Contextual geomorphology controls
        profileCurve: Overrides.profileCurve ?? D.profileCurve ?? 1.25,
        radialFlutes: Overrides.radialFlutes ?? D.radialFlutes ?? 5,
        fluteDepth: Overrides.fluteDepth ?? D.fluteDepth ?? 0.40,
        ridgeSharpness: Overrides.ridgeSharpness ?? D.ridgeSharpness ?? 0.72,
        craterRadius: Overrides.craterRadius ?? D.craterRadius ?? 0.28,
        craterDepth: Overrides.craterDepth ?? D.craterDepth ?? 0.45,
        rimLipHeight: Overrides.rimLipHeight ?? D.rimLipHeight ?? 0.22,
        resurgentDome: Overrides.resurgentDome ?? D.resurgentDome ?? 0.18,
        breachAngleDeg: Overrides.breachAngleDeg ?? D.breachAngleDeg ?? 45.0,
        asymmetry: Overrides.asymmetry ?? D.asymmetry ?? 0.40,
        footprintPower: Overrides.footprintPower ?? D.footprintPower ?? 3.2,
        cliffSteepness: Overrides.cliffSteepness ?? D.cliffSteepness ?? 0.85,
        talusApron: Overrides.talusApron ?? D.talusApron ?? 0.48,
        strataSteps: Overrides.strataSteps ?? D.strataSteps ?? 4,
        dipTiltDeg: Overrides.dipTiltDeg ?? D.dipTiltDeg ?? 20.0,
        flatFloor: Overrides.flatFloor ?? D.flatFloor ?? 0.40,
        meanderAmp: Overrides.meanderAmp ?? D.meanderAmp ?? 0.34,
        foldCount: Overrides.foldCount ?? D.foldCount ?? 4,
        hornLength: Overrides.hornLength ?? D.hornLength ?? 1.0,
        wallOverhang: Overrides.wallOverhang ?? D.wallOverhang ?? 0.60,
        // Multi-instance placement params (only active when placementMode !== 'single')
        instanceCount: Overrides.instanceCount ?? 5,
        arraySpacingM: Overrides.arraySpacingM ?? 220.0,
        scatterSpreadM: Overrides.scatterSpreadM ?? 460.0,
        scaleFalloff: Overrides.scaleFalloff ?? 0.35,
        lateralJitter: Overrides.lateralJitter ?? 0.24,
        sizeVariance: Overrides.sizeVariance ?? 0.28,
        angleJitter: Overrides.angleJitter ?? 32.0,
        // Optional spline path points for 'spline_chain' placement
        points: Array.isArray(Overrides.points) ? Overrides.points.map(P => P.slice()) : []
    };
}

/*==========================================================================================================================================
                                     PLACEMENT GENERATOR (SINGLE / ARRAY / SCATTER / SPINE)
==========================================================================================================================================*/
/**
 * Expands a `landform_primitive` layer into concrete deterministic instances `{ cx, cz, radius, length, height, azRad, cosA, sinA, seed, minX, maxX, minZ, maxZ }`.
 * Shared identically by 2.5D evaluation, 3D Volumetric SDF bricks, and 3D Viewport Gizmos!
 */
export function BuildLandformInstances(Layer)
{
    const Spec = GetLandformArchetype(Layer.archetype);
    const Mode = Layer.placementMode || 'single';
    const Seed = (Layer.seed | 0) || 4029;

    const BaseCx = Number(Layer.centerX) || 0.0;
    const BaseCz = Number(Layer.centerZ) || 0.0;
    const BaseR = Math.max(16.0, Number(Layer.radiusM) || 240.0);
    const BaseL = Spec.elongated ? Math.max(BaseR * 0.65, Number(Layer.lengthM) || BaseR * 1.5) : BaseR;
    const BaseH = Math.max(4.0, Number(Layer.heightM) || 140.0);
    const BaseAzRad = (Number(Layer.azimuthDeg) || 0.0) * DEG2RAD;

    const MakeInst = (Cx, Cz, Rad, Len, Ht, AzRad, InstSeed) =>
    {
        const CosA = Math.cos(AzRad), SinA = Math.sin(AzRad);
        // Conservative world AABB accounting for roughness/meander/horns
        const Reach = Math.hypot(Len, Rad) * 1.28 + 24.0;
        return {
            cx: Cx, cz: Cz,
            radius: Rad, length: Len, height: Ht,
            azRad: AzRad, cosA: CosA, sinA: SinA,
            seed: InstSeed,
            reach: Reach,
            minX: Cx - Reach, maxX: Cx + Reach,
            minZ: Cz - Reach, maxZ: Cz + Reach
        };
    };

    if (Mode === 'single')
    {
        return [MakeInst(BaseCx, BaseCz, BaseR, BaseL, BaseH, BaseAzRad, Seed)];
    }

    const Count = Clamp(Math.round(Number(Layer.instanceCount) || 5), 2, 24);
    const SizeVar = Clamp(Number(Layer.sizeVariance) ?? 0.28, 0.0, 0.78);
    const AngJitRad = Clamp(Number(Layer.angleJitter) ?? 32.0, 0.0, 180.0) * DEG2RAD;
    const Falloff = Clamp(Number(Layer.scaleFalloff) ?? 0.35, 0.0, 0.92);
    const LatJit = Clamp(Number(Layer.lateralJitter) ?? 0.24, 0.0, 1.0);
    const Instances = [];

    if (Mode === 'range_array')
    {
        const Spacing = Math.max(24.0, Number(Layer.arraySpacingM) || BaseR * 0.85);
        const DirX = Math.cos(BaseAzRad), DirZ = Math.sin(BaseAzRad);
        const PerpX = -DirZ, PerpZ = DirX;
        const HalfSpan = (Count - 1) * 0.5;
        for (let I = 0; I < Count; ++I)
        {
            const Norm = HalfSpan > 0 ? (I - HalfSpan) / HalfSpan : 0.0; // -1..+1
            const EnvScale = 1.0 - Falloff * Math.abs(Norm);
            const H1 = Hash1(I * 17 + 1, Seed) * 2.0 - 1.0;
            const H2 = Hash1(I * 17 + 5, Seed) * 2.0 - 1.0;
            const H3 = Hash1(I * 17 + 11, Seed) * 2.0 - 1.0;
            const Scale = Math.max(0.28, EnvScale * (1.0 + H1 * SizeVar));
            const Along = (I - HalfSpan) * Spacing;
            const Lateral = H2 * LatJit * BaseR * 0.75;
            const Cx = BaseCx + DirX * Along + PerpX * Lateral;
            const Cz = BaseCz + DirZ * Along + PerpZ * Lateral;
            const Az = BaseAzRad + H3 * AngJitRad;
            Instances.push(MakeInst(Cx, Cz, BaseR * Scale, BaseL * Scale, BaseH * Scale, Az, Seed + I * 193));
        }
        return Instances;
    }

    if (Mode === 'spline_chain')
    {
        // Build default S-curve around center if no explicit points were authored yet
        let Pts = Layer.points;
        if (!Array.isArray(Pts) || Pts.length < 2)
        {
            const Span = Math.max(BaseL, BaseR) * 1.45;
            const Dx = Math.cos(BaseAzRad), Dz = Math.sin(BaseAzRad);
            const Px = -Dz, Pz = Dx;
            Pts = [
                [BaseCx - Dx * Span, BaseCz - Dz * Span],
                [BaseCx - Dx * Span * 0.3 + Px * Span * 0.28, BaseCz - Dz * Span * 0.3 + Pz * Span * 0.28],
                [BaseCx + Dx * Span * 0.3 - Px * Span * 0.26, BaseCz + Dz * Span * 0.3 - Pz * Span * 0.26],
                [BaseCx + Dx * Span, BaseCz + Dz * Span]
            ];
        }
        // Sample Count evenly spaced stations along the polyline
        const CumLen = [0];
        let TotalLen = 0;
        for (let I = 1; I < Pts.length; ++I)
        {
            TotalLen += Math.hypot(Pts[I][0] - Pts[I - 1][0], Pts[I][1] - Pts[I - 1][1]);
            CumLen.push(TotalLen);
        }
        TotalLen = Math.max(1e-3, TotalLen);
        for (let I = 0; I < Count; ++I)
        {
            const T = Count > 1 ? I / (Count - 1) : 0.5;
            const TargetD = T * TotalLen;
            let Seg = 0;
            while (Seg < CumLen.length - 2 && CumLen[Seg + 1] < TargetD) Seg++;
            const SegLen = Math.max(1e-4, CumLen[Seg + 1] - CumLen[Seg]);
            const LocalT = Clamp((TargetD - CumLen[Seg]) / SegLen, 0.0, 1.0);
            const P0 = Pts[Seg], P1 = Pts[Seg + 1];
            const Cx = Mix(P0[0], P1[0], LocalT);
            const Cz = Mix(P0[1], P1[1], LocalT);
            const TangAz = Math.atan2(P1[1] - P0[1], P1[0] - P0[0]);
            const Norm = (T - 0.5) * 2.0;
            const EnvScale = 1.0 - Falloff * Math.abs(Norm);
            const H1 = Hash1(I * 29 + 3, Seed) * 2.0 - 1.0;
            const H2 = Hash1(I * 29 + 9, Seed) * 2.0 - 1.0;
            const Scale = Math.max(0.28, EnvScale * (1.0 + H1 * SizeVar));
            Instances.push(MakeInst(Cx, Cz, BaseR * Scale, BaseL * Scale, BaseH * Scale, TangAz + H2 * AngJitRad * 0.45, Seed + I * 227));
        }
        return Instances;
    }

    // 'scatter_field': golden-angle phyllotaxis + deterministic jitter for natural spacing without clumps!
    const Spread = Math.max(BaseR * 0.8, Number(Layer.scatterSpreadM) || 460.0);
    const GoldenAngle = 2.399963229728653;
    for (let I = 0; I < Count; ++I)
    {
        const Frac = (I + 0.5) / Count;
        const RDist = Math.sqrt(Frac) * Spread;
        const Ang = I * GoldenAngle + Hash1(I * 31 + 2, Seed) * 0.95;
        const Jx = (Hash1(I * 31 + 7, Seed) - 0.5) * Spread * 0.24 * LatJit;
        const Jz = (Hash1(I * 31 + 13, Seed) - 0.5) * Spread * 0.24 * LatJit;
        const Cx = BaseCx + Math.cos(Ang) * RDist + Jx;
        const Cz = BaseCz + Math.sin(Ang) * RDist + Jz;
        const H1 = Hash1(I * 31 + 19, Seed) * 2.0 - 1.0;
        const H2 = Hash1(I * 31 + 23, Seed) * 2.0 - 1.0;
        const Scale = Math.max(0.30, 1.0 + H1 * SizeVar);
        const Az = BaseAzRad + H2 * AngJitRad;
        Instances.push(MakeInst(Cx, Cz, BaseR * Scale, BaseL * Scale, BaseH * Scale, Az, Seed + I * 251));
    }
    return Instances;
}

/*==========================================================================================================================================
                                    ANALYTIC 2.5D SIGNED PROFILE EVALUATOR (ALL 25 ARCHETYPES)
==========================================================================================================================================*/
/**
 * Evaluates one landform instance at world `(Wx, Wz)`.
 * Returns `{ deltaM, env, waterHint }`:
 * - `deltaM`: signed meters contribution (`>0` uplift / carve depth depending on archetype & combine; `<0` crater/rift depression)
 * - `env`: smooth support envelope in `[0..1]` (`0` strictly outside footprint for zero-leakage smooth CSG)
 * - `waterHint`: `[0..1]` lagoon / cenote / fjord channel water tint hint
 */
export function EvaluateLandformInstanceAt(Layer, Inst, Wx, Wz)
{
    if (Wx < Inst.minX || Wx > Inst.maxX || Wz < Inst.minZ || Wz > Inst.maxZ)
    {
        return null;
    }

    const Dx = Wx - Inst.cx;
    const Dz = Wz - Inst.cz;
    // Local coords: Lx along strike/wind axis, Lz across transverse axis
    let Lx = Dx * Inst.cosA + Dz * Inst.sinA;
    let Lz = -Dx * Inst.sinA + Dz * Inst.cosA;

    const Rad = Inst.radius;
    const Len = Inst.length;
    const Ht = Inst.height;
    const Rough = Clamp(Number(Layer.detailRoughness) ?? 0.20, 0.0, 1.0);
    const Seed = Inst.seed;

    // Subtle multi-octave coordinate warp & micro-texture when detailRoughness > 0
    let MicroN = 0.0;
    if (Rough > 0.004)
    {
        const InvS = 2.15 / Math.max(24.0, Math.min(Rad, Len));
        const WxN = FastFbm2D(Lx * InvS + 3.1, Lz * InvS - 1.7, Seed + 17, 3);
        const WzN = FastFbm2D(Lx * InvS - 5.3, Lz * InvS + 4.2, Seed + 53, 3);
        const WarpAmp = Rough * Math.min(Rad, Len) * 0.14;
        Lx += WxN * WarpAmp;
        Lz += WzN * WarpAmp;
        MicroN = FastFbm2D(Lx * InvS * 2.1, Lz * InvS * 2.1, Seed + 101, 2) * Rough;
    }

    const Arch = Layer.archetype || 'stratovolcano';
    const Gamma = Clamp(Number(Layer.profileCurve) || 1.25, 0.25, 2.8);
    const Flutes = Math.max(0, Math.round(Number(Layer.radialFlutes) || 0));
    const FluteDepth = Clamp(Number(Layer.fluteDepth) ?? 0.40, 0.0, 1.0);
    const Sharp = Clamp(Number(Layer.ridgeSharpness) ?? 0.72, 0.0, 1.0);
    const CraterR = Clamp(Number(Layer.craterRadius) ?? 0.28, 0.05, 0.78);
    const CraterD = Clamp(Number(Layer.craterDepth) ?? 0.45, 0.0, 1.3);
    const RimH = Clamp(Number(Layer.rimLipHeight) ?? 0.20, 0.0, 0.90);
    const Resurg = Clamp(Number(Layer.resurgentDome) ?? 0.18, 0.0, 0.75);
    const BreachRad = (Number(Layer.breachAngleDeg) || 0.0) * DEG2RAD;
    const Asym = Clamp(Number(Layer.asymmetry) ?? 0.40, 0.0, 1.0);
    const FpPow = Clamp(Number(Layer.footprintPower) ?? 3.2, 1.5, 8.0);
    const Steep = Clamp(Number(Layer.cliffSteepness) ?? 0.85, 0.2, 1.0);
    const Talus = Clamp(Number(Layer.talusApron) ?? 0.48, 0.0, 1.0);
    const StrataN = Math.max(0, Math.round(Number(Layer.strataSteps) || 0));
    const DipDeg = Clamp(Number(Layer.dipTiltDeg) ?? 20.0, 1.0, 42.0);
    const FlatF = Clamp(Number(Layer.flatFloor) ?? 0.40, 0.0, 0.85);
    const Meander = Clamp(Number(Layer.meanderAmp) ?? 0.34, 0.0, 1.0);
    const Folds = Clamp(Number(Layer.foldCount) || 4, 1, 12);
    const HornL = Clamp(Number(Layer.hornLength) ?? 1.0, 0.2, 1.9);

    const ApplyStrataSteps = (HNorm, Steps) =>
    {
        if (Steps < 1 || HNorm <= 0.001 || HNorm >= 0.999) return HNorm;
        const Ph = HNorm * Steps;
        const Fl = Math.floor(Ph);
        const Fr = Ph - Fl;
        const Stepped = Mix(Fr, Smoothstep(0.18, 0.82, Fr), 0.78);
        return (Fl + Stepped) / Steps;
    };

    const U = Lx / Len;
    const V = Lz / Rad;
    const R = Math.hypot(Lx, Lz) / Rad;
    const Theta = Math.atan2(Lz, Lx);

    let NormH = 0.0;
    let Env = 0.0;
    let WaterHint = 0.0;

    switch (Arch)
    {
        /*========================================== FAMILY 1: PEAKS & VOLCANOES ==========================================*/
        case 'alpine_horn':
        {
            if (R >= 1.15) return null;
            let REff = R;
            if (Flutes >= 2 && FluteDepth > 0.01)
            {
                const Rib = Math.pow(Math.abs(Math.cos(Theta * Flutes * 0.5)), Mix(0.8, 3.0, Sharp));
                // Expand along arêtes, scoop inward inside glacial cirques!
                REff = R / Math.max(0.38, 1.0 + FluteDepth * (Rib * 0.42 - 0.24));
            }
            if (REff >= 1.0) return null;
            const Base = Math.pow(1.0 - REff, Gamma);
            const SummitSpire = Math.pow(Math.max(0.0, 1.0 - REff * 1.15), Mix(1.2, 2.8, Sharp)) * 0.22 * Sharp;
            NormH = Clamp(Base + SummitSpire + MicroN * 0.14 * Base, 0.0, 1.35);
            Env = 1.0 - Smoothstep(0.78, 1.0, REff);
            break;
        }

        case 'stratovolcano':
        {
            if (R >= 1.05) return null;
            const Cone = Math.pow(Math.max(0.0, 1.0 - R), Gamma);
            // Radial pyroclastic erosion gullies on mid-lower flanks
            let Gully = 0.0;
            if (Flutes >= 2 && FluteDepth > 0.01)
            {
                const FlankMask = Smoothstep(CraterR * 1.05, CraterR * 1.6 + 0.12, R) * (1.0 - Smoothstep(0.75, 1.0, R));
                Gully = -FluteDepth * 0.14 * FlankMask * (0.5 - 0.5 * Math.cos(Theta * Flutes));
            }
            // Summit caldera rim collar + bowl excavation + central resurgent lava dome
            const RimW = 0.11 + 0.07 * CraterR;
            const Rim = RimH * Math.exp(-Math.pow((R - CraterR) / RimW, 2.0));
            const InsideT = 1.0 - Smoothstep(0.0, CraterR, R);
            const Bowl = -CraterD * InsideT * (1.0 - 0.28 * Math.pow(Math.min(1.0, R / Math.max(0.04, CraterR)), 2.0));
            const Dome = Resurg * Math.exp(-Math.pow(R / Math.max(0.05, CraterR * 0.36), 2.0));

            NormH = Cone + Gully + Rim + Bowl + Dome + MicroN * 0.10 * (1.0 - R);
            Env = 1.0 - Smoothstep(0.84, 1.02, R);
            if (R < CraterR * 0.72 && CraterD > 0.32)
            {
                WaterHint = Smoothstep(CraterR * 0.72, CraterR * 0.15, R) * Clamp((CraterD - 0.32) * 1.5, 0.0, 0.85);
            }
            break;
        }

        case 'shield_volcano':
        {
            if (R >= 1.06) return null;
            let RMod = R;
            if (Flutes >= 2 && FluteDepth > 0.01)
            {
                const Lobe = Math.cos(Theta * Flutes) * 0.5 + 0.5;
                RMod = R / (1.0 + FluteDepth * 0.18 * (Lobe - 0.5));
            }
            if (RMod >= 1.0) return null;
            const Shield = Math.pow(Math.max(0.0, 1.0 - RMod * RMod), Math.max(0.45, Gamma * 0.72));
            const Pit = -CraterD * (1.0 - Smoothstep(CraterR * 0.65, CraterR, R));
            NormH = Shield + Pit + MicroN * 0.08 * Shield;
            Env = 1.0 - Smoothstep(0.82, 1.0, RMod);
            break;
        }

        case 'batholith_dome':
        {
            if (R >= 1.02) return null;
            let Dome = Math.pow(Math.max(0.0, 1.0 - R * R), Math.max(0.32, Gamma * 0.55));
            // Optional Yosemite Half-Dome glacial shear plane on the +Lx side
            if (Asym > 0.02)
            {
                const CutX = Mix(0.95, 0.05, Asym);
                const EdgeW = Mix(0.28, 0.035, Steep);
                const ShearKeep = 1.0 - Smoothstep(CutX - EdgeW, CutX + EdgeW, Lx / Rad);
                Dome *= ShearKeep;
            }
            NormH = Dome + MicroN * 0.09 * Dome;
            Env = 1.0 - Smoothstep(0.84, 1.0, R);
            break;
        }

        case 'cinder_cone':
        {
            if (R >= 1.02) return null;
            const TruncR = Math.max(0.0, (R - CraterR) / Math.max(0.15, 1.0 - CraterR));
            let Cone = R <= CraterR ? 1.0 : Math.pow(Math.max(0.0, 1.0 - TruncR), Gamma);
            const Rim = RimH * Math.exp(-Math.pow((R - CraterR) / 0.11, 2.0));
            const Bowl = -CraterD * (1.0 - Smoothstep(0.0, CraterR, R));
            let Val = Cone + Rim + Bowl;
            // Optional breached crater spillway notch along BreachRad
            if (Asym > 0.03)
            {
                let DAng = Math.atan2(Math.sin(Theta - BreachRad), Math.cos(Theta - BreachRad));
                const NotchW = Mix(0.16, 0.55, Asym);
                const AngMask = 1.0 - Smoothstep(0.0, NotchW, Math.abs(DAng));
                const RadMask = Smoothstep(CraterR * 0.25, CraterR * 0.9, R) * (1.0 - Smoothstep(0.72, 1.0, R));
                Val -= AngMask * RadMask * (0.55 * Asym + CraterD * 0.5);
            }
            NormH = Val + MicroN * 0.10 * (1.0 - R);
            Env = 1.0 - Smoothstep(0.84, 1.0, R);
            break;
        }

        /*========================================== FAMILY 2: PLATEAUS & MESAS ==========================================*/
        case 'flat_mesa':
        {
            const Ax = Math.abs(Lx) / Rad;
            const Az = Math.abs(Lz) / Rad;
            const RP = Math.pow(Math.pow(Ax, FpPow) + Math.pow(Az, FpPow), 1.0 / FpPow);
            if (RP >= 1.04) return null;
            const CapR = Mix(0.76, 0.50, Talus);
            const CliffW = Mix(0.26, 0.035, Steep);
            const CliffDrop = 1.0 - Smoothstep(CapR - CliffW * 0.5, CapR + CliffW, RP);
            const TalusH = Talus * 0.36 * Math.pow(Math.max(0.0, 1.0 - Smoothstep(CapR, 1.0, RP)), 1.35);
            let Val = Math.max(CliffDrop, TalusH);
            if (StrataN >= 1 && RP > CapR - CliffW)
            {
                Val = ApplyStrataSteps(Val, StrataN);
            }
            NormH = Clamp(Val + MicroN * 0.07 * (RP < CapR ? 0.45 : 1.0), 0.0, 1.12);
            Env = 1.0 - Smoothstep(0.86, 1.02, RP);
            break;
        }

        case 'stepped_butte':
        {
            const Ax = Math.abs(Lx) / Rad;
            const Az = Math.abs(Lz) / Rad;
            const RP = Math.pow(Math.pow(Ax, FpPow) + Math.pow(Az, FpPow), 1.0 / FpPow);
            if (RP >= 1.04) return null;
            const CrownR = 0.28;
            const CliffW = Mix(0.22, 0.035, Steep);
            const Crown = 1.0 - Smoothstep(CrownR, CrownR + CliffW, RP);
            const MidSlope = Math.pow(Math.max(0.0, 1.0 - Smoothstep(CrownR * 0.85, 1.0, RP)), Mix(0.85, 1.55, 1.0 - Talus));
            let Val = Math.max(Crown, MidSlope * (0.72 + 0.22 * Talus));
            Val = ApplyStrataSteps(Val, Math.max(2, StrataN));
            NormH = Clamp(Val + MicroN * 0.08 * Val, 0.0, 1.12);
            Env = 1.0 - Smoothstep(0.86, 1.02, RP);
            break;
        }

        case 'tilted_cuesta':
        {
            if (Math.abs(U) >= 1.04 || Math.abs(V) >= 1.04) return null;
            const EndEnv = 1.0 - Smoothstep(0.68, 1.0, Math.abs(U));
            // Crest sits near V = 0.22; V < 0.22 is gentle dip slope, V > 0.22 is sheer scarp cliff + talus
            const CrestV = Mix(0.10, 0.36, Clamp(DipDeg / 40.0, 0.0, 1.0));
            let Cross = 0.0;
            if (V <= CrestV)
            {
                const DipT = Clamp((V + 1.0) / Math.max(0.15, CrestV + 1.0), 0.0, 1.0);
                Cross = Math.pow(DipT, Mix(0.75, 1.85, Clamp(DipDeg / 40.0, 0.0, 1.0)));
            }
            else
            {
                const ScarpW = Mix(0.32, 0.05, Steep);
                const Scarp = 1.0 - Smoothstep(CrestV, CrestV + ScarpW, V);
                const Apron = Talus * 0.38 * (1.0 - Smoothstep(CrestV, 1.0, V));
                Cross = Math.max(Scarp, Apron);
            }
            NormH = Clamp(Cross * EndEnv + MicroN * 0.09 * Cross * EndEnv, 0.0, 1.15);
            Env = EndEnv * (1.0 - Smoothstep(0.84, 1.02, Math.abs(V)));
            break;
        }

        case 'alluvial_bench':
        {
            // Fan radiates from apex U = -0.82 toward U = +0.95
            const FanT = (U + 0.85) / 1.80;
            if (FanT < -0.08 || FanT > 1.04) return null;
            const HalfFanW = Mix(0.16, 1.0, Smoothstep(-0.05, 0.92, FanT));
            const Lat = Math.abs(V) / Math.max(0.08, HalfFanW);
            if (Lat >= 1.04) return null;
            const RadialProfile = Smoothstep(-0.06, 0.14, FanT) * Math.pow(Math.max(0.0, 1.0 - Math.max(0.0, FanT)), 0.72);
            const CrossProfile = 1.0 - Smoothstep(0.55, 1.0, Lat);
            let Lobe = 1.0;
            if (Flutes >= 2 && FluteDepth > 0.01)
            {
                const FanAng = Math.atan2(V, FanT + 0.12);
                Lobe = 1.0 + FluteDepth * 0.18 * Math.cos(FanAng * Flutes * 3.0);
            }
            NormH = Clamp(RadialProfile * CrossProfile * Lobe + MicroN * 0.07 * CrossProfile, 0.0, 1.15);
            Env = Smoothstep(-0.06, 0.08, FanT) * (1.0 - Smoothstep(0.86, 1.02, FanT)) * (1.0 - Smoothstep(0.82, 1.02, Lat));
            break;
        }

        /*========================================== FAMILY 3: VALLEYS & CANYONS ==========================================*/
        case 'v_gorge':
        {
            if (Math.abs(U) >= 1.04) return null;
            const ZShift = Math.sin(U * Math.PI * 1.85) * 0.72 * Meander;
            const Lat = Math.abs(V - ZShift);
            if (Lat >= 1.05) return null;
            const EndEnv = 1.0 - Smoothstep(0.70, 1.02, Math.abs(U));
            const Gorge = Math.pow(Math.max(0.0, 1.0 - Lat), Gamma) * EndEnv;
            NormH = Clamp(Gorge + MicroN * 0.08 * Gorge, 0.0, 1.15);
            Env = EndEnv * (1.0 - Smoothstep(0.84, 1.02, Lat));
            if (Lat < 0.22 && EndEnv > 0.25) WaterHint = (1.0 - Lat / 0.22) * EndEnv * 0.8;
            break;
        }

        case 'u_glacial_valley':
        {
            if (Math.abs(U) >= 1.04) return null;
            const ZShift = Math.sin(U * Math.PI * 1.45) * 0.55 * Meander;
            let Lat = Math.abs(V - ZShift);
            if (Flutes >= 2 && FluteDepth > 0.01)
            {
                // Truncated glacial spurs / hanging valleys along the walls
                Lat /= Math.max(0.65, 1.0 + FluteDepth * 0.16 * Math.sin(U * Math.PI * Flutes));
            }
            if (Lat >= 1.05) return null;
            const EndEnv = 1.0 - Smoothstep(0.72, 1.02, Math.abs(U));
            const WallT = Clamp((Lat - FlatF) / Math.max(0.08, 1.0 - FlatF), 0.0, 1.0);
            const UProfile = (1.0 - WallT * WallT) * EndEnv;
            NormH = Clamp(UProfile + MicroN * 0.06 * UProfile, 0.0, 1.12);
            Env = EndEnv * (1.0 - Smoothstep(0.84, 1.02, Lat));
            if (Lat < FlatF * 0.85 && EndEnv > 0.25) WaterHint = Smoothstep(FlatF * 0.85, FlatF * 0.2, Lat) * EndEnv * 0.85;
            break;
        }

        case 'slot_canyon':
        {
            if (Math.abs(U) >= 1.04) return null;
            const ZShift = (Math.sin(U * Math.PI * 2.6) * 0.85 + Math.sin(U * Math.PI * 5.2 + 0.8) * 0.22) * Meander;
            const Lat = Math.abs(V - ZShift);
            if (Lat >= 1.08) return null;
            const EndEnv = 1.0 - Smoothstep(0.74, 1.02, Math.abs(U));
            const SlotProfile = (1.0 - Smoothstep(FlatF, 0.96, Lat)) * EndEnv;
            NormH = Clamp(SlotProfile + MicroN * 0.07 * SlotProfile, 0.0, 1.12);
            Env = EndEnv * (1.0 - Smoothstep(0.84, 1.04, Lat));
            break;
        }

        case 'rift_graben':
        {
            if (Math.abs(U) >= 1.04 || Math.abs(V) >= 1.12) return null;
            const EndEnv = 1.0 - Smoothstep(0.72, 1.02, Math.abs(U));
            const AbsV = Math.abs(V);
            const WallW = Mix(0.28, 0.06, Steep);
            const RiftEdge = Mix(0.32, 0.62, FlatF);
            // Down-dropped rift floor (-1) + stepped fault escarpment + uplifted horst shoulders (+RimH)
            let Drop = 1.0 - Smoothstep(RiftEdge - WallW * 0.3, RiftEdge + WallW, AbsV);
            if (StrataN >= 1 && AbsV > RiftEdge - WallW * 0.3 && AbsV < RiftEdge + WallW)
            {
                Drop = ApplyStrataSteps(Drop, StrataN);
            }
            const Shoulder = RimH * Math.exp(-Math.pow((AbsV - (RiftEdge + WallW * 1.15)) / 0.16, 2.0));
            NormH = (-Drop + Shoulder) * EndEnv + MicroN * 0.07 * EndEnv;
            Env = EndEnv * (1.0 - Smoothstep(0.92, 1.10, AbsV));
            break;
        }

        /*========================================== FAMILY 4: RIDGES, FAULTS & FOLDS ==========================================*/
        case 'thrust_scarp':
        {
            if (Math.abs(U) >= 1.04 || Math.abs(V) >= 1.04) return null;
            const EndEnv = 1.0 - Smoothstep(0.68, 1.02, Math.abs(U));
            const ScarpW = Mix(0.34, 0.04, Steep);
            const Rise = Smoothstep(-ScarpW, ScarpW, V);
            const BackDecay = V > 0.0 ? Math.pow(Math.max(0.0, 1.0 - V), Math.max(0.35, Gamma * 0.55)) : 1.0;
            const Rollover = Asym * 0.32 * Math.exp(-Math.pow((V - ScarpW * 1.4) / 0.24, 2.0));
            const Val = (Rise * BackDecay + Rollover) * EndEnv;
            NormH = Clamp(Val + MicroN * 0.09 * Val, 0.0, 1.35);
            Env = EndEnv * (1.0 - Smoothstep(0.84, 1.02, Math.abs(V)));
            break;
        }

        case 'fold_belt':
        {
            const OvalR = Math.hypot(U, V);
            if (OvalR >= 1.04) return null;
            const OvalEnv = 1.0 - Smoothstep(0.66, 1.02, OvalR);
            const Bow = Math.sin(U * Math.PI) * 0.42 * Meander;
            const Phase = (V + Bow) * Folds * Math.PI;
            // Asymmetric fold wave (overturned folds when Asym > 0)
            const SkewWave = Math.sin(Phase + Asym * 0.65 * Math.sin(Phase));
            const Wave01 = Math.pow(Clamp(SkewWave * 0.5 + 0.5, 0.0, 1.0), Gamma);
            NormH = Clamp(Wave01 * OvalEnv + MicroN * 0.08 * OvalEnv, 0.0, 1.18);
            Env = OvalEnv;
            break;
        }

        case 'hogback_range':
        {
            if (Math.abs(U) >= 1.04 || Math.abs(V) >= 1.04) return null;
            const EndEnv = 1.0 - Smoothstep(0.70, 1.02, Math.abs(U));
            const DipSkew = Clamp(DipDeg / 42.0, 0.1, 0.95);
            // Asymmetric triangular cross-section (steep scarp vs tilted flatiron face)
            const CrestV = Mix(-0.15, 0.32, DipSkew);
            const CrossDist = V < CrestV
                ? (CrestV - V) / Math.max(0.15, 1.0 + CrestV)
                : (V - CrestV) / Math.max(0.15, 1.0 - CrestV);
            let Ridge = Math.pow(Math.max(0.0, 1.0 - CrossDist), Mix(1.0, 2.3, Sharp));
            if (Flutes >= 2 && FluteDepth > 0.01)
            {
                // Transverse flatiron water-gap notches along strike
                const Rib = Math.pow(Math.abs(Math.sin(U * Math.PI * Flutes * 0.5)), Mix(0.6, 1.8, Sharp));
                Ridge *= Mix(1.0, 0.32 + 0.68 * Rib, FluteDepth);
            }
            NormH = Clamp(Ridge * EndEnv + MicroN * 0.10 * Ridge * EndEnv, 0.0, 1.18);
            Env = EndEnv * (1.0 - Smoothstep(0.84, 1.02, Math.abs(V)));
            break;
        }

        case 'knife_arete':
        {
            if (Math.abs(U) >= 1.04) return null;
            const ZShift = Math.sin(U * Math.PI * 1.65) * 0.58 * Meander;
            const Lat = Math.abs(V - ZShift);
            if (Lat >= 1.04) return null;
            const EndEnv = 1.0 - Smoothstep(0.70, 1.02, Math.abs(U));
            // Concave glacial faces meeting at razor-sharp arête spine + gentle col saddles
            const ColWave = 0.86 + 0.14 * Math.cos(U * Math.PI * 3.0);
            const Cross = Math.pow(Math.max(0.0, 1.0 - Lat), Gamma * Mix(0.85, 1.65, Sharp));
            NormH = Clamp(Cross * ColWave * EndEnv + MicroN * 0.10 * Cross * EndEnv, 0.0, 1.22);
            Env = EndEnv * (1.0 - Smoothstep(0.84, 1.02, Lat));
            break;
        }

        /*========================================== FAMILY 5: AEOLIAN, KARST & IMPACT ==========================================*/
        case 'barchan_dune':
        {
            if (Math.abs(V) >= 1.04 || U < -1.06 || U > 1.15) return null;
            // Parabolic crescent crest curving downwind (+U) into two sweeping horns!
            const V2 = V * V;
            const CrestU = -0.22 + HornL * 0.78 * V2;
            const WidthScale = Math.max(0.12, 1.0 - V2);
            const Du = U - CrestU;
            // Windward stoss slope (Du < 0) is long & gentle (12 deg); leeward slipface (Du > 0) is steep (34 deg)
            const StossSpan = 0.78 * WidthScale + 0.14;
            const SlipSpan = Mix(0.42, 0.14, Sharp) * WidthScale + 0.05;
            let Dune = 0.0;
            if (Du <= 0.0)
            {
                const T = Clamp(1.0 + Du / StossSpan, 0.0, 1.0);
                Dune = Math.pow(T, 0.85) * Math.pow(WidthScale, 0.55);
            }
            else
            {
                const T = Clamp(1.0 - Du / SlipSpan, 0.0, 1.0);
                Dune = Math.pow(T, Mix(1.1, 2.2, Sharp)) * Math.pow(WidthScale, 0.55);
            }
            NormH = Clamp(Dune + MicroN * 0.06 * Dune, 0.0, 1.10);
            Env = Smoothstep(0.0, 0.12, Dune);
            break;
        }

        case 'star_dune':
        {
            if (R >= 1.04) return null;
            const Arms = Math.max(3, Math.min(8, Flutes || 5));
            // Sinuous curving wind-arms radiating from the summit pyramid
            const TwistTheta = Theta + 0.32 * R;
            const ArmRidge = Math.pow(Math.abs(Math.cos(TwistTheta * Arms * 0.5)), Mix(0.9, 2.8, Sharp));
            const Pyramid = Math.pow(Math.max(0.0, 1.0 - R), 1.15);
            const Val = Pyramid * Mix(1.0, 0.35 + 0.75 * ArmRidge, FluteDepth);
            NormH = Clamp(Val + MicroN * 0.06 * Val, 0.0, 1.18);
            Env = 1.0 - Smoothstep(0.84, 1.02, R);
            break;
        }

        case 'transverse_dunes':
        {
            const OvalR = Math.hypot(U, V);
            if (OvalR >= 1.04) return null;
            const OvalEnv = 1.0 - Smoothstep(0.68, 1.02, OvalR);
            const Sinu = Math.sin(V * Math.PI * 1.9) * 0.35 * Meander;
            const Ph = (((U + Sinu) * Folds) % 1.0 + 1.0) % 1.0;
            const PeakT = Mix(0.50, 0.84, Asym); // Asymmetric windward ramp -> steep leeward slipface
            const Wave = Ph < PeakT
                ? Smoothstep(0.0, PeakT, Ph)
                : (1.0 - Smoothstep(PeakT, 1.0, Ph));
            NormH = Clamp(Wave * OvalEnv + MicroN * 0.06 * OvalEnv, 0.0, 1.10);
            Env = OvalEnv;
            break;
        }

        case 'impact_crater':
        {
            if (R >= 1.08) return null;
            const InBowl = R < CraterR;
            let Val = 0.0;
            if (InBowl)
            {
                const T = R / Math.max(0.05, CraterR);
                let Bowl = -CraterD * (1.0 - T * T);
                if (StrataN >= 1 && T > 0.55)
                {
                    const WallNorm = (T - 0.55) / 0.45;
                    const Stepped = ApplyStrataSteps(WallNorm, StrataN);
                    Bowl = Mix(-CraterD * (1.0 - 0.55 * 0.55), RimH, Stepped);
                }
                const Peak = Resurg * Math.exp(-Math.pow(T / 0.24, 2.0));
                Val = Bowl + Peak;
            }
            else
            {
                const OutT = Clamp((R - CraterR) / Math.max(0.10, 1.0 - CraterR), 0.0, 1.0);
                let Ejecta = RimH * Math.pow(1.0 - OutT, 2.35);
                if (Flutes >= 2 && FluteDepth > 0.01)
                {
                    const Rays = 0.5 + 0.5 * Math.cos(Theta * Flutes + Hash1(Flutes, Seed) * TAU);
                    Ejecta *= 1.0 + FluteDepth * 0.55 * Math.pow(Rays, 2.0) * Smoothstep(0.05, 0.45, OutT);
                }
                Val = Ejecta;
            }
            // Smooth rim collar blending
            Val += RimH * 0.28 * Math.exp(-Math.pow((R - CraterR) / 0.075, 2.0));
            NormH = Val + MicroN * 0.08 * (1.0 - Smoothstep(0.75, 1.05, R));
            Env = 1.0 - Smoothstep(0.86, 1.06, R);
            break;
        }

        case 'karst_cenote':
        {
            if (R >= 1.06) return null;
            // Steep vertical limestone collapse sinkhole
            const Shaft = 1.0 - Smoothstep(0.66, 0.96, R);
            NormH = Clamp(Shaft + MicroN * 0.07 * Shaft, 0.0, 1.10);
            Env = 1.0 - Smoothstep(0.84, 1.04, R);
            if (R < 0.72) WaterHint = Smoothstep(0.72, 0.25, R) * 0.92;
            break;
        }

        /*========================================== FAMILY 6: COASTAL & ISLAND FORMS ==========================================*/
        case 'atoll_lagoon':
        {
            if (R >= 1.05) return null;
            const RingCenter = CraterR + (1.0 - CraterR) * 0.26;
            const RingW = Math.max(0.10, (1.0 - CraterR) * 0.42);
            let Ring = (0.55 + RimH * 0.95) * Math.exp(-Math.pow((R - RingCenter) / RingW, 2.0));
            // Navigable tidal pass channel at BreachRad
            if (Asym > 0.03)
            {
                const DAng = Math.atan2(Math.sin(Theta - BreachRad), Math.cos(Theta - BreachRad));
                const PassMask = 1.0 - Smoothstep(0.0, Mix(0.14, 0.55, Asym), Math.abs(DAng));
                Ring *= (1.0 - PassMask * 0.88);
            }
            const Lagoon = -CraterD * (1.0 - Smoothstep(CraterR * 0.65, CraterR * 1.05, R));
            NormH = Ring + Lagoon + MicroN * 0.08 * (1.0 - Smoothstep(0.78, 1.02, R));
            Env = 1.0 - Smoothstep(0.86, 1.03, R);
            if (R < CraterR * 0.92) WaterHint = Smoothstep(CraterR * 0.92, CraterR * 0.25, R) * 0.95;
            break;
        }

        case 'sea_cliff_headland':
        {
            const Ax = Math.abs(U);
            const Az = Math.abs(V);
            const RP = Math.pow(Math.pow(Ax, FpPow) + Math.pow(Az, FpPow), 1.0 / FpPow);
            if (RP >= 1.05) return null;
            const CapR = Mix(0.80, 0.56, Talus);
            const CliffW = Mix(0.24, 0.03, Steep);
            const Cliff = 1.0 - Smoothstep(CapR - CliffW * 0.4, CapR + CliffW, RP);
            // Wave-cut rocky bench platform at shoreline toe
            const Bench = Talus * 0.26 * (1.0 - Smoothstep(0.82, 1.0, RP));
            const Val = Math.max(Cliff, Bench);
            NormH = Clamp(Val + MicroN * 0.09 * Val, 0.0, 1.12);
            Env = 1.0 - Smoothstep(0.88, 1.04, RP);
            break;
        }

        case 'barrier_spit':
        {
            if (Math.abs(U) >= 1.04) return null;
            // Sweeping recurved hook spit along U
            const Hook = (Math.sin(U * Math.PI * 1.1) * 0.55 + Math.pow(Math.max(0.0, U), 2.5) * 0.72) * Meander;
            const Dv = V - Hook;
            if (Math.abs(Dv) >= 1.04) return null;
            const EndEnv = (1.0 - Smoothstep(0.68, 1.02, Math.abs(U))) * (0.75 + 0.25 * (1.0 - U * 0.5));
            const SpanPos = Mix(1.0, 0.52, Asym);
            const SpanNeg = Mix(1.0, 1.38, Asym);
            const Lat = Dv >= 0.0 ? (Dv / SpanPos) : (-Dv / SpanNeg);
            if (Lat >= 1.0) return null;
            const Cross = Math.pow(1.0 - Lat, Gamma);
            NormH = Clamp(Cross * EndEnv + MicroN * 0.06 * Cross * EndEnv, 0.0, 1.10);
            Env = EndEnv * (1.0 - Smoothstep(0.82, 1.0, Lat));
            break;
        }

        default:
            return null;
    }

    if (Env <= 1e-4 && Math.abs(NormH) <= 1e-4) return null;
    return { deltaM: NormH * Ht, env: Env, waterHint: WaterHint };
}

/**
 * Evaluates a `landform_primitive` layer across all its expanded instances at `(Wx, Wz)` and applies
 * exact zero-leakage Composable SDF CSG Combine (`add`, `sub`, `smin`, `smax_sub`, `max`, `min`, `lerp`)!
 */
export function CombineLandformAtPoint(Layer, Instances, Wx, Wz, CurH, BaseTop, SlabBottom, MaskW)
{
    const Spec = GetLandformArchetype(Layer.archetype);
    const Combine = Layer.combine || Spec.defaultCombine || 'smin';
    const BlendK = Math.max(0.0, Number(Layer.blendK) ?? 22.0);

    // Aggregate multiple instances with smooth union (or max magnitude for signed landforms)
    let BestDelta = 0.0;
    let BestEnv = 0.0;
    let Water = 0.0;
    let HitAny = false;

    for (let I = 0; I < Instances.length; ++I)
    {
        const Res = EvaluateLandformInstanceAt(Layer, Instances[I], Wx, Wz);
        if (!Res) continue;
        if (!HitAny)
        {
            BestDelta = Res.deltaM;
            BestEnv = Res.env;
            Water = Res.waterHint;
            HitAny = true;
        }
        else
        {
            if (Spec.signed)
            {
                // Preserve craters/calderas cleanly when multiple signed landforms overlap
                if (Math.abs(Res.deltaM) > Math.abs(BestDelta)) BestDelta = Res.deltaM;
            }
            else if (BlendK > 0.5)
            {
                BestDelta = SdfSmoothMax(BestDelta, Res.deltaM, BlendK * 0.55);
            }
            else
            {
                BestDelta = Math.max(BestDelta, Res.deltaM);
            }
            BestEnv = Math.max(BestEnv, Res.env);
            Water = Math.max(Water, Res.waterHint);
        }
    }

    if (!HitAny || BestEnv <= 1e-4) return { height: CurH, water: 0.0 };

    let TargetH = CurH;
    if (Combine === 'add')
    {
        TargetH = CurH + BestDelta;
    }
    else if (Combine === 'sub')
    {
        TargetH = CurH - BestDelta;
    }
    else if (Combine === 'smin')
    {
        if (BestDelta >= 0.0)
        {
            // Zero-leakage smooth union: when BestEnv -> 0, Cand <= CurH - BlendK so smin === CurH identically!
            const Cand = BaseTop + BestDelta - (1.0 - BestEnv) * (BlendK * 1.25 + 1.0);
            TargetH = SdfSmoothMax(CurH, Cand, BlendK);
        }
        else
        {
            // Negative depression inside signed landforms (e.g. crater bowl / caldera)
            const CarveSurf = CurH + (1.0 - BestEnv) * (BlendK * 1.25 + 1.0) + BestDelta;
            TargetH = SdfSmoothMin(CurH, CarveSurf, BlendK);
        }
    }
    else if (Combine === 'smax_sub')
    {
        // Zero-leakage smooth subtraction (canyons, fjords, cirques, cenotes)
        const CarveAmt = Math.abs(BestDelta);
        const CarveSurf = CurH + (1.0 - BestEnv) * (BlendK * 1.25 + 1.0) - CarveAmt;
        TargetH = SdfSmoothMin(CurH, CarveSurf, BlendK);
    }
    else if (Combine === 'max')
    {
        TargetH = Math.max(CurH, BaseTop + BestDelta);
    }
    else if (Combine === 'min')
    {
        TargetH = Math.min(CurH, BaseTop + BestDelta);
    }
    else if (Combine === 'lerp')
    {
        TargetH = Mix(CurH, BaseTop + BestDelta, BestEnv);
    }

    const NextH = Math.max(SlabBottom + 0.5, Mix(CurH, TargetH, MaskW));
    return { height: NextH, water: Water * MaskW };
}

/*==========================================================================================================================================
                       TRUE-3D VOLUMETRIC SDF HOOKS (OVERHANGING SLOT CANYONS · KARST CENOTES · WAVE-CUT CLIFFS)
==========================================================================================================================================*/
/**
 * Builds localized 3D volumetric SDF carve records for enabled `landform_primitive` layers whose archetype
 * supports true 3D overhangs (`slot_canyon`, `karst_cenote`, `sea_cliff_headland`) and `wallOverhang > 0.02`.
 * Evaluated directly inside `BuildVolumetric3DBricks` / `AppendVolumetric3DBricksMesh` (0 Mesh -> SDF!).
 */
export function CollectLandformVolumetric3DEntries(Region, Rt)
{
    const Out = [];
    const Stack = Region.stack || [];
    const B = Region.bounds;
    const Nx = Rt.nx, Nz = Rt.nz, StepX = Rt.stepX, StepZ = Rt.stepZ;
    const SampleSurfH = (Wx, Wz) =>
    {
        const Gx = Clamp(Math.round((Wx - B.x) / StepX), 0, Nx - 1);
        const Gz = Clamp(Math.round((Wz - B.z) / StepZ), 0, Nz - 1);
        return Rt.heights[Gz * Nx + Gx];
    };

    for (const Layer of Stack)
    {
        if (!Layer || Layer.enabled === false || Layer.type !== 'landform_primitive') continue;
        const Spec = GetLandformArchetype(Layer.archetype);
        if (!Spec.volumetric3D) continue;
        const Overhang = Clamp(Number(Layer.wallOverhang) ?? 0.0, 0.0, 1.0);
        if (Overhang <= 0.02) continue;

        const Instances = BuildLandformInstances(Layer);
        for (const Inst of Instances)
        {
            const SurfY = SampleSurfH(Inst.cx, Inst.cz);
            const PadXZ = Math.max(StepX, StepZ) * 2.5;
            const MinY = Math.max(Rt.slabBottom + 1.0, SurfY - Inst.height * 1.15);
            const MaxY = SurfY + Inst.height * 1.25;
            Out.push({
                archetype: Spec.id,
                inst: Inst,
                overhang: Overhang,
                meander: Clamp(Number(Layer.meanderAmp) ?? 0.5, 0.0, 1.0),
                flatFloor: Clamp(Number(Layer.flatFloor) ?? 0.25, 0.05, 0.85),
                footprintPower: Clamp(Number(Layer.footprintPower) ?? 3.2, 1.5, 8.0),
                talusApron: Clamp(Number(Layer.talusApron) ?? 0.36, 0.0, 1.0),
                seaLevel: Rt.baseTop - 2.0,
                surfY: SurfY,
                blend: Math.max(3.0, Math.min(Inst.radius, Inst.height) * 0.14),
                minX: Inst.minX - PadXZ, maxX: Inst.maxX + PadXZ,
                minY: MinY, maxY: MaxY,
                minZ: Inst.minZ - PadXZ, maxZ: Inst.maxZ + PadXZ
            });
        }
    }
    return Out;
}

/**
 * Evaluates a true-3D volumetric landform cavity SDF at world `(Px, Py, Pz)`.
 * Returns negative inside the carved subterranean overhang cavity, positive outside.
 */
export function EvalLandformVolumetricCavitySdf3D(Entry, Px, Py, Pz)
{
    const Inst = Entry.inst;
    const Dx = Px - Inst.cx;
    const Dz = Pz - Inst.cz;
    const Lx = Dx * Inst.cosA + Dz * Inst.sinA;
    const Lz = -Dx * Inst.sinA + Dz * Inst.cosA;

    const Rad = Inst.radius;
    const Len = Inst.length;
    const Ht = Inst.height;
    const Ov = Entry.overhang;

    if (Entry.archetype === 'slot_canyon')
    {
        const U = Lx / Len;
        if (Math.abs(U) > 1.08) return 1e5;
        // Sinuous gallery meanders laterally with depth Py to create authentic undulating Navajo sandstone overhangs!
        const DepthFrac = Clamp((Entry.surfY + Ht * 0.45 - Py) / Math.max(12.0, Ht), 0.0, 1.0);
        const ZCenter = (Math.sin(U * Math.PI * 2.6) * 0.85 + Math.sin(U * Math.PI * 5.2 + 0.8) * 0.22) * Entry.meander * Rad;
        const DepthWave = Math.sin(DepthFrac * Math.PI * 2.2 + U * 3.5) * Rad * 0.34 * Ov;
        const BulgeHalfW = Rad * (Entry.flatFloor + 0.52 * Ov * Math.sin(DepthFrac * Math.PI));
        const DistLat = Math.abs(Lz - (ZCenter + DepthWave)) - BulgeHalfW;
        const EndDist = (Math.abs(U) - 0.94) * Len;
        const FloorY = Entry.surfY - Ht * 0.35;
        const RoofY = Entry.surfY + Ht * 0.65;
        const VertDist = Math.max(FloorY - Py, Py - RoofY);
        return Math.max(DistLat, EndDist, VertDist);
    }

    if (Entry.archetype === 'karst_cenote')
    {
        // Bell-shaped overhanging limestone cavern widening beneath the surface rim lip!
        const RimY = Entry.surfY + Ht * 0.55;
        const FloorY = Entry.surfY - Ht * 0.45;
        const DepthT = Clamp((RimY - Py) / Math.max(12.0, RimY - FloorY), 0.0, 1.0);
        // Narrower mouth near surface, wider vaulted cavern bell underground!
        const CavernR = Rad * (0.52 + 0.68 * Ov * Smoothstep(0.18, 0.82, DepthT));
        const RadialD = Math.hypot(Lx, Lz) - CavernR;
        const VertD = Math.max(FloorY - Py, Py - (RimY - Ht * 0.14));
        return Math.max(RadialD, VertD);
    }

    if (Entry.archetype === 'sea_cliff_headland')
    {
        // Horizontal wave-cut sea-notch carved inward into the cliff toe near sea level!
        const NotchY = Entry.seaLevel + Ht * 0.16;
        const NotchHalfH = Math.max(5.0, Ht * 0.14 * (0.65 + 0.55 * Ov));
        const Dy = Math.abs(Py - NotchY);
        if (Dy > NotchHalfH * 2.2) return 1e5;

        const P = Entry.footprintPower;
        const Ax = Math.abs(Lx) / Len;
        const Az = Math.abs(Lz) / Rad;
        const RP = Math.pow(Math.pow(Ax, P) + Math.pow(Az, P), 1.0 / P);
        const CapR = Mix(0.80, 0.56, Entry.talusApron);
        // Carve an annular undercut ring around the headland cliff toe (`RP` between `CapR - notchDepth` and `CapR + 0.18`)
        const NotchDepth = 0.24 * Ov;
        const InnerR = CapR - NotchDepth;
        const OuterR = CapR + 0.18;
        const MidR = (InnerR + OuterR) * 0.5;
        const HalfThickR = (OuterR - InnerR) * 0.5;
        const RingD = (Math.abs(RP - MidR) - HalfThickR) * Math.min(Rad, Len);
        const VertD = Dy - NotchHalfH;
        // Elliptical wave-cut notch cross-section
        return Math.max(RingD, VertD);
    }

    return 1e5;
}

/*==========================================================================================================================================
                                    ONE-CLICK BASIC LANDFORM SHOWCASE PRESETS (ANY TERRAIN)
==========================================================================================================================================*/
export const LANDFORM_STARTER_PRESETS = [
    {
        id: 'lf-stratovolcano-island',
        name: 'Stratovolcano + Caldera',
        badge: 'VOLCANO',
        desc: 'Sweeping Mount-Fuji stratovolcano with summit caldera crater, resurgent dome & flanking cinder cone.',
        buildLayers: (B) =>
        {
            const Cx = B.x + B.width * 0.50, Cz = B.z + B.depth * 0.50;
            const S = Math.min(B.width, B.depth);
            return [
                {
                    type: 'landform_primitive',
                    name: 'Stratovolcano Caldera',
                    archetype: 'stratovolcano',
                    combine: 'smin',
                    centerX: Cx, centerZ: Cz,
                    radiusM: Math.round(S * 0.36), heightM: 255,
                    profileCurve: 1.52, radialFlutes: 10, fluteDepth: 0.30,
                    craterRadius: 0.25, craterDepth: 0.48, rimLipHeight: 0.20, resurgentDome: 0.22,
                    detailRoughness: 0.22, blendK: 34,
                    falloff: { mode: 'soft', distance: 120, edgeFloor: 0.05 }
                },
                {
                    type: 'landform_primitive',
                    name: 'Flank Cinder Cone',
                    archetype: 'cinder_cone',
                    combine: 'smin',
                    centerX: Cx + S * 0.22, centerZ: Cz - S * 0.14,
                    radiusM: Math.round(S * 0.15), heightM: 112,
                    craterRadius: 0.32, craterDepth: 0.45, breachAngleDeg: 35, asymmetry: 0.45,
                    detailRoughness: 0.20, blendK: 22,
                    falloff: { mode: 'soft', distance: 90, edgeFloor: 0.05 }
                }
            ];
        }
    },
    {
        id: 'lf-alpine-fjord',
        name: 'Alpine Horns & Glacial Fjord',
        badge: 'ALPINE',
        desc: 'Range of pyramidal Matterhorn peaks bisected by a sweeping U-shaped glacial fjord valley.',
        buildLayers: (B) =>
        {
            const Cx = B.x + B.width * 0.50, Cz = B.z + B.depth * 0.50;
            const S = Math.min(B.width, B.depth);
            return [
                {
                    type: 'landform_primitive',
                    name: 'Alpine Horn Range',
                    archetype: 'alpine_horn',
                    placementMode: 'range_array',
                    combine: 'smin',
                    centerX: Cx, centerZ: Cz,
                    radiusM: Math.round(S * 0.25), heightM: 235,
                    azimuthDeg: 28, instanceCount: 5, arraySpacingM: Math.round(S * 0.17),
                    scaleFalloff: 0.32, lateralJitter: 0.28, sizeVariance: 0.25,
                    profileCurve: 1.45, radialFlutes: 4, fluteDepth: 0.58, ridgeSharpness: 0.78,
                    detailRoughness: 0.25, blendK: 28,
                    falloff: { mode: 'soft', distance: 140, edgeFloor: 0.0 }
                },
                {
                    type: 'landform_primitive',
                    name: 'U-Shaped Glacial Fjord',
                    archetype: 'u_glacial_valley',
                    combine: 'smax_sub',
                    centerX: Cx, centerZ: Cz + S * 0.04,
                    radiusM: Math.round(S * 0.12), lengthM: Math.round(S * 0.46), heightM: 145,
                    azimuthDeg: -58, flatFloor: 0.42, meanderAmp: 0.26, radialFlutes: 5, fluteDepth: 0.25,
                    detailRoughness: 0.18, blendK: 20,
                    falloff: { mode: 'none', distance: 80, edgeFloor: 1.0 }
                }
            ];
        }
    },
    {
        id: 'lf-mesa-slot-canyon',
        name: 'Grand Mesa & 3D Slot Canyon',
        badge: '3D CANYON',
        desc: 'Flat-topped Utah sandstone mesa, stepped monument butte, and true-3D overhanging Navajo slot canyon.',
        buildLayers: (B) =>
        {
            const Cx = B.x + B.width * 0.50, Cz = B.z + B.depth * 0.50;
            const S = Math.min(B.width, B.depth);
            return [
                {
                    type: 'landform_primitive',
                    name: 'Flat-Topped Sandstone Mesa',
                    archetype: 'flat_mesa',
                    combine: 'smin',
                    centerX: Cx - S * 0.08, centerZ: Cz,
                    radiusM: Math.round(S * 0.34), heightM: 165,
                    footprintPower: 3.6, cliffSteepness: 0.88, talusApron: 0.48, strataSteps: 5,
                    detailRoughness: 0.22, blendK: 20,
                    falloff: { mode: 'none', distance: 100, edgeFloor: 1.0 }
                },
                {
                    type: 'landform_primitive',
                    name: 'Stepped Canyon Butte',
                    archetype: 'stepped_butte',
                    combine: 'smin',
                    centerX: Cx + S * 0.26, centerZ: Cz + S * 0.10,
                    radiusM: Math.round(S * 0.16), heightM: 155,
                    footprintPower: 2.6, cliffSteepness: 0.86, talusApron: 0.62, strataSteps: 6,
                    detailRoughness: 0.22, blendK: 18,
                    falloff: { mode: 'none', distance: 100, edgeFloor: 1.0 }
                },
                {
                    type: 'landform_primitive',
                    name: '3D Overhanging Slot Canyon',
                    archetype: 'slot_canyon',
                    combine: 'smax_sub',
                    centerX: Cx - S * 0.08, centerZ: Cz,
                    radiusM: Math.round(S * 0.055), lengthM: Math.round(S * 0.36), heightM: 118,
                    azimuthDeg: 35, flatFloor: 0.22, meanderAmp: 0.62, wallOverhang: 0.68,
                    detailRoughness: 0.20, blendK: 10,
                    falloff: { mode: 'none', distance: 80, edgeFloor: 1.0 }
                }
            ];
        }
    },
    {
        id: 'lf-tectonic-rift-folds',
        name: 'Tectonic Faults, Folds & Hogbacks',
        badge: 'TECTONIC',
        desc: 'Parallel Appalachian fold belt cut by a normal-fault rift graben and flanked by tilted flatiron hogbacks.',
        buildLayers: (B) =>
        {
            const Cx = B.x + B.width * 0.50, Cz = B.z + B.depth * 0.50;
            const S = Math.min(B.width, B.depth);
            return [
                {
                    type: 'landform_primitive',
                    name: 'Appalachian Fold Belt',
                    archetype: 'fold_belt',
                    combine: 'add',
                    centerX: Cx, centerZ: Cz,
                    radiusM: Math.round(S * 0.34), lengthM: Math.round(S * 0.42), heightM: 120,
                    azimuthDeg: 22, foldCount: 5, asymmetry: 0.36, profileCurve: 1.25, meanderAmp: 0.32,
                    detailRoughness: 0.18, blendK: 24,
                    falloff: { mode: 'soft', distance: 150, edgeFloor: 0.0 }
                },
                {
                    type: 'landform_primitive',
                    name: 'Tectonic Rift Graben',
                    archetype: 'rift_graben',
                    combine: 'add',
                    centerX: Cx, centerZ: Cz,
                    radiusM: Math.round(S * 0.15), lengthM: Math.round(S * 0.42), heightM: 92,
                    azimuthDeg: 22, flatFloor: 0.46, cliffSteepness: 0.84, strataSteps: 3, rimLipHeight: 0.36,
                    detailRoughness: 0.16, blendK: 18,
                    falloff: { mode: 'none', distance: 90, edgeFloor: 1.0 }
                }
            ];
        }
    },
    {
        id: 'lf-desert-dunes-crater',
        name: 'Desert Dunes & Impact Crater',
        badge: 'AEOLIAN',
        desc: 'Wind-sculpted crescent barchan dune field, towering pyramidal star dune & ancient meteorite crater.',
        buildLayers: (B) =>
        {
            const Cx = B.x + B.width * 0.50, Cz = B.z + B.depth * 0.50;
            const S = Math.min(B.width, B.depth);
            return [
                {
                    type: 'landform_primitive',
                    name: 'Crescent Barchan Field',
                    archetype: 'barchan_dune',
                    placementMode: 'scatter_field',
                    combine: 'smin',
                    centerX: Cx, centerZ: Cz,
                    radiusM: Math.round(S * 0.13), lengthM: Math.round(S * 0.15), heightM: 52,
                    azimuthDeg: 38, instanceCount: 9, scatterSpreadM: Math.round(S * 0.30),
                    sizeVariance: 0.34, angleJitter: 14, lateralJitter: 0.35,
                    hornLength: 1.10, ridgeSharpness: 0.80,
                    detailRoughness: 0.12, blendK: 18,
                    falloff: { mode: 'soft', distance: 120, edgeFloor: 0.05 }
                },
                {
                    type: 'landform_primitive',
                    name: 'Meteorite Impact Crater',
                    archetype: 'impact_crater',
                    combine: 'add',
                    centerX: Cx - S * 0.16, centerZ: Cz - S * 0.12,
                    radiusM: Math.round(S * 0.22), heightM: 105,
                    craterRadius: 0.52, craterDepth: 0.72, rimLipHeight: 0.44,
                    resurgentDome: 0.26, strataSteps: 2, radialFlutes: 9, fluteDepth: 0.32,
                    detailRoughness: 0.18, blendK: 18,
                    falloff: { mode: 'none', distance: 80, edgeFloor: 1.0 }
                }
            ];
        }
    },
    {
        id: 'lf-coastal-headland-cenote',
        name: '3D Sea-Cliff Headland & Cenote',
        badge: '3D COAST',
        desc: 'Wave-cut overhanging sea-cliff headland, curved coastal barrier spit & true-3D overhanging karst cenote.',
        buildLayers: (B) =>
        {
            const Cx = B.x + B.width * 0.50, Cz = B.z + B.depth * 0.50;
            const S = Math.min(B.width, B.depth);
            return [
                {
                    type: 'landform_primitive',
                    name: '3D Wave-Notch Sea Headland',
                    archetype: 'sea_cliff_headland',
                    combine: 'smin',
                    centerX: Cx - S * 0.04, centerZ: Cz,
                    radiusM: Math.round(S * 0.24), lengthM: Math.round(S * 0.32), heightM: 140,
                    azimuthDeg: 18, footprintPower: 3.4, cliffSteepness: 0.90, talusApron: 0.38, wallOverhang: 0.64,
                    detailRoughness: 0.22, blendK: 20,
                    falloff: { mode: 'none', distance: 90, edgeFloor: 1.0 }
                },
                {
                    type: 'landform_primitive',
                    name: '3D Karst Cenote Sinkhole',
                    archetype: 'karst_cenote',
                    combine: 'smax_sub',
                    centerX: Cx - S * 0.04, centerZ: Cz,
                    radiusM: Math.round(S * 0.075), heightM: 112,
                    wallOverhang: 0.72, detailRoughness: 0.20, blendK: 10,
                    falloff: { mode: 'none', distance: 80, edgeFloor: 1.0 }
                },
                {
                    type: 'landform_primitive',
                    name: 'Coastal Barrier Spit',
                    archetype: 'barrier_spit',
                    combine: 'smin',
                    centerX: Cx + S * 0.22, centerZ: Cz + S * 0.18,
                    radiusM: Math.round(S * 0.07), lengthM: Math.round(S * 0.28), heightM: 38,
                    azimuthDeg: -26, profileCurve: 1.15, asymmetry: 0.52, meanderAmp: 0.56,
                    detailRoughness: 0.14, blendK: 18,
                    falloff: { mode: 'soft', distance: 70, edgeFloor: 0.1 }
                }
            ];
        }
    }
];
