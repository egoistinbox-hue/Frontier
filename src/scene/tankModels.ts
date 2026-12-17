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
  carbon: MaterialKey;
  accent: MaterialKey;
  stripe: MaterialKey;
  optic: MaterialKey;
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
  { label: string; short: string; era: string; desc: string }
> = {
  'm1x-vanguard': {
    label: 'M1X Vanguard',
    short: 'M1X Vanguard',
    era: 'Next-Gen US Concept MBT',
    desc: 'AbramsX-inspired unmanned chined turret · 120 mm shrouded cannon · 30 mm RWS · raised autoloader bustle w/ tail fins · 7 bolted wheels',
  },
  't94-volkov': {
    label: 'T-94 Volkov',
    short: 'T-94 Volkov',
    era: 'Next-Gen Russian Concept MBT',
    desc: 'Armata-inspired origami unmanned turret · 10 horizontal Afganit APS tubes · 125 mm cannon · Relikt ERA glacis · slat-cage rear · 6 spoked wheels',
  },
  'tiger-ironclad': {
    label: 'Ironclad KF-EVO',
    short: 'Ironclad KF-EVO',
    era: 'Next-Gen Heavy Hybrid MBT',
    desc: 'KF51 Panther EVO stealth turret + 130 mm hex-shrouded cannon & drone bay mounted on 8-axle interleaved Schachtellaufwerk & 720 mm treads',
  },
  'arc-valkyrie': {
    label: 'ARC-3 Valkyrie',
    short: 'ARC-3 Valkyrie',
    era: 'Next-Gen European Concept MBT',
    desc: 'A-RC 3.0 / EMBT-140 ultra-low unmanned diamond turret · oscillating 140 mm pepperpot cannon · Trophy AESA pods · 30 mm anti-drone RWS · 7 wheels',
  },
  'k3-spectre': {
    label: 'K3X Spectre',
    short: 'K3X Spectre',
    era: 'Next-Gen Stealth Concept MBT',
    desc: 'Hyundai K3 / PL-01 full stealth origami hull & turret · interlocking hex ERA tiles · full-length faceted barrel shroud · twin stealth RWS · 6 wheels',
  },
};

function getTankPalette(cls: TankClass, variant: TankVariant): TankPalette {
  if (variant === 'desert') {
    return {
      base: 'tank_sand_base',
      dark: 'tank_sand_dark',
      carbon: 'tank_obsidian',
      accent: 'tank_dunkel_dark',
      stripe: 'tank_mark_white',
      optic: 'tank_optic_cyan',
    };
  }
  if (variant === 'olive') {
    return {
      base: 'tank_nato_olive',
      dark: 'tank_nato_dark',
      carbon: 'tank_obsidian',
      accent: 'tank_era_dark',
      stripe: 'tank_mark_white',
      optic: 'tank_optic_cyan',
    };
  }
  if (variant === 'arctic') {
    return {
      base: 'tank_arctic_white',
      dark: 'tank_arctic_grey',
      carbon: 'tank_obsidian',
      accent: 'tank_ghost_dark',
      stripe: 'tank_led_amber',
      optic: 'tank_optic_cyan',
    };
  }
  if (variant === 'urban') {
    // Full matte Stealth Dark / PL-01 charcoal prototype finish!
    return {
      base: 'tank_urban_dark',
      dark: 'tank_obsidian',
      carbon: 'tank_gun_bore',
      accent: 'tank_ghost_dark',
      stripe: 'tank_led_white',
      optic: 'tank_optic_cyan',
    };
  }
  // 'standard' = signature Expo Concept display livery per prototype!
  switch (cls) {
    case 'm1x-vanguard': // AbramsX AUSA ghost-grey & obsidian two-tone
      return {
        base: 'tank_ghost_grey',
        dark: 'tank_ghost_dark',
        carbon: 'tank_obsidian',
        accent: 'tank_obsidian',
        stripe: 'tank_mark_white',
        optic: 'tank_optic_cyan',
      };
    case 't94-volkov': // T-14 Armata tactical Russian olive & carbon
      return {
        base: 'tank_russian_green',
        dark: 'tank_russian_dark',
        carbon: 'tank_obsidian',
        accent: 'tank_era_dark',
        stripe: 'tank_led_amber',
        optic: 'tank_optic_ir',
      };
    case 'tiger-ironclad': // Rheinmetall KF51 Panther EVO Eurosatory graphite-taupe, charcoal & electric acid-lime!
      return {
        base: 'tank_graphite_taupe',
        dark: 'tank_graphite_dark',
        carbon: 'tank_obsidian',
        accent: 'tank_expo_lime',
        stripe: 'tank_expo_lime',
        optic: 'tank_optic_cyan',
      };
    case 'arc-valkyrie': // KNDS Leopard 2 A-RC 3.0 Eurosatory matte NATO olive & obsidian + crisp white chevrons
      return {
        base: 'tank_nato_olive',
        dark: 'tank_nato_dark',
        carbon: 'tank_obsidian',
        accent: 'tank_graphite_dark',
        stripe: 'tank_mark_white',
        optic: 'tank_optic_cyan',
      };
    case 'k3-spectre': // Hyundai Rotem K3 ADEX stealth titanium-silver, obsidian & electric mint status bar!
      return {
        base: 'tank_titanium',
        dark: 'tank_titanium_dark',
        carbon: 'tank_obsidian',
        accent: 'tank_ghost_dark',
        stripe: 'tank_led_mint',
        optic: 'tank_optic_cyan',
      };
  }
}

// ---------------------------------------------------------------------------
// Next-Gen Stealth Origami & Prototype Armor Sculpting Helpers (Pure Flat PBR)
// ---------------------------------------------------------------------------

interface ShellTier {
  y: number;
  xz: ReadonlyArray<readonly [number, number]>;
  mat?: MaterialKey;
  /** Optional per-quad edge material override between tier k and tier k+1 (zero z-fighting facets!). */
  edgeMats?: ReadonlyArray<MaterialKey | undefined>;
}

/**
 * Watertight multi-tier faceted chined shell (e.g. flared lower skirt -> sharp chine -> tumbled
 * upper wedge -> chamfered crown cap). Automatically normalizes polygon winding to CCW from +Y.
 */
function addChinedShell(
  b: MeshBatcher,
  defaultMat: MaterialKey,
  tiers: ReadonlyArray<ShellTier>,
  topMat?: MaterialKey,
  botMat?: MaterialKey
): void {
  if (tiers.length < 2) return;
  const n = tiers[0].xz.length;
  // Determine winding from tier with largest absolute signed area
  let bestArea2 = 0;
  for (const t of tiers) {
    let a2 = 0;
    for (let i = 0; i < n; i++) {
      const [x0, z0] = t.xz[i];
      const [x1, z1] = t.xz[(i + 1) % n];
      a2 += x0 * z1 - x1 * z0;
    }
    if (Math.abs(a2) > Math.abs(bestArea2)) bestArea2 = a2;
  }
  const flip = bestArea2 > 0;
  const rings = tiers.map((t) => {
    const pts = flip ? [...t.xz].reverse() : t.xz;
    return pts.map(([x, z]) => v3(x, t.y, z));
  });

  for (let k = 0; k < tiers.length - 1; k++) {
    const r0 = rings[k];
    const r1 = rings[k + 1];
    const bandMat = tiers[k].mat ?? defaultMat;
    const eMats = tiers[k].edgeMats;
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n;
      const origIdx = flip ? (n - 2 - i + n) % n : i;
      const m = (eMats && eMats[origIdx]) ?? bandMat;
      b.addFlatQuad(m, r0[i], r0[j], r1[j], r1[i]);
    }
  }

  // Cap top & bottom via centroid fan
  const cap = (ring: THREE.Vector3[], y: number, m: MaterialKey, isTop: boolean) => {
    let cx = 0;
    let cz = 0;
    for (const p of ring) {
      cx += p.x;
      cz += p.z;
    }
    const cen = v3(cx / n, y, cz / n);
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n;
      if (isTop) b.addFlatTri(m, cen, ring[i], ring[j]);
      else b.addFlatTri(m, cen, ring[j], ring[i]);
    }
  };
  cap(rings[rings.length - 1], tiers[tiers.length - 1].y, topMat ?? defaultMat, true);
  cap(rings[0], tiers[0].y, botMat ?? defaultMat, false);
}

/** Convenience: scale/offset a 2D symmetric `[x, z]` ring laterally/longitudinally. */
function scaleXZ(
  pts: ReadonlyArray<readonly [number, number]>,
  sx: number,
  sz: number,
  dz = 0
): Array<[number, number]> {
  return pts.map(([x, z]) => [x * sx, z * sz + dz]);
}

/** Build a crisp chamfered rectangular/armored block (3-tier beveled shell). */
function addBeveledBox(
  b: MeshBatcher,
  mat: MaterialKey,
  w: number,
  h: number,
  d: number,
  cx: number,
  cy: number,
  cz: number,
  bevel = 0.045,
  topMat?: MaterialKey,
  sideMat?: MaterialKey
): void {
  const hw = w * 0.5;
  const hd = d * 0.5;
  const bv = Math.min(bevel, hw * 0.35, hd * 0.35, h * 0.28);
  const full: Array<[number, number]> = [
    [-hw + bv, hd], [hw - bv, hd],
    [hw, hd - bv], [hw, -hd + bv],
    [hw - bv, -hd], [-hw + bv, -hd],
    [-hw, -hd + bv], [-hw, hd - bv],
  ];
  const inset: Array<[number, number]> = full.map(([x, z]) => [
    x - Math.sign(x) * bv * 0.72,
    z - Math.sign(z) * bv * 0.72,
  ]);
  const shift = (r: Array<[number, number]>): Array<[number, number]> => r.map(([x, z]) => [x + cx, z + cz]);
  const y0 = cy - h * 0.5;
  const y1 = cy + h * 0.5;
  const sm = sideMat ?? mat;
  addChinedShell(
    b,
    mat,
    [
      { y: y0, xz: shift(inset), mat: sm },
      { y: y0 + bv, xz: shift(full), mat: sm },
      { y: y1 - bv, xz: shift(full), mat: mat },
      { y: y1, xz: shift(inset) },
    ],
    topMat ?? mat,
    sm
  );
}

/**
 * Watertight faceted polygonal loft along +Z (for stealth thermal gun shrouds, tapered
 * polygonal muzzles, & contoured armored mantlet collars). Normalizes cross-sections CCW from +Z.
 */
function addLoftedShroudZ(
  b: MeshBatcher,
  defaultMat: MaterialKey,
  stations: ReadonlyArray<{ z: number; xy: ReadonlyArray<readonly [number, number]>; mat?: MaterialKey }>,
  capFront = true,
  capBack = true,
  frontMat?: MaterialKey
): void {
  if (stations.length < 2) return;
  const n = stations[0].xy.length;
  let a2 = 0;
  for (let i = 0; i < n; i++) {
    const [x0, y0] = stations[0].xy[i];
    const [x1, y1] = stations[0].xy[(i + 1) % n];
    a2 += x0 * y1 - x1 * y0;
  }
  const flip = a2 < 0;
  const rings = stations.map((st) => {
    const pts = flip ? [...st.xy].reverse() : st.xy;
    return pts.map(([x, y]) => v3(x, y, st.z));
  });
  for (let k = 0; k < stations.length - 1; k++) {
    const r0 = rings[k];
    const r1 = rings[k + 1];
    const m = stations[k].mat ?? defaultMat;
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n;
      b.addFlatQuad(m, r0[i], r0[j], r1[j], r1[i]);
    }
  }
  if (capBack) {
    const r = rings[0];
    let cx = 0, cy = 0;
    for (const p of r) { cx += p.x; cy += p.y; }
    const cen = v3(cx / n, cy / n, stations[0].z);
    for (let i = 0; i < n; i++) b.addFlatTri(defaultMat, cen, r[(i + 1) % n], r[i]);
  }
  if (capFront) {
    const r = rings[rings.length - 1];
    let cx = 0, cy = 0;
    for (const p of r) { cx += p.x; cy += p.y; }
    const cen = v3(cx / n, cy / n, stations[stations.length - 1].z);
    for (let i = 0; i < n; i++) b.addFlatTri(frontMat ?? defaultMat, cen, r[i], r[(i + 1) % n]);
  }
}

