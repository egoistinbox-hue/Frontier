/*==========================================================================================================================================
                                             LANDFORMPRIMITIVES.JS
==========================================================================================================================================*/
// Phase L1 — Universal Parametric SDF Basic Landform Primitives ("Generate Any Landform").
// Every landform archetype exposes an analytic signed profile with granular, un-hardcoded controls:
//   · Peaks, Cones & Volcanoes     · Plateaus, Mesas, Buttes & Terraces
//   · Valleys, Canyons & Grabens   · Linear Ridges, Fault Scarps & Fold Belts
//   · Aeolian, Karst & Impact      · Coastal & Island Forms
// Plus 4 Generator / Placement Modes (Single, 3D Chain, Ridge Range Array, Scatter Field) and
// composable CSG combine semantics (Add / Subtract / Smooth Union / Smooth Subtract / Max / Min / Lerp).

export const Clamp01 = (V) => (V < 0 ? 0 : V > 1 ? 1 : V);
const Clamp = (V, Lo, Hi) => (V < Lo ? Lo : V > Hi ? Hi : V);
const Mix = (A, B, T) => A + (B - A) * T;
const Smoothstep = (E0, E1, X) =>
{
    const T = Clamp01((X - E0) / (E1 - E0 || 1e-6));
    return T * T * (3.0 - 2.0 * T);
};
const DEG = Math.PI / 180.0;

function SmoothMaxPoly(A, B, K)
{
    // ≈ max(A,B) as K→0; blends above the higher argument near equality
    const H = Clamp01(0.5 + (0.5 * (B - A)) / Math.max(1e-4, K));
    return Mix(A, B, H) + K * H * (1.0 - H);
}

function SmoothMinPoly(A, B, K)
{
    // ≈ min(A,B) as K→0; undershoots softly below the lower argument near equality
    const H = Clamp01(0.5 - (0.5 * (B - A)) / Math.max(1e-4, K));
    return Mix(A, B, H) - K * H * (1.0 - H);
}

export { SmoothMaxPoly, SmoothMinPoly };

/*==========================================================================================================================================
                                                     DETERMINISTIC NOISE
==========================================================================================================================================*/
function Hash3(IX, IZ, Seed)
{
    let H = (IX * 374761393 + IZ * 668265263 + Seed * 2246822519) >>> 0;
    H = (H ^ (H >>> 13)) >>> 0;
    H = Math.imul(H, 1274126177) >>> 0;
    return ((H ^ (H >>> 16)) >>> 0) / 4294967295.0;
}

function ValueNoise2(X, Z, Seed)
{
    const IX = Math.floor(X), IZ = Math.floor(Z);
    const FX = X - IX, FZ = Z - IZ;
    const SX = FX * FX * (3 - 2 * FX), SZ = FZ * FZ * (3 - 2 * FZ);
    const A = Hash3(IX, IZ, Seed), B = Hash3(IX + 1, IZ, Seed);
    const C = Hash3(IX, IZ + 1, Seed), D = Hash3(IX + 1, IZ + 1, Seed);
    return Mix(Mix(A, B, SX), Mix(C, D, SX), SZ) * 2.0 - 1.0;
}

function FbmLite(X, Z, Seed, Octaves = 3)
{
    let Sum = 0, Amp = 0.5, F = 1.0, Norm = 0;
    for (let O = 0; O < Octaves; ++O)
    {
        Sum += ValueNoise2(X * F, Z * F, Seed + O * 131) * Amp;
        Norm += Amp;
        Amp *= 0.5;
        F *= 2.03;
    }
    return Sum / Math.max(1e-5, Norm);
}

export function HashRandom(SeedA, SeedB)
{
    return Hash3(SeedA | 0, SeedB | 0, 9176);
}

/*==========================================================================================================================================
                                            FAMILY & PLACEMENT CATALOGS
==========================================================================================================================================*/
export const LANDFORM_FAMILIES = [
    ['Peaks, Cones & Volcanoes', 'peaks'],
    ['Plateaus, Mesas, Buttes & Terraces', 'plateaus'],
    ['Valleys, Canyons, Fjords & Grabens', 'valleys'],
    ['Linear Ridges, Fault Scarps & Fold Belts', 'ridges'],
    ['Aeolian, Karst & Impact Forms', 'aeolian'],
    ['Coastal & Island Forms', 'coastal']
];

export const LANDFORM_PLACEMENT_MODES = [
    ['Single Center Gizmo', 'single'],
    ['3D Spline Chain', 'chain'],
    ['Ridge Range Array', 'range'],
    ['Scatter Field', 'scatter']
];

export const LANDFORM_COMBINE_MODES = [
    ['Add (Uplift)', 'add'],
    ['Subtract (Carve)', 'sub'],
    ['Smooth Union (Alluvial Blend)', 'smooth_add'],
    ['Smooth Subtract (Cirque Carve)', 'smooth_sub'],
    ['Max (Bedrock Piercing)', 'max'],
    ['Min (Clip Plane)', 'min'],
    ['Lerp Mask (Blend Target)', 'lerp']
];

/*==========================================================================================================================================
                                             SHARED CONTROL SPECIFIERS
==========================================================================================================================================*/
const FOOTPRINT_CONTROLS_RADIAL = [
    { key: 'radiusX', label: 'Footprint Radius X', min: 20, max: 3000, step: 10, unit: 'm', decimals: 0 },
    { key: 'radiusZ', label: 'Footprint Radius Z', min: 20, max: 3000, step: 10, unit: 'm', decimals: 0 },
    { key: 'footprintPower', label: 'Footprint Roundness (Circle ↔ Square)', min: 1.0, max: 8.0, step: 0.1, unit: 'n', decimals: 1 },
    { key: 'yawDeg', label: 'Yaw Orientation', min: 0, max: 360, step: 2, unit: '°', decimals: 0 },
    { key: 'featherM', label: 'Edge Feather', min: 0, max: 400, step: 5, unit: 'm', decimals: 0 }
];

const FOOTPRINT_CONTROLS_LINEAR = [
    { key: 'lengthM', label: 'Feature Length (A → B)', min: 60, max: 4000, step: 20, unit: 'm', decimals: 0 },
    { key: 'azimuthDeg', label: 'Strike Azimuth', min: 0, max: 360, step: 2, unit: '°', decimals: 0 },
    { key: 'width', label: 'Half-Width Across Axis', min: 10, max: 900, step: 5, unit: 'm', decimals: 0 },
    { key: 'featherM', label: 'Edge Feather', min: 0, max: 400, step: 5, unit: 'm', decimals: 0 }
];

const PLACEMENT_CONTROLS = [
    { key: 'count', label: 'Instance Count (Range / Scatter / Chain)', min: 1, max: 64, step: 1, unit: 'n', decimals: 0 },
    { key: 'spacingM', label: 'Instance Spacing (Range / Chain)', min: 25, max: 2400, step: 25, unit: 'm', decimals: 0 },
    { key: 'jitter', label: 'Placement Jitter', min: 0, max: 1, step: 0.02, unit: 'w', decimals: 2 },
    { key: 'scaleJitter', label: 'Scale / Rotation Jitter', min: 0, max: 1, step: 0.02, unit: 'w', decimals: 2 }
];

const ROUGHNESS_CTRL = { key: 'roughness', label: 'Surface Roughness', min: 0, max: 1, step: 0.02, unit: 'w', decimals: 2 };

const PEAK_SCULPT_CONTROLS = [
    { key: 'height', label: 'Summit / Cone Height', min: 20, max: 1400, step: 5, unit: 'm', decimals: 0 },
    { key: 'gamma', label: 'Slope Profile (Concave ↔ Convex)', min: 0.35, max: 2.8, step: 0.05, unit: 'γ', decimals: 2 },
    { key: 'fluteCount', label: 'Radial Ridges / Cirque Flutes', min: 0, max: 18, step: 1, unit: 'N', decimals: 0 },
    { key: 'fluteStrength', label: 'Flute / Gully Depth', min: 0, max: 0.5, step: 0.01, unit: 'w', decimals: 2 },
    { key: 'craterRim', label: 'Summit Crater Rim Radius', min: 0, max: 0.8, step: 0.01, unit: 'r', decimals: 2 },
    { key: 'craterDepth', label: 'Crater / Caldera Depth', min: 0, max: 0.55, step: 0.01, unit: 'h', decimals: 2 },
    { key: 'resurgent', label: 'Caldera Resurgent Dome', min: 0, max: 0.5, step: 0.01, unit: 'h', decimals: 2 }
];

const PLATEAU_CONTROLS = [
    { key: 'height', label: 'Caprock Height', min: 10, max: 900, step: 5, unit: 'm', decimals: 0 },
    { key: 'capRadius', label: 'Flat Cap Radius', min: 0.15, max: 0.95, step: 0.01, unit: 'r', decimals: 2 },
    { key: 'cliffSteepness', label: 'Caprock Cliff Steepness', min: 0, max: 1, step: 0.02, unit: 's', decimals: 2 },
    { key: 'talusAngleDeg', label: 'Talus Apron Angle', min: 22, max: 42, step: 0.5, unit: '°', decimals: 1 },
    { key: 'dipTiltDeg', label: 'Dip / Strike Tilt', min: 0, max: 35, step: 0.5, unit: '°', decimals: 1 },
    { key: 'strikeDeg', label: 'Strike Direction', min: 0, max: 360, step: 2, unit: '°', decimals: 0 },
    { key: 'ledgeCount', label: 'Stepped Strata Ledges', min: 0, max: 12, step: 1, unit: 'N', decimals: 0 },
    { key: 'ledgeDepth', label: 'Ledge Bench Depth', min: 0.15, max: 1, step: 0.02, unit: 'w', decimals: 2 }
];

const VALLEY_CONTROLS = [
    { key: 'depth', label: 'Carve Depth', min: 3, max: 420, step: 2, unit: 'm', decimals: 0 },
    { key: 'wallSlantDeg', label: 'Wall Slant (V ↔ U ↔ Overhang)', min: 12, max: 135, step: 1, unit: '°', decimals: 0 },
    { key: 'bankAsymmetry', label: 'Cut-Bank vs Point-Bar Asymmetry', min: 0, max: 1, step: 0.02, unit: 'w', decimals: 2 },
    { key: 'meanderAmp', label: 'Meander / Thalweg Offset', min: 0, max: 1, step: 0.02, unit: 'w', decimals: 2 },
    { key: 'meanderFreq', label: 'Meander Frequency', min: 0.25, max: 8, step: 0.05, unit: '×', decimals: 2 },
    { key: 'thalwegRelief', label: 'Thalweg Depth Relief', min: 0, max: 1, step: 0.02, unit: 'w', decimals: 2 },
    { key: 'grade', label: 'Downvalley Gradient', min: 0, max: 0.03, step: 0.001, unit: 'm/m', decimals: 3 }
];

const RIDGE_CONTROLS = [
    { key: 'height', label: 'Ridge / Throw Height', min: 5, max: 600, step: 5, unit: 'm', decimals: 0 },
    { key: 'crestSharpness', label: 'Crest Sharpness', min: 0, max: 1, step: 0.02, unit: 's', decimals: 2 },
    { key: 'crestUndulation', label: 'Crest Undulation', min: 0, max: 1, step: 0.02, unit: 'w', decimals: 2 },
    { key: 'dipTiltDeg', label: 'Dip Tilt of Flanks', min: 0, max: 55, step: 1, unit: '°', decimals: 0 }
];

