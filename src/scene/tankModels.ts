import * as THREE from 'three';
import { MeshBatcher, v3 } from './geom';
import type { MaterialKey, MaterialLibrary } from './materials';
import type { TankClass, TankDriveMode, TankVariant } from './types';
import {
  addSideProfile,
  buildTankAnimationClips,
  buildTankTrackAssembly,
  createTankSimulation,
  type TankSimState,
  type TrackAssemblyRig,
  type TrackSpec,
} from './tankTreads';

export interface TankPalette {
  base: MaterialKey;
  dark: MaterialKey;
  era: MaterialKey;
  accent: MaterialKey;
}

export interface BuiltTank {
  root: THREE.Group;
  spec: TrackSpec;
  sim: TankSimState;
  animations: THREE.AnimationClip[];
  meta: {
    name: string;
    subtitle: string;
    era: string;
    lengthM: number;
    widthM: number;
    linkCountPerSide: number;
  };
}

export const TANK_CATALOGUE: Record<
  TankClass,
  { label: string; short: string; era: string; desc: string; defaultVariant: TankVariant }
> = {
  'm1x-vanguard': {
    label: 'M1X Vanguard',
    short: 'M1X Vanguard',
    era: 'Modern US MBT',
    desc: 'Modified Abrams-class MBT · 120 mm shrouded smoothbore · twin APS pods · 7 torsion-bar wheels & T-158 dual-pad tracks',
    defaultVariant: 'desert',
  },
  't94-volkov': {
    label: 'T-94 Volkov',
    short: 'T-94 Volkov',
    era: 'Modern Russian MBT',
    desc: 'Modified T-90M-class MBT · chevron Relikt ERA turret · 125 mm cannon · slat-cage bustle · 6 spoked wheels & rear sprocket',
    defaultVariant: 'olive',
  },
  'tiger-ironclad': {
    label: 'Pz.VI Ironclad',
    short: 'Pz.VI Ironclad',
    era: 'WW2 German Heavy',
    desc: 'Modified Tiger I-class heavy · 8-axle interleaved Schachtellaufwerk · 720 mm wide skeleton tracks · front sprocket · 88 mm gun',
    defaultVariant: 'standard',
  },
  'sherman-bastion': {
    label: 'M4X Bastion',
    short: 'M4X Bastion',
    era: 'WW2 US Medium (D-Day)',
    desc: 'Modified M4A3-class D-Day medium · hedgerow Culin cutters · 3 twin-wheel VVSS spring bogies · chevron tracks · 76 mm gun',
    defaultVariant: 'standard',
  },
  't34-krasny': {
    label: 'T-34M Krasny',
    short: 'T-34M Krasny',
    era: 'WW2 Soviet Medium',
    desc: 'Modified T-34/85-class medium · 60° sloped glacis · 5 huge Christie spider wheels · deep sag tracks (no return rollers) · 85 mm gun',
    defaultVariant: 'standard',
  },
};

function getTankPalette(cls: TankClass, variant: TankVariant): TankPalette {
  if (variant === 'desert') {
    return { base: 'tank_sand_base', dark: 'tank_sand_dark', era: 'tank_era_dark', accent: 'tank_mark_white' };
  }
  if (variant === 'arctic') {
    return { base: 'tank_arctic_white', dark: 'tank_arctic_grey', era: 'tank_urban_dark', accent: 'tank_mark_red' };
  }
  if (variant === 'urban') {
    return { base: 'tank_urban_slate', dark: 'tank_urban_dark', era: 'tank_era_dark', accent: 'tank_mark_white' };
  }
  if (variant === 'olive') {
    return cls === 't94-volkov'
      ? { base: 'tank_russian_green', dark: 'tank_russian_dark', era: 'tank_era_dark', accent: 'tank_mark_red' }
      : { base: 'tank_olive_us', dark: 'tank_olive_us_dark', era: 'tank_era_dark', accent: 'tank_mark_white' };
  }
  // 'standard' iconic factory finish per tank class
  switch (cls) {
    case 'm1x-vanguard':
      return { base: 'tank_sand_base', dark: 'tank_sand_dark', era: 'tank_era_dark', accent: 'tank_mark_white' };
    case 't94-volkov':
      return { base: 'tank_russian_green', dark: 'tank_russian_dark', era: 'tank_era_dark', accent: 'tank_mark_red' };
    case 'tiger-ironclad':
      return { base: 'tank_dunkelgelb', dark: 'tank_dunkel_dark', era: 'tank_panzer_dark', accent: 'tank_mark_white' };
    case 'sherman-bastion':
      return { base: 'tank_olive_us', dark: 'tank_olive_us_dark', era: 'tank_olive_us_dark', accent: 'tank_mark_white' };
    case 't34-krasny':
      return { base: 'tank_soviet_4bo', dark: 'tank_soviet_dark', era: 'tank_era_dark', accent: 'tank_mark_red' };
  }
}

// ---------------------------------------------------------------------------
// Shared armor sculpting helpers (all pure flat PBR via MeshBatcher)
// ---------------------------------------------------------------------------

/** Build a sloped tapered multi-point armored prism from bottom XZ polygon to top XZ polygon. */
function addSlopedPrism(
  b: MeshBatcher,
  mat: MaterialKey,
  botXZ: ReadonlyArray<readonly [number, number]>,
  y0: number,
  topXZ: ReadonlyArray<readonly [number, number]>,
  y1: number,
  topMat?: MaterialKey
): void {
  const n = botXZ.length;
  // Normalize CCW when viewed from +Y (negative signed area in (x,z))
  let area2 = 0;
  for (let i = 0; i < n; i++) {
    const [x0, z0] = botXZ[i];
    const [x1, z1] = botXZ[(i + 1) % n];
    area2 += x0 * z1 - x1 * z0;
  }
  const bPts = area2 > 0 ? [...botXZ].reverse() : botXZ;
  const tPts = area2 > 0 ? [...topXZ].reverse() : topXZ;
  const botV = bPts.map(([x, z]) => v3(x, y0, z));
  const topV = tPts.map(([x, z]) => v3(x, y1, z));
  // Faceted crisp armor side plates
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    b.addFlatQuad(mat, botV[i], botV[j], topV[j], topV[i]);
  }
  // Top & bottom caps via centroid fan (works cleanly for all convex & star-shaped turret polygons!)
  let tcx = 0, tcz = 0, bcx = 0, bcz = 0;
  for (let i = 0; i < n; i++) {
    tcx += tPts[i][0]; tcz += tPts[i][1];
    bcx += bPts[i][0]; bcz += bPts[i][1];
  }
  const tCen = v3(tcx / n, y1, tcz / n);
  const bCen = v3(bcx / n, y0, bcz / n);
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    b.addFlatTri(topMat ?? mat, tCen, topV[i], topV[j]);
    b.addFlatTri(mat, bCen, botV[j], botV[i]);
  }
}

/** Add a flat-PBR louvered engine deck radiator grille (dark recessed pit + crisp angled bars). */
function addEngineGrille(
  b: MeshBatcher,
  frameMat: MaterialKey,
  cx: number,
  y: number,
  cz: number,
  w: number,
  len: number,
  bars = 7
): void {
  b.addBox(frameMat, w + 0.08, 0.032, len + 0.08, cx, y + 0.014, cz);
  b.addBox('tank_gun_bore', w, 0.028, len, cx, y + 0.020, cz);
  for (let i = 0; i < bars; i++) {
    const t = (i + 0.5) / bars - 0.5;
    b.addBox('tank_steel_track', w - 0.03, 0.018, (len / bars) * 0.42, cx, y + 0.032, cz + t * len);
  }
}

/** Add a cluster of angled smoke-grenade discharger tubes mounted to a turret cheek. */
function addSmokeDischargers(
  b: MeshBatcher,
  cx: number,
  cy: number,
  cz: number,
  side: 1 | -1,
  count: number,
  mat: MaterialKey
): void {
  b.addBox(mat, 0.08, 0.14, 0.24, cx, cy, cz);
  for (let i = 0; i < count; i++) {
    const row = i % 2;
    const col = Math.floor(i / 2);
    const yaw = side * (0.22 + col * 0.16);
    const pitch = 0.56 + row * 0.14; // +rx tilts +Y barrel forward-and-up toward +Z!
    b.pushTransform([cx + side * (0.04 + col * 0.03), cy + 0.04 + row * 0.075, cz + 0.06], [pitch, yaw, 0]);
    b.addCylinder('tank_gun_steel', 0.036, 0.038, 0.26, 8, 0, 0.11, 0);
    b.addCylinder('tank_rubber_pad', 0.038, 0.038, 0.03, 8, 0, 0.24, 0);
    b.popMatrix();
  }
}

/** Add a pair of armored headlights with crisp glowing lenses & brush guard cages. */
function addHeadlights(b: MeshBatcher, xOff: number, y: number, z: number, mat: MaterialKey): void {
  for (const s of [-1, 1]) {
    b.addBox(mat, 0.18, 0.13, 0.14, s * xOff, y, z);
    b.addBox('tank_headlight_led', 0.12, 0.068, 0.025, s * xOff, y, z + 0.068);
    // Protective brush guard hoop
    b.addBox('tank_steel_track', 0.22, 0.018, 0.19, s * xOff, y + 0.075, z + 0.02);
  }
}