/** Generate a sleek asymmetric stealth hexagon profile in XY (wider across mid-chine!). */
function stealthHexXY(wMid: number, wTop: number, wBot: number, yTop: number, yMid: number, yBot: number): Array<[number, number]> {
  return [
    [wMid, yMid],
    [wTop, yTop],
    [-wTop, yTop],
    [-wMid, yMid],
    [-wBot, yBot],
    [wBot, yBot],
  ];
}

/** Add a raised beveled 6-sided stealth hexagon composite armor tile oriented in YZ plane (facing ±X). */
function addHexArmorTile(
  b: MeshBatcher,
  faceMat: MaterialKey,
  bevelMat: MaterialKey,
  x: number,
  y: number,
  z: number,
  side: 1 | -1,
  rz: number,
  ry: number,
  thick: number,
  tiltZ = 0,
  yawY = 0
): void {
  const hex = (s: number): Array<[number, number]> => {
    const pts: Array<[number, number]> = [];
    for (let k = 0; k < 6; k++) {
      const a = (k / 6) * Math.PI * 2 + Math.PI / 6;
      pts.push([Math.cos(a) * rz * s, Math.sin(a) * ry * s]);
    }
    return pts;
  };
  b.pushTransform([x, y, z], [0, yawY, tiltZ]);
  // Extrude via addChinedShell rotated so local +Y points along side * +X
  b.pushTransform([0, 0, 0], [0, 0, -side * Math.PI * 0.5]);
  const toXZ = (p: Array<[number, number]>): Array<[number, number]> => p.map(([u, v]) => [-v * side, u]);
  addChinedShell(
    b,
    bevelMat,
    [
      { y: 0, xz: toXZ(hex(1.0)), mat: bevelMat },
      { y: thick * 0.55, xz: toXZ(hex(1.0)), mat: bevelMat },
      { y: thick, xz: toXZ(hex(0.76)) },
    ],
    faceMat,
    bevelMat
  );
  b.popMatrix();
  b.popMatrix();
}

/** Add a flush octagonal beveled AESA active-protection radar phased-array panel facing local +X * side. */
function addAesaPanel(
  b: MeshBatcher,
  frameMat: MaterialKey,
  x: number,
  y: number,
  z: number,
  wZ: number,
  hY: number,
  thick: number,
  rot: [number, number, number]
): void {
  b.pushTransform([x, y, z], rot);
  const oct = (s: number): Array<[number, number]> => {
    const hw = wZ * 0.5 * s;
    const hh = hY * 0.5 * s;
    const c = Math.min(hw, hh) * 0.42;
    return [
      [-hw + c, hh], [hw - c, hh], [hw, hh - c], [hw, -hh + c],
      [hw - c, -hh], [-hw + c, -hh], [-hw, -hh + c], [-hw, hh - c],
    ];
  };
  // Local +Z faces outward from armor mount (capBack=true so sloped corners never peek hollow!)
  addLoftedShroudZ(
    b,
    frameMat,
    [
      { z: -0.06, xy: oct(1.06), mat: frameMat },
      { z: thick * 0.60, xy: oct(0.88), mat: 'tank_obsidian' },
      { z: thick, xy: oct(0.76) },
    ],
    true,
    true,
    'tank_aesa_array'
  );
  // Crisp recessed phased-array crosshair seam grid so it reads unmistakably as an AESA radar panel!
  b.addBox('tank_obsidian', wZ * 0.72, 0.014, 0.012, 0, 0, thick + 0.002);
  b.addBox('tank_obsidian', 0.014, hY * 0.72, 0.012, 0, 0, thick + 0.002);
  b.popMatrix();
}

/** Add a sleek flush matte-black headlight mask with multi-dot LED projectors or a razor-thin DRL strip! */
function addStealthHeadlights(
  b: MeshBatcher,
  xOff: number,
  y: number,
  z: number,
  w: number,
  h: number,
  yawIn: number,
  pitch: number,
  mode: 'dots5' | 'dual-proj' | 'drl-strip'
): void {
  for (const s of [-1, 1] as const) {
    b.pushTransform([s * xOff, y, z], [pitch, s * yawIn, 0]);
    b.addBox('tank_obsidian', w, h, 0.08, 0, 0, 0);
    if (mode === 'drl-strip') {
      b.addBox('tank_led_white', w * 0.88, h * 0.30, 0.025, 0, h * 0.16, 0.036);
      b.addBox('tank_led_amber', w * 0.22, h * 0.24, 0.025, s * w * 0.30, -h * 0.20, 0.036);
    } else if (mode === 'dots5') {
      // KF51 Panther EVO crisp 5-dot horizontal LED light bar + main square projector!
      b.addBox('tank_led_white', h * 0.62, h * 0.56, 0.025, s * w * 0.28, -h * 0.04, 0.038);
      for (let i = 0; i < 5; i++) {
        const lx = -s * w * 0.02 - s * i * (w * 0.085);
        b.addBox('tank_led_white', 0.022, 0.018, 0.025, lx, h * 0.12, 0.038);
      }
    } else {
      // Leopard 2 A-RC 3.0 twin round glowing projector lenses inside aggressive dark trapezoidal mask!
      for (const ox of [-w * 0.20, w * 0.14]) {
        b.pushTransform([ox, 0, 0.036], [Math.PI * 0.5, 0, 0]);
        b.addCylinder('tank_led_white', h * 0.26, h * 0.26, 0.025, 10, 0, 0, 0);
        b.popMatrix();
      }
    }
    b.popMatrix();
  }
}

/** Add a flat-PBR louvered engine deck radiator grille. */
function addEngineGrille(
  b: MeshBatcher,
  frameMat: MaterialKey,
  cx: number,
  y: number,
  cz: number,
  w: number,
  len: number,
  bars = 8
): void {
  addBeveledBox(b, frameMat, w + 0.10, 0.045, len + 0.10, cx, y + 0.018, cz, 0.018);
  b.addBox('tank_gun_bore', w, 0.028, len, cx, y + 0.028, cz);
  for (let i = 0; i < bars; i++) {
    const t = (i + 0.5) / bars - 0.5;
    b.addBox('tank_steel_track', w - 0.03, 0.016, (len / bars) * 0.42, cx, y + 0.039, cz + t * len);
  }
}

/** Add a recessed armored dark periscope with crisp glowing optic glass. */
function addPeriscope(b: MeshBatcher, x: number, y: number, z: number, yaw = 0, mat: MaterialKey = 'tank_obsidian', glass: MaterialKey = 'tank_optic_cyan'): void {
  b.pushTransform([x, y, z], [0, yaw, 0]);
  b.addBox(mat, 0.15, 0.072, 0.12, 0, 0.036, 0);
  b.addBox(glass, 0.115, 0.038, 0.022, 0, 0.038, 0.056);
  b.popMatrix();
}

/** Add a sleek faceted panoramic stabilized electro-optical sight head (CEO / CITV / SEOSS). */
function addStealthOpticHead(
  b: MeshBatcher,
  baseMat: MaterialKey,
  darkMat: MaterialKey,
  glassMat: MaterialKey,
  x: number,
  y: number,
  z: number,
  scale = 1.0,
  yaw = 0
): void {
  b.pushTransform([x, y, z], [0, yaw, 0]);
  const s = scale;
  b.addCylinder(darkMat, 0.16 * s, 0.21 * s, 0.14 * s, 8, 0, 0.07 * s, 0);
  addBeveledBox(b, baseMat, 0.34 * s, 0.30 * s, 0.36 * s, 0, 0.28 * s, 0, 0.055 * s, darkMat);
  // Deep recessed matte-black dual-aperture window (thermal + laser rangefinder)
  b.addBox('tank_obsidian', 0.24 * s, 0.18 * s, 0.05 * s, 0, 0.28 * s, 0.165 * s);
  b.addBox(glassMat, 0.12 * s, 0.12 * s, 0.025 * s, -0.04 * s, 0.29 * s, 0.185 * s);
  b.addBox('tank_led_amber', 0.045 * s, 0.09 * s, 0.025 * s, 0.075 * s, 0.29 * s, 0.185 * s);
  b.popMatrix();
}

/** Add a crisp next-gen unmanned Remote Weapon Station (RWS) matched to each prototype reference! */
function addStealthRWS(
  b: MeshBatcher,
  style: 'xm914-30mm' | 'natter-kf51' | 'twin-k3' | 'armata-drum' | 'arc-30mm',
  pal: TankPalette,
  x: number,
  y: number,
  z: number,
  yaw = 0
): void {
  b.pushTransform([x, y, z], [0, yaw, 0]);
  if (style === 'xm914-30mm') {
    // AbramsX iconic tall offset 30 mm XM914 chain gun with boxy beveled composite ammo cheek!
    b.addCylinder(pal.dark, 0.22, 0.26, 0.14, 8, 0, 0.07, 0);
    addBeveledBox(b, pal.base, 0.36, 0.28, 0.62, 0.0, 0.30, 0.0, 0.045);
    addBeveledBox(b, pal.dark, 0.22, 0.30, 0.42, 0.28, 0.29, -0.02, 0.035); // armored ammo drum box
    addBeveledBox(b, pal.base, 0.22, 0.22, 0.30, -0.28, 0.29, 0.08, 0.035); // EO pod
    b.addBox('tank_obsidian', 0.16, 0.14, 0.04, -0.28, 0.30, 0.22);
    b.addBox(pal.optic, 0.11, 0.09, 0.025, -0.28, 0.30, 0.235);
    b.pushTransform([0.0, 0.36, 0.28], [Math.PI * 0.5, 0, 0]);
    b.addCylinder('tank_gun_steel', 0.028, 0.038, 1.38, 8, 0, 0.69, 0);
    b.addCylinder('tank_obsidian', 0.042, 0.036, 0.14, 8, 0, 1.38, 0);
    b.popMatrix();
  } else if (style === 'natter-kf51') {
    // Rheinmetall Natter 12.7 mm compact faceted stealth pod + vertical 4-tube smoke stack!
    b.addCylinder(pal.dark, 0.18, 0.22, 0.10, 8, 0, 0.05, 0);
    addBeveledBox(b, pal.base, 0.42, 0.30, 0.56, 0, 0.26, 0, 0.06, pal.dark);
    b.addBox(pal.accent, 0.44, 0.055, 0.28, 0, 0.31, -0.08);
    b.addBox('tank_obsidian', 0.20, 0.16, 0.04, -0.08, 0.27, 0.27);
    b.addBox(pal.optic, 0.13, 0.10, 0.025, -0.08, 0.27, 0.285);
    for (let i = 0; i < 4; i++) {
      b.pushTransform([0.26, 0.16 + i * 0.072, 0.12], [0.42, 0.18, 0]);
      b.addCylinder('tank_obsidian', 0.028, 0.030, 0.22, 8, 0, 0.08, 0);
      b.popMatrix();
    }
    b.pushTransform([0.11, 0.32, 0.28], [Math.PI * 0.5, 0, 0]);
    b.addCylinder('tank_gun_steel', 0.020, 0.026, 0.92, 8, 0, 0.46, 0);
    b.popMatrix();
  } else if (style === 'twin-k3') {
    // Hyundai Rotem K3 ultra-futuristic swept-back twin-shrouded stealth RWS!
    addSideProfile(
      b,
      pal.dark,
      [[-0.36, 0.0], [-0.22, 0.28], [0.06, 0.28], [-0.08, 0.0]],
      -0.24,
      0.24
    );
    addSideProfile(
      b,
      pal.base,
      [[-0.44, 0.22], [-0.52, 0.42], [-0.08, 0.46], [0.38, 0.34], [0.34, 0.20]],
      -0.30,
      0.30
    );
    for (const s of [-1, 1]) {
      b.addBox(pal.dark, 0.14, 0.16, 0.56, s * 0.22, 0.33, 0.18);
      b.addBox('tank_gun_bore', 0.055, 0.055, 0.04, s * 0.22, 0.33, 0.46);
    }
    b.addBox('tank_obsidian', 0.18, 0.10, 0.04, 0, 0.33, 0.37);
    b.addBox(pal.optic, 0.13, 0.055, 0.025, 0, 0.33, 0.385);
  } else if (style === 'armata-drum') {
    // T-14 Armata iconic cylindrical RWS turret with angled rear wedge ammo counterweight!
    b.addCylinder(pal.dark, 0.24, 0.28, 0.12, 10, 0, 0.06, 0);
    b.addCylinder(pal.base, 0.22, 0.22, 0.36, 12, 0, 0.30, 0);
    addSideProfile(
      b,
      pal.base,
      [[-0.58, 0.16], [-0.66, 0.38], [-0.34, 0.48], [-0.08, 0.42], [-0.14, 0.14]],
      -0.20,
      0.20
    );
    b.addBox('tank_obsidian', 0.22, 0.14, 0.04, 0, 0.32, 0.21);
    b.addBox(pal.optic, 0.14, 0.09, 0.025, 0, 0.32, 0.225);
    b.pushTransform([0.14, 0.36, 0.18], [Math.PI * 0.5, 0, 0]);
    b.addCylinder('tank_gun_steel', 0.020, 0.026, 0.96, 8, 0, 0.48, 0);
    b.popMatrix();
  } else {
    // KNDS ARC-3 compact counter-drone 30 mm RWS
    b.addCylinder(pal.dark, 0.18, 0.22, 0.10, 8, 0, 0.05, 0);
    addBeveledBox(b, pal.base, 0.36, 0.24, 0.54, 0, 0.24, 0, 0.05, pal.dark);
    addBeveledBox(b, pal.carbon, 0.18, 0.20, 0.28, 0.26, 0.24, 0.04, 0.03);
    b.addBox(pal.optic, 0.12, 0.11, 0.025, 0.26, 0.25, 0.18);
    b.pushTransform([-0.06, 0.26, 0.24], [Math.PI * 0.5, 0, 0]);
    b.addCylinder('tank_gun_steel', 0.024, 0.032, 1.18, 8, 0, 0.59, 0);
    b.popMatrix();
  }
  b.popMatrix();
}

