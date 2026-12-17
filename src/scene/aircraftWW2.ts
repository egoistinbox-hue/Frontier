import * as THREE from 'three';
import {
  addAirfoilWing,
  addDanglingCable,
  addLandingGear,
  addLoftedFuselage,
  addPropeller,
  addRadialEngine,
  addRoundel,
  addSurfaceWindshield,
  addTailFin,
  addWindowRow,
  getAircraftPalette,
  type FuselageStation,
} from './aircraftCommon';
import { createBreakableDeckGap, generateShipDamage } from './damage';
import { MeshBatcher, v3 } from './geom';
import type { MaterialLibrary } from './materials';
import { DEFAULT_DAMAGE, type AircraftVariant, type DamageConfig } from './types';

/**
 * WW2 Single-Engine Prop Fighter (P-51 Mustang / Spitfire hybrid, 9.8 m long, 11.2 m span).
 * Sleek sculpted elliptical fuselage, ventral radiator scoop, teardrop bubble canopy,
 * tapered low wings (one snapped exposing ribs/spars), wing cannon stubs, 12-stack exhausts,
 * huge tapered nose spinner with 4-blade bent yellow-tipped prop, & RAF/US roundels.
 */
export function buildWW2Fighter(
  mats: MaterialLibrary,
  variant: AircraftVariant,
  damage: DamageConfig = DEFAULT_DAMAGE
): THREE.Group {
  const b = new MeshBatcher();
  const pal = getAircraftPalette(variant, 'olive');
  const root = new THREE.Group();
  root.name = `Aircraft_WW2_Fighter_${variant}`;

  const stations: FuselageStation[] = [
    { u: 0.00, z: -5.2, cy: 1.05, rx: 0.09, ryTop: 0.34, ryBot: 0.24 },
    { u: 0.24, z: -2.8, cy: 1.02, rx: 0.34, ryTop: 0.56, ryBot: 0.44 },
    { u: 0.50, z: -0.2, cy: 1.02, rx: 0.54, ryTop: 0.68, ryBot: 0.58 },
    { u: 0.72, z: 2.0,  cy: 1.04, rx: 0.56, ryTop: 0.70, ryBot: 0.62 },
    { u: 0.92, z: 3.9,  cy: 1.04, rx: 0.44, ryTop: 0.48, ryBot: 0.44 },
    { u: 1.00, z: 4.55, cy: 1.04, rx: 0.34, ryTop: 0.34, ryBot: 0.34 },
  ];
  const zones = generateShipDamage('ww2-fighter', damage, undefined, 3, [0.16, 0.80], [0.28, 0.82], 0.95);
  addLoftedFuselage(b, stations, zones, pal, {
    nu: 26,
    nv: 14,
    thickness: 0.055,
    stripeV: [0.40, 0.46],
    bellyV: 0.32,
    ringCount: 12,
    stringerCount: 4,
    floorV: 0.28,
    severity: damage.severity,
    weatherSeed: 303 + damage.seed,
  });

  // Iconic Mustang ventral chin/belly radiator scoop
  const scoopPoly = MeshBatcher.roundedSuperstructurePoly(0.34, 0.26, -1.75, 0.65, 0.14, 0.12, 3);
  b.addExtrudedPoly(pal.belly, scoopPoly, 0.14, 0.58, true, true, true);
  b.addBox('interior_void', 0.44, 0.32, 0.12, 0, 0.36, 0.64);

  // Teardrop glass bubble canopy (slid partially open) + armor seat & headrest
  b.pushTransform([0, 1.56, -0.35], [Math.PI * 0.5, 0, 0]);
  b.addLathe(
    'glass_dark',
    [
      [0.02, -1.25],
      [0.24, -0.82],
      [0.42, -0.25],
      [0.44, 0.38],
      [0.32, 0.88],
      [0.02, 1.22],
    ],
    14,
    false,
    false
  );
  b.popMatrix();
  // Canopy bow frames
  b.pushTransform([0, 1.72, 0.12], [0.25, 0, 0]);
  b.addTorus(pal.skinA, 0.42, 0.032, 14, 6, Math.PI);
  b.popMatrix();

  // Huge tapered P-51 spinner + 4-blade bent yellow-tipped propeller
  addPropeller(b, v3(0, 1.04, 4.68), 1.62, 4, pal.prop, pal.stripe, pal.propTip, {
    spinnerLen: 0.78,
    spinnerR: 0.34,
    bentSeed: 34 + damage.seed,
    yawOffset: 0.78,
  });

  // 6-per-side stubby exhaust stacks
  for (const side of [-1, 1] as const) {
    for (let i = 0; i < 6; i++) {
      b.pushTransform([side * (0.48 - i * 0.015), 1.22, 2.25 + i * 0.28], [0.1, side * 0.45, side * Math.PI * 0.5]);
      b.addCylinder('air_exhaust_hot', 0.042, 0.048, 0.18, 6);
      b.popMatrix();
    }
    // Tapered low laminar-flow wing with slight dihedral (port snapped at 0.70!)
    addAirfoilWing(b, {
      side,
      root: v3(side * 0.46, 0.62, 1.25),
      span: 5.25,
      rootChord: 2.38,
      tipChord: 1.02,
      sweepZ: -0.45,
      dihedralY: 0.42,
      thickness: 0.12,
      camber: 0.022,
      skinMat: pal.skinA,
      ribMat: pal.rib,
      snapFrac: side === 1 ? 0.70 : 1.0,
      droopY: side === 1 ? -0.52 : -0.05,
      flapDeflect: true,
    });
    // Triple .50-cal wing gun stubs
    for (const gx of [1.85, 2.08, 2.31]) {
      b.pushTransform([side * gx, 0.76, 1.72], [Math.PI * 0.5, 0, 0]);
      b.addCylinder('air_prop_black', 0.025, 0.028, 0.36, 6);
      b.popMatrix();
    }
    if (side === -1) {
      addRoundel(b, v3(-3.35, 1.02, 0.65), [0, 0, 0.08], 0.58);
    }
    addRoundel(b, v3(side * 0.39, 1.04, -2.05), [0, side * 0.10, -side * Math.PI * 0.5], 0.30);

    // Horizontal stabilizer
    addAirfoilWing(b, {
      side,
      root: v3(0, 1.15, -4.65),
      span: 1.82,
      rootChord: 1.05,
      tipChord: 0.54,
      sweepZ: -0.22,
      dihedralY: 0,
      thickness: 0.085,
      camber: 0,
      skinMat: pal.skinB,
      ribMat: pal.rib,
    });
  }

  // Swept vertical fin with dorsal fillet
  addTailFin(b, v3(0, 1.25, -4.45), 1.72, 1.62, 0.68, -0.45, pal.skinA, pal.rib);

  // Collapsed/extended main landing gear
  addLandingGear(b, v3(-1.42, 0.56, 1.55), 1.08, 0.36, 0.14, 1, pal.belly, pal.tire, pal.dull, [-0.15, 0, 0.25]);
  addLandingGear(b, v3(1.42, 0.56, 1.55), 0.72, 0.36, 0.14, 1, pal.belly, pal.tire, pal.dull, [0.35, 0, -0.95]);

  root.add(b.build('WW2_Fighter_Mesh', mats));
  root.userData.tunnelPortal = null;
  return root;
}