/*==========================================================================================================================================
                                       LANDFORM ARCHETYPE SPECIFICATION
==========================================================================================================================================*/
export const LANDFORM_ARCHETYPES = {
    /*———————————————————————————————————————— PEAKS, CONES & VOLCANOES ————————————————————————————————————————*/
    alpine_horn: {
        family: 'peaks', label: 'Alpine Pyramidal Horn', badge: 'HORN', sense: 'build',
        description: 'Pyramidal glacial horn with radial ridges & cirque scoops',
        defaults: {
            height: 620, gamma: 1.25, apexSharpness: 0.55, fluteCount: 5, fluteStrength: 0.22,
            cirqueDepth: 0.2, roughness: 0.24,
            radiusX: 620, radiusZ: 560, footprintPower: 2.6, yawDeg: 0, featherM: 90
        },
        controls: [
            { key: 'height', label: 'Peak Height', min: 30, max: 1400, step: 5, unit: 'm', decimals: 0 },
            { key: 'gamma', label: 'Slope Profile (Concave ↔ Convex)', min: 0.35, max: 2.8, step: 0.05, unit: 'γ', decimals: 2 },
            { key: 'apexSharpness', label: 'Apex Razor Sharpness', min: 0, max: 1, step: 0.02, unit: 's', decimals: 2 },
            { key: 'fluteCount', label: 'Radial Ridge / Cirque Count', min: 0, max: 18, step: 1, unit: 'N', decimals: 0 },
            { key: 'fluteStrength', label: 'Ridge Flute Strength', min: 0, max: 0.5, step: 0.01, unit: 'w', decimals: 2 },
            { key: 'cirqueDepth', label: 'Glacial Cirque Scoop Depth', min: 0, max: 0.6, step: 0.01, unit: 'h', decimals: 2 },
            ROUGHNESS_CTRL
        ]
    },
    shield_volcano: {
        family: 'peaks', label: 'Shield Volcano', badge: 'SHIELD', sense: 'build',
        description: 'Broad basaltic shield with gentle concave flanks & rift lobes',
        defaults: {
            height: 320, gamma: 0.62, riftZone: 0.35, craterRim: 0.16, craterDepth: 0.08,
            resurgent: 0.0, roughness: 0.16,
            radiusX: 1600, radiusZ: 1350, footprintPower: 2.1, yawDeg: 0, featherM: 160
        },
        controls: [
            { key: 'height', label: 'Shield Height', min: 20, max: 900, step: 5, unit: 'm', decimals: 0 },
            { key: 'gamma', label: 'Slope Profile (Concave ↔ Convex)', min: 0.3, max: 2.2, step: 0.05, unit: 'γ', decimals: 2 },
            { key: 'riftZone', label: 'Rift Zone Elongation', min: 0, max: 1, step: 0.02, unit: 'w', decimals: 2 },
            { key: 'craterRim', label: 'Summit Crater Rim Radius', min: 0, max: 0.5, step: 0.01, unit: 'r', decimals: 2 },
            { key: 'craterDepth', label: 'Summit Crater Depth', min: 0, max: 0.35, step: 0.01, unit: 'h', decimals: 2 },
            { key: 'resurgent', label: 'Resurgent Dome', min: 0, max: 0.5, step: 0.01, unit: 'h', decimals: 2 },
            ROUGHNESS_CTRL
        ]
    },
    stratovolcano: {
        family: 'peaks', label: 'Stratovolcano + Crater / Caldera', badge: 'VOLCANO', sense: 'build',
        description: 'Steep concave cone with gullied flanks, summit crater rim & resurgent dome',
        defaults: {
            height: 780, gamma: 1.55, fluteCount: 11, fluteStrength: 0.18, craterRim: 0.12,
            craterDepth: 0.16, resurgent: 0.12, roughness: 0.2,
            radiusX: 880, radiusZ: 840, footprintPower: 2.2, yawDeg: 0, featherM: 110
        },
        controls: PEAK_SCULPT_CONTROLS.concat([ROUGHNESS_CTRL])
    },
    batholith_dome: {
        family: 'peaks', label: 'Granite Batholith Dome', badge: 'DOME', sense: 'build',
        description: 'Smooth convex exfoliating granite dome with optional flattened crest',
        defaults: {
            height: 380, domeBulge: 0.62, flatTop: 0.18, roughness: 0.14,
            radiusX: 720, radiusZ: 640, footprintPower: 2.0, yawDeg: 0, featherM: 120
        },
        controls: [
            { key: 'height', label: 'Dome Height', min: 20, max: 900, step: 5, unit: 'm', decimals: 0 },
            { key: 'domeBulge', label: 'Crown Bulge (Round ↔ Domed)', min: 0, max: 1, step: 0.02, unit: 'w', decimals: 2 },
            { key: 'flatTop', label: 'Crest Flattening', min: 0, max: 1, step: 0.02, unit: 'w', decimals: 2 },
            ROUGHNESS_CTRL
        ]
    },
    cinder_cone: {
        family: 'peaks', label: 'Cinder Cone', badge: 'CINDER', sense: 'build',
        description: 'Steep angle-of-repose scoria cone with summit crater bowl & wind asymmetry',
        defaults: {
            height: 190, gamma: 1.05, craterRim: 0.24, craterDepth: 0.28, reposeDeg: 33,
            windAzimuth: 210, windAsym: 0.3, roughness: 0.22,
            radiusX: 340, radiusZ: 320, footprintPower: 2.0, yawDeg: 0, featherM: 60
        },
        controls: [
            { key: 'height', label: 'Cone Height', min: 15, max: 420, step: 5, unit: 'm', decimals: 0 },
            { key: 'gamma', label: 'Slope Profile (Concave ↔ Convex)', min: 0.35, max: 2.8, step: 0.05, unit: 'γ', decimals: 2 },
            { key: 'reposeDeg', label: 'Angle of Repose', min: 20, max: 42, step: 0.5, unit: '°', decimals: 1 },
            { key: 'craterRim', label: 'Crater Rim Radius', min: 0.05, max: 0.5, step: 0.01, unit: 'r', decimals: 2 },
            { key: 'craterDepth', label: 'Crater Bowl Depth', min: 0, max: 0.6, step: 0.01, unit: 'h', decimals: 2 },
            { key: 'windAzimuth', label: 'Prevailing Wind Azimuth', min: 0, max: 360, step: 2, unit: '°', decimals: 0 },
            { key: 'windAsym', label: 'Wind Flank Asymmetry', min: 0, max: 1, step: 0.02, unit: 'w', decimals: 2 },
            ROUGHNESS_CTRL
        ]
    },

    /*——————————————————————————————————— PLATEAUS, MESAS, BUTTES & TERRACES ——————————————————————————————————*/
    mesa_tepui: {
        family: 'plateaus', label: 'Flat-Topped Mesa / Tepui', badge: 'MESA', sense: 'build',
        description: 'Flat caprock table with sheer cliffs and talus apron skirt',
        defaults: {
            height: 320, capRadius: 0.62, cliffSteepness: 0.85, talusAngleDeg: 34, dipTiltDeg: 2,
            strikeDeg: 30, ledgeCount: 2, ledgeDepth: 0.55, apronRoughness: 0.18,
            radiusX: 520, radiusZ: 460, footprintPower: 3.2, yawDeg: 15, featherM: 70
        },
        controls: PLATEAU_CONTROLS.concat([
            { key: 'apronRoughness', label: 'Talus Apron Roughness', min: 0, max: 1, step: 0.02, unit: 'w', decimals: 2 }
        ])
    },
    stepped_butte: {
        family: 'plateaus', label: 'Stepped Grand-Canyon Butte', badge: 'BUTTE', sense: 'build',
        description: 'Stacked strata benches stepping down a resistant butte core',
        defaults: {
            height: 380, capRadius: 0.5, cliffSteepness: 0.92, talusAngleDeg: 36, dipTiltDeg: 3,
            strikeDeg: 60, ledgeCount: 6, ledgeDepth: 0.72, apronRoughness: 0.14,
            radiusX: 380, radiusZ: 340, footprintPower: 3.6, yawDeg: 0, featherM: 55
        },
        controls: PLATEAU_CONTROLS.concat([
            { key: 'apronRoughness', label: 'Talus Apron Roughness', min: 0, max: 1, step: 0.02, unit: 'w', decimals: 2 }
        ])
    },
    cuesta_escarpment: {
        family: 'plateaus', label: 'Tilted Cuesta / Escarpment', badge: 'CUESTA', sense: 'build',
        description: 'Dip-slope tableland with one steep scarp face & gentle tilted back slope',
        defaults: {
            height: 240, capRadius: 0.68, cliffSteepness: 0.88, talusAngleDeg: 33, dipTiltDeg: 16,
            strikeDeg: 90, ledgeCount: 2, ledgeDepth: 0.5, apronRoughness: 0.12, scarpAspectDeg: 180,
            radiusX: 700, radiusZ: 480, footprintPower: 3.0, yawDeg: 0, featherM: 80
        },
        controls: PLATEAU_CONTROLS.concat([
            { key: 'scarpAspectDeg', label: 'Steep Scarp Aspect', min: 0, max: 360, step: 2, unit: '°', decimals: 0 },
            { key: 'apronRoughness', label: 'Talus Apron Roughness', min: 0, max: 1, step: 0.02, unit: 'w', decimals: 2 }
        ])
    },
    alluvial_bench: {
        family: 'plateaus', label: 'Alluvial Bench', badge: 'BENCH', sense: 'build',
        description: 'Broad low bench with rounded edges and gentle depositional apron',
        defaults: {
            height: 65, capRadius: 0.72, cliffSteepness: 0.22, talusAngleDeg: 24, dipTiltDeg: 1,
            strikeDeg: 0, ledgeCount: 1, ledgeDepth: 0.4, apronRoughness: 0.3,
            radiusX: 900, radiusZ: 780, footprintPower: 2.4, yawDeg: 0, featherM: 140
        },
        controls: PLATEAU_CONTROLS.concat([
            { key: 'apronRoughness', label: 'Talus Apron Roughness', min: 0, max: 1, step: 0.02, unit: 'w', decimals: 2 }
        ])
    },

    /*——————————————————————————————————— VALLEYS, CANYONS, FJORDS & GRABENS ———————————————————————————————————*/
    v_gorge: {
        family: 'valleys', label: 'V-Shaped Fluvial Gorge', badge: 'GORGE', sense: 'carve',
        description: 'Incised V-shaped river gorge with cut-bank / point-bar asymmetry',
        defaults: {
            depth: 120, wallSlantDeg: 42, bankAsymmetry: 0.35, meanderAmp: 0.3, meanderFreq: 2.2,
            thalwegRelief: 0.35, grade: 0.006, roughness: 0.22,
            width: 140, lengthM: 1400, azimuthDeg: 25, featherM: 60
        },
        controls: VALLEY_CONTROLS.concat([ROUGHNESS_CTRL])
    },
    u_glacial: {
        family: 'valleys', label: 'U-Shaped Glacial Valley / Fjord', badge: 'TROUGH', sense: 'carve',
        description: 'Broad flat-floored glacial trough with steep parabolic walls',
        defaults: {
            depth: 220, wallSlantDeg: 74, bankAsymmetry: 0.1, meanderAmp: 0.12, meanderFreq: 1.1,
            thalwegRelief: 0.22, grade: 0.003, roughness: 0.18,
            width: 320, lengthM: 2200, azimuthDeg: 70, featherM: 90
        },
        controls: VALLEY_CONTROLS.concat([ROUGHNESS_CTRL])
    },
    slot_canyon: {
        family: 'valleys', label: 'Slot Canyon (Overhang Walls)', badge: 'SLOT', sense: 'carve',
        description: 'Narrow deep slot with undercut overhang walls (wall slant > 90°)',
        defaults: {
            depth: 150, wallSlantDeg: 108, bankAsymmetry: 0.12, meanderAmp: 0.42, meanderFreq: 3.4,
            thalwegRelief: 0.42, grade: 0.008, roughness: 0.26,
            width: 65, lengthM: 900, azimuthDeg: 140, featherM: 30
        },
        controls: VALLEY_CONTROLS.concat([ROUGHNESS_CTRL])
    },
    rift_graben: {
        family: 'valleys', label: 'Tectonic Rift Graben', badge: 'GRABEN', sense: 'carve',
        description: 'Wide down-dropped rift block between rollover shoulder scarps',
        defaults: {
            depth: 160, wallSlantDeg: 62, shoulderRise: 0.4, shoulderSpread: 0.55, roughness: 0.16,
            width: 380, lengthM: 2600, azimuthDeg: 20, featherM: 120
        },
        controls: [
            { key: 'depth', label: 'Graben Drop Depth', min: 5, max: 420, step: 2, unit: 'm', decimals: 0 },
            { key: 'wallSlantDeg', label: 'Border Fault Slant', min: 12, max: 135, step: 1, unit: '°', decimals: 0 },
            { key: 'shoulderRise', label: 'Shoulder Rollover Rise', min: 0, max: 1, step: 0.02, unit: 'w', decimals: 2 },
            { key: 'shoulderSpread', label: 'Shoulder Spread', min: 0.1, max: 1.4, step: 0.02, unit: 'w', decimals: 2 },
            ROUGHNESS_CTRL
        ]
    },
    meander_river: {
        family: 'valleys', label: 'Meandering River Channel', badge: 'RIVER', sense: 'carve',
        description: 'Sinuous channel with asymmetric cut-banks, point bars & thalweg relief',
        defaults: {
            depth: 22, wallSlantDeg: 30, bankAsymmetry: 0.62, meanderAmp: 0.85, meanderFreq: 3.8,
            thalwegRelief: 0.5, grade: 0.002, roughness: 0.2,
            width: 90, lengthM: 1800, azimuthDeg: 50, featherM: 45
        },
        controls: VALLEY_CONTROLS.concat([ROUGHNESS_CTRL])
    },

    /*——————————————————————————————— LINEAR RIDGES, FAULT SCARPS & FOLD BELTS ————————————————————————————————*/
    thrust_scarp: {
        family: 'ridges', label: 'Tectonic Thrust / Normal Fault Scarp', badge: 'SCARP', sense: 'build',
        description: 'Fault-line scarp with throw height, hanging-wall sense & rollover bulge',
        defaults: {
            height: 120, scarpWidth: 55, rollover: 0.45, faultSense: 'thrust', roughness: 0.18,
            width: 220, lengthM: 1800, azimuthDeg: 35, featherM: 70
        },
        controls: [
            { key: 'height', label: 'Fault Throw Height', min: 5, max: 600, step: 5, unit: 'm', decimals: 0 },
            { key: 'scarpWidth', label: 'Scarp Face Width', min: 5, max: 260, step: 2, unit: 'm', decimals: 0 },
            { key: 'rollover', label: 'Footwall / Hanging-Wall Rollover', min: 0, max: 1, step: 0.02, unit: 'w', decimals: 2 },
            { key: 'faultSense', label: 'Fault Slip Sense', type: 'select', options: [['Hanging Wall Up (Thrust)', 'thrust'], ['Hanging Wall Down (Normal)', 'normal']] },
            ROUGHNESS_CTRL
        ]
    },
    fold_belt: {
        family: 'ridges', label: 'Anticline / Syncline Fold Belt', badge: 'FOLD', sense: 'build',
        description: 'Plunging folded strata with fold wavelength & asymmetric limbs',
        defaults: {
            height: 160, foldWavelength: 520, foldAsymmetry: 0.35, plunge: 0.5, foldStyle: 'anticline',
            roughness: 0.18,
            width: 420, lengthM: 2200, azimuthDeg: 60, featherM: 90
        },
        controls: [
            { key: 'height', label: 'Fold Amplitude', min: 5, max: 600, step: 5, unit: 'm', decimals: 0 },
            { key: 'foldWavelength', label: 'Fold Wavelength', min: 60, max: 1600, step: 10, unit: 'm', decimals: 0 },
            { key: 'foldAsymmetry', label: 'Limb Asymmetry', min: 0, max: 1, step: 0.02, unit: 'w', decimals: 2 },
            { key: 'plunge', label: 'Fold Plunge (End Taper)', min: 0, max: 1, step: 0.02, unit: 'w', decimals: 2 },
            { key: 'foldStyle', label: 'Fold Style', type: 'select', options: [['Anticline (Arch Up)', 'anticline'], ['Syncline (Trough Down)', 'syncline']] },
            ROUGHNESS_CTRL
        ]
    },
    hogback_range: {
        family: 'ridges', label: 'Hogback / Flatiron Range', badge: 'HOGBACK', sense: 'build',
        description: 'Narrow sharp-crested ridge with symmetric steep flanks & tilted crest',
        defaults: {
            height: 180, crestSharpness: 0.72, crestUndulation: 0.3, dipTiltDeg: 18, roughness: 0.2,
            width: 140, lengthM: 1600, azimuthDeg: 45, featherM: 60
        },
        controls: RIDGE_CONTROLS.concat([ROUGHNESS_CTRL])
    },
    knife_arete: {
        family: 'ridges', label: 'Knife-Edge Arête', badge: 'ARÊTE', sense: 'build',
        description: 'Razor-sharp glacial arete with sinuous wandering crest',
        defaults: {
            height: 220, crestSharpness: 0.95, crestUndulation: 0.55, dipTiltDeg: 8, roughness: 0.26,
            width: 85, lengthM: 1400, azimuthDeg: 95, featherM: 40
        },
        controls: RIDGE_CONTROLS.concat([ROUGHNESS_CTRL])
    },

    /*————————————————————————————————————— AEOLIAN, KARST & IMPACT FORMS ——————————————————————————————————————*/
    barchan_dune: {
        family: 'aeolian', label: 'Crescent Barchan Dune', badge: 'BARCHAN', sense: 'build',
        description: 'Crescent dune with gentle windward slope, sharp slipface & downwind horns',
        defaults: {
            height: 28, windAzimuth: 45, windwardSlopeDeg: 12, leewardSlopeDeg: 34, hornLength: 0.65,
            roughness: 0.12,
            radiusX: 260, radiusZ: 190, footprintPower: 2.2, yawDeg: 0, featherM: 40
        },
        controls: [
            { key: 'height', label: 'Dune Height', min: 3, max: 120, step: 1, unit: 'm', decimals: 0 },
            { key: 'windAzimuth', label: 'Wind Azimuth', min: 0, max: 360, step: 2, unit: '°', decimals: 0 },
            { key: 'windwardSlopeDeg', label: 'Windward Slope', min: 4, max: 22, step: 0.5, unit: '°', decimals: 1 },
            { key: 'leewardSlopeDeg', label: 'Leeward Slipface Angle', min: 22, max: 45, step: 0.5, unit: '°', decimals: 1 },
            { key: 'hornLength', label: 'Horn Length', min: 0, max: 1, step: 0.02, unit: 'w', decimals: 2 },
            ROUGHNESS_CTRL
        ]
    },
    star_dune: {
        family: 'aeolian', label: 'Star Dune', badge: 'STAR', sense: 'build',
        description: 'Radial-armed star dune with sharp radiating crests & central peak',
        defaults: {
            height: 75, armCount: 5, armStrength: 0.62, windAzimuth: 30, gamma: 1.35, roughness: 0.14,
            radiusX: 340, radiusZ: 320, footprintPower: 2.0, yawDeg: 0, featherM: 55
        },
        controls: [
            { key: 'height', label: 'Dune Height', min: 5, max: 180, step: 2, unit: 'm', decimals: 0 },
            { key: 'armCount', label: 'Radial Arm Count', min: 3, max: 8, step: 1, unit: 'N', decimals: 0 },
            { key: 'armStrength', label: 'Arm Strength', min: 0, max: 1, step: 0.02, unit: 'w', decimals: 2 },
            { key: 'windAzimuth', label: 'Dominant Wind Azimuth', min: 0, max: 360, step: 2, unit: '°', decimals: 0 },
            { key: 'gamma', label: 'Slope Profile (Concave ↔ Convex)', min: 0.35, max: 2.8, step: 0.05, unit: 'γ', decimals: 2 },
            ROUGHNESS_CTRL
        ]
    },
    transverse_dune: {
        family: 'aeolian', label: 'Linear Transverse Dune Field', badge: 'TRANSVERSE', sense: 'build',
        description: 'Periodic sinuous dune ridges transverse to the wind with sharp slipfaces',
        defaults: {
            height: 22, wavelength: 180, windAzimuth: 0, windwardSlopeDeg: 11, leewardSlopeDeg: 33,
            crestWander: 0.45, roughness: 0.12,
            radiusX: 900, radiusZ: 620, footprintPower: 2.6, yawDeg: 0, featherM: 90
        },
        controls: [
            { key: 'height', label: 'Dune Ridge Height', min: 2, max: 90, step: 1, unit: 'm', decimals: 0 },
            { key: 'wavelength', label: 'Ridge Wavelength', min: 25, max: 800, step: 5, unit: 'm', decimals: 0 },
            { key: 'windAzimuth', label: 'Wind Azimuth', min: 0, max: 360, step: 2, unit: '°', decimals: 0 },
            { key: 'windwardSlopeDeg', label: 'Windward Slope', min: 4, max: 22, step: 0.5, unit: '°', decimals: 1 },
            { key: 'leewardSlopeDeg', label: 'Leeward Slipface Angle', min: 22, max: 45, step: 0.5, unit: '°', decimals: 1 },
            { key: 'crestWander', label: 'Crest Sinuosity', min: 0, max: 1, step: 0.02, unit: 'w', decimals: 2 },
            ROUGHNESS_CTRL
        ]
    },
    impact_crater: {
        family: 'aeolian', label: 'Impact / Maar Crater', badge: 'IMPACT', sense: 'hybrid',
        description: 'Bowl excavation with raised rim ring, ejecta blanket & optional central peak',
        defaults: {
            depth: 260, rimHeight: 70, rimRadius: 0.62, ejectaSpan: 0.55, ejectaRoughness: 0.42,
            centralPeak: 0.16, bowlPow: 1.15, roughness: 0.16,
            radiusX: 700, radiusZ: 680, footprintPower: 2.1, yawDeg: 0, featherM: 100
        },
        controls: [
            { key: 'depth', label: 'Excavation Depth', min: 15, max: 900, step: 5, unit: 'm', decimals: 0 },
            { key: 'rimHeight', label: 'Rim Ring Uplift', min: 0, max: 240, step: 2, unit: 'm', decimals: 0 },
            { key: 'rimRadius', label: 'Rim Radius', min: 0.35, max: 0.95, step: 0.01, unit: 'r', decimals: 2 },
            { key: 'ejectaSpan', label: 'Ejecta Blanket Span', min: 0, max: 1, step: 0.02, unit: 'w', decimals: 2 },
            { key: 'ejectaRoughness', label: 'Ejecta Streak Chaos', min: 0, max: 1, step: 0.02, unit: 'w', decimals: 2 },
            { key: 'centralPeak', label: 'Central Peak Rebound', min: 0, max: 1, step: 0.02, unit: 'h', decimals: 2 },
            { key: 'bowlPow', label: 'Bowl Floor Profile', min: 0.5, max: 2.5, step: 0.05, unit: 'γ', decimals: 2 },
            ROUGHNESS_CTRL
        ]
    },
    cenote: {
        family: 'aeolian', label: 'Karst Sinkhole / Cenote', badge: 'CENOTE', sense: 'carve',
        description: 'Vertical karst shaft with overhanging lip ring and sheer walls',
        defaults: {
            depth: 140, shaftRadius: 0.4, lipOverhang: 0.18, lipRaise: 0.35, wallSteepness: 0.85,
            roughness: 0.18,
            radiusX: 220, radiusZ: 210, footprintPower: 2.1, yawDeg: 0, featherM: 35
        },
        controls: [
            { key: 'depth', label: 'Shaft Depth', min: 8, max: 320, step: 2, unit: 'm', decimals: 0 },
            { key: 'shaftRadius', label: 'Shaft Radius', min: 0.1, max: 0.75, step: 0.01, unit: 'r', decimals: 2 },
            { key: 'lipOverhang', label: 'Overhang Lip Width', min: 0, max: 0.45, step: 0.01, unit: 'r', decimals: 2 },
            { key: 'lipRaise', label: 'Lip Rim Raise', min: 0, max: 1, step: 0.02, unit: 'w', decimals: 2 },
            { key: 'wallSteepness', label: 'Shaft Wall Steepness', min: 0, max: 1, step: 0.02, unit: 's', decimals: 2 },
            ROUGHNESS_CTRL
        ]
    },

    /*————————————————————————————————————————— COASTAL & ISLAND FORMS ——————————————————————————————————————————*/
    atoll: {
        family: 'coastal', label: 'Atoll Ring + Lagoon', badge: 'ATOLL', sense: 'hybrid',
        description: 'Ring reef with shallow lagoon basin (auto-gated by coastline SDF band)',
        defaults: {
            ringRadiusM: 420, ringWidth: 70, ringHeight: 18, lagoonDepth: 26, reefRoughness: 0.35,
            radiusX: 700, radiusZ: 680, footprintPower: 2.1, yawDeg: 0, featherM: 80
        },
        controls: [
            { key: 'ringRadiusM', label: 'Ring Radius', min: 40, max: 2600, step: 10, unit: 'm', decimals: 0 },
            { key: 'ringWidth', label: 'Reef Ring Width', min: 8, max: 320, step: 2, unit: 'm', decimals: 0 },
            { key: 'ringHeight', label: 'Reef Ring Height', min: 2, max: 90, step: 1, unit: 'm', decimals: 0 },
            { key: 'lagoonDepth', label: 'Lagoon Floor Depth', min: 0, max: 60, step: 1, unit: 'm', decimals: 0 },
            { key: 'reefRoughness', label: 'Reef Ring Roughness', min: 0, max: 1, step: 0.02, unit: 'w', decimals: 2 }
        ]
    },
    sea_cliff_headland: {
        family: 'coastal', label: 'Sea-Cliff Headland + Wave-Cut Platform', badge: 'HEADLAND', sense: 'hybrid',
        description: 'Rocky promontory warping the shoreline with cliff face, platform & wave notch',
        defaults: {
            height: 140, promontoryWarp: 0.55, cliffWidth: 120, platformWidth: 220, waveNotchUndercut: 0.45,
            notchWidth: 22, roughness: 0.22,
            radiusX: 520, radiusZ: 420, footprintPower: 2.4, yawDeg: 0, featherM: 70
        },
        controls: [
            { key: 'height', label: 'Cliff Height', min: 8, max: 320, step: 2, unit: 'm', decimals: 0 },
            { key: 'promontoryWarp', label: 'Headland Promontory Warp', min: 0, max: 1, step: 0.02, unit: 'w', decimals: 2 },
            { key: 'cliffWidth', label: 'Cliff Top Width', min: 15, max: 420, step: 5, unit: 'm', decimals: 0 },
            { key: 'platformWidth', label: 'Wave-Cut Platform Width', min: 20, max: 600, step: 5, unit: 'm', decimals: 0 },
            { key: 'waveNotchUndercut', label: 'Wave-Notch Undercut', min: 0, max: 1, step: 0.02, unit: 'w', decimals: 2 },
            { key: 'notchWidth', label: 'Wave-Notch Width', min: 4, max: 70, step: 1, unit: 'm', decimals: 0 },
            ROUGHNESS_CTRL
        ]
    },
    barrier_spit: {
        family: 'coastal', label: 'Barrier Spit / Tombolo', badge: 'SPIT', sense: 'build',
        description: 'Narrow low bar hugging the shoreline band (spit or island tombolo)',
        defaults: {
            barHeight: 12, barWidth: 120, bandInland: 60, bandOffshore: 320, crestWander: 0.4,
            roughness: 0.18,
            width: 120, lengthM: 1600, azimuthDeg: 10, featherM: 50
        },
        controls: [
            { key: 'barHeight', label: 'Bar Crest Height', min: 2, max: 45, step: 1, unit: 'm', decimals: 0 },
            { key: 'bandInland', label: 'Coast Band Inland Limit', min: 0, max: 500, step: 5, unit: 'm', decimals: 0 },
            { key: 'bandOffshore', label: 'Coast Band Offshore Limit', min: 5, max: 900, step: 5, unit: 'm', decimals: 0 },
            { key: 'crestWander', label: 'Bar Crest Sinuosity', min: 0, max: 1, step: 0.02, unit: 'w', decimals: 2 },
            ROUGHNESS_CTRL
        ]
    },
    shelf_dropoff: {
        family: 'coastal', label: 'Continental Shelf Drop-off', badge: 'SHELF', sense: 'carve',
        description: 'Shallow shelf bench plunging into deep water beyond the shelf edge',
        defaults: {
            dropDist: 180, dropDepth: 260, slopeWidth: 240, benchHeight: 12, roughness: 0.16,
            radiusX: 2200, radiusZ: 2200, footprintPower: 2.0, yawDeg: 0, featherM: 160
        },
        controls: [
            { key: 'dropDist', label: 'Shelf Edge Distance Offshore', min: 0, max: 800, step: 5, unit: 'm', decimals: 0 },
            { key: 'dropDepth', label: 'Drop-off Depth', min: 5, max: 600, step: 5, unit: 'm', decimals: 0 },
            { key: 'slopeWidth', label: 'Slope Transition Width', min: 25, max: 900, step: 5, unit: 'm', decimals: 0 },
            { key: 'benchHeight', label: 'Shelf Bench Relief', min: 0, max: 60, step: 1, unit: 'm', decimals: 0 },
            ROUGHNESS_CTRL
        ]
    }
};