/** Add a slim dual-section whip antenna with armored spring mount. */
function addWhipAntenna(b: MeshBatcher, x: number, y: number, z: number, h = 1.65): void {
  b.addCylinder('tank_obsidian', 0.032, 0.044, 0.10, 8, x, y + 0.05, z);
  b.addCylinder('tank_gun_bore', 0.005, 0.011, h, 6, x, y + 0.09 + h * 0.5, z);
}

/** Add a hidden-until-fired stylized flat-PBR muzzle flash burst. */
function buildMuzzleFlash(mats: MaterialLibrary, zPos: number, scale = 1.0): THREE.Group {
  const b = new MeshBatcher();
  b.pushTransform([0, 0, zPos], [Math.PI * 0.5, 0, 0]);
  b.addCylinder('tank_muzzle_flash', 0.04 * scale, 0.42 * scale, 1.40 * scale, 8, 0, 0.68 * scale, 0);
  b.popMatrix();
  for (const s of [-1, 1]) {
    b.pushTransform([s * 0.36 * scale, 0, zPos + 0.12 * scale], [0, 0, -s * 1.15]);
    b.addCylinder('tank_muzzle_flash', 0.02 * scale, 0.22 * scale, 0.80 * scale, 7, 0, 0.36 * scale, 0);
    b.popMatrix();
  }
  const g = b.build('Tank_MuzzleFlash', mats);
  g.visible = false;
  g.scale.setScalar(0.0001);
  return g;
}

/** Add a crisp recessed dark turret-ring raceway collar seated atop the hull deck. */
function addTurretRing(b: MeshBatcher, x: number, y: number, z: number, r: number): void {
  b.addCylinder('tank_obsidian', r, r + 0.06, 0.09, 24, x, y + 0.045, z);
}

/** Add a cylindrical external rear fuel drum or stowed unditching log. */
function addExternalDrum(
  b: MeshBatcher,
  mat: MaterialKey,
  x: number,
  y: number,
  z: number,
  r: number,
  len: number
): void {
  b.pushTransform([x, y, z], [0, 0, Math.PI * 0.5]);
  b.addCylinder(mat, r, r, len, 14, 0, 0, 0);
  for (const s of [-0.36, 0.36]) {
    b.addCylinder('tank_obsidian', r + 0.012, r + 0.012, 0.04, 14, 0, s * len, 0);
  }
  b.popMatrix();
}

/** Add a flush angled 3-crew capsule armored hatch triplet across the forward hull deck (unmanned-turret MBT signature!). */
function addCrewCapsuleHatches(b: MeshBatcher, pal: TankPalette, y: number, z: number): void {
  for (const sx of [-0.56, 0.0, 0.56]) {
    addBeveledBox(b, pal.dark, 0.42, 0.06, 0.46, sx, y + 0.025, z, 0.018);
    addPeriscope(b, sx, y + 0.04, z + 0.28, sx * -0.18, 'tank_obsidian', pal.optic);
  }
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
// 1. M1X VANGUARD — AbramsX-Inspired Next-Gen US Concept MBT (AUSA Display)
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
      y: 0.386, // exact ground contact y = 0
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
    maxSag: 0.026,
    maxDeflectUp: 0.23,
    maxDeflectDown: 0.09,
    paintMat: pal.base,
    darkPaintMat: pal.dark,
  };

  // --- Hull (AbramsX sleek low-slung prow + 3-crew capsule hatches + ghost-grey/obsidian contrast!) ---
  const hb = new MeshBatcher();
  // Lower central armored tub strictly between tracks
  addSideProfile(
    hb,
    pal.base,
    [
      [-3.52, 0.54], [-3.74, 1.06], [-3.64, 1.38],
      [1.82, 1.36], [3.58, 1.02], [3.42, 0.72],
      [2.68, 0.48], [-2.82, 0.48],
    ],
    -1.06,
    1.06
  );
  // Overhanging side sponsons with crisp 28° clipped stealth bow corners (clears tracks & leaves sloped glacis visible!)
  for (const s of [-1, 1] as const) {
    const xIn = s * 1.04;
    const xOut = s * 1.82;
    const x0 = Math.min(xIn, xOut);
    const x1 = Math.max(xIn, xOut);
    addSideProfile(
      hb,
      pal.base,
      [
        [-3.70, 1.18], [-3.62, 1.38], [1.80, 1.36],
        [3.38, 1.22], [3.52, 1.08], [3.26, 1.04],
        [2.98, 1.16], [1.74, 1.17],
      ],
      x0,
      x1
    );
    // Obsidian lower bow nose-bevel cap & recessed armored tow clevis
    hb.addBox(pal.carbon, 0.74, 0.08, 0.34, s * 1.44, 1.06, 3.38);
    hb.addBox('tank_steel_track', 0.14, 0.20, 0.28, s * 0.76, 0.80, 3.48);
    // Rear glowing twin taillight bars & armored exhaust louver boxes (matching AbramsX rear photo!)
    hb.addBox('tank_taillight_red', 0.18, 0.09, 0.05, s * 1.52, 1.20, -3.72);
    hb.addBox(pal.dark, 0.56, 0.42, 0.16, s * 0.62, 1.04, -3.76);
    for (let i = 0; i < 6; i++) {
      hb.addBox(pal.base, 0.50, 0.032, 0.18, s * 0.62, 0.88 + i * 0.062, -3.78);
    }
  }
  // Clean flush sloped AbramsX glacis + 3 flush unmanned-turret crew capsule hatches!
  addCrewCapsuleHatches(hb, pal, 1.36, 1.88);
  addStealthHeadlights(hb, 1.42, 1.16, 3.44, 0.42, 0.11, 0.08, 0.12, 'drl-strip');
  addEngineGrille(hb, pal.dark, -0.82, 1.36, -2.56, 1.04, 1.48, 9);
  addEngineGrille(hb, pal.dark, 0.82, 1.36, -2.56, 1.04, 1.48, 9);
  addTurretRing(hb, 0, 1.36, 0.16, 1.24);

  // --- Toggleable AbramsX Jagged Two-Tone Stealth Side Skirts (exact AUSA reference graphic step!) ---
  const sb = new MeshBatcher();
  for (const s of [-1, 1] as const) {
    const sx = s * 1.82;
    const panels: Array<[number, number, number, number]> = [
      [2.68, 0.96, 0.48, 0.22],
      [1.70, 0.92, 0.42, 0.28],
      [0.74, 0.92, 0.46, 0.20],
      [-0.22, 0.92, 0.40, 0.26],
      [-1.18, 0.92, 0.44, 0.22],
      [-2.14, 0.92, 0.34, 0.18],
    ];
    for (const [pz, len, hTop, hBot] of panels) {
      // Upper ghost-grey beveled composite skirt plate
      addBeveledBox(sb, pal.base, 0.14, hTop, len, sx, 1.00 - hTop * 0.24, pz, 0.025, pal.base, pal.dark);
      // Lower jagged obsidian-black ballistic stealth skirt lip (leaves lower half of 7 bolted wheels crisp!)
      sb.addBox(pal.carbon, 0.11, hBot, len - 0.02, sx + s * 0.01, 1.00 - hTop * 0.72 - hBot * 0.42, pz);
    }
    // Slanted armored front chine fender fin & open rear sprocket fairing
    sb.pushTransform([sx, 0.96, 3.30], [0.46, 0, 0]);
    sb.addBox(pal.carbon, 0.12, 0.44, 0.28, 0, 0, 0);
    sb.popMatrix();
    sb.addBox(pal.dark, 0.11, 0.22, 0.68, sx, 1.12, -2.98);
  }
  const skirtsGroup = sb.build('M1X_SideSkirts', mats);

  // --- Turret: Razor-Low 4-Tier Chined AbramsX Unmanned Wedge Turret + Raised Autoloader & Tail Fins! ---
  const turretPivot = new THREE.Group();
  turretPivot.name = 'M1X_TurretPivot';
  turretPivot.position.set(0, 1.44, 0.16);
  const tb = new MeshBatcher();

  const chineRing: Array<[number, number]> = [
    [-0.56, 2.28], [0.56, 2.28],
    [1.68, 0.96], [1.74, -0.48], [1.62, -1.94],
    [1.08, -2.66], [-1.08, -2.66],
    [-1.62, -1.94], [-1.74, -0.48], [-1.68, 0.96],
  ];
  addChinedShell(
    tb,
    pal.base,
    [
      { y: 0.00, xz: scaleXZ(chineRing, 0.86, 0.92, -0.04), mat: pal.dark },
      { y: 0.22, xz: chineRing, mat: pal.base },
      { y: 0.54, xz: scaleXZ(chineRing, 0.82, 0.88, -0.08), mat: pal.base },
      { y: 0.66, xz: scaleXZ(chineRing, 0.72, 0.82, -0.10), mat: pal.dark },
    ],
    pal.base,
    pal.carbon
  );

  // Raised chamfered rectangular rear autoloader ammo cassette + AbramsX signature angled flying-buttress tail fins!
  addBeveledBox(tb, pal.base, 1.66, 0.26, 1.68, 0, 0.74, -1.32, 0.06, pal.dark, pal.base);
  addBeveledBox(tb, pal.dark, 1.48, 0.05, 1.38, 0, 0.88, -1.34, 0.015);
  for (const s of [-1, 1] as const) {
    // Sleek angled rear flying-buttress wing walls framing the bustle deck (exact AbramsX AUSA detail!)
    addSideProfile(
      tb,
      pal.base,
      [[-2.58, 0.60], [-2.52, 0.78], [-2.06, 0.86], [-2.06, 0.60]],
      s === 1 ? 0.88 : -1.04,
      s === 1 ? 1.04 : -0.88
    );
    // Mid-turret raised faceted Trophy APS armor wing pod + recessed obsidian sensor cavity
    addBeveledBox(tb, pal.base, 0.34, 0.42, 1.18, s * 1.56, 0.46, -0.46, 0.07, pal.dark);
    tb.addBox(pal.carbon, 0.26, 0.24, 0.32, s * 1.58, 0.46, -1.26); // recessed launcher alcove
    // Front & rear angled diamond AESA radar phased-array plates (seated strictly flush into sloped facets!)
    addAesaPanel(tb, pal.carbon, s * 1.18, 0.39, 1.32, 0.56, 0.32, 0.075, [-0.54, s * 0.72, 0]);
    addAesaPanel(tb, pal.carbon, s * 1.18, 0.38, -2.14, 0.46, 0.28, 0.065, [-0.50, s * 2.50, 0]);
    // Recessed diagonal obsidian side-camera slit in front cheek
    tb.pushTransform([s * 1.24, 0.14, 1.62], [0.44, s * 0.72, 0]);
    tb.addBox(pal.carbon, 0.34, 0.12, 0.08, 0, 0, 0);
    tb.addBox(pal.optic, 0.22, 0.055, 0.025, 0, 0, 0.036);
    tb.popMatrix();
    // Side stripe accent
    tb.addBox(pal.carbon, 0.04, 0.14, 0.96, s * 1.72, 0.26, -0.44);
  }
  // Dual sculpted recessed low-profile panoramic EO sights + tall iconic 30 mm XM914 RWS!
  addStealthOpticHead(tb, pal.base, pal.dark, pal.optic, -0.82, 0.64, 0.58, 0.95, 0);
  addStealthOpticHead(tb, pal.base, pal.dark, pal.optic, 0.82, 0.64, 0.58, 0.95, 0);
  addStealthRWS(tb, 'xm914-30mm', pal, 0.0, 0.64, -0.18, 0);
  // Deep dark recessed armored gun-mantlet channel
  addBeveledBox(tb, pal.carbon, 0.92, 0.48, 0.68, 0, 0.34, 1.88, 0.06);
  addWhipAntenna(tb, -1.02, 0.76, -2.18, 1.65);
  addWhipAntenna(tb, 1.02, 0.76, -2.18, 1.45);
  turretPivot.add(tb.build('M1X_TurretHull', mats));

  // --- Main Gun: 120 mm XM360-style with Sleek Faceted Hexagonal Stealth Shroud & Twin-Slot Muzzle Brake ---
  const gunPitchPivot = new THREE.Group();
  gunPitchPivot.name = 'M1X_GunPitch';
  gunPitchPivot.position.set(0, 0.34, 1.98);
  turretPivot.add(gunPitchPivot);

  const barrelRecoil = new THREE.Group();
  barrelRecoil.name = 'M1X_BarrelRecoil';
  gunPitchPivot.add(barrelRecoil);

  const gb = new MeshBatcher();
  // Contoured hexagonal stealth shroud seamlessly tapering out of the recessed turret mantlet!
  addLoftedShroudZ(gb, pal.base, [
    { z: -0.18, xy: stealthHexXY(0.38, 0.24, 0.28, 0.22, 0.0, -0.20), mat: pal.dark },
    { z: 0.48, xy: stealthHexXY(0.24, 0.14, 0.17, 0.17, 0.0, -0.15), mat: pal.base },
    { z: 2.35, xy: stealthHexXY(0.155, 0.095, 0.11, 0.125, 0.0, -0.11), mat: pal.carbon },
    { z: 2.52, xy: stealthHexXY(0.135, 0.085, 0.095, 0.11, 0.0, -0.10), mat: pal.base },
    { z: 4.88, xy: stealthHexXY(0.105, 0.068, 0.075, 0.09, 0.0, -0.085) },
  ], true, true, pal.carbon);
  // Crisp angled recessed muzzle brake + deep dark bore + MRS laser reference mast
  gb.pushTransform([0, 0, 4.88], [Math.PI * 0.5, 0, 0]);
  gb.addCylinder('tank_gun_steel', 0.105, 0.095, 0.48, 8, 0, 0.24, 0);
  gb.addCylinder('tank_gun_bore', 0.064, 0.064, 0.06, 10, 0, 0.49, 0);
  gb.popMatrix();
  for (const bz of [5.02, 5.18]) {
    gb.addBox('tank_gun_bore', 0.23, 0.075, 0.07, 0, 0, bz);
  }
  gb.addBox(pal.carbon, 0.045, 0.11, 0.09, 0, 0.13, 4.98);
  barrelRecoil.add(gb.build('M1X_GunBarrel', mats));

  const muzzleFlash = buildMuzzleFlash(mats, 5.52, 1.15);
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
    { lengthM: 9.82, widthM: 3.74, recoilDist: 0.44, baseGunPitch: -0.035 },
    mode,
    skirtsOn,
    sweep
  );
}