/**
 * WW2 Twin-Engine Transport (Douglas C-47 Skytrain / DC-3 — inspired by Reference Image 1!).
 * 19.6 m long, 29.0 m wingspan. Rounded bulbous aluminum nose, stepped 6-pane V-windshield,
 * dorsal glass astrodome bubble, olive-drab & ochre/rust mottled camo over bare silver belly,
 * twin sculpted 9-cylinder radial cowlings with 3-blade chipped black bent propellers,
 * swept tapered low wings, square cabin windows, & raceable through-cabin breach tunnel!
 */
export function buildWW2Transport(
  mats: MaterialLibrary,
  variant: AircraftVariant,
  damage: DamageConfig = DEFAULT_DAMAGE
): THREE.Group {
  const b = new MeshBatcher();
  const pal = getAircraftPalette(variant, 'olive');
  const root = new THREE.Group();
  root.name = `Aircraft_WW2_C47_${variant}`;
  const LEN = 19.6;

  const stations: FuselageStation[] = [
    { u: 0.00, z: -9.8, cy: 1.55, rx: 0.16, ryTop: 0.42, ryBot: 0.32 },
    { u: 0.20, z: -5.9, cy: 1.52, rx: 0.78, ryTop: 0.96, ryBot: 0.78 },
    { u: 0.45, z: -1.0, cy: 1.55, rx: 1.24, ryTop: 1.48, ryBot: 1.26 },
    { u: 0.72, z: 4.3,  cy: 1.55, rx: 1.26, ryTop: 1.48, ryBot: 1.26 },
    { u: 0.85, z: 6.85, cy: 1.48, rx: 1.12, ryTop: 1.24, ryBot: 1.14 }, // cockpit step
    { u: 0.94, z: 8.65, cy: 1.30, rx: 0.78, ryTop: 0.76, ryBot: 0.74 }, // classic bulbous DC-3 nose
    { u: 0.985, z: 9.52, cy: 1.26, rx: 0.40, ryTop: 0.38, ryBot: 0.38 },
    { u: 1.00, z: 9.8,  cy: 1.26, rx: 0.08, ryTop: 0.08, ryBot: 0.08 },
  ];

  // Drive-through / walk-through cargo cabin tunnel at u=0.45 (well-proportioned past wing trailing edge!)
  const zones = generateShipDamage(
    'ww2-c47',
    damage,
    { u: 0.45, v: 0.50, ru: 0.088, rv: 0.38, uJitter: 0.014 },
    3,
    [0.18, 0.80],
    [0.34, 0.84],
    0.85
  );
  const tun = zones[0];
  const tunZ = (tun.u - 0.5) * LEN;

  const ev = addLoftedFuselage(b, stations, zones, pal, {
    nu: 36,
    nv: 16,
    thickness: 0.075,
    stripeV: null,
    bellyV: 0.36,
    ringCount: 20,
    stringerCount: 6,
    floorV: 0.24,
    floorHoleU: [0.60, 0.70],
    camoScale: 5.4, // bold olive + ochre camo patches matching Ref 1!
    weatherAmount: 0.48,
    severity: damage.severity,
    weatherSeed: 407 + damage.seed,
  });

  // Stepped 6-pane DC-3 V-windshield (strictly proud of the lofted nose!) + dorsal astrodome bubble (Ref 1!)
  addSurfaceWindshield(
    b,
    ev.evalPt,
    [
      { u: 0.875, v: 0.84, w: 0.48, h: 0.34 },
      { u: 0.855, v: 0.72, w: 0.52, h: 0.32 },
      { u: 0.825, v: 0.68, w: 0.44, h: 0.30 },
    ],
    'glass_dark',
    pal.dull,
    0.035
  );
  // Dorsal glass astrodome dome (signature detail in Ref 1!)
  b.pushTransform([0, 2.90, 5.45]);
  b.addCylinder('air_alu_dull', 0.34, 0.38, 0.10, 12);
  b.addSphere('glass_dark', 0.29, 10, 7, 0, 0.06, 0);
  b.popMatrix();
  // Chin Pitot/ADF mast beneath nose
  b.addTube('air_alu_bare', [v3(0.32, 0.68, 8.2), v3(0.32, 0.08, 8.1), v3(0.32, 0.08, 7.82)], 0.028, 5);

  // Iconic DC-3 square passenger cabin windows along both flanks
  addWindowRow(b, ev.evalPt, zones, 0.26, 0.76, 0.58, 7, 0.46, 0.42, 'glass_dark', 0.04);

  // Classic sweeping DC-3 low wings + twin 9-cylinder radial engines + 3-blade chipped black props!
  for (const side of [-1, 1] as const) {
    addAirfoilWing(b, {
      side,
      root: v3(side * 1.15, 0.78, 3.65),
      span: 13.4,
      rootChord: 4.15,
      tipChord: 1.55,
      sweepZ: -2.45,
      dihedralY: 0.95,
      thickness: 0.13,
      camber: 0.028,
      skinMat: side === 1 ? pal.skinA : pal.skinB,
      ribMat: pal.rib,
      snapFrac: side === 1 ? 0.62 : 0.88,
      droopY: side === 1 ? -0.95 : -0.35,
      flapDeflect: true,
    });
    // Elongated radial engine nacelle pod at |x| = 2.85
    const ex = side * 2.85;
    addRadialEngine(b, v3(ex, 1.05, 6.25), 0.76, 1.95, pal.belly, 'air_alu_dark', 9);
    addPropeller(b, v3(ex, 1.05, 6.48), 1.95, 3, pal.prop, 'air_alu_dull', pal.propTip, {
      spinnerLen: 0.26,
      spinnerR: 0.20,
      bentSeed: 88 + side * 13 + damage.seed,
      yawOffset: side === 1 ? 0.22 : -0.48,
    });
    // Hanging snapped wing cable
    if (side === 1) {
      addDanglingCable(b, v3(9.2, 0.9, 1.9), v3(10.1, -0.3, 1.4), 0.45, 0.024);
    }
    // Classic rounded DC-3 horizontal stabilizer
    addAirfoilWing(b, {
      side,
      root: v3(0, 1.62, -8.55),
      span: 3.95,
      rootChord: 1.92,
      tipChord: 0.92,
      sweepZ: -0.78,
      dihedralY: 0.06,
      thickness: 0.09,
      camber: 0,
      skinMat: pal.skinA,
      ribMat: pal.rib,
    });
    // Half-retracted DC-3 main tire protruding under each engine nacelle!
    addLandingGear(
      b,
      v3(ex, 0.58, 4.95),
      0.85,
      0.56,
      0.24,
      1,
      pal.dull,
      pal.tire,
      pal.belly,
      [0.25, 0, side * 0.14]
    );
  }

  // Tall rounded DC-3 vertical fin & dorsal fillet
  addTailFin(b, v3(0, 1.85, -7.85), 3.25, 3.35, 1.25, -0.95, pal.skinA, pal.rib, { snapFrac: 0.92 });

  // Flush interior tunnel floor slab & breakable cargo-floor hatch
  b.addBox('air_alu_dark', 2.15, 0.12, tun.ru * LEN * 1.85, 0, 0.62, tunZ);
  root.add(
    createBreakableDeckGap(
      mats,
      `c47_floor_${damage.seed}`,
      root.name,
      v3(0, 0.68, 2.9),
      1.65,
      1.85,
      'steel-grate',
      variant === 'ocean' ? 'ocean' : 'desert',
      4700 + damage.seed
    )
  );
  root.add(b.build('WW2_C47_Mesh', mats));
  root.userData.tunnelPortal = {
    id: `c47_tunnel_${damage.seed}`,
    ship: root.name,
    kind: 'tunnel' as const,
    entry: [3.2, 0.85, tunZ],
    center: [0, 0.85, tunZ],
    exit: [-3.2, 0.85, tunZ],
    width: tun.ru * LEN * 1.75,
    height: 2.3,
  };
  return root;
}