/** Add a stylized crisp flat-PBR muzzle flash burst (hidden until Fire Gun is triggered). */
function buildMuzzleFlash(mats: MaterialLibrary, zPos: number, scale = 1.0): THREE.Group {
  const b = new MeshBatcher();
  b.pushTransform([0, 0, zPos], [Math.PI * 0.5, 0, 0]);
  b.addCylinder('tank_muzzle_flash', 0.04 * scale, 0.42 * scale, 1.35 * scale, 8, 0, 0.65 * scale, 0);
  b.popMatrix();
  // Side baffle jet plumes
  for (const s of [-1, 1]) {
    b.pushTransform([s * 0.36 * scale, 0, zPos + 0.12 * scale], [0, 0, -s * 1.15]);
    b.addCylinder('tank_muzzle_flash', 0.02 * scale, 0.22 * scale, 0.78 * scale, 7, 0, 0.35 * scale, 0);
    b.popMatrix();
  }
  const g = b.build('Tank_MuzzleFlash', mats);
  g.visible = false;
  return g;
}

/** Add a slim flexible dual radio whip antenna on the rear turret roof. */
function addWhipAntenna(b: MeshBatcher, x: number, y: number, z: number, h = 1.65): void {
  b.addCylinder('tank_steel_track', 0.035, 0.045, 0.11, 8, x, y + 0.055, z);
  b.addCylinder('tank_gun_bore', 0.006, 0.012, h, 6, x, y + 0.10 + h * 0.5, z);
}

/** Add a recessed armored dark vision-block periscope with cyan optic glazing. */
function addPeriscope(b: MeshBatcher, x: number, y: number, z: number, yaw = 0, mat: MaterialKey = 'tank_steel_track'): void {
  b.pushTransform([x, y, z], [0, yaw, 0]);
  b.addBox(mat, 0.14, 0.075, 0.11, 0, 0.038, 0);
  b.addBox('tank_optic_cyan', 0.105, 0.042, 0.02, 0, 0.042, 0.052);
  b.popMatrix();
}

/** Add a sleek remote-controlled roof weapon station (CROWS-style .50 cal HMG + optic pod). */
function addRoofRWS(b: MeshBatcher, x: number, y: number, z: number, pal: TankPalette): void {
  b.addCylinder(pal.dark, 0.19, 0.22, 0.12, 12, x, y + 0.06, z);
  b.addBox(pal.base, 0.24, 0.22, 0.32, x, y + 0.22, z);
  // Dual optic box (thermal + daylight)
  b.addBox(pal.dark, 0.18, 0.18, 0.24, x - 0.18, y + 0.26, z + 0.06);
  b.addBox('tank_optic_cyan', 0.11, 0.09, 0.025, x - 0.18, y + 0.28, z + 0.18);
  // M2 .50 cal receiver + ammo box + slender barrel
  b.addBox('tank_gun_steel', 0.11, 0.14, 0.62, x + 0.10, y + 0.29, z + 0.18);
  b.addBox(pal.dark, 0.15, 0.16, 0.24, x + 0.24, y + 0.24, z + 0.12);
  b.pushTransform([x + 0.10, y + 0.30, z + 0.88], [Math.PI * 0.5, 0, 0]);
  b.addCylinder('tank_gun_steel', 0.020, 0.024, 0.82, 8, 0, 0, 0);
  b.popMatrix();
}

/** Add a pintle-mounted WW2 .50 cal M2 heavy machine gun. */
function addWW2PintleMG(b: MeshBatcher, x: number, y: number, z: number): void {
  b.addCylinder('tank_gun_steel', 0.025, 0.032, 0.36, 8, x, y + 0.18, z);
  b.addBox('tank_gun_steel', 0.095, 0.12, 0.58, x, y + 0.39, z + 0.12);
  b.addBox('tank_olive_us_dark', 0.13, 0.15, 0.22, x - 0.12, y + 0.36, z + 0.10);
  b.pushTransform([x, y + 0.40, z + 0.78], [Math.PI * 0.5, 0, 0]);
  b.addCylinder('tank_gun_steel', 0.018, 0.022, 0.76, 8, 0, 0, 0);
  b.popMatrix();
}

/** Add a cylindrical bolt-on rear/side external drum fuel tank or stowed unditching log. */
function addExternalDrum(
  b: MeshBatcher,
  mat: MaterialKey,
  x: number,
  y: number,
  z: number,
  r: number,
  len: number,
  axis: 'x' | 'z'
): void {
  b.pushTransform([x, y, z], axis === 'x' ? [0, 0, Math.PI * 0.5] : [Math.PI * 0.5, 0, 0]);
  b.addCylinder(mat, r, r, len, 14, 0, 0, 0);
  for (const s of [-0.36, 0.36]) {
    b.addCylinder('tank_steel_track', r + 0.012, r + 0.012, 0.04, 14, 0, s * len, 0);
  }
  b.popMatrix();
}

/** Assemble a complete tank hierarchy around a shared `hullSpringGroup` + articulated tracks + sim. */
function finalizeTank(
  cls: TankClass,
  prefix: string,
  spec: TrackSpec,
  hullMesh: THREE.Group,
  skirtsGroup: THREE.Group,
  turretPivot: THREE.Group,
  gunPitchPivot: THREE.Group,
  barrelRecoil: THREE.Group,
  muzzleFlash: THREE.Object3D,
  mats: MaterialLibrary,
  dims: { lengthM: number; widthM: number; recoilDist: number; baseGunPitch: number },
  initialMode: TankDriveMode,
  initialSkirts: boolean,
  initialSweep: boolean
): BuiltTank {
  const root = new THREE.Group();
  root.name = `Tank_${prefix}`;

  const hullSpringGroup = new THREE.Group();
  hullSpringGroup.name = `${prefix}_HullSpring`;
  root.add(hullSpringGroup);

  hullSpringGroup.add(hullMesh);
  hullSpringGroup.add(skirtsGroup);
  hullSpringGroup.add(turretPivot);

  const trackL = buildTankTrackAssembly(spec, 1, mats, prefix);
  const trackR = buildTankTrackAssembly(spec, -1, mats, prefix);
  hullSpringGroup.add(trackL.group);
  hullSpringGroup.add(trackR.group);

  const tracks: [TrackAssemblyRig, TrackAssemblyRig] = [trackL, trackR];
  const animations = buildTankAnimationClips(tracks, turretPivot, gunPitchPivot, barrelRecoil, dims.recoilDist);
  const sim = createTankSimulation(
    {
      hullSpringGroup,
      turretPivot,
      gunPitchPivot,
      barrelRecoil,
      muzzleFlash,
      skirtsGroup,
      tracks,
      spec,
      recoilDist: dims.recoilDist,
      baseGunPitch: dims.baseGunPitch,
    },
    initialMode,
    initialSkirts,
    initialSweep
  );

  const cat = TANK_CATALOGUE[cls];
  return {
    root,
    spec,
    sim,
    animations,
    meta: {
      name: cat.label,
      subtitle: cat.desc,
      era: cat.era,
      lengthM: dims.lengthM,
      widthM: dims.widthM,
      linkCountPerSide: trackL.linkCount,
    },
  };
}