export const LANDFORM_ARCHETYPE_IDS = Object.keys(LANDFORM_ARCHETYPES);

export const LANDFORM_ARCHETYPE_OPTIONS = LANDFORM_FAMILIES.map(([FamLabel, FamId]) =>
{
    const Items = LANDFORM_ARCHETYPE_IDS
        .filter(Id => LANDFORM_ARCHETYPES[Id].family === FamId)
        .map(Id => [`${FamLabel.split(',')[0]} · ${LANDFORM_ARCHETYPES[Id].label}`, Id]);
    return { group: FamLabel, items: Items };
});

export const LANDFORM_IS_LINEAR = {
    v_gorge: true, u_glacial: true, slot_canyon: true, rift_graben: true, meander_river: true,
    thrust_scarp: true, fold_belt: true, hogback_range: true, knife_arete: true, barrier_spit: true
};

export function isLinearLandform(ArchetypeId) { return !!LANDFORM_IS_LINEAR[ArchetypeId]; }

/*==========================================================================================================================================
                                                   PARAMETER FACTORY
==========================================================================================================================================*/
export function createLandformParams(ArchetypeId = 'stratovolcano', Overrides = {})
{
    const Spec = LANDFORM_ARCHETYPES[ArchetypeId] || LANDFORM_ARCHETYPES.stratovolcano;
    const Linear = isLinearLandform(ArchetypeId);
    const Base = {
        archetype: Overrides.archetype || ArchetypeId,
        placement: Overrides.placement || 'single',
        worldX: Overrides.worldX ?? 0.0,
        worldZ: Overrides.worldZ ?? 0.0,
        lengthM: Overrides.lengthM ?? 1200.0,
        azimuthDeg: Overrides.azimuthDeg ?? 30.0,
        width: Overrides.width ?? 140.0,
        featherM: Overrides.featherM ?? 60.0,
        // Generator / placement mode fields
        count: Overrides.count ?? 5,
        spacingM: Overrides.spacingM ?? 320.0,
        jitter: Overrides.jitter ?? 0.35,
        scaleJitter: Overrides.scaleJitter ?? 0.3,
        points: (Overrides.points || []).map(P => P.slice()),
        // Composable CSG
        smoothK: Overrides.smoothK ?? 18.0
    };
    if (!Linear)
    {
        Base.radiusX = Overrides.radiusX ?? 500.0;
        Base.radiusZ = Overrides.radiusZ ?? 460.0;
        Base.footprintPower = Overrides.footprintPower ?? 2.2;
        Base.yawDeg = Overrides.yawDeg ?? 0.0;
    }
    // Accept only recognized landform parameter keys (never leak structural keys / undefineds)
    const Known = new Set([...Object.keys(Base), ...Object.keys(Spec.defaults)]);
    const Clean = {};
    for (const [K, V] of Object.entries(Overrides))
    {
        if (K === 'points') continue; // handled in Base (cloned knots)
        if (Known.has(K) && V !== undefined) Clean[K] = V;
    }
    return {
        ...Base,
        ...Spec.defaults,
        ...Clean,
        archetype: ArchetypeId
    };
}