// ===========================================================================
// 2. T-94 VOLKOV — T-14 Armata-Inspired Next-Gen Russian Concept MBT
// ===========================================================================
function buildT94Volkov(pal: TankPalette, mats: MaterialLibrary, mode: TankDriveMode, skirtsOn: boolean, sweep: boolean): BuiltTank {
  const spec: TrackSpec = {
    trackCenterX: 1.40,
    trackWidth: 0.58,
    linkPitch: 0.175,
    padThick: 0.066,
    linkStyle: 'modern-dual',
    hullSideX: 1.02,
    sprocket: { z: -2.68, y: 0.72, r: 0.34, teeth: 12, isRear: true },
    idler: { z: 2.72, y: 0.74, r: 0.29 },
    roadWheels: [2.02, 1.22, 0.42, -0.38, -1.18, -1.98].map((z) => ({
      z,
      y: 0.401,
      r: 0.335,
      style: 'spoke6',
    })),
    returnRollers: [
      { z: 1.50, y: 0.94, r: 0.085 },
      { z: 0.02, y: 0.94, r: 0.085 },
      { z: -1.44, y: 0.94, r: 0.085 },
    ],
    suspensionType: 'torsion-bar',
    armDir: -1,
    armLen: 0.32,
    maxSag: 0.030,
    maxDeflectUp: 0.23,
    maxDeflectDown: 0.09,
    paintMat: pal.base,
    darkPaintMat: pal.dark,
  };

  // --- Hull (Armata-length sleek Malachit/Relikt ERA armored hull + 3-crew capsule + rear slat cage!) ---
  const hb = new MeshBatcher();
  addSideProfile(
    hb,
    pal.base,
    [
      [-3.32, 0.56], [-3.52, 1.04], [-3.42, 1.36],
      [1.82, 1.34], [3.44, 0.94], [3.22, 0.66],
      [2.48, 0.46], [-2.56, 0.46],
    ],
    -1.04,
    1.04
  );
  for (const s of [-1, 1] as const) {
    const x0 = Math.min(s * 1.02, s * 1.76);
    const x1 = Math.max(s * 1.02, s * 1.76);
    addSideProfile(
      hb,
      pal.base,
      [
        [-3.46, 1.15], [-3.38, 1.34], [1.80, 1.32],
        [3.16, 1.22], [3.28, 1.10], [2.98, 1.12], [1.74, 1.14],
      ],
      x0,
      x1
    );
    hb.pushTransform([s * 1.40, 1.06, 3.24], [0.46, 0, 0]);
    hb.addBox(pal.carbon, 0.66, 0.06, 0.32, 0, 0, 0);
    hb.popMatrix();
    hb.addBox('tank_taillight_red', 0.14, 0.07, 0.04, s * 1.44, 1.22, -3.48);
  }
  // Sloped Malachit ERA brick array across the entire glacis + beveled armored blade
  hb.pushTransform([0, 1.16, 2.62], [0.24, 0, 0]);
  for (let row = 0; row < 2; row++) {
    for (let col = -3; col <= 3; col++) {
      addBeveledBox(hb, pal.accent, 0.25, 0.095, 0.44, col * 0.28, 0.04, (row - 0.5) * 0.50, 0.018);
    }
  }
  hb.popMatrix();
  addBeveledBox(hb, pal.carbon, 2.08, 0.22, 0.12, 0, 0.68, 3.34, 0.03);
  addCrewCapsuleHatches(hb, pal, 1.34, 1.88);
  addStealthHeadlights(hb, 1.38, 1.18, 3.20, 0.38, 0.10, 0.06, 0.10, 'dual-proj');
  addEngineGrille(hb, pal.dark, 0, 1.34, -2.38, 1.92, 1.42, 10);
  addExternalDrum(hb, pal.dark, -0.58, 1.08, -3.76, 0.24, 0.88);
  addExternalDrum(hb, pal.dark, 0.58, 1.08, -3.76, 0.24, 0.88);
  addExternalDrum(hb, 'tank_wood_log', 0, 0.72, -3.70, 0.14, 2.26);
  hb.addBox('tank_exhaust_rust', 0.14, 0.18, 0.72, 1.76, 1.22, -1.86);
  addTurretRing(hb, 0, 1.34, 0.12, 1.16);

  // --- Toggleable Heavy Stepped Malachit ERA Side Skirts + Rear Anti-RPG Bar Slat Cage (exact T-14 ref!) ---
  const sb = new MeshBatcher();
  for (const s of [-1, 1] as const) {
    const sx = s * 1.78;
    for (let i = 0; i < 4; i++) {
      const z = 2.38 - i * 0.88;
      addBeveledBox(sb, pal.base, 0.18, 0.44, 0.80, sx, 0.94, z, 0.025, pal.base, pal.dark);
      sb.addBox(pal.carbon, 0.19, 0.09, 0.76, sx, 0.74, z);
    }
    // Signature crisp ember-amber expo accent bar on front skirt panel
    sb.addBox(pal.stripe, 0.20, 0.045, 0.72, sx, 0.96, 2.38);
    // Rear dense slat-cage armor bars exposing the rotating rear sprocket & 6th wheel!
    for (let r = 0; r < 5; r++) {
      sb.addBox('tank_steel_track', 0.06, 0.028, 2.02, sx, 0.72 + r * 0.11, -2.04);
    }
    for (let c = 0; c < 4; c++) {
      sb.addBox('tank_steel_track', 0.06, 0.48, 0.035, sx, 0.94, -1.24 - c * 0.56);
    }
  }
  const skirtsGroup = sb.build('T94_SideSkirts', mats);

  // --- Turret: T-14 Armata Multi-Facet Origami Unmanned Turret + 10 Afganit Horizontal APS Tubes! ---
  const turretPivot = new THREE.Group();
  turretPivot.name = 'T94_TurretPivot';
  turretPivot.position.set(0, 1.42, 0.12);
  const tb = new MeshBatcher();

  const chineRing: Array<[number, number]> = [
    [-0.44, 1.88], [0.44, 1.88],
    [1.18, 1.32], [1.56, 0.46], [1.52, -0.58], [1.14, -1.36],
    [0.72, -1.62], [-0.72, -1.62],
    [-1.14, -1.36], [-1.52, -0.58], [-1.56, 0.46], [-1.18, 1.32],
  ];
  // Main hovering cantilevered origami shroud (flares dramatically outward over the Afganit APS launcher tubes!)
  addChinedShell(
    tb,
    pal.base,
    [
      { y: 0.06, xz: scaleXZ(chineRing, 0.74, 0.86, 0.04), mat: pal.carbon },
      { y: 0.30, xz: chineRing, mat: pal.dark },
      { y: 0.68, xz: scaleXZ(chineRing, 0.76, 0.86, -0.02), mat: pal.base },
      { y: 0.80, xz: scaleXZ(chineRing, 0.64, 0.78, -0.04), mat: pal.dark },
    ],
    pal.base,
    pal.carbon
  );

  // Signature stepped under-cut rectangular rear autoloader/electronics bustle (exact T-14 side photo!)
  addSideProfile(
    tb,
    pal.base,
    [
      [-3.12, 0.46], [-3.24, 0.64], [-3.18, 0.84],
      [-1.42, 0.84], [-1.42, 0.42],
    ],
    -0.88,
    0.88
  );
  addBeveledBox(tb, pal.dark, 1.86, 0.06, 1.48, 0, 0.85, -2.30, 0.02);

  for (const s of [-1, 1] as const) {
    // 5 staggered heavy horizontal Afganit APS hard-kill mortar launch tubes tucked directly under the flared turret skirt!
    for (let k = 0; k < 5; k++) {
      const f = k / 4;
      const tz = 1.10 - f * 1.46;
      const tx = s * (1.22 + Math.sin(f * Math.PI) * 0.14);
      const yaw = s * (0.28 + f * 0.72);
      tb.pushTransform([tx, 0.17, tz], [Math.PI * 0.5, yaw, 0]);
      tb.addCylinder(pal.dark, 0.074, 0.078, 0.58, 10, 0, 0.12, 0);
      tb.addCylinder('tank_steel_worn', 0.068, 0.068, 0.028, 10, 0, 0.41, 0); // metallic muzzle cap!
      tb.popMatrix();
    }
    // Deep recessed dark side sensor/maintenance alcove (matching T-14 side photo!)
    tb.addBox(pal.carbon, 0.20, 0.32, 0.46, s * 1.24, 0.48, -0.22);
    // Angled 4×3 smoke/countermeasure grenade cassette launcher aiming cleanly upward-forward!
    tb.pushTransform([s * 1.16, 0.54, 0.42], [-0.42, s * 1.05, 0]);
    addBeveledBox(tb, pal.carbon, 0.42, 0.28, 0.18, 0, 0, 0, 0.025);
    for (let r = 0; r < 3; r++) {
      for (let c = 0; c < 4; c++) {
        tb.pushTransform([-0.135 + c * 0.09, -0.075 + r * 0.075, 0.09], [Math.PI * 0.5, 0, 0]);
        tb.addCylinder('tank_steel_worn', 0.030, 0.032, 0.06, 8, 0, 0, 0);
        tb.popMatrix();
      }
    }
    tb.popMatrix();
    // Slanted AESA radar panel on lower front cheek + crimson UV/IR sensor eyes!
    addAesaPanel(tb, pal.carbon, s * 0.84, 0.48, 1.48, 0.46, 0.28, 0.07, [-0.54, s * 0.62, 0]);
    tb.addBox(pal.carbon, 0.20, 0.16, 0.08, s * 0.50, 0.44, 1.72);
    tb.addBox(pal.optic, 0.13, 0.10, 0.025, s * 0.50, 0.44, 1.76);
  }
  // Offset Armata cylindrical-wedge 12.7 mm RWS + forward panoramic EO mast + rear-offset met-sensor mast!
  addStealthRWS(tb, 'armata-drum', pal, 0.0, 0.78, -0.78, 0);
  addStealthOpticHead(tb, pal.base, pal.dark, pal.optic, -0.46, 0.78, 0.62, 0.85, 0);
  tb.addCylinder(pal.dark, 0.042, 0.056, 0.52, 8, 0.62, 1.04, -1.62);
  addBeveledBox(tb, pal.carbon, 0.13, 0.16, 0.13, 0.62, 1.24, -1.62, 0.02);
  addWhipAntenna(tb, -0.62, 0.84, -2.76, 1.75);
  addWhipAntenna(tb, 0.62, 0.84, -2.76, 1.50);
  // Recessed dark mantlet rotor bay
  addBeveledBox(tb, pal.carbon, 0.78, 0.48, 0.58, 0, 0.42, 1.66, 0.05);
  turretPivot.add(tb.build('T94_TurretHull', mats));

  // --- Main Gun: 125 mm 2A82-1M Smoothbore (clean segmented thermal sleeve, NO bore evacuator, faceted MRS!) ---
  const gunPitchPivot = new THREE.Group();
  gunPitchPivot.name = 'T94_GunPitch';
  gunPitchPivot.position.set(0, 0.42, 1.74);
  turretPivot.add(gunPitchPivot);

  const barrelRecoil = new THREE.Group();
  barrelRecoil.name = 'T94_BarrelRecoil';
  gunPitchPivot.add(barrelRecoil);

  const gb = new MeshBatcher();
  addLoftedShroudZ(gb, pal.dark, [
    { z: -0.14, xy: stealthHexXY(0.32, 0.22, 0.24, 0.20, 0, -0.18), mat: pal.carbon },
    { z: 0.52, xy: stealthHexXY(0.18, 0.12, 0.13, 0.14, 0, -0.13), mat: pal.base },
    { z: 1.95, xy: stealthHexXY(0.13, 0.09, 0.09, 0.105, 0, -0.105) },
  ], true, true);
  gb.pushTransform([0, 0, 1.88], [Math.PI * 0.5, 0, 0]);
  gb.addCylinder(pal.base, 0.088, 0.108, 3.65, 16, 0, 1.82, 0);
  for (const bz of [0.65, 1.38, 2.12, 2.86]) {
    gb.addCylinder(pal.carbon, 0.102, 0.102, 0.075, 12, 0, bz, 0);
  }
  gb.addCylinder('tank_gun_steel', 0.112, 0.098, 0.28, 8, 0, 3.74, 0);
  gb.addCylinder('tank_gun_bore', 0.066, 0.066, 0.06, 10, 0, 3.88, 0);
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
    { lengthM: 10.12, widthM: 3.74, recoilDist: 0.42, baseGunPitch: -0.03 },
    mode,
    skirtsOn,
    sweep
  );
}