// ===========================================================================
// 1. M1X VANGUARD — Modified Abrams-class Modern US MBT (7.93 m hull × 3.66 m)
// ===========================================================================
function buildM1XVanguard(pal: TankPalette, mats: MaterialLibrary, mode: TankDriveMode, skirtsOn: boolean, sweep: boolean): BuiltTank {
  const spec: TrackSpec = {
    trackCenterX: 1.44,
    trackWidth: 0.635,
    linkPitch: 0.193,
    padThick: 0.068,
    linkStyle: 'modern-dual',
    hullSideX: 1.04,
    sprocket: { z: -2.96, y: 0.72, r: 0.34, teeth: 11, isRear: true },
    idler: { z: 2.98, y: 0.76, r: 0.30 },
    roadWheels: [2.26, 1.50, 0.74, -0.02, -0.78, -1.54, -2.30].map((z) => ({
      z,
      y: 0.386, // 0.386 - 0.318 - 0.068 = 0.000 exact ground!
      r: 0.318,
      style: 'dish',
    })),
    returnRollers: [
      { z: 1.25, y: 0.96, r: 0.095 },
      { z: -0.95, y: 0.95, r: 0.095 },
    ],
    suspensionType: 'torsion-bar',
    armDir: 1,
    armLen: 0.34,
    maxSag: 0.028,
    maxDeflectUp: 0.24,
    maxDeflectDown: 0.09,
    paintMat: pal.base,
    darkPaintMat: pal.dark,
  };

  // --- Hull ---
  const hb = new MeshBatcher();
  // Low-slung main armored tub with steeply raked upper glacis & sharp lower beak
  addSideProfile(
    hb,
    pal.base,
    [
      [-3.52, 0.54],
      [-3.72, 1.02],
      [-3.64, 1.38],
      [1.72, 1.36],
      [3.52, 0.94],
      [3.34, 0.68],
      [2.68, 0.48],
      [-2.82, 0.48],
    ],
    -1.06,
    1.06
  );
  // Wide upper sponson deck overhanging the tracks ONLY (sits over x ∈ [±1.04, ±1.82] so sloped center glacis stays 100% sleek & visible!)
  for (const s of [-1, 1] as const) {
    const x0 = s === 1 ? 1.04 : -1.82;
    const x1 = s === 1 ? 1.82 : -1.04;
    addSideProfile(
      hb,
      pal.base,
      [
        [-3.68, 1.18],
        [-3.62, 1.38],
        [1.74, 1.37],
        [3.12, 1.24],
        [3.04, 1.15],
        [1.70, 1.17],
      ],
      x0,
      x1
    );
  }
  // Slight next-gen redesign: beveled composite dual-brow cheek armor & forward sloped tow shackles
  addSlopedPrism(
    hb,
    pal.dark,
    [[-1.02, 1.72], [1.02, 1.72], [0.88, 3.16], [-0.88, 3.16]],
    1.14,
    [[-0.86, 1.78], [0.86, 1.78], [0.74, 2.86], [-0.74, 2.86]],
    1.37,
    pal.base
  );
  for (const s of [-1, 1]) {
    hb.addBox('tank_steel_track', 0.14, 0.18, 0.28, s * 0.78, 0.80, 3.46);
    hb.addBox('tank_steel_track', 0.14, 0.18, 0.24, s * 0.78, 0.82, -3.66);
    // Angled heavy front mudguard fender lip
    hb.pushTransform([s * 1.44, 1.14, 3.24], [0.42, 0, 0]);
    hb.addBox(pal.dark, 0.72, 0.06, 0.36, 0, 0, 0);
    hb.popMatrix();
    // Rear exhaust louvered tail panels + glowing taillights
    hb.addBox('tank_taillight_red', 0.16, 0.06, 0.04, s * 1.44, 1.18, -3.70);
  }
  // Driver's recessed center cupola hatch & 3 wide cyan vision blocks
  hb.addCylinder(pal.dark, 0.36, 0.40, 0.09, 12, 0, 1.38, 2.02);
  addPeriscope(hb, 0, 1.40, 2.30, 0, pal.dark);
  addPeriscope(hb, -0.22, 1.40, 2.24, -0.45, pal.dark);
  addPeriscope(hb, 0.22, 1.40, 2.24, 0.45, pal.dark);
  // Twin rear turbine radiator deck grilles & rear armored exhaust blast baffle
  addEngineGrille(hb, pal.dark, -0.82, 1.36, -2.55, 1.05, 1.48, 9);
  addEngineGrille(hb, pal.dark, 0.82, 1.36, -2.55, 1.05, 1.48, 9);
  hb.addBox('tank_gun_bore', 1.48, 0.34, 0.10, 0, 1.06, -3.72);
  for (let i = 0; i < 6; i++) {
    hb.addBox('tank_exhaust_rust', 1.42, 0.025, 0.12, 0, 0.94 + i * 0.048, -3.73);
  }
  addHeadlights(hb, 1.32, 1.28, 3.24, pal.dark);

  // --- Toggleable Sawtooth Heavy Composite Side Skirts (leaving rear sprocket exposed!) ---
  const sb = new MeshBatcher();
  for (const s of [-1, 1] as const) {
    const sx = s * 1.80;
    // 2 thick front ballistic composite armor skirt panels (lowered & beveled)
    for (let i = 0; i < 2; i++) {
      const z = 2.68 - i * 0.88;
      sb.addBox(pal.base, 0.12, 0.62, 0.82, sx, 0.84, z);
      sb.addBox(pal.dark, 0.14, 0.07, 0.80, sx, 0.56, z);
    }
    // 4 mid-hull angled skirts with slight sawtooth step so lower half of all 7 wheels stay clearly visible!
    for (let i = 0; i < 4; i++) {
      const z = 0.92 - i * 0.84;
      sb.addBox(pal.base, 0.09, 0.44, 0.78, sx, 0.92, z);
      sb.addBox(pal.era, 0.10, 0.05, 0.76, sx, 0.71, z);
    }
    // Rear mudflap fairing leaving toothed drive sprocket visually open & spinning!
    sb.addBox(pal.dark, 0.09, 0.24, 0.76, sx, 1.06, -2.54);
  }
  const skirtsGroup = sb.build('M1X_SideSkirts', mats);

  // --- Turret (iconic wide low-profile stealth arrowhead with slight M1X brow & APS pods) ---
  const turretPivot = new THREE.Group();
  turretPivot.name = 'M1X_TurretPivot';
  turretPivot.position.set(0, 1.38, 0.18);
  const tb = new MeshBatcher();
  // Low angular main wedge armor shell
  addSlopedPrism(
    tb,
    pal.base,
    [
      [-0.58, 2.28], [0.58, 2.28],
      [1.72, 0.82], [1.66, -1.96],
      [1.22, -2.62], [-1.22, -2.62],
      [-1.66, -1.96], [-1.72, 0.82],
    ],
    0.0,
    [
      [-0.48, 1.72], [0.48, 1.72],
      [1.38, 0.72], [1.36, -1.88],
      [1.08, -2.42], [-1.08, -2.42],
      [-1.36, -1.88], [-1.38, 0.72],
    ],
    0.84,
    pal.base
  );
  // M1X beveled twin-plane composite brow cap + rear blow-off ammo panel seams
  tb.addBox(pal.dark, 1.62, 0.05, 0.92, 0, 0.86, -1.52);
  tb.addBox(pal.dark, 0.78, 0.06, 0.72, 0, 0.86, 1.02);
  // Recessed mantlet rotor cavity
  tb.addBox('tank_gun_steel', 0.98, 0.62, 0.56, 0, 0.42, 1.92);
  // Side turret beveled reactive/storage rail cheeks + twin M1X APS radar launcher pods!
  for (const s of [-1, 1] as const) {
    tb.addBox(pal.dark, 0.16, 0.46, 2.38, s * 1.58, 0.48, -0.58);
    // Distinctive white coalition tactical chevron ID strip
    tb.addBox(pal.accent, 0.03, 0.24, 0.38, s * 1.67, 0.50, 0.12);
    // Angled active-protection radar panel + twin interceptor tubes (signature M1X redesign!)
    tb.addBox(pal.era, 0.26, 0.36, 0.48, s * 1.66, 0.56, -1.86);
    tb.addBox('tank_optic_cyan', 0.04, 0.18, 0.24, s * 1.79, 0.56, -1.86);
    addSmokeDischargers(tb, s * 1.50, 0.58, 0.84, s, 6, pal.dark);
  }
  // Rear welded bustle stowage rack (framed bars + dark armored pack boxes)
  tb.addBox(pal.dark, 2.38, 0.06, 0.78, 0, 0.34, -2.92);
  for (const sx of [-1.14, -0.58, 0.0, 0.58, 1.14]) {
    tb.addBox('tank_steel_track', 0.045, 0.42, 0.045, sx, 0.54, -3.28);
  }
  tb.addBox('tank_steel_track', 2.38, 0.045, 0.045, 0, 0.74, -3.28);
  tb.addBox(pal.dark, 0.88, 0.34, 0.52, -0.56, 0.54, -2.92);
  tb.addBox(pal.era, 0.82, 0.32, 0.48, 0.54, 0.52, -2.92);
  // Doghouse primary gunner sight + CITV panoramic commander sight + CROWS RWS!
  tb.addBox(pal.base, 0.46, 0.30, 0.52, -0.78, 0.96, 0.92);
  tb.addBox('tank_optic_cyan', 0.32, 0.18, 0.03, -0.78, 0.98, 1.18);
  tb.addCylinder(pal.dark, 0.20, 0.24, 0.34, 12, 0.76, 1.00, 0.54);
  tb.addBox('tank_optic_cyan', 0.22, 0.12, 0.03, 0.76, 1.04, 0.76);
  addRoofRWS(tb, -0.62, 0.84, -0.18, pal);
  tb.addCylinder(pal.dark, 0.34, 0.38, 0.08, 12, 0.68, 0.88, -0.28); // loader hatch
  addWhipAntenna(tb, -1.08, 0.84, -2.02, 1.75);
  addWhipAntenna(tb, 1.08, 0.84, -2.02, 1.55);
  turretPivot.add(tb.build('M1X_TurretHull', mats));

  // --- Main Gun: 120 mm Smoothbore with signature M1X hexagonal thermal shroud & bore evacuator ---
  const gunPitchPivot = new THREE.Group();
  gunPitchPivot.name = 'M1X_GunPitch';
  gunPitchPivot.position.set(0, 0.42, 2.02);
  turretPivot.add(gunPitchPivot);

  const barrelRecoil = new THREE.Group();
  barrelRecoil.name = 'M1X_BarrelRecoil';
  gunPitchPivot.add(barrelRecoil);

  const gb = new MeshBatcher();
  gb.addBox(pal.dark, 0.68, 0.48, 0.52, 0, 0, 0.12);
  // Signature next-gen hexagonal stealth thermal shroud over inner barrel section
  gb.pushTransform([0, 0, 1.48], [Math.PI * 0.5, 0, 0]);
  gb.addCylinder(pal.base, 0.115, 0.145, 2.55, 6, 0, 0, 0);
  // Offset bore evacuator fume extractor
  gb.addCylinder(pal.dark, 0.155, 0.155, 0.68, 14, 0, 1.28, 0);
  // Forward smoothbore barrel tube
  gb.addCylinder(pal.base, 0.078, 0.095, 2.42, 14, 0, 2.75, 0);
  // Machined muzzle reference collar & deep dark bore
  gb.addCylinder('tank_gun_steel', 0.092, 0.088, 0.16, 12, 0, 3.96, 0);
  gb.addCylinder('tank_gun_bore', 0.062, 0.062, 0.06, 12, 0, 4.03, 0);
  gb.popMatrix();
  gb.addBox('tank_steel_worn', 0.04, 0.11, 0.06, 0, 0.12, 5.42); // MRS sensor
  barrelRecoil.add(gb.build('M1X_GunBarrel', mats));

  const muzzleFlash = buildMuzzleFlash(mats, 5.56, 1.1);
  barrelRecoil.add(muzzleFlash);

  return finalizeTank(
    'm1x-vanguard',
    'M1X',
    spec,
    hb.build('M1X_Hull', mats),
    skirtsGroup,
    turretPivot,
    gunPitchPivot,
    barrelRecoil,
    muzzleFlash,
    mats,
    { lengthM: 9.76, widthM: 3.72, recoilDist: 0.44, baseGunPitch: -0.035 },
    mode,
    skirtsOn,
    sweep
  );
}