/*==========================================================================================================================================
                                        PLANE GEOMETRY & INSTANCE PLACEMENT
==========================================================================================================================================*/
function closestOnPolyline(Wx, Wz, Poly)
{
    let BestSq = 1e18, BestAlong = 0, BestTx = 1, BestTz = 0, BestSide = 1, BestI = 0, BestT = 0;
    const Segs = Poly.length - 1;
    for (let I = 0; I < Segs; ++I)
    {
        const Ax = Poly[I][0], Az = Poly[I][1];
        const Bx = Poly[I + 1][0], Bz = Poly[I + 1][1];
        const Ex = Bx - Ax, Ez = Bz - Az;
        const LenSq = Math.max(1e-5, Ex * Ex + Ez * Ez);
        const T = Clamp01(((Wx - Ax) * Ex + (Wz - Az) * Ez) / LenSq);
        const Px = Ax + Ex * T, Pz = Az + Ez * T;
        const Dx = Wx - Px, Dz = Wz - Pz;
        const DSq = Dx * Dx + Dz * Dz;
        if (DSq < BestSq)
        {
            BestSq = DSq;
            BestAlong = (I + T) / Math.max(1, Segs);
            BestI = I;
            BestT = T;
            const Len = Math.sqrt(LenSq);
            BestTx = Ex / Len;
            BestTz = Ez / Len;
            BestSide = (Dx * BestTz - Dz * BestTx) >= 0 ? 1 : -1;
        }
    }
    return {
        dist: Math.sqrt(BestSq),
        along: BestAlong,
        tx: BestTx,
        tz: BestTz,
        side: BestSide,
        segIndex: BestI,
        segT: BestT
    };
}