// ===========================================================================
// 3. IRONCLAD KF-EVO — Pz.VI 8-Axle Interleaved Heavy Chassis +
//    Rheinmetall KF51 Panther EVO Next-Gen Futuristic Turret (Eurosatory 2024)!
// ===========================================================================
function buildTigerIronclad(pal: TankPalette, mats: MaterialLibrary, mode: TankDriveMode, skirtsOn: boolean, sweep: boolean): BuiltTank {
  // Keeps the iconic 8-axle 3-layer interleaved Schachtellaufwerk & 720 mm wide open-skeleton tracks!
  const axleZs = [1.82, 1.32, 0.82, 0.32, -0.18, -0.68, -1.18, -1.68];
  const spec: TrackSpec = {
    trackCenterX: 1.44,
    trackWidth: 0.72,
    linkPitch: 0.195,
    padThick: 0.072,
    linkStyle: 'tiger-wide',
    hullSideX: 0.96,
    sprocket: { z: 2.58, y: 0.78, r: 0.40, teeth: 18, isRear: false },
    idler: { z: -2.48, y: 0.72, r: 0.33 },
    roadWheels: axleZs.map((z, i) => ({
      z,
      y: 0.472,
      r: 0.40,
      style: 'tiger',
      lateralMode: i % 2 === 0 ? 'interleaved-outer' : 'interleaved-mid',
    })),
    returnRollers: [],
    restTopOnRoadWheels: true,
    suspensionType: 'torsion-bar',
    armDir: 1,
    armLen: 0.32,
    maxSag: 0.042,
    maxDeflectUp: 0.21,
    maxDeflectDown: 0.08,
    paintMat: pal.base,
    darkPaintMat: pal.dark,
  };

  // --- Hull: Modernized Sleek KF51-Style Heavy Wide Chassis atop the 8-Axle Interleaved Running Gear! ---
  const hb = new MeshBatcher();
  // Narrow lower tub strictly between the massive 720 mm tracks
  addSideProfile(
    hb,
    pal.base,
    [
      [-3.02, 0.56], [-3.28, 1.08], [-3.18, 1.56],
      [1.82, 1.56], [3.26, 1.24], [3.38, 1.04],
      [2.82, 0.54], [-2.52, 0.54],
    ],
    -0.98,
    0.98
  );
  // Wide aggressive chined KF51 overhanging superstructure (clears massive front sprocket top `1.252`!)
  for (const s of [-1, 1] as const) {
    const x0 = Math.min(s * 0.96, s * 1.84);
    const x1 = Math.max(s * 0.96, s * 1.84);
    addSideProfile(
      hb,
      pal.base,
      [
        [-3.26, 1.30], [-3.16, 1.56], [1.80, 1.56],
        [3.32, 1.38], [3.46, 1.24], [3.22, 1.18], [2.98, 1.29],
      ],
      x0,
      x1
    );
    // Razor-sharp angled front stealth bumper cheek & recessed tow hook (offset cleanly outside sponson!)
    hb.addBox(pal.carbon, 0.82, 0.085, 0.34, s * 1.44, 1.19, 3.32);
    hb.addBox('tank_steel_track', 0.14, 0.22, 0.28, s * 0.78, 0.96, 3.32);
    // Sleek recessed twin rectangular rear exhaust vents (replacing bulky old WW2 round cans!)
    addBeveledBox(hb, pal.dark, 0.68, 0.32, 0.22, s * 0.68, 1.38, -3.28, 0.04);
    hb.addBox('tank_gun_bore', 0.54, 0.18, 0.05, s * 0.68, 1.38, -3.38);
    hb.addBox('tank_taillight_red', 0.22, 0.06, 0.04, s * 1.48, 1.44, -3.26);
    // Sleek low-profile Eurosatory digital graphite + acid-lime geometric display seam blocks
    hb.addBox(pal.dark, 0.035, 0.16, 0.58, s * 1.845, 1.44, 0.96);
    hb.addBox(pal.accent, 0.04, 0.09, 0.28, s * 1.848, 1.44, 1.10);
    hb.addBox(pal.dark, 0.035, 0.14, 0.48, s * 1.845, 1.44, -0.78);
    hb.addBox(pal.accent, 0.04, 0.08, 0.22, s * 1.848, 1.44, -0.68);
  }
  // Clean sloped upper glacis composite armor slab (raised cleanly clear of tub for zero z-fighting!)
  hb.pushTransform([0, 1.44, 2.52], [0.22, 0, 0]);
  addBeveledBox(hb, pal.dark, 1.82, 0.07, 1.12, 0, 0.03, 0, 0.03, pal.base);
  hb.addBox(pal.dark, 0.64, 0.02, 0.34, -0.34, 0.072, 0.16);
  hb.addBox(pal.accent, 0.26, 0.025, 0.14, -0.46, 0.076, 0.22);
  hb.addBox(pal.dark, 0.52, 0.02, 0.30, 0.42, 0.072, -0.18);
  hb.popMatrix();
  // KF51 signature bold 5-dot horizontal LED light bars inside dark trapezoidal front masks!
  addStealthHeadlights(hb, 1.40, 1.29, 3.38, 0.56, 0.12, 0.06, 0.08, 'dots5');
  addCrewCapsuleHatches(hb, pal, 1.56, 1.78);
  for (const sx of [-0.90, 0.90]) {
    addEngineGrille(hb, pal.dark, sx, 1.56, -2.06, 1.10, 1.46, 9);
  }
  addTurretRing(hb, 0, 1.56, 0.16, 1.28);

  // --- Toggleable Sleek Short Beveled KF51 Side Armor Skirts (leaves the 8 interleaved wheels fully visible!) ---
  const sb = new MeshBatcher();
  for (const s of [-1, 1] as const) {
    const sx = s * 1.84;
    // Sleek compact beveled accent on short KF51 side skirts
    for (let i = 0; i < 4; i++) {
      const z = 2.04 - i * 1.36;
      sb.pushTransform([sx, 1.22, z], [0, 0, s * 0.24]);
      addBeveledBox(sb, i % 2 === 0 ? pal.dark : pal.base, 0.09, 0.26, 1.28, 0, 0, 0, 0.02);
      if (i === 0) sb.addBox(pal.accent, 0.11, 0.06, 0.30, 0, 0.03, 0.26);
      sb.popMatrix();
    }
  }
  const skirtsGroup = sb.build('Tiger_SideFenders', mats);

  // --- Turret: Brand-New Rheinmetall KF51 Panther EVO 4-Tier Chined Stealth Arrowhead Turret! ---
  const turretPivot = new THREE.Group();
  turretPivot.name = 'Tiger_TurretPivot';
  turretPivot.position.set(0, 1.64, 0.16);
  const tb = new MeshBatcher();

  // Exact KF51 bold angular 12-point faceted silhouette: sharp twin prow cheeks, dramatic mid-height chine, tapered bustle!
  const kfChine: Array<[number, number]> = [
    [-0.52, 2.02], [0.52, 2.02],
    [1.36, 1.48], [1.74, 0.56], [1.68, -0.68], [1.46, -1.96],
    [0.98, -2.56], [-0.98, -2.56],
    [-1.46, -1.96], [-1.68, -0.68], [-1.74, 0.56], [-1.36, 1.48],
  ];
  // Edge material highlights for razor-sharp KF51 Panther Eurosatory digital contrast facets!
  const upperEdgeMats: Array<MaterialKey | undefined> = [
    pal.carbon, pal.base, pal.dark, pal.base, pal.dark, pal.base,
    pal.dark, pal.base, pal.dark, pal.base, pal.dark, pal.base,
  ];
  addChinedShell(
    tb,
    pal.base,
    [
      { y: 0.00, xz: scaleXZ(kfChine, 0.84, 0.90, -0.04), mat: pal.carbon },
      { y: 0.24, xz: kfChine, mat: pal.base, edgeMats: upperEdgeMats },
      { y: 0.68, xz: scaleXZ(kfChine, 0.80, 0.86, -0.06), mat: pal.dark },
      { y: 0.80, xz: scaleXZ(kfChine, 0.68, 0.78, -0.08), mat: pal.base },
    ],
    pal.dark,
    pal.carbon
  );

  // Iconic KF51 crisp beveled acid-lime & charcoal digital-camo geometric armor tiles + recessed side smoke pods!
  for (const s of [-1, 1] as const) {
    // Sleek angled faceted side cheek composite wedge pod (exact KF51 3/4 photo!)
    addChinedShell(
      tb,
      pal.dark,
      [
        { y: 0.26, xz: [[s * 1.42, 0.42], [s * 1.80, 0.06], [s * 1.72, -1.26], [s * 1.38, -1.48]], mat: pal.carbon },
        { y: 0.42, xz: [[s * 1.42, 0.36], [s * 1.88, -0.02], [s * 1.78, -1.18], [s * 1.38, -1.42]], mat: pal.dark },
        { y: 0.60, xz: [[s * 1.34, 0.28], [s * 1.62, -0.06], [s * 1.56, -1.10], [s * 1.30, -1.32]] },
      ],
      pal.base,
      pal.carbon
    );
    // 4 recessed angled strike-shield smoke/ROSY grenade tubes integrated into the beveled side cheek!
    for (let k = 0; k < 4; k++) {
      tb.pushTransform([s * 1.78, 0.38, -0.18 - k * 0.17], [0.22, s * 1.15, -s * 0.24]);
      tb.addCylinder(pal.carbon, 0.036, 0.038, 0.14, 8, 0, 0.04, 0);
      tb.popMatrix();
    }
    // Forward angled AESA active-protection radar panel (seated strictly flush!)
    addAesaPanel(tb, pal.carbon, s * 1.38, 0.46, 0.94, 0.50, 0.28, 0.075, [-0.52, s * 1.12, 0]);
    // Signature acid-lime geometric display blocks embedded on upper cheek & flank
    tb.pushTransform([s * 1.52, 0.56, -0.58], [0, 0, s * 0.26]);
    tb.addBox(pal.accent, 0.04, 0.16, 0.38, 0, 0, 0);
    tb.addBox(pal.accent, 0.04, 0.12, 0.24, 0, -0.14, -0.22);
    tb.popMatrix();
  }
  // Asymmetric front-cheek deeply recessed SEOSS gunner primary sight alcove (exact KF51 front photo!)
  addBeveledBox(tb, pal.base, 0.46, 0.38, 0.52, -0.68, 0.72, 1.32, 0.05, pal.dark);
  tb.addBox(pal.carbon, 0.34, 0.26, 0.06, -0.68, 0.72, 1.56);
  tb.addBox(pal.optic, 0.20, 0.18, 0.025, -0.68, 0.72, 1.585);
  // Pop-up quad-cell HERO-120 loitering-munition / drone launcher bay on the rear turret roof!
  tb.pushTransform([-0.58, 0.88, -1.36], [-0.28, 0, 0]);
  addBeveledBox(tb, pal.dark, 0.68, 0.24, 1.18, 0, 0.08, 0, 0.04, pal.carbon);
  for (const dx of [-0.15, 0.15]) {
    tb.addBox(pal.accent, 0.18, 0.04, 0.04, dx, 0.14, 0.58);
  }
  tb.popMatrix();
  // Tall panoramic commander SEOSS sight + compact Natter 12.7 mm stealth RWS!
  addStealthOpticHead(tb, pal.base, pal.dark, pal.optic, 0.68, 0.78, 0.72, 1.05, 0);
  addStealthRWS(tb, 'natter-kf51', pal, 0.46, 0.78, -0.92, 0);
  // Steeply raked triangular dark central mantlet recess
  addBeveledBox(tb, pal.carbon, 0.88, 0.58, 0.64, 0, 0.42, 1.78, 0.06);
  addWhipAntenna(tb, -0.92, 0.80, -2.12, 1.70);
  addWhipAntenna(tb, 0.92, 0.80, -2.12, 1.70);
  turretPivot.add(tb.build('Tiger_TurretHull', mats));

  // --- Main Gun: Iconic Rheinmetall 130 mm FGS with Hexagonal Shroud, Acid-Lime Expo Band & Hex Muzzle Collar! ---
  const gunPitchPivot = new THREE.Group();
  gunPitchPivot.name = 'Tiger_GunPitch';
  gunPitchPivot.position.set(0, 0.42, 1.88);
  turretPivot.add(gunPitchPivot);

  const barrelRecoil = new THREE.Group();
  barrelRecoil.name = 'Tiger_BarrelRecoil';
  gunPitchPivot.add(barrelRecoil);

  const gb = new MeshBatcher();
  // Coaxial .50 cal HMG tucked beside the 130 mm mantlet (exact KF51 ref!)
  gb.pushTransform([-0.24, 0.16, 0.36], [Math.PI * 0.5, 0, 0]);
  gb.addCylinder('tank_gun_steel', 0.020, 0.026, 0.72, 8, 0, 0.36, 0);
  gb.popMatrix();
  // Tapered hexagonal stealth armored collar + segmented 130 mm thermal sleeve + bold expo lime band!
  addLoftedShroudZ(gb, pal.base, [
    { z: -0.18, xy: stealthHexXY(0.36, 0.22, 0.24, 0.22, 0, -0.20), mat: pal.dark },
    { z: 0.46, xy: stealthHexXY(0.24, 0.14, 0.16, 0.18, 0, -0.16), mat: pal.base },
    { z: 1.55, xy: stealthHexXY(0.15, 0.095, 0.10, 0.13, 0, -0.12), mat: pal.carbon },
    { z: 1.74, xy: stealthHexXY(0.185, 0.115, 0.12, 0.16, 0, -0.15), mat: pal.base }, // crisp hexagonal bore evacuator
    { z: 2.38, xy: stealthHexXY(0.185, 0.115, 0.12, 0.16, 0, -0.15), mat: pal.dark },
    { z: 2.58, xy: stealthHexXY(0.125, 0.08, 0.085, 0.11, 0, -0.10), mat: pal.base },
    { z: 3.92, xy: stealthHexXY(0.118, 0.075, 0.08, 0.105, 0, -0.095), mat: pal.accent }, // iconic KF51 lime stripe band!
    { z: 4.38, xy: stealthHexXY(0.115, 0.072, 0.078, 0.102, 0, -0.092), mat: pal.base },
    { z: 5.02, xy: stealthHexXY(0.128, 0.082, 0.088, 0.114, 0, -0.105) },
  ], true, true, pal.carbon);
  // Signature KF51 faceted hexagonal chamfered muzzle shroud lip & deep dark 130 mm bore!
  addLoftedShroudZ(gb, pal.dark, [
    { z: 5.00, xy: stealthHexXY(0.138, 0.088, 0.094, 0.122, 0, -0.112), mat: pal.carbon },
    { z: 5.38, xy: stealthHexXY(0.148, 0.094, 0.100, 0.132, 0, -0.120) },
  ], true, false, 'tank_gun_bore');
  gb.addBox(pal.carbon, 0.055, 0.12, 0.12, 0, 0.16, 5.18); // MRS sensor
  barrelRecoil.add(gb.build('Tiger_GunBarrel', mats));

  const muzzleFlash = buildMuzzleFlash(mats, 5.56, 1.25);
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
    { lengthM: 10.22, widthM: 3.78, recoilDist: 0.46, baseGunPitch: -0.035 },
    mode,
    skirtsOn,
    sweep
  );
}

