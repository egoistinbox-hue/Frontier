import * as THREE from 'three';
import {
  addCabinDoor,
  addLoftedFuselage,
  addSculptedCockpit,
  addWindowRow,
  cockpitHoleFromPanes,
  getAircraftPalette,
  type CockpitPaneSpec,
  type FuselageStation,
} from './aircraftCommon';
import { createBreakableDeckGap, generateShipDamage } from './damage';
import { MeshBatcher } from './geom';
import type { MaterialLibrary } from './materials';
import { clamp, lerp } from './rng';
import { instantiateSolidArcGroup } from './solidArcLoader';
import { DEFAULT_DAMAGE, type AircraftVariant, type DamageConfig } from './types';

/**
 * WW2 Single-Engine Prop Fighter (North American P-51D Mustang — 9.83 m long, 11.28 m span).
 * Authored parametrically in SolidArc CAD (`cad/planes/p51d_mustang.py` -> `public/cad/p51d_mustang.glb`)
 * with Packard Merlin V-12 cowling, yellow theater nose band, razor-sharp D-Day invasion stripes,
 * conformal matte anti-glare deck, sculpted ventral Meredith-effect radiator scoop, 6-per-side swept
 * shrouded exhaust stacks, blown teardrop bubble canopy with fitted bow arch & curved sill, laminar
 * cleaved wings with 6× .50-cal Brownings, 75-gal drop tank, parabolic spinner with 4-blade cuffed
 * Hamilton Standard prop, plane-fitted roundels, and cleaved dorsal-fillet empennage.
 */
export function buildWW2Fighter(
  mats: MaterialLibrary,
  variant: AircraftVariant,
  _damage: DamageConfig = DEFAULT_DAMAGE
): THREE.Group {
  const pal = getAircraftPalette(variant, 'olive');
  const root = new THREE.Group();
  root.name = `Aircraft_WW2_Fighter_${variant}`;
  root.add(instantiateSolidArcGroup('p51d_mustang', ['Body'], mats, pal, `${root.name}_CAD`));
  return root;
}

/**
 * WW2 Twin-Radial Transport (Douglas C-47 Skytrain / DC-3 — 19.66 m long, 29.11 m span).
 * Hybrid precision assembly:
 * - Hollow SDF-damaged cabin fuselage (exact Hermite stations, transverse ribs/stringers, 6-pane
 *   recessed V-windshield, rounded-corner horizontal cabin windows, double paratroop cargo door,
 *   drive-through tunnel portal, & breakable cabin-floor hatch).
 * - All exterior aerodynamic & mechanical assemblies authored parametrically in SolidArc CAD
 *   (`cad/planes/douglas_c47.py` -> `public/cad/douglas_c47.glb`): strongly-swept cleaved DC-3 wings
 *   with de-icer boots, twin 14-cylinder R-1830 Twin Wasp radials in NACA cowls with scalloped cowl
 *   flaps, 3-blade Hamilton Standard Hydromatic props, twin-fork main gear, tailwheel, dorsal glass
 *   astrodome, chin ADF mast, Karman belly fairing, avionics, and rounded cleaved tailfin.
 */