function polylineLength(Poly)
{
    let L = 0;
    for (let I = 0; I < Poly.length - 1; ++I)
    {
        const Dx = Poly[I + 1][0] - Poly[I][0], Dz = Poly[I + 1][1] - Poly[I][1];
        L += Math.sqrt(Dx * Dx + Dz * Dz);
    }
    return Math.max(1, L);
}

function samplePolylineAt(Poly, T)
{
    const Target = Clamp01(T) * polylineLength(Poly);
    let Acc = 0;
    for (let I = 0; I < Poly.length - 1; ++I)
    {
        const Ax = Poly[I][0], Az = Poly[I][1];
        const Bx = Poly[I + 1][0], Bz = Poly[I + 1][1];
        const Dx = Bx - Ax, Dz = Bz - Az;
        const Len = Math.sqrt(Dx * Dx + Dz * Dz);
        if (Acc + Len >= Target || I === Poly.length - 2)
        {
            const F = Clamp01((Target - Acc) / Math.max(1e-5, Len));
            return {
                x: Ax + Dx * F, z: Az + Dz * F,
                tx: Dx / Math.max(1e-5, Len), tz: Dz / Math.max(1e-5, Len)
            };
        }
        Acc += Len;
    }
    return { x: Poly[0][0], z: Poly[0][1], tx: 1, tz: 0 };
}

function straightAxisFromLayer(Layer)
{
    const Half = Math.max(30, (Number(Layer.lengthM) || 1200) * 0.5);
    const Az = (Number(Layer.azimuthDeg) || 0) * DEG;
    const Dx = Math.cos(Az) * Half, Dz = Math.sin(Az) * Half;
    return [
        [Layer.worldX - Dx, Layer.worldZ - Dz],
        [Layer.worldX + Dx, Layer.worldZ + Dz]
    ];
}

/**
 * Enumerates generator instances for placement modes:
 *   single — one instance at the center gizmo
 *   chain  — instances along the 3D spline chain (radial), or the chain itself is the axis (linear)
 *   range  — en-echelon instances / segments along the A → B strike line
 *   scatter— seeded jittered field inside the scatter radius
 * Each instance: { cx, cz, yawRad, scale, seedOff, axis? }
 */
export function enumerateLandformInstances(Layer, Seed = 4029)
{
    const Mode = Layer.placement || 'single';
    const Linear = isLinearLandform(Layer.archetype);
    const Out = [];
    const Scale = Math.max(0.15, Number(Layer.scaleJitter) || 0);
    const Jit = Clamp01(Number(Layer.jitter) || 0);

    if (Mode === 'chain' && Array.isArray(Layer.points) && Layer.points.length >= 2)
    {
        const Poly = Layer.points.map(P => [Number(P[0]), Number(P[1])]);
        if (Linear)
        {
            Out.push({ cx: Poly[0][0], cz: Poly[0][1], yawRad: 0, scale: 1, seedOff: 0, axis: Poly });
            return Out;
        }
        const Count = Math.max(1, Math.min(64, Number(Layer.count) || 5));
        const Len = polylineLength(Poly);
        for (let I = 0; I < Count; ++I)
        {
            const T = (I + 0.5) / Count;
            const S = samplePolylineAt(Poly, T);
            const Jx = (HashRandom(I + Seed, 11) - 0.5) * 2 * Jit * (Number(Layer.spacingM) || 300) * 0.35;
            const Jz = (HashRandom(I + Seed, 29) - 0.5) * 2 * Jit * (Number(Layer.spacingM) || 300) * 0.35;
            Out.push({
                cx: S.x + Jx, cz: S.z + Jz,
                yawRad: (Number(Layer.yawDeg) || 0) * DEG + (HashRandom(I + Seed, 47) - 0.5) * Scale * 2.4,
                scale: 1 + (HashRandom(I + Seed, 61) - 0.5) * 2 * Scale * 0.55,
                seedOff: I * 977
            });
        }
        if (Len < 1) return Out;
        return Out;
    }

    if (Mode === 'range')
    {
        const Axis = straightAxisFromLayer(Layer);
        const Count = Math.max(1, Math.min(64, Number(Layer.count) || 5));
        for (let I = 0; I < Count; ++I)
        {
            const T = (I + 0.5) / Count;
            const S = samplePolylineAt(Axis, T);
            const Jl = (HashRandom(I + Seed, 71) - 0.5) * 2 * Jit;
            const Sx = samplePolylineAt(Axis, Clamp01(T + Jl * 0.5 / Count * 3));
            const Jx = (HashRandom(I + Seed, 83) - 0.5) * 2 * Jit * 0.28 * (Number(Layer.lengthM) || 1200) / Count;
            const Jz = (HashRandom(I + Seed, 97) - 0.5) * 2 * Jit * 0.28 * (Number(Layer.lengthM) || 1200) / Count;
            const YawBase = Math.atan2(S.tz, S.tx);
            if (Linear)
            {
                // En-echelon short segments along the strike line
                const SegHalf = Math.max(25, (Number(Layer.lengthM) || 1200) / Count * 0.62);
                const Yaw = YawBase + (HashRandom(I + Seed, 131) - 0.5) * Scale * 0.9;
                Out.push({
                    cx: Sx.x + Jx, cz: Sx.z + Jz,
                    yawRad: Yaw, scale: 1 + (HashRandom(I + Seed, 149) - 0.5) * 2 * Scale * 0.5, seedOff: I * 977,
                    axis: [
                        [Sx.x + Jx - Math.cos(Yaw) * SegHalf, Sx.z + Jz - Math.sin(Yaw) * SegHalf],
                        [Sx.x + Jx + Math.cos(Yaw) * SegHalf, Sx.z + Jz + Math.sin(Yaw) * SegHalf]
                    ]
                });
            }
            else
            {
                Out.push({
                    cx: Sx.x + Jx, cz: Sx.z + Jz,
                    yawRad: (Number(Layer.yawDeg) || 0) * DEG + (HashRandom(I + Seed, 149) - 0.5) * Scale * 1.6,
                    scale: 1 + (HashRandom(I + Seed, 151) - 0.5) * 2 * Scale * 0.55,
                    seedOff: I * 977
                });
            }
        }
        return Out;
    }

    if (Mode === 'scatter')
    {
        const Count = Math.max(1, Math.min(64, Number(Layer.count) || 5));
        const ScatterR = Math.max(60, (Number(Layer.spacingM) || 320) * 4.0);
        for (let I = 0; I < Count; ++I)
        {
            // Jittered golden-angle spiral keeps scatter fields evenly spread & deterministic
            const GA = I * 2.3999632297 + HashRandom(I + Seed, 163) * Jit * 2.2;
            const Rad = ScatterR * Math.sqrt((I + 0.5) / Count) * (0.62 + 0.38 * HashRandom(I + Seed, 173));
            const Cx = Layer.worldX + Math.cos(GA) * Rad;
            const Cz = Layer.worldZ + Math.sin(GA) * Rad;
            const Yaw = (Number(Layer.yawDeg) || 0) * DEG + (HashRandom(I + Seed, 181) - 0.5) * Scale * 3.4;
            const Inst = {
                cx: Cx, cz: Cz,
                yawRad: Yaw,
                scale: 1 + (HashRandom(I + Seed, 191) - 0.5) * 2 * Scale * 0.6,
                seedOff: I * 977
            };
            if (Linear)
            {
                const SegHalf = Math.max(25, (Number(Layer.lengthM) || 1200) * 0.22);
                Inst.axis = [
                    [Cx - Math.cos(Yaw) * SegHalf, Cz - Math.sin(Yaw) * SegHalf],
                    [Cx + Math.cos(Yaw) * SegHalf, Cz + Math.sin(Yaw) * SegHalf]
                ];
            }
            Out.push(Inst);
        }
        return Out;
    }

    // 'single' — one centered instance (linear archetypes get the straight A → B axis)
    const Inst = {
        cx: Number(Layer.worldX) || 0,
        cz: Number(Layer.worldZ) || 0,
        yawRad: (Number(Layer.yawDeg) || 0) * DEG,
        scale: 1,
        seedOff: 0
    };
    if (Linear) Inst.axis = straightAxisFromLayer(Layer);
    Out.push(Inst);
    return Out;
}

/*==========================================================================================================================================
                                       ANALYTIC LANDFORM PROFILE KERNELS
==========================================================================================================================================*/
function ringBump(Rho, R, Width)
{
    return Math.exp(-Math.pow((Rho - R) / Math.max(1e-3, Width), 2));
}

function radialFrame(Inst, Wx, Wz, P)
{
    const Dx = Wx - Inst.cx, Dz = Wz - Inst.cz;
    const Ca = Math.cos(Inst.yawRad), Sa = Math.sin(Inst.yawRad);
    const U = (Dx * Ca + Dz * Sa) / Math.max(0.15, Inst.scale);
    const V = (-Dx * Sa + Dz * Ca) / Math.max(0.15, Inst.scale);
    const RX = Math.max(5, (Number(P.radiusX) || 500) * 1);
    const RZ = Math.max(5, (Number(P.radiusZ) || 460) * 1);
    const N = Math.max(1.0, Number(P.footprintPower) || 2.2);
    const RnX = Math.abs(U) / RX, RnZ = Math.abs(V) / RZ;
    const Rho = Math.pow(Math.pow(RnX, N) + Math.pow(RnZ, N), 1.0 / N);
    const Theta = Math.atan2(V / RZ, U / RX);
    const Rm = Math.sqrt(U * U + V * V);
    return { u: U, v: V, rho: Rho, theta: Theta, rm: Rm, rs: 0.5 * (RX + RZ) };
}

function radialGate(P, Rho)
{
    const Feather = Math.max(0, Number(P.featherM) || 0);
    const Rs = Math.max(10, 0.5 * ((Number(P.radiusX) || 500) + (Number(P.radiusZ) || 460)));
    const FN = Math.max(0.02, Feather / Rs);
    // Fade anchored at the footprint edge (rho ≈ 1) so the feather shapes real relief
    return 1.0 - Smoothstep(1.0 - 0.3 * FN, 1.0 + 0.7 * FN, Rho);
}