// ===========================================================================
// 4. ARC-3 VALKYRIE — KNDS Leopard 2 A-RC 3.0 + EMBT-ADT 140 (Eurosatory 2024)
// ===========================================================================
function buildArcValkyrie(pal: TankPalette, mats: MaterialLibrary, mode: TankDriveMode, skirtsOn: boolean, sweep: boolean): BuiltTank {
  const spec: TrackSpec = {
    trackCenterX: 1.44,
    trackWidth: 0.62,
    linkPitch: 0.192,
    padThick: 0.066,
    linkStyle: 'modern-dual',
    hullSideX: 1.04,
    sprocket: { z: -2.96, y: 0.73, r: 0.34, teeth: 11, isRear: true },
    idler: { z: 2.98, y: 0.76, r: 0.30 },
    roadWheels: [2.26, 1.50, 0.74, -0.02, -0.78, -1.54, -2.30].map((z) => ({
      z,
      y: 0.396,
      r: 0.330,
      style: 'dish',
    })),
    returnRollers: [
      { z: 1.48, y: 0.96, r: 0.09 },
      { z: 0.00, y: 0.96, r: 0.09 },
      { z: -1.48, y: 0.96, r: 0.09 },
    ],
    suspensionType: 'torsion-bar',
    armDir: 1,
    armLen: 0.34,
    maxSag: 0.026,
    maxDeflectUp: 0.23,
    maxDeflectDown: 0.09,
    paintMat: pal.base,
    darkPaintMat: pal.dark,
  };

  // --- Hull: Ultra-Sharp KNDS Leopard 2 A-RC 3.0 Chined Stealth Prow (exact Eurosatory photo!) ---
  const hb = new MeshBatcher();
  addSideProfile(
    hb,
    pal.base,
    [
      [-3.54, 0.56], [-3.74, 1.08], [-3.64, 1.40],
      [1.82, 1.38], [3.58, 1.18], [3.68, 1.04],
      [3.38, 0.76], [2.66, 0.48], [-2.82, 0.48],
    ],
    -1.06,
    1.06
  );
  for (const s of [-1, 1] as const) {
    const x0 = Math.min(s * 1.04, s * 1.82);
    const x1 = Math.max(s * 1.04, s * 1.82);
    addSideProfile(
      hb,
      pal.base,
      [
        [-3.70, 1.18], [-3.62, 1.40], [1.80, 1.38],
        [3.42, 1.24], [3.58, 1.12], [3.34, 1.08], [3.00, 1.17],
      ],
      x0,
      x1
    );
    // Razor-clean slanted dark bow lip + tow loops
    hb.addBox(pal.carbon, 0.74, 0.08, 0.34, s * 1.44, 1.10, 3.42);
    hb.addBox('tank_steel_track', 0.12, 0.20, 0.24, s * 0.68, 0.80, 3.52);
    hb.addBox('tank_taillight_red', 0.18, 0.07, 0.04, s * 1.48, 1.26, -3.72);
  }
  // Aggressive twin angled obsidian 4-projector LED headlight masks (signature Leopard 2 A-RC 3.0 face!)
  addStealthHeadlights(hb, 1.28, 1.12, 3.60, 0.68, 0.16, 0.14, 0.08, 'dual-proj');
  hb.addBox(pal.carbon, 1.08, 0.06, 0.04, 0, 1.12, 3.66); // crisp center grille bar between masks
  addCrewCapsuleHatches(hb, pal, 1.38, 1.98);
  addEngineGrille(hb, pal.dark, -0.82, 1.38, -2.56, 1.04, 1.48, 9);
  addEngineGrille(hb, pal.dark, 0.82, 1.38, -2.56, 1.04, 1.48, 9);
  addTurretRing(hb, 0, 1.38, 0.10, 1.14);

  // --- Toggleable Sleek Clean Modular Side Skirts with Angled Forward Bevel Cut (exact A-RC 3.0 ref!) ---
  const sb = new MeshBatcher();
  for (const s of [-1, 1] as const) {
    const sx = s * 1.82;
    // Angled heavy forward ballistic cheek skirt tapering smoothly back to reveal all 7 deep-dish wheels!
    addSideProfile(
      sb,
      pal.base,
      [
        [3.38, 1.14], [3.16, 0.80], [1.96, 0.80], [1.96, 1.18],
      ],
      s === 1 ? 1.72 : -1.90,
      s === 1 ? 1.90 : -1.72
    );
    for (let i = 0; i < 4; i++) {
      const z = 1.34 - i * 1.08;
      addBeveledBox(sb, i === 0 ? pal.base : pal.dark, 0.14, 0.42, 1.00, sx, 0.99, z, 0.025, pal.base);
    }
    sb.addBox(pal.dark, 0.10, 0.24, 0.88, sx, 1.08, -2.96);
  }
  const skirtsGroup = sb.build('ARC_SideSkirts', mats);

  // --- Turret: Ultra-Low Compact Unmanned Faceted Diamond Turret + Elevated Oscillating 140 mm Trunnion! ---
  const turretPivot = new THREE.Group();
  turretPivot.name = 'ARC_TurretPivot';
  turretPivot.position.set(0, 1.46, 0.10);
  const tb = new MeshBatcher();

  // Sharp compact diamond-hexagon lower turret body (narrower & meaner than conventional manned turrets!)
  const arcChine: Array<[number, number]> = [
    [-0.58, 1.48], [0.58, 1.48],
    [1.46, 0.62], [1.56, -0.34], [1.34, -1.68],
    [0.86, -2.28], [-0.86, -2.28],
    [-1.34, -1.68], [-1.56, -0.34], [-1.46, 0.62],
  ];
  addChinedShell(
    tb,
    pal.base,
    [
      { y: 0.00, xz: scaleXZ(arcChine, 0.82, 0.90, -0.04), mat: pal.carbon },
      { y: 0.20, xz: arcChine, mat: pal.dark },
      { y: 0.48, xz: scaleXZ(arcChine, 0.78, 0.86, -0.06), mat: pal.base },
      { y: 0.58, xz: scaleXZ(arcChine, 0.66, 0.78, -0.08), mat: pal.dark },
    ],
    pal.base,
    pal.carbon
  );

  // Deep matte-black recessed forward horizontal thermal-visor/intake gap under the oscillating gun saddle (exact A-RC 3.0!)
  addBeveledBox(tb, pal.carbon, 1.06, 0.34, 0.56, 0, 0.28, 1.38, 0.04);

  for (const s of [-1, 1] as const) {
    // Signature recessed octagonal Trophy AESA APS radar plate mounted flush on each faceted cheek!
    addAesaPanel(tb, pal.dark, s * 1.06, 0.35, 0.86, 0.52, 0.28, 0.075, [-0.58, s * 0.78, 0]);
    // EMBT-ADT 140 recessed triple angled black countermeasure/smoke launch tubes tucked below the rear-cheek facet!
    tb.pushTransform([s * 1.30, 0.34, -0.06], [-0.34, s * 1.42, 0]);
    addBeveledBox(tb, pal.carbon, 0.52, 0.16, 0.14, 0, 0, 0, 0.02);
    for (let k = -1; k <= 1; k++) {
      tb.pushTransform([k * 0.14, 0, 0.065], [Math.PI * 0.5, 0, 0]);
      tb.addCylinder('tank_steel_worn', 0.034, 0.036, 0.07, 8, 0, 0, 0);
      tb.popMatrix();
    }
    tb.popMatrix();
    // Sleek angled rear AESA radar plate seated strictly flush inside rear bevel facet!
    addAesaPanel(tb, pal.dark, s * 0.98, 0.34, -1.78, 0.42, 0.24, 0.06, [-0.54, s * 2.46, 0]);
  }
  // Pop-up recessed dual-tube angled ATGM missile pod tucked beside the rear autoloader
  tb.pushTransform([0.64, 0.64, -1.28], [-0.32, 0, 0]);
  addBeveledBox(tb, pal.dark, 0.46, 0.22, 0.96, 0, 0.06, 0, 0.035, pal.carbon);
  for (const dx of [-0.11, 0.11]) {
    tb.addBox(pal.stripe, 0.08, 0.08, 0.03, dx, 0.06, 0.48);
  }
  tb.popMatrix();
  // Elevated sculpted panoramic mast optic + 30 mm counter-drone RWS!
  addStealthOpticHead(tb, pal.base, pal.dark, pal.optic, -0.58, 0.56, -0.96, 1.0, 0);
  addStealthRWS(tb, 'arc-30mm', pal, 0.06, 0.56, -0.68, 0);
  addWhipAntenna(tb, -0.78, 0.58, -1.86, 1.65);
  addWhipAntenna(tb, 0.78, 0.58, -1.86, 1.65);
  turretPivot.add(tb.build('ARC_TurretHull', mats));

  // --- Main Gun: Elevated Oscillating Trunnion Saddle + Massive 140 mm ASCALON Barrel w/ Pepperpot Muzzle Brake! ---
  const gunPitchPivot = new THREE.Group();
  gunPitchPivot.name = 'ARC_GunPitch';
  gunPitchPivot.position.set(0, 0.58, 0.92); // signature high remote trunnion pivot of Leopard 2 A-RC 3.0!
  turretPivot.add(gunPitchPivot);

  const barrelRecoil = new THREE.Group();
  barrelRecoil.name = 'ARC_BarrelRecoil';
  gunPitchPivot.add(barrelRecoil);

  const gb = new MeshBatcher();
  // Signature raised faceted oscillating remote gun-trunnion hood cradling the 140 mm breech (with crisp twin white expo band!)
  addLoftedShroudZ(gb, pal.base, [
    { z: -0.92, xy: stealthHexXY(0.54, 0.34, 0.42, 0.24, 0.0, -0.22), mat: pal.dark },
    { z: -0.18, xy: stealthHexXY(0.58, 0.36, 0.46, 0.28, 0.0, -0.24), mat: pal.base },
    { z: 0.56, xy: stealthHexXY(0.42, 0.24, 0.32, 0.22, 0.0, -0.18), mat: pal.dark },
    { z: 0.86, xy: stealthHexXY(0.36, 0.21, 0.27, 0.20, 0.0, -0.17), mat: pal.stripe },
    { z: 0.96, xy: stealthHexXY(0.34, 0.20, 0.25, 0.19, 0.0, -0.16), mat: pal.dark },
    { z: 1.08, xy: stealthHexXY(0.32, 0.185, 0.23, 0.18, 0.0, -0.155), mat: pal.stripe },
    { z: 1.18, xy: stealthHexXY(0.30, 0.17, 0.21, 0.17, 0.0, -0.15), mat: pal.dark },
    { z: 1.48, xy: stealthHexXY(0.24, 0.14, 0.16, 0.15, 0.0, -0.14) },
  ], true, true, pal.carbon);
  // Massive long 140 mm ASCALON smoothbore tube + perforated dark "pepperpot" muzzle brake (exact EMBT-140 ref!)
  gb.pushTransform([0, 0, 1.42], [Math.PI * 0.5, 0, 0]);
  gb.addCylinder(pal.base, 0.118, 0.142, 2.35, 16, 0, 1.18, 0);
  gb.addCylinder(pal.dark, 0.162, 0.162, 0.62, 16, 0, 2.55, 0);
  gb.addCylinder(pal.base, 0.098, 0.118, 1.65, 16, 0, 3.65, 0);
  // Heavy dark pepperpot perforated muzzle brake
  gb.addCylinder('tank_gun_steel', 0.132, 0.122, 0.72, 14, 0, 4.78, 0);
  gb.addCylinder('tank_gun_bore', 0.076, 0.076, 0.06, 12, 0, 5.15, 0);
  gb.popMatrix();
  for (let row = 0; row < 4; row++) {
    for (let k = 0; k < 6; k++) {
      const a = (k / 6) * Math.PI * 2 + row * 0.28;
      gb.addBox('tank_gun_bore', 0.032, 0.032, 0.032, Math.cos(a) * 0.126, Math.sin(a) * 0.126, 5.92 + row * 0.13);
    }
  }
  barrelRecoil.add(gb.build('ARC_GunBarrel', mats));

  const muzzleFlash = buildMuzzleFlash(mats, 6.72, 1.32);
  barrelRecoil.add(muzzleFlash);

  return finalizeTank(
    'arc-valkyrie',
    'ARC3',
    spec,
    hb.build('ARC_Hull', mats),
    skirtsGroup,
    turretPivot,
    gunPitchPivot,
    barrelRecoil,
    muzzleFlash,
    mats,
    { lengthM: 10.65, widthM: 3.76, recoilDist: 0.48, baseGunPitch: -0.045 },
    mode,
    skirtsOn,
    sweep
  );
}