// ===========================================================================
// 2. T-94 VOLKOV — Modified T-90M-class Modern Russian MBT (6.86 m hull × 3.78 m)
// ===========================================================================
function buildT94Volkov(pal: TankPalette, mats: MaterialLibrary, mode: TankDriveMode, skirtsOn: boolean, sweep: boolean): BuiltTank {
  const spec: TrackSpec = {
    trackCenterX: 1.40,
    trackWidth: 0.58,
    linkPitch: 0.175,
    padThick: 0.066,
    linkStyle: 'modern-dual',
    hullSideX: 1.02,
    sprocket: { z: -2.62, y: 0.72, r: 0.34, teeth: 12, isRear: true },
    idler: { z: 2.66, y: 0.74, r: 0.29 },
    roadWheels: [1.96, 1.18, 0.40, -0.38, -1.16, -1.94].map((z) => ({
      z,
      y: 0.401, // 0.401 - 0.335 - 0.066 = 0.000 exact!
      r: 0.335,
      style: 'spoke6',
    })),
    returnRollers: [
      { z: 1.48, y: 0.94, r: 0.085 },
      { z: 0.02, y: 0.94, r: 0.085 },
      { z: -1.42, y: 0.94, r: 0.085 },
    ],
    suspensionType: 'torsion-bar',
    armDir: -1,
    armLen: 0.32,
    maxSag: 0.032,
    maxDeflectUp: 0.24,
    maxDeflectDown: 0.09,
    paintMat: pal.base,
    darkPaintMat: pal.dark,
  };

  // --- Hull (ultra-compact low Russian MBT tub packed with Relikt ERA tiles!) ---
  const hb = new MeshBatcher();
  addSideProfile(
    hb,
    pal.base,
    [
      [-3.18, 0.56],
      [-3.38, 0.98],
      [-3.30, 1.32],
      [1.76, 1.30],
      [3.32, 0.88],
      [3.12, 0.62],
      [2.44, 0.46],
      [-2.52, 0.46],
    ],
    -1.04,
    1.04
  );
  // Side sponsons ONLY over the tracks (x ∈ [±1.02, ±1.74]) so the sloped Relikt ERA glacis bricks shine unobstructed!
  for (const s of [-1, 1] as const) {
    const x0 = s === 1 ? 1.02 : -1.74;
    const x1 = s === 1 ? 1.74 : -1.02;
    addSideProfile(
      hb,
      pal.base,
      [
        [-3.32, 1.14],
        [-3.26, 1.31],
        [1.78, 1.30],
        [2.98, 1.20],
        [2.90, 1.12],
        [1.72, 1.13],
      ],
      x0,
      x1
    );
    hb.pushTransform([s * 1.40, 1.12, 3.08], [0.44, 0, 0]);
    hb.addBox('tank_rubber_pad', 0.64, 0.055, 0.34, 0, 0, 0);
    hb.popMatrix();
  }
  // Sloped upper glacis armored with angled staggered Relikt ERA brick tiles!
  hb.pushTransform([0, 1.12, 2.52], [0.26, 0, 0]);
  for (let row = 0; row < 2; row++) {
    for (let col = -3; col <= 3; col++) {
      hb.addBox(pal.era, 0.25, 0.095, 0.42, col * 0.28, 0.04, (row - 0.5) * 0.48);
    }
  }
  hb.popMatrix();
  // Heavy folding lower-glacis entrenching dozer blade
  hb.addBox('tank_steel_track', 2.08, 0.22, 0.09, 0, 0.66, 3.24);
  // Center driver's hatch & twin armored periscopes
  hb.addCylinder(pal.dark, 0.30, 0.34, 0.07, 10, 0, 1.32, 1.72);
  addPeriscope(hb, 0, 1.33, 2.02, 0, pal.dark);
  // Wide twin rear diesel deck radiator grilles + signature twin rear drum fuel tanks + wooden unditching log!
  addEngineGrille(hb, pal.dark, 0, 1.30, -2.28, 1.88, 1.36, 9);
  addExternalDrum(hb, pal.dark, -0.58, 1.08, -3.62, 0.24, 0.88, 'x');
  addExternalDrum(hb, pal.dark, 0.58, 1.08, -3.62, 0.24, 0.88, 'x');
  addExternalDrum(hb, 'tank_wood_log', 0, 0.72, -3.56, 0.145, 2.24, 'x');
  // Side-mounted angled armored engine exhaust shroud (port side)
  hb.addBox('tank_exhaust_rust', 0.14, 0.18, 0.62, 1.74, 1.18, -1.72);
  addHeadlights(hb, 1.36, 1.12, 3.06, pal.dark);

  // --- Toggleable Heavy ERA Skirt Blocks + Rear Slat Cage ---
  const sb = new MeshBatcher();
  for (const s of [-1, 1] as const) {
    const sx = s * 1.76;
    // 4 heavy angled thick Relikt ERA side modules over the front & mid hull
    for (let i = 0; i < 4; i++) {
      const z = 2.38 - i * 0.86;
      sb.addBox(pal.era, 0.16, 0.40, 0.78, sx, 0.94, z);
      sb.addBox(pal.base, 0.18, 0.10, 0.74, sx, 1.11, z);
      // Exposed bolt studs
      sb.addBox('tank_steel_worn', 0.19, 0.04, 0.06, sx, 0.79, z - 0.24);
      sb.addBox('tank_steel_worn', 0.19, 0.04, 0.06, sx, 0.79, z + 0.24);
    }
    // Signature rear anti-RPG bar slat-cage armor leaving sprocket & rear road wheel visibly rotating!
    for (let r = 0; r < 5; r++) {
      sb.addBox('tank_steel_track', 0.06, 0.03, 1.88, sx, 0.72 + r * 0.11, -1.96);
    }
  }
  const skirtsGroup = sb.build('T94_SideSkirts', mats);

  // --- Turret (iconic low Russian arrowhead wrapped in angled Relikt ERA wedges + IR dazzlers!) ---
  const turretPivot = new THREE.Group();
  turretPivot.name = 'T94_TurretPivot';
  turretPivot.position.set(0, 1.30, 0.08);
  const tb = new MeshBatcher();
  addSlopedPrism(
    tb,
    pal.base,
    [
      [-0.48, 1.62], [0.48, 1.62],
      [1.48, 0.48], [1.46, -1.16],
      [1.06, -1.86], [-1.06, -1.86],
      [-1.46, -1.16], [-1.48, 0.48],
    ],
    0.0,
    [
      [-0.38, 1.18], [0.38, 1.18],
      [1.12, 0.36], [1.14, -1.08],
      [0.86, -1.62], [-0.86, -1.62],
      [-1.14, -1.08], [-1.12, 0.36],
    ],
    0.72,
    pal.base
  );
  // Signature twin-layer bold chevron Relikt ERA wedge blocks fanning off both front turret cheeks!
  for (const s of [-1, 1] as const) {
    for (let k = 0; k < 3; k++) {
      const f = k / 2;
      const wx = s * (0.72 + f * 0.62);
      const wz = 1.44 - f * 0.66;
      const yaw = s * (0.58 + f * 0.34);
      tb.pushTransform([wx, 0.36, wz], [-0.22, yaw, -s * 0.14]);
      tb.addBox(pal.era, 0.48, 0.56, 0.24, 0, 0, 0);
      tb.addBox(pal.base, 0.44, 0.08, 0.26, 0, 0.24, 0);
      tb.popMatrix();
    }
    // Signature glowing crimson-tinted T-90/T-94 soft-kill IR dazzler "eyes" beside the gun mantlet!
    tb.addBox(pal.dark, 0.28, 0.28, 0.32, s * 0.62, 0.42, 1.56);
    tb.addBox('tank_optic_ir', 0.20, 0.18, 0.04, s * 0.62, 0.42, 1.72);
    // Side turret angled ERA packs + hanging anti-RPG bar cage net
    tb.addBox(pal.era, 0.22, 0.46, 1.38, s * 1.42, 0.36, -0.44);
    for (let r = 0; r < 3; r++) {
      tb.addBox('tank_steel_track', 0.04, 0.025, 1.55, s * 1.52, -0.02 - r * 0.07, -0.48);
    }
    addSmokeDischargers(tb, s * 1.48, 0.52, 0.18, s, 6, pal.dark);
  }
  // Roof ERA tile array (T-90M/T-94 anti-top-attack armor)
  for (const sx of [-0.52, 0, 0.52]) {
    for (const sz of [-0.62, -0.06, 0.48]) {
      tb.addBox(pal.era, 0.44, 0.065, 0.46, sx, 0.75, sz);
    }
  }
  // Expanded rear autoloader ammo bustle with bar-slat cage armor wrap!
  tb.addBox(pal.dark, 1.96, 0.52, 0.92, 0, 0.42, -2.26);
  for (let r = 0; r < 4; r++) {
    tb.addBox('tank_steel_track', 2.28, 0.03, 0.04, 0, 0.22 + r * 0.13, -2.86);
  }
  // Commander's tall panoramic mast sight + sleek RWS + Sosna-U gunner sight
  tb.addCylinder(pal.dark, 0.18, 0.22, 0.42, 10, -0.58, 0.96, -0.32);
  tb.addBox('tank_optic_cyan', 0.18, 0.11, 0.03, -0.58, 1.06, -0.11);
  tb.addBox(pal.dark, 0.34, 0.28, 0.40, 0.54, 0.88, 0.68);
  tb.addBox('tank_optic_cyan', 0.22, 0.14, 0.03, 0.54, 0.90, 0.88);
  addRoofRWS(tb, 0.42, 0.74, -0.46, pal);
  addWhipAntenna(tb, -0.84, 0.72, -1.68, 1.70);
  turretPivot.add(tb.build('T94_TurretHull', mats));

  // --- Main Gun: 125 mm Smoothbore with segmented thermal sleeve, bore evacuator & Volkov faceted muzzle collar ---
  const gunPitchPivot = new THREE.Group();
  gunPitchPivot.name = 'T94_GunPitch';
  gunPitchPivot.position.set(0, 0.38, 1.56);
  turretPivot.add(gunPitchPivot);

  const barrelRecoil = new THREE.Group();
  barrelRecoil.name = 'T94_BarrelRecoil';
  gunPitchPivot.add(barrelRecoil);

  const gb = new MeshBatcher();
  gb.addBox(pal.dark, 0.62, 0.44, 0.48, 0, 0, 0.10);
  gb.pushTransform([0, 0, 0.24], [Math.PI * 0.5, 0, 0]);
  gb.addCylinder(pal.base, 0.105, 0.132, 2.35, 14, 0, 1.18, 0);
  // Crisp thermal-sleeve clamp bands
  for (const bz of [0.85, 1.55, 2.25, 3.65, 4.45]) {
    gb.addCylinder('tank_steel_track', 0.115, 0.115, 0.07, 14, 0, bz, 0);
  }
  gb.addCylinder(pal.dark, 0.165, 0.165, 0.72, 16, 0, 2.75, 0);
  gb.addCylinder(pal.base, 0.082, 0.100, 2.38, 14, 0, 4.25, 0);
  gb.addCylinder('tank_gun_steel', 0.108, 0.095, 0.22, 8, 0, 5.48, 0);
  gb.addCylinder('tank_gun_bore', 0.066, 0.066, 0.06, 12, 0, 5.58, 0);
  gb.popMatrix();
  barrelRecoil.add(gb.build('T94_GunBarrel', mats));

  const muzzleFlash = buildMuzzleFlash(mats, 5.92, 1.15);
  barrelRecoil.add(muzzleFlash);

  return finalizeTank(
    't94-volkov',
    'T94',
    spec,
    hb.build('T94_Hull', mats),
    skirtsGroup,
    turretPivot,
    gunPitchPivot,
    barrelRecoil,
    muzzleFlash,
    mats,
    { lengthM: 9.63, widthM: 3.74, recoilDist: 0.42, baseGunPitch: -0.03 },
    mode,
    skirtsOn,
    sweep
  );
}