/*——————————————————————————————————————————— PEAKS & VOLCANOES ————————————————————————————————————————————*/
function samplePeakArch(Arch, P, F, Seed, Scale)
{
    const { rho: Rho, theta: Theta, u: U, v: V } = F;
    if (Rho >= 1.35) return { up: 0, down: 0 };
    const H = (Number(P.height) || 400) * Scale;
    const Gamma = Math.max(0.2, Number(P.gamma) || 1.2);
    const Rough = Clamp01(Number(P.roughness) || 0);
    const RoughAmp = 1.0 + Rough * 0.24 * FbmLite(U * 0.0022, V * 0.0022, Seed + 331);
    let up = 0, down = 0;

    if (Arch === 'alpine_horn')
    {
        const Apex = Clamp01(Number(P.apexSharpness) || 0);
        const Cone = Mix(Math.pow(Math.max(0, 1 - Rho), Gamma), Math.max(0, 1 - Rho), Apex);
        up = H * Cone;
        const FC = Math.max(0, Math.round(Number(P.fluteCount) || 0));
        const FS = Clamp01(Number(P.fluteStrength) || 0) * 2.0;
        const CD = Clamp01(Number(P.cirqueDepth) || 0);
        if (FC >= 1 && FS > 0.002)
        {
            const Wave = Math.cos(FC * Theta);
            const Flank = Smoothstep(0.06, 0.42, Rho) * (1 - Smoothstep(0.82, 1.1, Rho));
            up *= 1 + FS * Wave * Flank;
        }
        if (FC >= 1 && CD > 0.002)
        {
            const Scoop = Math.pow(Math.max(0, -Math.cos(FC * Theta)), 1.35);
            const DepthZone = Smoothstep(0.1, 0.5, Rho) * (1 - Smoothstep(0.75, 1.05, Rho));
            down += CD * H * Scoop * DepthZone;
        }
    }
    else if (Arch === 'shield_volcano')
    {
        up = H * Math.pow(Math.max(0, 1 - Rho), Gamma);
        const Rift = Clamp01(Number(P.riftZone) || 0);
        if (Rift > 0.002) up *= 1 - Rift * 0.4 * Math.pow(Math.abs(Math.cos(Theta)), 3) * Smoothstep(0.08, 0.45, Rho);
        const CR = Number(P.craterRim) || 0, CD = Clamp01(Number(P.craterDepth) || 0);
        if (CR > 0.01 && CD > 0.002) down += CD * H * (1 - Smoothstep(CR * 0.45, CR, Rho));
        const Res = Clamp01(Number(P.resurgent) || 0);
        if (Res > 0.002) up += Res * H * Math.exp(-Math.pow(Rho / Math.max(0.06, CR * 0.5 + 0.06), 2));
    }
    else if (Arch === 'stratovolcano')
    {
        up = H * Math.pow(Math.max(0, 1 - Rho), Gamma);
        const FC = Math.max(0, Math.round(Number(P.fluteCount) || 0));
        const FS = Clamp01(Number(P.fluteStrength) || 0) * 2.0;
        if (FC >= 1 && FS > 0.002)
        {
            const Flank = Smoothstep(0.05, 0.38, Rho) * (1 - Smoothstep(0.85, 1.12, Rho));
            up *= 1 + FS * Math.cos(FC * Theta) * Flank;
        }
        const CR = Number(P.craterRim) || 0, CD = Clamp01(Number(P.craterDepth) || 0);
        if (CR > 0.01 && CD > 0.002)
        {
            down += CD * H * (1 - Smoothstep(CR * 0.5, CR, Rho));
            up += CD * H * 0.38 * ringBump(Rho, CR, 0.085);
        }
        const Res = Clamp01(Number(P.resurgent) || 0);
        if (Res > 0.002) up += Res * H * Math.exp(-Math.pow(Rho / Math.max(0.05, CR * 0.42), 2));
    }
    else if (Arch === 'batholith_dome')
    {
        const Bulge = Clamp01(Number(P.domeBulge) || 0);
        const Flat = Clamp01(Number(P.flatTop) || 0);
        const Dome = H * Math.pow(Math.cos(Math.min(1, Rho) * Math.PI * 0.5), Mix(1.75, 0.55, Bulge));
        const FlatTop = H * (1 - Smoothstep(0.5, 1.06, Rho));
        up = Mix(Dome, FlatTop, Flat);
    }
    else if (Arch === 'cinder_cone')
    {
        const Repose = Clamp((Number(P.reposeDeg) || 33), 12, 46);
        const G = Mix(0.82, 1.75, (Repose - 20) / 22) * Mix(0.85, 1.15, Clamp01((Gamma - 0.35) / 2.45));
        const WindAz = (Number(P.windAzimuth) || 0) * DEG;
        const Asym = Clamp01(Number(P.windAsym) || 0);
        const RhoW = Rho * (1 + Asym * 0.3 * Math.cos(Theta - WindAz));
        up = H * Math.pow(Math.max(0, 1 - Math.min(1.05, RhoW)), G);
        const CR = Number(P.craterRim) || 0, CD = Clamp01(Number(P.craterDepth) || 0);
        if (CR > 0.01 && CD > 0.002)
        {
            down += CD * H * (1 - Smoothstep(CR * 0.55, CR * 1.02, Rho));
            up += CD * H * 0.3 * ringBump(Rho, CR, 0.07);
        }
    }

    up *= RoughAmp;
    return { up: Math.max(0, up), down: Math.max(0, down) };
}

/*——————————————————————————————————————————— PLATEAUS & MESAS ————————————————————————————————————————————*/
function samplePlateauArch(Arch, P, F, Seed, Scale)
{
    const { rho: Rho, theta: Theta, u: U, v: V, rm: Rm, rs: Rs } = F;
    if (Rho >= 1.45) return { up: 0, down: 0 };
    const H = (Number(P.height) || 300) * Scale;
    const CapR = Clamp(Number(P.capRadius) || 0.6, 0.08, 0.98);
    const Steep = Clamp01(Number(P.cliffSteepness) || 0);
    const Talus = Clamp(Number(P.talusAngleDeg) || 34, 18, 46) * DEG;
    const Dip = (Number(P.dipTiltDeg) || 0) * DEG;
    const Strike = (Number(P.strikeDeg) || 0) * DEG;
    const Rough = Clamp01(Number(P.apronRoughness) || Number(P.roughness) || 0);

    // Angularly-modulated cliff width (cuesta: steep scarp on one aspect, long dip slope opposite)
    let CliffAngle = Mix(38, 88, Steep) * DEG;
    if (Arch === 'cuesta_escarpment')
    {
        const Scarp = (Number(P.scarpAspectDeg) || 0) * DEG;
        const Face = 0.5 + 0.5 * Math.cos(Theta - Scarp); // 1 at scarp face
        CliffAngle = Mix(30, 89, Steep * (0.25 + 0.75 * Face)) * DEG;
    }
    const CliffW = H / Math.max(0.25, Math.tan(CliffAngle));
    const ApronW = H / Math.max(0.15, Math.tan(Talus));

    // Metric distance beyond the flat cap edge (approx, scaled by mean footprint radius)
    let Dm = (Rho - CapR) * Rs;
    if (Rough > 0.002) Dm *= 1 + Rough * 0.28 * FbmLite(U * 0.0035 + 4.2, V * 0.0035, Seed + 77);

    // Dip/strike tilt of the caprock top surface
    const Tilt = Math.tan(Dip) * (U * Math.cos(Strike) + V * Math.sin(Strike));
    let Up = H + Tilt;

    if (Dm > 0)
    {
        const DropZone = CliffW + ApronW;
        const TC = Clamp01(Dm / Math.max(1e-3, CliffW));
        const CliffPow = Mix(2.4, 0.55, Steep);
        const BeyondCliff = Math.max(0, Dm - CliffW);
        // Total height above base outside the flat cap: sheer cliff drop, then talus apron taper
        const OutsideH = Dm <= CliffW
            ? H * (1 - Math.pow(TC, CliffPow))
            : Math.max(0, H * (1 - BeyondCliff / Math.max(1e-3, ApronW)));
        Up = OutsideH + Tilt * Clamp01(1 - Dm / Math.max(1e-3, DropZone));

        // Stepped strata ledges quantize the cliff+apron drop into riser/bench pairs
        const LC = Math.max(0, Math.round(Number(P.ledgeCount) || 0));
        const LD = Clamp(Number(P.ledgeDepth) || 0.55, 0.05, 1);
        if (LC >= 1 && H > 1)
        {
            const StepH = H / LC;
            const DropAmt = Clamp01((H - Up) / H) * H;
            const K = Math.floor(DropAmt / StepH);
            const Fr = DropAmt / StepH - K;
            const Stepped = (K + Smoothstep(1 - LD, 1, Fr)) * StepH;
            Up = H - Stepped + Tilt * Clamp01(1 - Dm / Math.max(1e-3, DropZone));
            if (Up < 0) Up = 0;
        }
    }
    return { up: Math.max(0, Up), down: 0 };
}

/*——————————————————————————————————————————— VALLEYS & GRABENS ————————————————————————————————————————————*/
function sampleValleyArch(Arch, P, Dist, Side, Along, Seed, Scale, AxisLen)
{
    const W = Math.max(6, (Number(P.width) || 140) * Scale);
    const Rough = Clamp01(Number(P.roughness) || 0);
    let D = Dist;
    if (Rough > 0.002) D *= 1 + Rough * 0.3 * FbmLite(Dist * 0.006, Along * AxisLen * 0.004, Seed + 51);
    const MeanderFreq = Math.max(0.05, Number(P.meanderFreq) || 2);
    const MeanderAmp = Clamp01(Number(P.meanderAmp) || 0);
    const Thalweg = Clamp01(Number(P.thalwegRelief) || 0);
    const Grade = Math.max(0, Number(P.grade) || 0);

    // Sinuous thalweg offset + along-path depth modulation
    const MeanderOff = MeanderAmp * W * 0.55 * Math.sin(2 * Math.PI * MeanderFreq * Along + Seed * 0.001);
    const DOff = Math.abs(D - Side * MeanderOff);
    const DepthMod = 1 + Thalweg * 0.55 * (Math.sin(2 * Math.PI * MeanderFreq * Along * 0.5 + 1.7) - 0.5) * 2;
    const GradMod = 1 + Grade * AxisLen * (Along - 0.5) * 0.35;

    if (Arch === 'rift_graben')
    {
        const Depth = Math.max(1, (Number(P.depth) || 160) * Scale) * DepthMod * GradMod;
        const Slant = Clamp(Number(P.wallSlantDeg) || 62, 8, 135) * DEG;
        const EdgeW = Depth / Math.max(0.2, Math.tan(Slant)) * 0.45 + W * 0.12;
        const inBand = 1 - Smoothstep(W * 0.82, W * 0.82 + EdgeW, DOff);
        const Shoulder = Clamp01(Number(P.shoulderRise) || 0) * Depth * 0.3;
        const Spread = Math.max(0.1, Number(P.shoulderSpread) || 0.55);
        const ShoulderUp = Shoulder * Math.exp(-Math.pow((DOff - (W * 0.82 + EdgeW * 1.15)) / Math.max(8, W * Spread * 0.5), 2));
        return { up: ShoulderUp, down: Depth * inBand };
    }

    const Depth = Math.max(1, (Number(P.depth) || 120) * Scale) * DepthMod * GradMod;
    const Slant = Clamp(Number(P.wallSlantDeg) || 42, 8, 135);
    const Bank = Clamp01(Number(P.bankAsymmetry) || 0);

    // Cut-bank (outer, deeper & wider) vs point-bar (inner, gentler)
    const WSide = W * (1 + Bank * 0.42 * Side);
    const DSide = Depth * (1 + Bank * 0.25 * Side);
    const Q = DOff / Math.max(1e-3, WSide);

    let Cut = 0;
    if (Q < 1)
    {
        if (Slant <= 90)
        {
            // V (slant→15°) ↔ U (slant→90°): floor fraction grows with slant
            const FloorFrac = Mix(0.0, 0.72, Clamp01((Slant - 12) / 78));
            const WallPow = Mix(1.15, 3.6, Clamp01((Slant - 12) / 78));
            if (Q <= FloorFrac) Cut = 1;
            else Cut = Math.pow(Math.max(0, 1 - (Q - FloorFrac) / Math.max(1e-3, 1 - FloorFrac)), WallPow);
        }
        else
        {
            // Overhang slot: narrow floor, walls bulging outward near the top (slant > 90°)
            const FloorFrac = Mix(0.55, 0.1, Clamp01((Slant - 90) / 45));
            Cut = 1 - Smoothstep(FloorFrac, FloorFrac + (1 - FloorFrac) * 0.42, Q);
        }
    }
    return { up: 0, down: Math.max(0, DSide * Cut) };
}