// ===========================================================================
// 5. K3X SPECTRE — Hyundai Rotem K3 + PL-01 Full Stealth Origami Concept MBT!
// ===========================================================================
function buildK3Spectre(pal: TankPalette, mats: MaterialLibrary, mode: TankDriveMode, skirtsOn: boolean, sweep: boolean): BuiltTank {
  const spec: TrackSpec = {
    trackCenterX: 1.42,
    trackWidth: 0.60,
    linkPitch: 0.184,
    padThick: 0.066,
    linkStyle: 'ww2-chevron',
    hullSideX: 1.02,
    sprocket: { z: -2.74, y: 0.73, r: 0.33, teeth: 11, isRear: true },
    idler: { z: 2.78, y: 0.76, r: 0.30 },
    roadWheels: [2.06, 1.24, 0.42, -0.40, -1.22, -2.04].map((z) => ({
      z,
      y: 0.411,
      r: 0.345,
      style: 't34-spider',
    })),
    returnRollers: [
      { z: 1.48, y: 0.96, r: 0.088 },
      { z: 0.00, y: 0.96, r: 0.088 },
      { z: -1.48, y: 0.96, r: 0.088 },
    ],
    suspensionType: 'torsion-bar',
    armDir: 1,
    armLen: 0.35,
    maxSag: 0.024,
    maxDeflectUp: 0.23,
    maxDeflectDown: 0.09,
    paintMat: pal.base,
    darkPaintMat: pal.dark,
  };

  // --- Hull: Razor-Flat Hyundai K3 / PL-01 Full-Stealth Origami Chined Wedge! ---
  const hb = new MeshBatcher();
  // Lower central stealth tub (clipped steeply inward under the prow like the PL-01!)
  addSideProfile(
    hb,
    pal.carbon,
    [
      [-3.32, 0.56], [-3.62, 1.12], [-3.46, 1.38],
      [1.92, 1.38], [3.58, 1.18], [3.44, 0.84],
      [2.64, 0.48], [-2.56, 0.48],
    ],
    -1.04,
    1.04
  );
  // Crisp flat overhanging titanium-silver origami upper deck & sponsons with razor-sharp clipped prow!
  for (const s of [-1, 1] as const) {
    const x0 = Math.min(s * 1.02, s * 1.82);
    const x1 = Math.max(s * 1.02, s * 1.82);
    addSideProfile(
      hb,
      pal.base,
      [
        [-3.58, 1.18], [-3.42, 1.38], [1.92, 1.38],
        [3.42, 1.24], [3.60, 1.14], [3.32, 1.08], [2.98, 1.17],
      ],
      x0,
      x1
    );
    // Signature K3 subtle glowing electric-mint hydrogen fuel-cell status light bar on rear upper flank!
    hb.addBox(pal.carbon, 0.04, 0.09, 0.72, s * 1.82, 1.28, -2.62);
    hb.addBox(pal.stripe, 0.05, 0.045, 0.56, s * 1.82, 1.28, -2.62);
    hb.addBox('tank_taillight_red', 0.28, 0.045, 0.04, s * 1.42, 1.26, -3.56);
  }
  // Matte-carbon recessed front nose fascia bar + ultra-thin glowing white DRL eyebrow LED strips (exact K3 ref!)
  hb.addBox(pal.carbon, 3.38, 0.14, 0.08, 0, 1.14, 3.56);
  addStealthHeadlights(hb, 1.38, 1.21, 3.54, 0.58, 0.09, 0.08, 0.12, 'drl-strip');
  // Flush chamfered seamless upper stealth glacis armor slab (no messy clutter!)
  hb.pushTransform([0, 1.30, 2.66], [0.12, 0, 0]);
  addBeveledBox(hb, pal.base, 2.16, 0.06, 1.48, 0, 0.02, 0, 0.025, pal.base, pal.dark);
  hb.popMatrix();
  addCrewCapsuleHatches(hb, pal, 1.38, 1.88);
  // Subtle recessed dark hexagonal stealth armor insert on lower nose plate
  addAesaPanel(hb, pal.carbon, 0, 0.88, 3.48, 0.52, 0.26, 0.06, [0.34, 0, 0]);
  addEngineGrille(hb, pal.dark, 0, 1.38, -2.42, 1.86, 1.38, 10);
  addTurretRing(hb, 0, 1.38, 0.06, 1.16);

  // --- Toggleable K3 / PL-01 Continuous Interlocking-Hexagon Stealth Side Skirts! ---
  const sb = new MeshBatcher();
  for (const s of [-1, 1] as const) {
    const sx = s * 1.82;
    // Sleek slanted parallelogram main stealth backing panel (leaves lower 35% of treads & wheels visible!)
    addSideProfile(
      sb,
      pal.dark,
      [
        [3.12, 1.18], [2.46, 0.68], [-2.52, 0.68], [-3.22, 1.18],
      ],
      s === 1 ? 1.74 : -1.88,
      s === 1 ? 1.88 : -1.74
    );
    // Signature K3 row of bold tightly-fitted interlocking raised hexagon composite thermal-stealth tiles!
    for (let i = 0; i < 6; i++) {
      const hz = 1.98 - i * 0.72;
      addHexArmorTile(sb, pal.base, pal.carbon, sx + s * 0.04, 0.96, hz, s, 0.34, 0.25, 0.068);
      if (i < 5) {
        addHexArmorTile(sb, pal.dark, pal.carbon, sx + s * 0.035, 0.67, hz - 0.36, s, 0.25, 0.15, 0.052);
      }
    }
  }
  const skirtsGroup = sb.build('K3_SideSkirts', mats);

  // --- Turret: Full-Stealth Origami K3 / PL-01 Unmanned Wedge Turret + Triple Raised Hex Flank Tiles! ---
  const turretPivot = new THREE.Group();
  turretPivot.name = 'K3_TurretPivot';
  turretPivot.position.set(0, 1.46, 0.06);
  const tb = new MeshBatcher();

  // Razor-sharp sweeping stealth hexagon-diamond silhouette (exact K3 / PL-01 reference!)
  const k3Chine: Array<[number, number]> = [
    [-0.48, 1.98], [0.48, 1.98],
    [1.48, 1.06], [1.62, -0.26], [1.34, -1.78],
    [0.82, -2.52], [-0.82, -2.52],
    [-1.34, -1.78], [-1.62, -0.26], [-1.48, 1.06],
  ];
  addChinedShell(
    tb,
    pal.base,
    [
      { y: 0.00, xz: scaleXZ(k3Chine, 0.78, 0.88, -0.06), mat: pal.carbon },
      { y: 0.22, xz: k3Chine, mat: pal.dark },
      { y: 0.52, xz: scaleXZ(k3Chine, 0.76, 0.84, -0.10), mat: pal.base },
      { y: 0.62, xz: scaleXZ(k3Chine, 0.62, 0.74, -0.14), mat: pal.dark },
    ],
    pal.base,
    pal.carbon
  );

  for (const s of [-1, 1] as const) {
    // Signature K3 TRIPLE individual raised hexagon reactive/APS armor tiles hugging each sloped turret flank!
    for (let k = 0; k < 3; k++) {
      const hz = -0.32 - k * 0.62;
      const hx = s * (1.36 - k * 0.105);
      addHexArmorTile(tb, pal.base, pal.carbon, hx, 0.37, hz, s, 0.24, 0.22, 0.075, s * 0.48, -s * 0.18);
    }
    // Recessed diagonal dark front-cheek optic/laser-warning slit (exact PL-01 photo!)
    tb.pushTransform([s * 0.94, 0.38, 1.40], [-0.52, s * 0.76, 0]);
    tb.addBox(pal.carbon, 0.48, 0.09, 0.08, 0, 0, 0);
    tb.addBox(pal.optic, 0.32, 0.04, 0.025, 0, 0, 0.036);
    tb.popMatrix();
  }
  // Signature K3 geodesic faceted dark spherical EO dome + swept-back futuristic twin-shrouded stealth RWS!
  tb.addCylinder(pal.dark, 0.18, 0.22, 0.14, 8, -0.34, 0.66, 0.28);
  tb.addSphere(pal.carbon, 0.20, 8, 6, -0.34, 0.78, 0.28);
  tb.addBox(pal.optic, 0.12, 0.09, 0.04, -0.34, 0.78, 0.46);
  addStealthRWS(tb, 'twin-k3', pal, 0.08, 0.60, -0.92, 0);
  addWhipAntenna(tb, -0.68, 0.62, -2.06, 1.65);
  addWhipAntenna(tb, 0.68, 0.62, -2.06, 1.40);
  // Seamless deeply shadowed front mantlet channel
  addBeveledBox(tb, pal.carbon, 0.92, 0.44, 0.56, 0, 0.36, 1.74, 0.06);
  turretPivot.add(tb.build('K3_TurretHull', mats));

  // --- Main Gun: Iconic PL-01 / K3 Full-Length Faceted Polygonal Stealth Shroud + Diagonal Cooling Vents! ---
  const gunPitchPivot = new THREE.Group();
  gunPitchPivot.name = 'K3_GunPitch';
  gunPitchPivot.position.set(0, 0.36, 1.68);
  turretPivot.add(gunPitchPivot);

  const barrelRecoil = new THREE.Group();
  barrelRecoil.name = 'K3_BarrelRecoil';
  gunPitchPivot.add(barrelRecoil);

  const gb = new MeshBatcher();
  // Massive dramatic razor-sharp polygonal wedge thermal shroud extending 75% down the 130 mm barrel!
  addLoftedShroudZ(gb, pal.base, [
    { z: -0.18, xy: stealthHexXY(0.42, 0.30, 0.24, 0.24, 0.04, -0.18), mat: pal.dark },
    { z: 0.78, xy: stealthHexXY(0.32, 0.22, 0.18, 0.22, 0.04, -0.15), mat: pal.base },
    { z: 3.85, xy: stealthHexXY(0.19, 0.13, 0.11, 0.15, 0.03, -0.11), mat: pal.dark },
    { z: 4.12, xy: stealthHexXY(0.12, 0.08, 0.08, 0.10, 0.0, -0.09) },
  ], true, true, pal.carbon);
  // Crisp angled diagonal PL-01/K3 cooling-vent louvers & glowing mint gill slits matching exact shroud taper!
  for (const s of [-1, 1] as const) {
    for (let k = 0; k < 4; k++) {
      gb.pushTransform([s * (0.212 - k * 0.008), 0.035, 3.05 + k * 0.19], [0.48, -s * 0.042, 0]);
      gb.addBox(pal.carbon, 0.045, 0.19, 0.068, 0, 0, 0);
      gb.popMatrix();
    }
    for (let k = 0; k < 3; k++) {
      const gz = 0.88 + k * 0.18;
      const t = (gz - 0.78) / (3.85 - 0.78);
      const gx = 0.32 + (0.19 - 0.32) * t - 0.015;
      gb.pushTransform([s * gx, 0.035, gz], [-0.48, -s * 0.042, 0]);
      gb.addBox(pal.stripe, 0.036, 0.14, 0.048, 0, 0, 0);
      gb.popMatrix();
    }
  }
  // Exposed dark heavy ribbed multi-slot thermal muzzle brake (exact PL-01 reference!)
  gb.pushTransform([0, 0, 4.02], [Math.PI * 0.5, 0, 0]);
  gb.addCylinder('tank_gun_steel', 0.098, 0.108, 1.18, 12, 0, 0.59, 0);
  gb.addCylinder('tank_gun_bore', 0.068, 0.068, 0.06, 12, 0, 1.19, 0);
  gb.popMatrix();
  for (let k = 0; k < 7; k++) {
    gb.addBox('tank_gun_bore', 0.22, 0.055, 0.048, 0, 0, 4.38 + k * 0.105);
  }
  barrelRecoil.add(gb.build('K3_GunBarrel', mats));

  const muzzleFlash = buildMuzzleFlash(mats, 5.38, 1.20);
  barrelRecoil.add(muzzleFlash);

  return finalizeTank(
    'k3-spectre',
    'K3X',
    spec,
    hb.build('K3_Hull', mats),
    skirtsGroup,
    turretPivot,
    gunPitchPivot,
    barrelRecoil,
    muzzleFlash,
    mats,
    { lengthM: 10.18, widthM: 3.78, recoilDist: 0.44, baseGunPitch: -0.035 },
    mode,
    skirtsOn,
    sweep
  );
}

/** Public factory returning a fully rigged, articulated, glTF-exportable next-gen tank. */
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
    case 'arc-valkyrie':
      return buildArcValkyrie(pal, mats, mode, skirtsOn, sweep);
    case 'k3-spectre':
      return buildK3Spectre(pal, mats, mode, skirtsOn, sweep);
  }
}