// ===========================================================================
// 3. Pz.VI IRONCLAD — Modified Tiger I-class WW2 German Heavy (6.31 m × 3.56 m)
//    Features authentic 8-axle 3-layer interleaved Schachtellaufwerk & 720 mm tracks!
// ===========================================================================
function buildTigerIronclad(pal: TankPalette, mats: MaterialLibrary, mode: TankDriveMode, skirtsOn: boolean, sweep: boolean): BuiltTank {
  // Exact 8 overlapping axles/side (r = 0.40 m, pitch = 0.49 m → 0.31 m overlap!)
  const axleZs = [1.80, 1.31, 0.82, 0.33, -0.16, -0.65, -1.14, -1.63];
  const spec: TrackSpec = {
    trackCenterX: 1.41,
    trackWidth: 0.72,
    linkPitch: 0.195,
    padThick: 0.072,
    linkStyle: 'tiger-wide',
    hullSideX: 0.96,
    sprocket: { z: 2.52, y: 0.78, r: 0.40, teeth: 18, isRear: false }, // iconic massive FRONT sprocket!
    idler: { z: -2.42, y: 0.72, r: 0.33 },
    roadWheels: axleZs.map((z, i) => ({
      z,
      y: 0.472, // 0.472 - 0.400 - 0.072 = 0.000 exact!
      r: 0.40,
      style: 'tiger',
      lateralMode: i % 2 === 0 ? 'interleaved-outer' : 'interleaved-mid',
    })),
    returnRollers: [],
    restTopOnRoadWheels: true, // Real Tiger I top track rides directly on the huge road-wheel rims!
    suspensionType: 'torsion-bar',
    armDir: 1,
    armLen: 0.32,
    maxSag: 0.044,
    maxDeflectUp: 0.22,
    maxDeflectDown: 0.08,
    paintMat: pal.base,
    darkPaintMat: pal.dark,
  };

  // --- Hull (bold slab-sided Tiger silhouette with subtle 18° sloped Ironclad redesign glacis!) ---
  const hb = new MeshBatcher();
  // Lower armored tub between tracks
  addSideProfile(
    hb,
    pal.base,
    [
      [-2.88, 0.56],
      [-3.12, 1.06],
      [2.98, 1.06],
      [3.12, 0.86],
      [2.72, 0.50],
      [-2.42, 0.50],
    ],
    -0.98,
    0.98
  );
  // Massive overhanging square superstructure casemate (clears massive front sprocket top & bouncing tracks!)
  addSideProfile(
    hb,
    pal.base,
    [
      [-3.14, 1.20],
      [-3.02, 1.84],
      [2.26, 1.84],
      [2.54, 1.36],
      [3.04, 1.24],
    ],
    -1.78,
    1.78
  );
  // Armored horizontal glacis step deck connecting upper superstructure to front nose
  hb.addBox(pal.dark, 3.52, 0.08, 0.72, 0, 1.28, 2.74);
  // Iconic row of bolted spare wide track links across the lower front nose plate (Tiger 131 detail!)
  for (let i = -3; i <= 3; i++) {
    hb.pushTransform([i * 0.25, 0.96, 3.08], [0.58, 0, 0]);
    hb.addBox('tank_steel_track', 0.21, 0.075, 0.34, 0, 0, 0);
    hb.addBox('tank_steel_worn', 0.23, 0.035, 0.06, 0, 0.04, 0);
    hb.popMatrix();
  }
  // Driver's armored vertical visor slit (port) + ball-mounted MG-34 (starboard)
  hb.addBox(pal.dark, 0.44, 0.22, 0.14, 0.62, 1.54, 2.40);
  hb.addBox('tank_gun_bore', 0.30, 0.048, 0.04, 0.62, 1.54, 2.47);
  hb.addBox(pal.dark, 0.34, 0.30, 0.16, -0.64, 1.52, 2.40);
  hb.pushTransform([-0.64, 1.52, 2.66], [Math.PI * 0.5, 0, 0]);
  hb.addCylinder('tank_gun_steel', 0.022, 0.028, 0.42, 8, 0, 0, 0);
  hb.popMatrix();
  // Iconic armored tow clevises & forward hinged armored track fenders (plus twin Bosch headlights!)
  for (const s of [-1, 1] as const) {
    hb.addBox('tank_steel_track', 0.12, 0.22, 0.28, s * 0.88, 0.94, 3.16);
    hb.addBox(pal.dark, 0.78, 0.08, 0.52, s * 1.41, 1.28, 3.08);
    // Iconic dual vertical rear armored exhaust mufflers with perforated heat shields!
    hb.addCylinder(pal.dark, 0.19, 0.19, 0.92, 12, s * 0.52, 1.42, -3.26);
    hb.addCylinder('tank_exhaust_rust', 0.085, 0.085, 1.06, 10, s * 0.52, 1.50, -3.26);
    hb.addBox(pal.dark, 0.22, 0.18, 0.28, s * 0.52, 1.96, -3.22); // curved muffler cap
    // Twin rear stowage jack & mudflap
    hb.addBox(pal.dark, 0.78, 0.07, 0.36, s * 1.41, 1.22, -3.14);
  }
  addHeadlights(hb, 0.98, 1.38, 2.94, pal.dark);
  // 4-panel square Maybach rear engine deck radiator grilles
  for (const sx of [-0.92, 0.92]) {
    addEngineGrille(hb, pal.dark, sx, 1.84, -1.96, 1.08, 1.42, 8);
  }
  hb.addCylinder(pal.dark, 0.30, 0.30, 0.06, 12, 0, 1.87, -2.02); // central armored engine intake hatch

  // --- Toggleable short hinged Tiger side fender skirts (OFF reveals every mm of the 8-axle Schachtellaufwerk!) ---
  const sb = new MeshBatcher();
  for (const s of [-1, 1] as const) {
    const sx = s * 1.80;
    for (let i = 0; i < 4; i++) {
      const z = 2.02 - i * 1.34;
      sb.pushTransform([sx, 1.15, z], [0, 0, s * 0.24]);
      sb.addBox(pal.dark, 0.055, 0.26, 1.26, 0, 0, 0);
      sb.popMatrix();
    }
  }
  const skirtsGroup = sb.build('Tiger_SideFenders', mats);

  // --- Turret (iconic bold curved horseshoe Tiger I shape + Rommelkiste rear stowage bin!) ---
  const turretPivot = new THREE.Group();
  turretPivot.name = 'Tiger_TurretPivot';
  turretPivot.position.set(0, 1.84, 0.14);
  const tb = new MeshBatcher();
  // Smooth 14-point horseshoe polygon (flat vertical front face, curved sweeping cylindrical wrap behind!)
  const horseBot: Array<[number, number]> = [
    [-1.12, 1.28], [1.12, 1.28],
    [1.36, 0.86], [1.42, 0.24], [1.34, -0.44], [1.10, -1.04],
    [0.64, -1.46], [0.0, -1.58], [-0.64, -1.46],
    [-1.10, -1.04], [-1.34, -0.44], [-1.42, 0.24], [-1.36, 0.86],
  ];
  const horseTop: Array<[number, number]> = horseBot.map(([x, z]) => [x * 0.94, z * 0.95]);
  addSlopedPrism(tb, pal.base, horseBot, 0.0, horseTop, 0.96, pal.dark);
  // Signature curved rear turret stowage bin ("Rommelkiste") with bolted clasps
  addSlopedPrism(
    tb,
    pal.dark,
    [[-1.08, -1.42], [1.08, -1.42], [0.92, -2.02], [-0.92, -2.02]],
    0.24,
    [[-1.08, -1.42], [1.08, -1.42], [0.94, -2.04], [-0.94, -2.04]],
    0.84,
    pal.base
  );
  // Iconic side-mounted spare track links hung vertically on both turret flanks + 3-tube smoke dischargers!
  for (const s of [-1, 1] as const) {
    for (let k = 0; k < 2; k++) {
      tb.addBox('tank_steel_track', 0.08, 0.56, 0.22, s * 1.40, 0.48, 0.36 - k * 0.32);
    }
    addSmokeDischargers(tb, s * 1.24, 0.82, 0.98, s, 3, pal.dark);
    // Neutral crisp tactical stripe numeral bar
    tb.addBox(pal.accent, 0.03, 0.22, 0.52, s * 1.38, 0.52, -0.42);
  }
  // Tall cylindrical commander's cupola with 7 recessed armored vision slits
  tb.addCylinder(pal.base, 0.42, 0.44, 0.36, 14, 0.52, 1.14, -0.32);
  tb.addCylinder(pal.dark, 0.44, 0.44, 0.06, 14, 0.52, 1.34, -0.32);
  for (let k = 0; k < 7; k++) {
    const a = (k / 7) * Math.PI * 2;
    tb.pushTransform([0.52 + Math.sin(a) * 0.42, 1.18, -0.32 + Math.cos(a) * 0.42], [0, a, 0]);
    tb.addBox('tank_gun_bore', 0.14, 0.055, 0.04, 0, 0, 0);
    tb.popMatrix();
  }
  // Loader hatch + central turret ventilator dome + pistol port
  tb.addCylinder(pal.dark, 0.28, 0.30, 0.07, 10, -0.48, 0.99, -0.18);
  tb.addCylinder(pal.dark, 0.18, 0.20, 0.09, 10, 0, 1.00, 0.42);
  addWhipAntenna(tb, -0.92, 0.96, -1.04, 1.65);
  turretPivot.add(tb.build('Tiger_TurretHull', mats));

  // --- Main Gun: Iconic full-width heavy cast Saukopf/slab mantlet + long 88 mm + twin-chamber muzzle brake! ---
  const gunPitchPivot = new THREE.Group();
  gunPitchPivot.name = 'Tiger_GunPitch';
  gunPitchPivot.position.set(0, 0.48, 1.28);
  turretPivot.add(gunPitchPivot);

  const barrelRecoil = new THREE.Group();
  barrelRecoil.name = 'Tiger_BarrelRecoil';
  gunPitchPivot.add(barrelRecoil);

  const gb = new MeshBatcher();
  // Massive full-width Tiger armor gun mantlet wrapping across turret face
  gb.addBox(pal.dark, 2.08, 0.72, 0.34, 0, 0, 0.12);
  gb.addBox(pal.base, 1.98, 0.46, 0.38, 0, 0.02, 0.16);
  // Heavy stepped cylindrical recoil sleeve & long tapered 88 mm L/56 barrel
  gb.pushTransform([0, 0, 0.26], [Math.PI * 0.5, 0, 0]);
  gb.addCylinder(pal.base, 0.145, 0.185, 0.88, 16, 0, 0.44, 0);
  gb.addCylinder(pal.dark, 0.098, 0.128, 1.85, 16, 0, 1.72, 0);
  gb.addCylinder(pal.base, 0.078, 0.098, 2.15, 16, 0, 3.65, 0);
  // Signature Ironclad twin-chamber slotted heavy muzzle brake (distinctive beveled octagonal collar!)
  gb.addCylinder('tank_gun_steel', 0.145, 0.135, 0.52, 8, 0, 4.94, 0);
  gb.addCylinder('tank_gun_bore', 0.062, 0.062, 0.06, 12, 0, 5.20, 0);
  gb.popMatrix();
  for (const bz of [5.08, 5.28]) {
    gb.addBox('tank_gun_bore', 0.31, 0.11, 0.09, 0, 0, bz);
  }
  barrelRecoil.add(gb.build('Tiger_GunBarrel', mats));

  const muzzleFlash = buildMuzzleFlash(mats, 5.56, 1.2);
  barrelRecoil.add(muzzleFlash);

  return finalizeTank(
    'tiger-ironclad',
    'Tiger',
    spec,
    hb.build('Tiger_Hull', mats),
    skirtsGroup,
    turretPivot,
    gunPitchPivot,
    barrelRecoil,
    muzzleFlash,
    mats,
    { lengthM: 8.45, widthM: 3.66, recoilDist: 0.46, baseGunPitch: -0.025 },
    mode,
    skirtsOn,
    sweep
  );
}