/*—————————————————————————————————————————— RIDGES, SCARPS & FOLDS ———————————————————————————————————————————*/
function sampleRidgeArch(Arch, P, Dist, Side, Along, Seed, Scale, AxisLen)
{
    const W = Math.max(6, (Number(P.width) || 180) * Scale);
    const Rough = Clamp01(Number(P.roughness) || 0);
    let V = Dist * Side; // signed across-axis coordinate
    if (Rough > 0.002) V *= 1 + Rough * 0.22 * FbmLite(Dist * 0.005, Along * AxisLen * 0.004, Seed + 67);

    if (Arch === 'thrust_scarp')
    {
        const Throw = Math.max(1, (Number(P.height) || 120) * Scale);
        const ScarpW = Math.max(2, (Number(P.scarpWidth) || 55) * Scale);
        const Roll = Clamp01(Number(P.rollover) || 0);
        const DownSide = (P.faultSense === 'normal') ? -1 : 1;
        const S = V * DownSide;
        const Step = Throw * Smoothstep(-ScarpW, ScarpW, S);
        const RollUp = Roll * Throw * 0.22 * Math.exp(-Math.pow((Math.abs(S) - ScarpW * 1.7) / Math.max(6, ScarpW * 1.15), 2)) * (S > 0 ? 1 : -0.55);
        return { up: Math.max(0, Step + RollUp), down: Math.max(0, -(Step + RollUp)) };
    }

    if (Arch === 'fold_belt')
    {
        const Amp = Math.max(1, (Number(P.height) || 160) * Scale);
        const WL = Math.max(20, Number(P.foldWavelength) || 520);
        const Asym = Clamp01(Number(P.foldAsymmetry) || 0);
        const Plunge = Clamp01(Number(P.plunge) || 0);
        const Phase = (V / WL) * 2 * Math.PI;
        let X = Math.cos(Phase);
        X = Math.sign(X) * Math.pow(Math.abs(X), Mix(1, 2.6, Asym));
        const PlungeTaper = Mix(1, Math.max(0.12, 1 - Math.pow(Math.abs(Along * 2 - 1), 1.4)), Plunge);
        if (P.foldStyle === 'syncline')
        {
            // Syncline: the axial trace is the low line (trough deepens toward v=0)
            return { up: 0, down: Amp * 0.5 * (1 + X) * PlungeTaper };
        }
        return { up: Amp * 0.5 * (1 + X) * PlungeTaper, down: 0 };
    }

    // hogback_range & knife_arete — narrow crested ridges
    const H = Math.max(1, (Number(P.height) || 200) * Scale);
    const Sharp = Clamp01(Number(P.crestSharpness) || 0);
    const Undul = Clamp01(Number(P.crestUndulation) || 0);
    const Dip = (Number(P.dipTiltDeg) || 0) * DEG;
    const Wander = Undul * W * 0.4 * Math.sin(Along * Math.PI * 4.2 + Seed * 0.002) +
                   Undul * W * 0.22 * Math.sin(Along * Math.PI * 9.1 + 2.3);
    const Vc = V - Wander - Math.tan(Dip) * H * 0.45;
    const Exp = Arch === 'knife_arete'
        ? Mix(2.1, 5.2, Sharp)
        : Mix(1.05, 3.4, Sharp);
    const Crest = Math.pow(Math.max(0, 1 - Math.abs(Vc) / W), Exp);
    const CrestMod = 1 + Undul * 0.2 * Math.sin(Along * Math.PI * 6.2);
    return { up: H * Crest * CrestMod, down: 0 };
}

/*———————————————————————————————————————— AEOLIAN, KARST & IMPACT —————————————————————————————————————————*/
function sampleAeolianArch(Arch, P, F, Seed, Scale)
{
    const { rho: Rho, theta: Theta, u: U, v: V, rm: Rm, rs: Rs } = F;
    if (Rho >= 1.4) return { up: 0, down: 0 };
    const Rough = Clamp01(Number(P.roughness) || 0);
    const RoughAmp = 1 + Rough * 0.22 * FbmLite(U * 0.004, V * 0.004, Seed + 91);

    if (Arch === 'barchan_dune')
    {
        const H = (Number(P.height) || 28) * Scale;
        const WindAz = (Number(P.windAzimuth) || 0) * DEG;
        const Ca = Math.cos(WindAz), Sa = Math.sin(WindAz);
        const Wu = U * Ca + V * Sa;   // downwind axis
        const Wv = -U * Sa + V * Ca;  // crosswind axis
        const HW = Math.max(6, (Number(P.radiusZ) || 190) * 0.8);
        const HL = Clamp01(Number(P.hornLength) || 0);
        const Cv = Clamp(Wv / HW, -1.3, 1.3);
        const CrestU = HW * (0.12 + HL * 0.85 * Cv * Cv);
        const WindSlope = Clamp(Number(P.windwardSlopeDeg) || 12, 2, 26) * DEG;
        const Slip = Clamp(Number(P.leewardSlopeDeg) || 34, 18, 48) * DEG;
        const Du = Wu - CrestU;
        let Up;
        if (Du <= 0) Up = H * Math.max(0, 1 - (-Du) / Math.max(2, H / Math.tan(WindSlope)));
        else Up = H * Math.max(0, 1 - Du / Math.max(2, H / Math.tan(Slip)));
        return { up: Math.max(0, Up * RoughAmp), down: 0 };
    }

    if (Arch === 'star_dune')
    {
        const H = (Number(P.height) || 75) * Scale;
        const Arms = Math.max(3, Math.round(Number(P.armCount) || 5));
        const AS = Clamp01(Number(P.armStrength) || 0);
        const WindAz = (Number(P.windAzimuth) || 0) * DEG;
        const Gamma = Math.max(0.25, Number(P.gamma) || 1.35);
        const Wave = Math.pow(Math.max(0, Math.cos(Arms * 0.5 * (Theta - WindAz))), Mix(1.1, 4.2, AS));
        const RhoArm = Rho * (1 - AS * 0.42 * Wave * Smoothstep(0.05, 0.85, Rho));
        return { up: Math.max(0, H * Math.pow(Math.max(0, 1 - RhoArm), Gamma) * RoughAmp), down: 0 };
    }

    if (Arch === 'transverse_dune')
    {
        const H = (Number(P.height) || 22) * Scale;
        const WL = Math.max(10, Number(P.wavelength) || 180);
        const WindAz = (Number(P.windAzimuth) || 0) * DEG;
        const Ca = Math.cos(WindAz), Sa = Math.sin(WindAz);
        const Wu = U * Ca + V * Sa;
        const Wv = -U * Sa + V * Ca;
        const Wander = Clamp01(Number(P.crestWander) || 0) * WL * 0.24 * Math.sin(Wv / WL * 3.1 + Seed * 0.0015);
        const WindSlope = Clamp(Number(P.windwardSlopeDeg) || 11, 2, 26) * DEG;
        const Slip = Clamp(Number(P.leewardSlopeDeg) || 33, 18, 48) * DEG;
        const WindFrac = (1 / Math.tan(WindSlope)) / (1 / Math.tan(WindSlope) + 1 / Math.tan(Slip));
        const Phase = ((Wu + Wander) / WL) % 1;
        const T = Phase < 0 ? Phase + 1 : Phase;
        const Saw = T < WindFrac ? T / Math.max(0.08, WindFrac) : 1 - (T - WindFrac) / Math.max(0.08, 1 - WindFrac);
        return { up: Math.max(0, H * Saw * RoughAmp), down: 0 };
    }

    if (Arch === 'impact_crater')
    {
        const Depth = Math.max(1, (Number(P.depth) || 260) * Scale);
        const RimH = Math.max(0, (Number(P.rimHeight) || 70) * Scale);
        const RimR = Clamp(Number(P.rimRadius) || 0.62, 0.15, 0.99);
        const Ejecta = Clamp01(Number(P.ejectaSpan) || 0);
        const Chaos = Clamp01(Number(P.ejectaRoughness) || 0);
        const Peak = Clamp01(Number(P.centralPeak) || 0);
        const BowlPow = Math.max(0.3, Number(P.bowlPow) || 1.15);
        const down = Depth * Math.pow(Math.max(0, 1 - Rho / RimR), BowlPow);
        let up = RimH * ringBump(Rho, RimR, 0.075);
        if (Ejecta > 0.002)
        {
            const Streak = 1 + Chaos * 0.55 * Math.cos(13 * Theta + Seed * 0.001) * Smoothstep(RimR, RimR + 0.1, Rho);
            up += RimH * 0.85 * Ejecta * Streak *
                Smoothstep(RimR, RimR + 0.06, Rho) * (1 - Smoothstep(RimR + 0.06 + Ejecta * 0.42, 1.25, Rho));
        }
        if (Peak > 0.002) up += Peak * Depth * 0.42 * Math.exp(-Math.pow(Rho / 0.16, 2));
        return { up: Math.max(0, up * RoughAmp), down: Math.max(0, down) };
    }

    // cenote
    const Depth = Math.max(1, (Number(P.depth) || 140) * Scale);
    const ShaftR = Clamp(Number(P.shaftRadius) || 0.4, 0.05, 0.85);
    const Lip = ShaftR + Clamp(Number(P.lipOverhang) || 0, 0, 0.5);
    const Steep = Clamp01(Number(P.wallSteepness) || 0);
    let Down = 0;
    if (Rho <= ShaftR) Down = Depth;
    else if (Rho <= Lip)
    {
        const T = (Rho - ShaftR) / Math.max(1e-3, Lip - ShaftR);
        Down = Depth * (1 - Smoothstep(Mix(0.05, 0.72, Steep), 1.0, T));
    }
    const LipUp = Clamp01(Number(P.lipRaise) || 0) * Depth * 0.14 * ringBump(Rho, Lip, 0.06);
    return { up: Math.max(0, LipUp), down: Math.max(0, Down * RoughAmp) };
}