export function buildWW2Transport(
  mats: MaterialLibrary,
  variant: AircraftVariant,
  damage: DamageConfig = DEFAULT_DAMAGE
): THREE.Group {
  const pal = getAircraftPalette(variant, 'olive');
  const root = new THREE.Group();
  root.name = `Aircraft_WW2_C47_${variant}`;
  const b = new MeshBatcher();

  const LEN = 19.66;
  const stations: FuselageStation[] = [
    { u: 0.00,  z: -9.83, cy: 1.62, rx: 0.14, ryTop: 0.42, ryBot: 0.30 },
    { u: 0.16,  z: -6.68, cy: 1.60, rx: 0.68, ryTop: 0.96, ryBot: 0.72 },
    { u: 0.36,  z: -2.75, cy: 1.62, rx: 1.16, ryTop: 1.44, ryBot: 1.22 },
    { u: 0.72,  z: 4.32,  cy: 1.62, rx: 1.26, ryTop: 1.52, ryBot: 1.28, shoulder: 0.04 },
    { u: 0.80,  z: 5.90,  cy: 1.58, rx: 1.22, ryTop: 1.46, ryBot: 1.24 },
    { u: 0.855, z: 6.98,  cy: 1.50, rx: 1.10, ryTop: 1.18, ryBot: 1.16 },
    { u: 0.905, z: 7.96,  cy: 1.38, rx: 0.94, ryTop: 0.78, ryBot: 0.98 },
    { u: 0.948, z: 8.80,  cy: 1.33, rx: 0.78, ryTop: 0.70, ryBot: 0.78 },
    { u: 0.978, z: 9.40,  cy: 1.31, rx: 0.52, ryTop: 0.48, ryBot: 0.52 },
    { u: 0.994, z: 9.71,  cy: 1.30, rx: 0.26, ryTop: 0.24, ryBot: 0.26 },
    { u: 1.00,  z: 9.83,  cy: 1.30, rx: 0.02, ryTop: 0.02, ryBot: 0.02 },
  ];

  const zones = generateShipDamage(
    'ww2-c47',
    damage,
    { u: 0.44, v: 0.50, ru: 0.072, rv: 0.36, uJitter: 0.012 },
    2,
    [0.20, 0.72],
    [0.40, 0.82],
    0.72
  );
  const tun = zones[0];
  const tunZ = (tun.u - 0.5) * LEN;

  const panes: CockpitPaneSpec[] = [
    { bl: [0.892, 0.97], br: [0.876, 0.78], tr: [0.848, 0.83], tl: [0.858, 0.97], wiper: true },
    { bl: [0.876, 0.78], br: [0.850, 0.66], tr: [0.834, 0.76], tl: [0.848, 0.83] },
    { bl: [0.850, 0.66], br: [0.822, 0.68], tr: [0.818, 0.77], tl: [0.834, 0.76] },
  ];

  const ev = addLoftedFuselage(b, stations, zones, pal, {
    nu: 108,
    nv: 42,
    thickness: 0.075,
    stripeV: null,
    bellyV: (u) => lerp(0.32, 0.38, clamp((u - 0.7) * 3, 0, 1)),
    cockpitHole: cockpitHoleFromPanes(panes),
    radomeSeamU: 0.945,
    panelRingCount: 0,
    ringCount: 30,
    stringerCount: 10,
    stringerUMax: 0.84,
    floorV: 0.24,
    floorHoleU: [0.60, 0.66],
    panelVariation: false,
    severity: damage.severity,
    customMat: (u, v) => {
      if (v > 0.36) {
        // Stop cleanly behind radomeSeamU=0.945 with tapered crown width (no blocky overhang)
        if (u > 0.896 && u < 0.944 && v > 0.78) return 'air_alu_dark';
        if (u > 0.67 && u < 0.73) return 'air_ochre';
        if (u > 0.16 && u < 0.21) return 'air_prop_yellow';
      }
      return null;
    },
  });

  addSculptedCockpit(b, ev, panes, pal, {
    depth: 0.20,
    collarWidth: 0.072,
    frameMat: pal.skinA,
    interiorU: 0.845,
    floorY: 1.48,
    cornerFrac: 0.22,
  });

  addWindowRow(b, ev, zones, 0.28, 0.77, 0.58, 7, 0.46, 0.36, pal.glass, false, 47 + damage.seed, {
    shape: 'rounded-rect',
    shades: false,
    cornerRatio: 0.44,
    bezelMat: 'air_alu_dull',
  });
  addCabinDoor(b, ev, zones, 0.24, 0.48, 1, 1.24, 1.04, pal, { doorStyle: 'cargo', cornerRatio: 0.22 });

  b.addBox('air_alu_dark', 2.25, 0.12, tun.ru * LEN * 1.9, 0, 0.72, tunZ);
  root.add(b.build(`${root.name}_HullMesh`, mats));
  root.add(instantiateSolidArcGroup('douglas_c47', ['Airframe'], mats, pal, `${root.name}_CAD`));
  root.add(
    createBreakableDeckGap(
      mats,
      `c47_floor_${damage.seed}`,
      root.name,
      new THREE.Vector3(0, 0.78, (0.63 - 0.5) * LEN),
      1.85,
      1.75,
      'steel-grate',
      variant === 'ocean' ? 'ocean' : 'desert',
      damage.seed + 47
    )
  );
  root.userData.tunnelPortal = {
    id: `c47_tunnel_${damage.seed}`,
    ship: root.name,
    kind: 'tunnel' as const,
    entry: [3.0, 0.78, tunZ] as [number, number, number],
    center: [0, 0.78, tunZ] as [number, number, number],
    exit: [-3.0, 0.78, tunZ] as [number, number, number],
    width: Math.max(3.6, tun.ru * LEN * 2.0),
    height: 2.38,
  };
  return root;
}