// ===========================================================================
// 4. M4X BASTION — Modified Sherman M4A3E8 WW2 US Medium (D-Day Hedgerow Ready!)
//    Features 3 twin-wheel VVSS spring bogies & iconic Culin bocage tusk cutters!
// ===========================================================================
function buildShermanBastion(pal: TankPalette, mats: MaterialLibrary, mode: TankDriveMode, skirtsOn: boolean, sweep: boolean): BuiltTank {
  const spec: TrackSpec = {
    trackCenterX: 1.08,
    trackWidth: 0.54,
    linkPitch: 0.172,
    padThick: 0.062,
    linkStyle: 'ww2-chevron',
    hullSideX: 0.72,
    sprocket: { z: 2.32, y: 0.68, r: 0.34, teeth: 13, isRear: false }, // iconic front transmission sprocket!
    idler: { z: -2.26, y: 0.64, r: 0.28 },
    // 3 pairs of twin VVSS bogie road wheels!
    roadWheels: [1.52, 0.96, 0.28, -0.28, -0.96, -1.52].map((z) => ({
      z,
      y: 0.316, // 0.316 - 0.254 - 0.062 = 0.000 exact!
      r: 0.254,
      style: 'sherman',
    })),
    // 3 top-mounted VVSS bogie return rollers!
    returnRollers: [
      { z: 1.18, y: 0.88, r: 0.088 },
      { z: -0.06, y: 0.88, r: 0.088 },
      { z: -1.30, y: 0.88, r: 0.088 },
    ],
    suspensionType: 'vvss-bogie',
    armDir: 1,
    armLen: 0.24,
    maxSag: 0.030,
    maxDeflectUp: 0.20,
    maxDeflectDown: 0.08,
    paintMat: pal.base,
    darkPaintMat: pal.dark,
  };

  // --- Hull (tall unmistakable Sherman silhouette + bolted Bastion appliqué plates + D-Day Culin cutters!) ---
  const hb = new MeshBatcher();
  // Lower narrow armored tub sitting strictly between the left/right VVSS bogies & tracks!
  addSideProfile(
    hb,
    pal.base,
    [
      [-2.74, 0.56],
      [-2.92, 1.12],
      [2.58, 1.12],
      [2.68, 0.78],
      [2.32, 0.46],
      [-2.24, 0.46],
    ],
    -0.74,
    0.74
  );
  // Wide overhanging upper Sherman superstructure (clears front sprocket & VVSS bogies!)
  addSideProfile(
    hb,
    pal.base,
    [
      [-2.90, 1.12],
      [-2.84, 1.68],
      [1.46, 1.68],
      [2.48, 1.16],
      [2.48, 1.12],
    ],
    -1.36,
    1.36
  );
  // Rounded heavy cast three-piece front differential transmission housing bulge between the sprockets
  hb.pushTransform([0, 0.78, 2.52], [0, 0, Math.PI * 0.5]);
  hb.addCylinder(pal.dark, 0.34, 0.34, 1.56, 14, 0, 0, 0);
  hb.popMatrix();
  // Iconic D-Day Normandy "Culin" hedgerow steel rhino-tusk cutters welded onto the front nose!
  hb.addBox('tank_steel_track', 2.28, 0.14, 0.12, 0, 0.76, 2.86);
  for (let i = -2; i <= 2; i++) {
    hb.pushTransform([i * 0.46, 0.76, 3.16], [-0.14, 0, 0]);
    hb.addBox('tank_steel_worn', 0.055, 0.14, 0.62, 0, 0, 0);
    hb.popMatrix();
  }
  // Bolted extra appliqué armor plates welded onto the glacis & hull sides + D-Day white recognition band!
  hb.pushTransform([0, 1.44, 1.98], [0.48, 0, 0]);
  for (const s of [-1, 1]) {
    hb.addBox(pal.dark, 0.68, 0.06, 0.78, s * 0.62, 0.04, 0);
  }
  hb.popMatrix();
  for (const s of [-1, 1] as const) {
    hb.addBox(pal.dark, 0.06, 0.44, 0.92, s * 1.36, 1.36, 0.28);
    hb.addBox(pal.dark, 0.06, 0.44, 0.62, s * 1.36, 1.36, -0.78);
    hb.addBox(pal.accent, 0.025, 0.26, 0.26, s * 1.39, 1.38, 0.28); // D-Day crisp white marking patch
    // Forward rounded flared track mudguard fender
    hb.addBox(pal.dark, 0.60, 0.06, 0.46, s * 1.08, 1.14, 2.66);
  }
  // Twin raised driver & co-driver armored hatch hoods + bow hull .30 cal MG
  for (const s of [-1, 1]) {
    hb.addBox(pal.base, 0.56, 0.14, 0.62, s * 0.60, 1.72, 1.24);
    addPeriscope(hb, s * 0.60, 1.78, 1.48, 0, pal.dark);
  }
  hb.pushTransform([-0.58, 1.28, 2.38], [Math.PI * 0.5, 0, 0]);
  hb.addCylinder('tank_gun_steel', 0.020, 0.026, 0.36, 8, 0, 0, 0);
  hb.popMatrix();
  addHeadlights(hb, 0.96, 1.18, 2.52, pal.dark);
  // Sloped rear engine deck twin inspection doors & folding rear stowage rack
  addEngineGrille(hb, pal.dark, 0, 1.68, -1.86, 1.68, 1.18, 8);
  hb.addBox(pal.dark, 1.98, 0.18, 0.46, 0, 1.18, -3.06);
  hb.addBox('tank_exhaust_rust', 0.16, 0.16, 0.24, -0.44, 0.88, -2.92);
  hb.addBox('tank_exhaust_rust', 0.16, 0.16, 0.24, 0.44, 0.88, -2.92);

  // --- Toggleable slender US M4 sand-shield side skirts (OFF displays the 3 VVSS spring bogies in full glory!) ---
  const sb = new MeshBatcher();
  for (const s of [-1, 1] as const) {
    sb.addBox(pal.dark, 0.045, 0.24, 4.48, s * 1.38, 0.96, 0.04);
  }
  const skirtsGroup = sb.build('Sherman_SandShields', mats);

  // --- Turret (rounded-cast T23-style 76 mm heavy turret with elongated counter-weight bustle!) ---
  const turretPivot = new THREE.Group();
  turretPivot.name = 'Sherman_TurretPivot';
  turretPivot.position.set(0, 1.66, 0.06);
  const tb = new MeshBatcher();
  const shBot: Array<[number, number]> = [
    [-0.78, 1.06], [0.78, 1.06],
    [1.08, 0.56], [1.06, -0.26], [0.84, -1.16], [0.58, -1.62],
    [-0.58, -1.62], [-0.84, -1.16], [-1.06, -0.26], [-1.08, 0.56],
  ];
  const shTop: Array<[number, number]> = shBot.map(([x, z]) => [x * 0.82, z * 0.86]);
  addSlopedPrism(tb, pal.base, shBot, 0.0, shTop, 0.84, pal.base);
  // All-around vision commander's cupola + oval loader hatch + pintle-mounted .50 cal M2 HMG!
  tb.addCylinder(pal.dark, 0.34, 0.36, 0.24, 12, -0.34, 0.96, -0.38);
  tb.addCylinder(pal.dark, 0.26, 0.28, 0.08, 10, 0.38, 0.88, -0.18);
  addWW2PintleMG(tb, 0.0, 0.84, -0.96);
  addWhipAntenna(tb, -0.68, 0.84, -1.18, 1.55);
  turretPivot.add(tb.build('Sherman_TurretHull', mats));

  // --- Main Gun: Wide heavy cast M62 shield mantlet + long 76 mm M1A2 + flared double-baffle muzzle brake ---
  const gunPitchPivot = new THREE.Group();
  gunPitchPivot.name = 'Sherman_GunPitch';
  gunPitchPivot.position.set(0, 0.42, 1.02);
  turretPivot.add(gunPitchPivot);

  const barrelRecoil = new THREE.Group();
  barrelRecoil.name = 'Sherman_BarrelRecoil';
  gunPitchPivot.add(barrelRecoil);

  const gb = new MeshBatcher();
  gb.pushTransform([0, 0, 0.14], [0, 0, Math.PI * 0.5]);
  gb.addCylinder(pal.dark, 0.30, 0.30, 1.38, 14, 0, 0, 0);
  gb.popMatrix();
  gb.pushTransform([0, 0, 0.24], [Math.PI * 0.5, 0, 0]);
  gb.addCylinder(pal.base, 0.088, 0.125, 1.85, 14, 0, 0.92, 0);
  gb.addCylinder(pal.base, 0.068, 0.088, 1.92, 14, 0, 2.75, 0);
  gb.addCylinder('tank_gun_steel', 0.118, 0.105, 0.34, 12, 0, 3.82, 0);
  gb.addCylinder('tank_gun_bore', 0.052, 0.052, 0.05, 10, 0, 3.98, 0);
  gb.popMatrix();
  gb.addBox('tank_gun_bore', 0.25, 0.085, 0.10, 0, 0, 4.08);
  barrelRecoil.add(gb.build('Sherman_GunBarrel', mats));

  const muzzleFlash = buildMuzzleFlash(mats, 4.32, 0.95);
  barrelRecoil.add(muzzleFlash);

  return finalizeTank(
    'sherman-bastion',
    'Sherman',
    spec,
    hb.build('Sherman_Hull', mats),
    skirtsGroup,
    turretPivot,
    gunPitchPivot,
    barrelRecoil,
    muzzleFlash,
    mats,
    { lengthM: 7.46, widthM: 2.86, recoilDist: 0.38, baseGunPitch: -0.04 },
    mode,
    skirtsOn,
    sweep
  );
}