/*——————————————————————————————————————————— COASTAL & ISLAND ————————————————————————————————————————————*/
function sampleCoastalArch(Arch, P, F, CoastDist, Seed, Scale)
{
    const { rho: Rho, theta: Theta, u: U, v: V, rm: Rm, rs: Rs } = F;
    if (Rho >= 1.4) return { up: 0, down: 0 };
    const Rough = Clamp01(Number(P.roughness) || Number(P.reefRoughness) || 0);

    if (Arch === 'atoll')
    {
        const RingR = Math.max(5, (Number(P.ringRadiusM) || 420) * Scale);
        const RingW = Math.max(2, (Number(P.ringWidth) || 70) * Scale);
        const RingH = Math.max(0.5, (Number(P.ringHeight) || 18) * Scale);
        const Lagoon = Math.max(0, (Number(P.lagoonDepth) || 26) * Scale);
        const Wobble = 1 + Rough * 0.35 * Math.cos(9 * Theta + Seed * 0.001);
        const Band = Math.exp(-Math.pow((Rm - RingR) / (RingW * Wobble), 2));
        let up = RingH * Band;
        let down = Lagoon * (1 - Smoothstep(RingR - RingW * 1.5, RingR - RingW * 0.35, Rm));
        // Shoreline SDF band gate: atolls live offshore
        const Gate = Smoothstep(-160, -20, CoastDist) * (1 - Smoothstep(1800, 3200, CoastDist));
        return { up: up * Gate, down: down * Gate };
    }

    if (Arch === 'sea_cliff_headland')
    {
        const H = Math.max(1, (Number(P.height) || 140) * Scale);
        const Warp = Clamp01(Number(P.promontoryWarp) || 0);
        const CliffW = Math.max(4, (Number(P.cliffWidth) || 120) * Scale);
        const PlatW = Math.max(4, (Number(P.platformWidth) || 220) * Scale);
        const Notch = Clamp01(Number(P.waveNotchUndercut) || 0);
        const NotchW = Math.max(2, (Number(P.notchWidth) || 22) * Scale);
        const Bulge = Math.pow(Math.max(0, 1 - Rho), 1.6);
        const RoughMod = 1 + Rough * 0.25 * FbmLite(U * 0.004, V * 0.004, Seed + 17);
        const WarpShift = Warp * H * 3.4 * Bulge;
        const Rel = CoastDist + WarpShift; // >0 seaward of warped shoreline
        let Up = 0, Down = 0;
        if (Rel < 0)
        {
            Up = H * Bulge * Smoothstep(0, CliffW, -Rel) * RoughMod;
        }
        else
        {
            Up = H * Bulge * Math.max(0, 1 - Rel / PlatW) * 0.34 * RoughMod;
            Down = Notch * H * 0.34 * Math.exp(-Math.pow(Rel / NotchW, 2)) * Bulge;
        }
        return { up: Math.max(0, Up), down: Math.max(0, Down) };
    }

    if (Arch === 'barrier_spit')
    {
        const H = Math.max(0.5, (Number(P.barHeight) || 12) * Scale);
        const BarW = Math.max(4, (Number(P.width) || 120) * Scale);
        const Inland = Math.max(0, Number(P.bandInland) || 60);
        const Offshore = Math.max(2, Number(P.bandOffshore) || 320);
        const Wander = Clamp01(Number(P.crestWander) || 0);
        const Vw = V + Wander * BarW * 0.5 * Math.sin(U * 0.004 + Seed * 0.001);
        const Band = Smoothstep(-Inland - 40, -Inland + 40, CoastDist) * (1 - Smoothstep(Offshore * 0.55, Offshore, CoastDist));
        const Crest = Math.exp(-Math.pow(Vw / BarW, 2));
        return { up: H * Crest * Band * (1 + Rough * 0.3 * FbmLite(U * 0.005, V * 0.005, Seed + 23)), down: 0 };
    }

    // shelf_dropoff
    const DropDist = Math.max(0, Number(P.dropDist) || 180) * Scale;
    const DropDepth = Math.max(1, (Number(P.dropDepth) || 260) * Scale);
    const SlopeW = Math.max(4, (Number(P.slopeWidth) || 240) * Scale);
    const Bench = Math.max(0, (Number(P.benchHeight) || 12) * Scale);
    const Gate = 1 - Smoothstep(0.85, 1.18, Rho);
    // Shelf-edge distance wanders with azimuth (real shelves vary along strike — keeps yaw live)
    const EdgeDist = DropDist * (1 + Rough * 0.5 * Math.cos(2 * Theta + 1.1));
    const T = CoastDist - EdgeDist;
    const down = DropDepth * Smoothstep(0, SlopeW, T) * Gate;
    const up = Bench * (1 - Smoothstep(0, SlopeW * 0.8, Math.max(0, T + SlopeW * 0.55))) * Gate *
        (1 + Rough * 0.2 * FbmLite(U * 0.003, V * 0.003, Seed + 41));
    return { up: Math.max(0, up), down: Math.max(0, down) };
}

/*==========================================================================================================================================
                                          PUBLIC SAMPLING ENTRY POINT
==========================================================================================================================================*/
function sampleInstanceAt(Arch, P, Inst, Wx, Wz, Ctx, Seed)
{
    const Scale = Math.max(0.15, Inst.scale || 1);
    const Spec = LANDFORM_ARCHETYPES[Arch] || LANDFORM_ARCHETYPES.stratovolcano;

    if (isLinearLandform(Arch) && Inst.axis)
    {
        const Axis = Inst.axis;
        const C = closestOnPolyline(Wx, Wz, Axis);
        const W = Math.max(6, (Number(P.width) || 140) * Scale);
        const Reach = Math.max(10, W * 3.2 + (Number(P.featherM) || 60) + (Number(P.depth) || Number(P.height) || 100) * 1.2);
        if (C.dist > Reach) return { up: 0, down: 0, weight: 0 };
        const Feather = Math.max(1, Number(P.featherM) || 30);
        // Fade anchored at the cross-axis profile edge so the feather shapes real relief
        const Edge0 = W * 0.55;
        const Weight = 1 - Smoothstep(Edge0, Edge0 + Feather + W * 1.4, C.dist);
        const AxisLen = polylineLength(Axis);
        const S = (Spec.family === 'ridges')
            ? sampleRidgeArch(Arch, P, C.dist, C.side, C.along, Seed + (Inst.seedOff || 0), Scale, AxisLen)
            : (Arch === 'barrier_spit')
                ? sampleCoastalArch(Arch, P, { rho: 0.5, theta: 0, u: C.along * AxisLen, v: C.dist * C.side, rm: C.dist, rs: 100 }, Ctx.coastDist ?? 0, Seed + (Inst.seedOff || 0), Scale)
                : sampleValleyArch(Arch, P, C.dist, C.side, C.along, Seed + (Inst.seedOff || 0), Scale, AxisLen);
        return { up: S.up, down: S.down, weight: Weight };
    }

    // Radial archetypes
    const F = radialFrame(Inst, Wx, Wz, P);
    const Weight = radialGate(P, F.rho);
    if (Weight <= 1e-4) return { up: 0, down: 0, weight: 0 };
    const Sd = Seed + (Inst.seedOff || 0);
    let S;
    if (Spec.family === 'peaks') S = samplePeakArch(Arch, P, F, Sd, Scale);
    else if (Spec.family === 'plateaus') S = samplePlateauArch(Arch, P, F, Sd, Scale);
    else if (Spec.family === 'aeolian') S = sampleAeolianArch(Arch, P, F, Sd, Scale);
    else S = sampleCoastalArch(Arch, P, F, Ctx.coastDist ?? 0, Sd, Scale);
    return { up: S.up, down: S.down, weight: Weight };
}

const LandformInstanceCache = new WeakMap();

function cachedLandformInstances(Layer, Seed)
{
    const Key = `${Layer.placement || 'single'}|${Layer.count ?? 0}|${Layer.spacingM ?? 0}|${Layer.jitter ?? 0}|${Layer.scaleJitter ?? 0}|${Layer.worldX ?? 0}|${Layer.worldZ ?? 0}|${Layer.yawDeg ?? 0}|${Layer.lengthM ?? 0}|${Layer.azimuthDeg ?? 0}|${Layer.seed ?? 0}|${(Layer.points || []).map(P => P.join(',')).join(';')}`;
    let Rec = LandformInstanceCache.get(Layer);
    if (!Rec || Rec.key !== Key)
    {
        Rec = { key: Key, list: enumerateLandformInstances(Layer, Seed) };
        LandformInstanceCache.set(Layer, Rec);
    }
    return Rec.list;
}

/**
 * Samples the full landform primitive layer at a world point.
 * @param {object} Layer — `landform` terrain layer record (createLandformParams output shape)
 * @param {number} Wx, Wz — world XZ (meters)
 * @param {object} Ctx — { coastDist?: signed 2D shoreline SDF (positive offshore), baseTop?, curH? }
 * @returns {{ up: number, down: number, weight: number }}
 *   `up`   — meters of build above the layer reference plane
 *   `down` — meters of carve below the current surface
 *   `weight` — spatial gate in [0..1]
 */
export function sampleLandformPrimitive(Layer, Wx, Wz, Ctx = {})
{
    const Arch = Layer.archetype || 'stratovolcano';
    const Seed = (Layer.seed | 0) || 4029;
    let Up = 0, Down = 0, Weight = 0;
    const Instances = cachedLandformInstances(Layer, Seed);
    for (const Inst of Instances)
    {
        const S = sampleInstanceAt(Arch, Layer, Inst, Wx, Wz, Ctx, Seed);
        if (S.weight <= 1e-4) continue;
        if (S.up > Up) Up = S.up;
        if (S.down > Down) Down = S.down;
        if (S.weight > Weight) Weight = S.weight;
    }
    return { up: Up, down: Down, weight: Weight };
}

/**
 * Applies a landform sample to the running surface height under the given CSG combine mode.
 * Shared by the terrain layer stack and the validation suite so semantics never diverge.
 */
export function applyLandformCombine(Combine, CurH, BaseTop, SlabBottom, Smp, MaskW, SmoothK = 18)
{
    const W2 = Clamp01(MaskW);
    if (W2 <= 1e-5) return CurH;
    const Up = Smp.up, Down = Smp.down;
    const HasBuild = Up > 1e-4;
    let H;
    switch (Combine)
    {
        case 'sub':
            H = CurH - (Up + Down) * W2;
            break;
        case 'max':
            // Bedrock piercing: union with the absolute build surface (carve always applies)
            H = CurH + (HasBuild ? W2 * Math.max(0, (BaseTop + Up) - CurH) : 0) - Down * W2;
            break;
        case 'min':
            // Clip plane at the build surface (carve-only forms skip the clip and sink to their floor)
            H = CurH + (HasBuild ? W2 * Math.min(0, (BaseTop + Up) - CurH) : 0) - Down * W2;
            break;
        case 'lerp':
            H = Mix(CurH, HasBuild ? (BaseTop + Up) - Down : CurH - Down, W2);
            break;
        case 'smooth_add':
            // Smooth union with the bedrock surface (alluvial blend k), then carve
            H = (HasBuild
                ? Mix(CurH, SmoothMaxPoly(CurH, BaseTop + Up, Math.max(0.5, SmoothK)), W2)
                : CurH) - Down * W2;
            break;
        case 'smooth_sub':
        {
            // Soft clip toward the landform surface — the cirque / caldera carve
            const K = Math.max(0.5, SmoothK);
            const T = HasBuild ? SmoothMinPoly(CurH, BaseTop + Up, K) : SmoothMinPoly(CurH, CurH - Down, K);
            H = Mix(CurH, T, W2) - (HasBuild ? Down * W2 : 0);
            break;
        }
        default: // 'add'
            H = CurH + (Up - Down) * W2;
            break;
    }
    return Math.max(SlabBottom + 0.5, H);
}