// ===========================================================================
// 5. T-34M KRASNY — Modified T-34/85 WW2 Soviet Medium (6.10 m hull × 3.00 m)
//    Features 5 huge Christie spider wheels, NO return rollers, & deep catenary sag!
// ===========================================================================
function buildT34Krasny(pal: TankPalette, mats: MaterialLibrary, mode: TankDriveMode, skirtsOn: boolean, sweep: boolean): BuiltTank {
  const spec: TrackSpec = {
    trackCenterX: 1.22,
    trackWidth: 0.50,
    linkPitch: 0.178,
    padThick: 0.064,
    linkStyle: 'ww2-chevron',
    hullSideX: 0.88,
    sprocket: { z: -2.42, y: 0.72, r: 0.31, teeth: 10, isRear: true },
    idler: { z: 2.52, y: 0.74, r: 0.29 },
    // 5 huge iconic spaced Christie road wheels (famous front gap!)
    roadWheels: [1.72, 0.84, -0.04, -0.92, -1.78].map((z) => ({
      z,
      y: 0.479, // 0.479 - 0.415 - 0.064 = 0.000 exact!
      r: 0.415,
      style: 't34-spider',
    })),
    returnRollers: [],
    restTopOnRoadWheels: true, // Classic T-34 slack Christie top track riding straight on the 5 huge wheels!
    suspensionType: 'torsion-bar',
    armDir: 1,
    armLen: 0.38,
    maxSag: 0.095, // Deepest, most expressive catenary sag & travelling ripple of all 5 tanks!
    maxDeflectUp: 0.24,
    maxDeflectDown: 0.09,
    paintMat: pal.base,
    darkPaintMat: pal.dark,
  };

  // --- Hull (iconic razor-sharp 60° sloped all-around T-34 diamond wedge!) ---
  const hb = new MeshBatcher();
  // Lower hull tub
  addSideProfile(
    hb,
    pal.base,
    [
      [-2.58, 0.52],
      [-2.86, 1.14],
      [2.88, 1.14],
      [2.46, 0.48],
      [-2.24, 0.48],
    ],
    -0.88,
    0.88
  );
  // Sloped diamond upper armored hull superstructure (clears huge bouncing Christie wheels!)
  addSlopedPrism(
    hb,
    pal.base,
    [
      [-1.46, 2.86], [1.46, 2.86],
      [1.46, -2.52], [1.42, -2.92],
      [-1.42, -2.92], [-1.46, -2.52],
    ],
    1.14,
    [
      [-1.08, 1.62], [1.08, 1.62],
      [1.10, -2.26], [1.06, -2.38],
      [-1.06, -2.38], [-1.10, -2.26],
    ],
    1.68,
    pal.base
  );
  // Iconic rectangular armored driver's hatch on port glacis + ball DT MG on starboard!
  hb.pushTransform([0.46, 1.44, 2.18], [0.42, 0, 0]);
  hb.addBox(pal.dark, 0.52, 0.09, 0.58, 0, 0.04, 0);
  hb.popMatrix();
  hb.pushTransform([-0.54, 1.34, 2.48], [Math.PI * 0.5, 0, 0]);
  hb.addCylinder('tank_gun_steel', 0.022, 0.030, 0.36, 8, 0, 0, 0);
  hb.popMatrix();
  // Front rounded curled sheet-metal mudguards + single iconic Soviet headlight + tow hooks
  for (const s of [-1, 1] as const) {
    hb.addBox('tank_steel_track', 0.12, 0.18, 0.24, s * 0.82, 0.92, 2.94);
    hb.addBox(pal.dark, 0.56, 0.06, 0.42, s * 1.22, 1.06, 2.86);
    // 2 iconic external cylindrical side diesel fuel drums per flank!
    addExternalDrum(hb, pal.dark, s * 1.38, 1.34, -0.58, 0.175, 0.92, 'z');
    addExternalDrum(hb, pal.dark, s * 1.38, 1.34, -1.68, 0.175, 0.92, 'z');
    // Twin angled rear armored exhaust pipes
    hb.pushTransform([s * 0.52, 1.18, -2.92], [-0.55, 0, 0]);
    hb.addCylinder('tank_exhaust_rust', 0.075, 0.088, 0.34, 10, 0, 0, 0);
    hb.popMatrix();
  }
  hb.addBox(pal.dark, 0.18, 0.16, 0.16, 0.96, 1.26, 2.28);
  hb.addBox('tank_headlight_led', 0.12, 0.10, 0.025, 0.96, 1.26, 2.36);
  // Slanted rear engine deck armored louvers + strapped rear wooden unditching log!
  addEngineGrille(hb, pal.dark, 0, 1.68, -1.56, 1.62, 1.22, 8);
  addExternalDrum(hb, 'tank_wood_log', 0, 1.02, -3.02, 0.135, 2.18, 'x');

  // --- Toggleable slender flared Soviet sheet-metal fender lip ---
  const sb = new MeshBatcher();
  for (const s of [-1, 1] as const) {
    sb.addBox(pal.dark, 0.04, 0.14, 5.12, s * 1.48, 1.09, 0.06);
  }
  const skirtsGroup = sb.build('T34_SideFenders', mats);

  // --- Turret (iconic forward-set rounded cast dome T-34/85 turret with Krasny cheek armor bosses!) ---
  const turretPivot = new THREE.Group();
  turretPivot.name = 'T34_TurretPivot';
  turretPivot.position.set(0, 1.68, 0.34);
  const tb = new MeshBatcher();
  const t34Bot: Array<[number, number]> = [
    [-0.64, 1.18], [0.64, 1.18],
    [1.12, 0.56], [1.14, -0.22], [0.92, -1.04], [0.54, -1.54],
    [-0.54, -1.54], [-0.92, -1.04], [-1.14, -0.22], [-1.12, 0.56],
  ];
  const t34Mid: Array<[number, number]> = t34Bot.map(([x, z]) => [x * 0.88, z * 0.90]);
  const t34Top: Array<[number, number]> = t34Bot.map(([x, z]) => [x * 0.68, z * 0.72]);
  addSlopedPrism(tb, pal.base, t34Bot, 0.0, t34Mid, 0.54, pal.base);
  addSlopedPrism(tb, pal.base, t34Mid, 0.54, t34Top, 0.84, pal.base);
  // Welded infantry grab handrails along turret cheeks + subtle crimson tactical band!
  for (const s of [-1, 1] as const) {
    tb.addBox('tank_steel_track', 0.04, 0.04, 0.96, s * 1.08, 0.42, -0.18);
    tb.addBox(pal.accent, 0.025, 0.16, 0.64, s * 1.04, 0.24, -0.24);
  }
  // Commander's cylindrical cupola + twin armored dome ventilator mushrooms!
  tb.addCylinder(pal.dark, 0.34, 0.36, 0.22, 12, 0.24, 0.95, -0.28);
  tb.addCylinder(pal.dark, 0.16, 0.18, 0.09, 10, -0.34, 0.88, -0.58);
  tb.addCylinder(pal.dark, 0.16, 0.18, 0.09, 10, 0.24, 0.88, -0.78);
  addWhipAntenna(tb, -0.58, 0.84, -0.92, 1.50);
  turretPivot.add(tb.build('T34_TurretHull', mats));

  // --- Main Gun: Iconic thick tapered conical armored recoil mantlet + long 85 mm ZiS-S-53 + slotted sleeve ---
  const gunPitchPivot = new THREE.Group();
  gunPitchPivot.name = 'T34_GunPitch';
  gunPitchPivot.position.set(0, 0.38, 1.16);
  turretPivot.add(gunPitchPivot);

  const barrelRecoil = new THREE.Group();
  barrelRecoil.name = 'T34_BarrelRecoil';
  gunPitchPivot.add(barrelRecoil);

  const gb = new MeshBatcher();
  gb.pushTransform([0, 0, 0.08], [0, 0, Math.PI * 0.5]);
  gb.addCylinder(pal.dark, 0.28, 0.28, 1.02, 14, 0, 0, 0);
  gb.popMatrix();
  gb.pushTransform([0, 0, 0.18], [Math.PI * 0.5, 0, 0]);
  // Signature tapered cylindrical-conical recoil recuperator housing
  gb.addCylinder(pal.base, 0.135, 0.225, 0.92, 14, 0, 0.46, 0);
  gb.addCylinder(pal.base, 0.072, 0.112, 3.22, 14, 0, 2.48, 0);
  gb.addCylinder('tank_gun_steel', 0.098, 0.090, 0.26, 12, 0, 4.18, 0);
  gb.addCylinder('tank_gun_bore', 0.056, 0.056, 0.05, 10, 0, 4.30, 0);
  gb.popMatrix();
  barrelRecoil.add(gb.build('T34_GunBarrel', mats));

  const muzzleFlash = buildMuzzleFlash(mats, 4.62, 1.0);
  barrelRecoil.add(muzzleFlash);

  return finalizeTank(
    't34-krasny',
    'T34',
    spec,
    hb.build('T34_Hull', mats),
    skirtsGroup,
    turretPivot,
    gunPitchPivot,
    barrelRecoil,
    muzzleFlash,
    mats,
    { lengthM: 8.10, widthM: 3.04, recoilDist: 0.40, baseGunPitch: -0.03 },
    mode,
    skirtsOn,
    sweep
  );
}

/** Public factory returning a fully rigged, articulated, glTF-exportable tank. */
export function buildTank(
  cls: TankClass,
  variant: TankVariant,
  mats: MaterialLibrary,
  opts?: { driveMode?: TankDriveMode; skirtsVisible?: boolean; turretSweep?: boolean }
): BuiltTank {
  const pal = getTankPalette(cls, variant);
  const mode = opts?.driveMode ?? 'bumps';
  const skirtsOn = opts?.skirtsVisible ?? true;
  const sweep = opts?.turretSweep ?? true;
  switch (cls) {
    case 'm1x-vanguard':
      return buildM1XVanguard(pal, mats, mode, skirtsOn, sweep);
    case 't94-volkov':
      return buildT94Volkov(pal, mats, mode, skirtsOn, sweep);
    case 'tiger-ironclad':
      return buildTigerIronclad(pal, mats, mode, skirtsOn, sweep);
    case 'sherman-bastion':
      return buildShermanBastion(pal, mats, mode, skirtsOn, sweep);
    case 't34-krasny':
      return buildT34Krasny(pal, mats, mode, skirtsOn, sweep);
  }
}
