import * as THREE from 'three';
import {
  addAirfoilWing,
  addAirframeAvionics,
  addCabinDoor,
  addDanglingCable,
  addKarmanFairing,
  addLandingGear,
  addLoftedFuselage,
  addPropeller,
  addSculptedCockpit,
  addTailFin,
  addWindowRow,
  cockpitHoleFromPanes,
  getAircraftPalette,
  type CockpitPaneSpec,
  type FuselageStation,
} from './aircraftCommon';
import { createBreakableDeckGap, generateShipDamage } from './damage';
import { MeshBatcher, v3, type Vec3 } from './geom';
import type { MaterialLibrary } from './materials';
import { lerp } from './rng';
import { DEFAULT_DAMAGE, type AircraftVariant, type DamageConfig } from './types';

/**
 * Current Modern 5th-Gen Twin-Tail Stealth Fighter Jet (F-22A Raptor — matching real Raptor photo!).
 * 18.9 m long, 13.56 m wingspan.
 * - Razor-crisp diamond-chined blended-wing-body fuselage (sharp continuous chine line, V-keeled nose, twin-engine spine humps)
 * - Huge outward-canted parallelogram/caret diverterless supersonic intakes (DSI) with deep dark S-duct tunnels!
 * - High-gloss gold-tinted frameless blown teardrop canopy over real ACES II ejection seat, HUD combiner & cockpit tub
 * - 42° swept clipped-diamond main wings with lighter sawtooth RAM edge tape, flaperons & leading-edge flaps
 * - Canted twin 28° outward-angled vertical stabilizers (matching intake angle!) — one snapped exposing composite spars
 * - Iconic flat 2D rectangular thrust-vectoring serrated titanium exhaust nozzles + open belly weapon bay with AMRAAM/AIM-9X!
 */
export function buildFighterJet(mats: MaterialLibrary, variant: AircraftVariant, damage: DamageConfig = DEFAULT_DAMAGE): THREE.Group {
  const pal = getAircraftPalette(variant, 'stealth');
  const root = new THREE.Group();
  root.name = `Aircraft_Stealth_Fighter_${variant}`;
  const b = new MeshBatcher();

  const stations: FuselageStation[] = [
    { u: 0.00, z: -9.4, cy: 1.15, rx: 1.25, ryTop: 0.56, ryBot: 0.42, chine: 0.85, chineV: 0.44, flatBot: 0.8 },
    { u: 0.20, z: -5.6, cy: 1.18, rx: 1.56, ryTop: 0.72, ryBot: 0.50, chine: 0.90, chineV: 0.44, flatBot: 0.75 },
    { u: 0.46, z: -0.7, cy: 1.18, rx: 1.66, ryTop: 0.78, ryBot: 0.52, chine: 0.92, chineV: 0.44, flatBot: 0.7 },
    { u: 0.64, z: 2.7,  cy: 1.16, rx: 1.48, ryTop: 0.76, ryBot: 0.52, chine: 0.94, chineV: 0.45, flatBot: 0.5 },
    { u: 0.78, z: 5.3,  cy: 1.12, rx: 1.08, ryTop: 0.62, ryBot: 0.50, chine: 0.96, chineV: 0.46 },
    { u: 0.90, z: 7.55, cy: 1.06, rx: 0.60, ryTop: 0.36, ryBot: 0.36, chine: 0.98, chineV: 0.47 },
    { u: 0.97, z: 8.85, cy: 1.02, rx: 0.20, ryTop: 0.14, ryBot: 0.14, chine: 0.98, chineV: 0.47 },
    { u: 1.00, z: 9.4,  cy: 1.00, rx: 0.02, ryTop: 0.02, ryBot: 0.02, chine: 1.0, chineV: 0.47 },
  ];

  const zones = generateShipDamage('fighter-jet', damage, undefined, 2, [0.18, 0.72], [0.48, 0.88], 0.68);
  addLoftedFuselage(b, stations, zones, pal, {
    nu: 72,
    nv: 26,
    thickness: 0.065,
    stripeV: null,
    bellyV: 0.22,
    radomeSeamU: 0.82,
    radomeMat: 'air_stealth_ram',
    panelRingCount: 0,
    ringCount: 16,
    stringerCount: 8,
    stringerUMax: 0.80,
    floorV: null,
    panelVariation: false,
    severity: damage.severity,
    // Crisp Raptor stealth silhouette with subtle lighter RAM chine edge tape!
    customMat: (u, v) => {
      if (Math.abs(v - 0.46) < 0.032 && u > 0.10 && u < 0.82) return 'air_stealth_ram';
      return null;
    },
  });

  // Twin side-by-side F119 engine dorsal fairing humps blending seamlessly into the rear fuselage!
  for (const side of [-1, 1] as const) {
    addKarmanFairing(b, v3(side * 0.68, 1.62, -4.6), 0.72, 0.78, 8.8, pal.skinA);
    // Crisp lighter RAM dorsal refueling/access diamond panel
    b.pushTransform([side * 0.72, 1.98, -1.8], [0, side * 0.12, 0]);
    b.addBox('air_stealth_ram', 0.48, 0.03, 1.65);
    b.popMatrix();
  }
  // Centerline dorsal aerial refueling slipway door & subtle spine ridge
  b.addBox('air_stealth_dark', 0.36, 0.04, 1.25, 0, 1.96, -0.4);
  b.addBox('air_stealth_ram', 0.44, 0.025, 1.38, 0, 1.95, -0.4);

  // Sleek recessed cockpit tub + HUD combiner + ACES II ejection seat + convex glossy gold-tinted frameless canopy!
  b.pushTransform([0, 1.50, 3.85]);
  b.addBox('interior_void', 0.72, 0.28, 2.75, 0, -0.04, 0);
  b.addBox('air_cockpit_dash', 0.64, 0.24, 0.62, 0, 0.10, 0.98);
  // HUD combiner glass frame + angled ACES II ejection seat tucked cleanly INSIDE the gold canopy bubble!
  b.pushTransform([0, 0.30, 1.04], [-0.55, 0, 0]);
  b.addBox('air_gunmetal', 0.22, 0.03, 0.22);
  b.addBox('air_cockpit_glass', 0.17, 0.015, 0.18, 0, 0.015, 0);
  b.popMatrix();
  b.pushTransform([0, 0.26, 0.04], [-0.36, 0, 0]);
  b.addBox('air_gunmetal', 0.42, 0.62, 0.18);
  b.addBox('air_cockpit_dash', 0.34, 0.18, 0.12, 0, 0.26, 0.06);
  b.popMatrix();
  // Smooth convex outward-wound teardrop lofted frameless blown gold-tinted canopy!
  const canRings: Vec3[][] = [];
  const cSegs = 22;
  for (let i = 0; i <= 12; i++) {
    const t = i / 12;
    const z = lerp(-1.82, 1.72, t);
    const rx = Math.max(0.03, 0.50 * Math.pow(Math.sin(t * Math.PI), 0.50) * lerp(0.90, 1.0, t));
    const ry = Math.max(0.03, 0.72 * Math.pow(Math.sin(Math.pow(t, 0.78) * Math.PI), 0.58));
    const pts: Vec3[] = [];
    for (let k = 0; k < cSegs; k++) {
      const a = (k / cSegs) * Math.PI * 2;
      const py = Math.sin(a) >= 0 ? Math.sin(a) * ry : Math.sin(a) * ry * 0.16;
      pts.push({ x: Math.cos(a) * rx, y: 0.12 + py, z });
    }
    canRings.push(pts);
  }
  b.addLoftRings('air_canopy_gold', canRings, true, true, true, true, 'air_stealth_dark', 'air_stealth_dark');
  b.popMatrix();

  // HUGE outward-canted parallelogram/caret DSI engine intakes tucked tight under the wing-root chine (matching F-22 photo!)
  for (const side of [-1, 1] as const) {
    const makeIntakeRing = (z: number, xIn: number, xOut: number, yBot: number, yTop: number, cant: number): Vec3[] => {
      const raw: Array<[number, number]> = [
        [side * xIn, yBot],
        [side * xOut, yBot + 0.10],
        [side * (xOut + cant), yTop],
        [side * (xIn + cant * 0.45), yTop + 0.06],
      ];
      if (side < 0) raw.reverse();
      return raw.map(([px, py]) => ({ x: px, y: py, z }));
    };
    const rFwd = makeIntakeRing(3.15, 0.82, 1.72, 0.62, 1.48, 0.34);
    const rMid = makeIntakeRing(0.85, 0.92, 1.92, 0.64, 1.54, 0.30);
    const rAft = makeIntakeRing(-4.2, 0.72, 1.38, 0.78, 1.48, 0.14);
    b.addLoftRings(pal.skinA, [rAft, rMid, rFwd], false, true, true, false, pal.skinA, 'interior_void');
    // Forward-swept dark diamond caret lip + deep black S-duct intake void!
    const lipFwd = makeIntakeRing(3.55, 0.84, 1.74, 0.62, 1.54, 0.36);
    b.addLoftRings('air_stealth_ram', [rFwd, lipFwd], false, true, false, false);
    const voidRing = makeIntakeRing(3.05, 0.88, 1.66, 0.68, 1.44, 0.32);
    b.addFlatQuad('interior_void', voidRing[0], voidRing[1], voidRing[2], voidRing[3]);
    // Splitter-gap boundary-layer diverter plate tucked against fuselage flank
    b.addBox('air_stealth_dark', 0.14, 0.78, 0.65, side * 0.76, 1.05, 3.0);

    // 42° swept clipped-diamond Raptor main wings with lighter RAM leading-edge tape!
    addAirfoilWing(b, {
      side,
      root: v3(side * 1.42, 1.24, 0.35),
      span: 5.38,
      rootChord: 6.25,
      tipChord: 1.18,
      sweepZ: -2.95,
      dihedralY: -0.22,
      thickness: 0.052,
      camber: 0.008,
      skinMat: pal.skinA,
      ribMat: pal.rib,
      leadingEdgeMat: 'air_stealth_ram',
      snapFrac: side === -1 ? 0.78 : 1.0,
      roundedTip: false,
      flapDeflect: true,
      airfoilSegs: 16,
    });

    // Iconic outward-canted (28° = 0.49 rad) F-22 twin vertical fins matching intake angle!
    addTailFin(b, v3(side * 1.16, 1.48, -5.65), 3.18, 3.35, 1.02, -1.92, pal.skinA, pal.rib, {
      cantRad: side * 0.49,
      snapFrac: side === 1 ? 0.64 : 1.0,
      dorsalFillet: true,
      roundedTip: false,
      leadingEdgeMat: 'air_stealth_ram',
      beacon: side === -1,
    });

    // All-moving canted diamond stabilators
    addAirfoilWing(b, {
      side,
      root: v3(side * 1.18, 1.08, -7.25),
      span: 2.95,
      rootChord: 2.35,
      tipChord: 0.56,
      sweepZ: -1.45,
      dihedralY: -0.06,
      thickness: 0.048,
      camber: 0,
      skinMat: pal.skinA,
      ribMat: pal.rib,
      leadingEdgeMat: 'air_stealth_ram',
      roundedTip: false,
      airfoilSegs: 14,
    });

    // Iconic flat 2D rectangular thrust-vectoring serrated titanium exhaust nozzle!
    b.pushTransform([side * 0.68, 1.16, -9.25]);
    b.addBox('air_titanium', 1.16, 0.74, 0.92);
    b.addBox('interior_void', 0.98, 0.46, 0.98);
    // Upper & lower movable pitch-vectoring paddles with sawtooth edges!
    for (const py of [-1, 1]) {
      b.pushTransform([0, py * 0.34, -0.58], [py * 0.14, 0, 0]);
      b.addBox('air_exhaust_hot', 1.12, 0.10, 0.62);
      b.addBox('air_titanium', 1.04, 0.04, 0.48, 0, py * 0.05, 0.04);
      b.popMatrix();
    }
    b.addBox('air_exhaust_hot', 0.14, 0.68, 1.05, -0.54, 0, -0.22);
    b.addBox('air_exhaust_hot', 0.14, 0.68, 1.05, 0.54, 0, -0.22);
    b.popMatrix();

    // Open side/main stealth weapon bay with AIM-120 AMRAAM & AIM-9X Sidewinder!
    b.pushTransform([side * 1.15, 0.58, -1.65], [0, 0, side * 1.15]);
    b.addBox(pal.skinB, 0.06, 0.68, 3.65);
    b.addBox('air_white', 0.04, 0.62, 3.45, -side * 0.02, 0, 0);
    b.popMatrix();
    b.pushTransform([side * 0.72, 0.54, -1.55], [Math.PI * 0.5, 0, 0]);
    b.addCylinder('air_white', 0.088, 0.088, 3.45, 10);
    b.addCylinder('air_gunmetal', 0.086, 0.01, 0.36, 10, 0, 1.9, 0);
    b.addBox('air_gunmetal', 0.46, 0.28, 0.02, 0, -0.1, 0);
    b.addBox('air_gunmetal', 0.48, 0.26, 0.02, 0, -1.45, 0);
    b.popMatrix();
  }

  // Collapsed single-tire C-fork nose gear with dual chrome taxi lamps & ribbed bay door (matching F-22 photo!)
  addLandingGear(b, v3(0, 0.72, 5.15), 0.78, 0.30, 0.18, 1, 'air_white', pal.tire, 'air_alu_bare', [0.58, 0, 0.14], {
    style: 'fighter',
    taxiLights: true,
    doorSide: -1,
    doorMat: pal.skinA,
  });
  b.addTube('air_exhaust_hot', [v3(0.45, 1.55, -8.5), v3(0.85, 0.45, -9.8)], 0.032, 4); // dangling hydraulic line

  root.add(b.build(`${root.name}_Mesh`, mats));
  return root;
}

/**
 * Current Modern Military Tactical Heavy Cargo Transport (A400M Atlas / C-17 Globemaster — Ref 5!).
 * 39.5 m long, 42.4 m wingspan, 5.5 m wide-body cross-section.
 * - Broad-shouldered chunky rounded fuselage with plump bulbous radome nose & dark weather-radar cap
 * - Classic wide curved 8-pane deeply-recessed greenhouse tactical flight-deck windshield + wipers + lower chin windows
 * - Smoothly lofted bulging dorsal wing-box fairing & huge tandem-wheel cheek landing-gear sponsons (with APU grille)
 * - Broad high-mounted wings with signature slight anhedral (-3.2°), 4 flap-track canoes, & de-icer boots
 * - 4 massive slung turboprop nacelles on swept blade pylons with huge 8-blade scimitar swept yellow-tipped propellers!
 * - Towering beefy swept T-tail with dorsal fillet, torpedo bullet fairing, dangling cables & torn tip
 * - Lowered hydraulic rear cargo ramp with twin actuator rams + drive-through aft cargo-bay breach tunnel!
 */
export function buildMilitaryCargo(mats: MaterialLibrary, variant: AircraftVariant, damage: DamageConfig = DEFAULT_DAMAGE): THREE.Group {
  const pal = getAircraftPalette(variant, 'cargo');
  const root = new THREE.Group();
  root.name = `Aircraft_Military_Cargo_${variant}`;
  const b = new MeshBatcher();

  const LEN = 39.5;
  const stations: FuselageStation[] = [
    { u: 0.00, z: -19.75, cy: 4.95, rx: 0.24, ryTop: 0.44, ryBot: 0.26 },
    { u: 0.14, z: -14.2,  cy: 4.10, rx: 1.58, ryTop: 1.48, ryBot: 1.02, flatBot: 0.65 }, // upswept cargo ramp tail!
    { u: 0.28, z: -8.7,   cy: 3.15, rx: 2.52, ryTop: 2.48, ryBot: 2.15, flatBot: 0.55, boxy: 0.26 },
    { u: 0.38, z: -4.75,  cy: 2.86, rx: 2.78, ryTop: 2.82, ryBot: 2.58, flatBot: 0.48, boxy: 0.24 },
    { u: 0.78, z: 11.05,  cy: 2.86, rx: 2.78, ryTop: 2.82, ryBot: 2.58, flatBot: 0.48, boxy: 0.24 },
    { u: 0.855, z: 14.0,  cy: 2.76, rx: 2.52, ryTop: 2.54, ryBot: 2.40, boxy: 0.16 }, // cockpit rear shoulder
    { u: 0.898, z: 15.7,  cy: 2.52, rx: 2.12, ryTop: 1.98, ryBot: 2.14 }, // bold brow step
    { u: 0.938, z: 17.3,  cy: 2.12, rx: 1.58, ryTop: 1.28, ryBot: 1.66 }, // plump nose radome collar!
    { u: 0.964, z: 18.33, cy: 1.98, rx: 1.28, ryTop: 1.12, ryBot: 1.28 }, // plump rounded hemisphere dome!
    { u: 0.985, z: 19.16, cy: 1.92, rx: 0.86, ryTop: 0.78, ryBot: 0.86 },
    { u: 0.996, z: 19.59, cy: 1.90, rx: 0.44, ryTop: 0.40, ryBot: 0.44 },
    { u: 1.00,  z: 19.75, cy: 1.89, rx: 0.02, ryTop: 0.02, ryBot: 0.02 },
  ];

  const zones = generateShipDamage(
    'military-cargo',
    damage,
    { u: 0.40, v: 0.48, ru: 0.068, rv: 0.36, uJitter: 0.012 },
    2,
    [0.24, 0.80],
    [0.42, 0.84],
    0.72
  );
  // Open upswept rear cargo ramp belly cutout
  zones.push({ u: 0.17, v: 0.14, ru: 0.078, rv: 0.26, side: 0, seed: 400, jag: 0.06, isTunnel: false });
  const tun = zones[0];
  const tunZ = (tun.u - 0.5) * LEN;

  // Iconic wide curved 8-pane tactical greenhouse flight-deck windshield + wipers (Ref 5!)
  const panes: CockpitPaneSpec[] = [
    { bl: [0.928, 0.97], br: [0.916, 0.82], tr: [0.890, 0.86], tl: [0.898, 0.97], wiper: true },
    { bl: [0.916, 0.82], br: [0.898, 0.68], tr: [0.876, 0.77], tl: [0.890, 0.86], wiper: false, brokenStbd: true },
    { bl: [0.898, 0.68], br: [0.876, 0.58], tr: [0.862, 0.70], tl: [0.876, 0.77] },
    { bl: [0.876, 0.58], br: [0.858, 0.61], tr: [0.854, 0.71], tl: [0.862, 0.70] },
  ];

  const ev = addLoftedFuselage(b, stations, zones, pal, {
    nu: 84,
    nv: 30,
    thickness: 0.115,
    stripeV: null,
    bellyV: 0.20,
    cockpitHole: cockpitHoleFromPanes(panes),
    radomeSeamU: 0.942,
    radomeMat: 'air_stealth_dark',
    panelRingCount: 0,
    panelVariation: false,
    ringCount: 38,
    stringerCount: 12,
    stringerUMax: 0.86,
    floorV: 0.20,
    floorHoleU: [0.60, 0.66],
    severity: damage.severity,
  });

  addSculptedCockpit(b, ev, panes, pal, {
    depth: 0.26,
    collarWidth: 0.088,
    interiorU: 0.888,
    floorY: 2.55,
    eyebrows: false,
    cornerFrac: 0.20,
  });

  // Lower tactical rounded-rect navigator chin observation windows + dorsal refueling probe (A400M!)
  addWindowRow(b, ev, zones, 0.935, 0.958, 0.36, 1, 0.62, 0.34, pal.glass, false, 0, {
    shape: 'rounded-rect',
    shades: false,
    cornerRatio: 0.48,
  });
  b.addTube('air_gunmetal', [v3(0.42, 4.92, 14.8), v3(0.56, 5.28, 17.8), v3(0.60, 5.34, 19.3)], 0.068, 7, true, true);
  b.addCylinder('air_alu_polished', 0.14, 0.08, 0.24, 10, 0.60, 5.34, 19.38);

  // Smoothly lofted bulging dorsal wing-box blister fairing + external crew/paratroop doors & portholes!
  addKarmanFairing(b, v3(0, 5.56, 1.8), 2.55, 1.55, 14.2, pal.skinA);
  for (const side of [-1, 1] as const) {
    addCabinDoor(b, ev, zones, 0.805, 0.42, side, 0.98, 2.05, pal, { doorStyle: 'plug', cornerRatio: 0.40 });
    addCabinDoor(b, ev, zones, 0.295, 0.44, side, 1.05, 2.15, pal, { doorStyle: 'plug', cornerRatio: 0.40 });
    // HUGE smoothly lofted bulging tandem-wheel main landing-gear cheek sponsons!
    addKarmanFairing(b, v3(side * 2.62, 1.56, 0.2), 1.05, 2.15, 13.6, pal.skinB);
    // Iconic A400M soft-field tandem twin-wheel landing gear bogies peeking from under each cheek sponson!
    for (const gz of [-1.85, 0.15, 2.15]) {
      addLandingGear(b, v3(side * 2.62, 1.12, gz), 0.96, 0.56, 0.34, 2, 'air_alu_dull', pal.tire, 'air_alu_bare', [0.18, 0, -side * 0.06], {
        style: 'main',
        sideBraceDir: 0,
        compact: true,
      });
    }
    // APU intake/exhaust grille on sponson flank
    b.addBox('air_scorch', 0.08, 0.48, 0.72, side * 3.55, 1.92, -3.4);
  }
  // Twin-wheel collapsed A400M nose gear with steering rams & taxi lamps
  addLandingGear(b, v3(0, 1.18, 13.9), 1.08, 0.48, 0.26, 2, 'air_alu_dull', pal.tire, 'air_alu_bare', [0.42, 0.08, 0.05], {
    style: 'nose',
    taxiLights: true,
    doorSide: 1,
    doorMat: pal.skinB,
  });
  addWindowRow(b, ev, zones, 0.34, 0.76, 0.54, 7, 0.36, 0.36, pal.glass, true, 0, {
    shape: 'porthole',
    shades: false,
    cornerRatio: 0.96,
  });
  addAirframeAvionics(b, ev, zones, pal, { pitotU: 0.908, vhfUs: [0.76, 0.32], beaconU: 0.82, apu: true });

  // Lowered hydraulic rear cargo ramp with tread ribs & twin chrome actuator rams!
  b.pushTransform([0, 0.78, -12.6], [-0.26, 0, 0]);
  b.addBox('air_alu_dark', 3.95, 0.22, 6.25);
  for (let r = -2.4; r <= 2.4; r += 0.6) {
    b.addBox('air_alu_seam', 3.72, 0.06, 0.14, 0, 0.12, r);
  }
  b.addBox(pal.rib, 4.12, 0.28, 0.28, 0, 0.04, -3.05);
  b.popMatrix();
  for (const s of [-1, 1]) {
    b.addTube('air_alu_polished', [v3(s * 1.85, 2.85, -10.8), v3(s * 1.85, 0.65, -14.2)], 0.085, 7, true, true);
  }

  // Broad high-mounted A400M/C-17 wings with signature slight anhedral (-3.2°), 4 flap-track canoes, & 4 huge 8-blade scimitar props!
  for (const side of [-1, 1] as const) {
    addAirfoilWing(b, {
      side,
      root: v3(side * 1.95, 5.45, 2.35),
      span: 19.6,
      rootChord: 6.15,
      tipChord: 2.15,
      sweepZ: -5.25,
      dihedralY: -1.18, // heroic A400M/C-17 anhedral droop (Ref 5!)
      thickness: 0.135,
      skinMat: pal.skinA,
      ribMat: pal.rib,
      leadingEdgeMat: 'air_deice_black',
      snapFrac: side === 1 ? 0.84 : 1.0,
      droopY: side === 1 ? -0.45 : -0.18,
      wingletH: 0,
      roundedTip: true,
      flapTracks: 5,
      flapDeflect: true,
    });
    if (side === 1) {
      addDanglingCable(b, v3(17.8, 3.8, -2.2), v3(19.2, 0.8, -2.8), 0.72, 0.032);
    }

    // 4 massive rugged slung turboprop nacelles (TP400-D6!) on swept blade pylons with 8-blade scimitar props!
    for (const [idx, ex, ey, ez] of [
      [0, 6.25, 4.35, 3.85],
      [1, 11.85, 3.92, 2.65],
    ] as const) {
      const nx = side * ex;
      b.pushTransform([nx, ey, ez], [Math.PI * 0.5, 0, 0]);
      b.addLathe(
        pal.skinA,
        [
          [0.24, -2.95],
          [0.72, -1.75],
          [0.94, -0.35],
          [0.96, 1.15],
          [0.86, 2.05],
          [0.64, 2.45],
          [0.52, 2.30],
        ],
        22,
        false,
        true
      );
      b.addCylinder('air_alu_dark', 0.66, 0.72, 0.16, 20, 0, 2.38, 0);
      b.addCylinder('interior_void', 0.52, 0.52, 0.14, 16, 0, 2.34, 0);
      b.popMatrix();
      // Deep chin turbine air intake scoop + swept blade pylon + dorsal exhaust stub
      b.pushTransform([nx, ey - 0.88, ez + 1.05]);
      b.addBox(pal.skinB, 0.76, 0.58, 1.95);
      b.addBox('interior_void', 0.60, 0.42, 0.08, 0, 0, 0.96);
      b.popMatrix();
      addTailFin(b, v3(nx, ey + 0.56, ez - 1.45), idx === 0 ? 0.42 : 0.32, 2.55, 2.25, -0.75, pal.skinB, pal.rib, { dorsalFillet: false, roundedTip: false });
      b.addTube('air_exhaust_hot', [v3(nx, ey + 0.72, ez - 1.6), v3(nx + side * 0.42, ey + 0.52, ez - 2.65)], 0.22, 8, true, true);

      // Iconic A400M TP400 plump dark bullet spinner + 8 broad swept scimitar blades with nickel LE strip & twin yellow stripes!
      if (!(side === -1 && idx === 1)) {
        addPropeller(b, v3(nx, ey + 0.06, ez + 2.52), 2.58, 8, pal.prop, 'air_stealth_dark', pal.propTip, {
          spinnerLen: 1.08,
          spinnerR: 0.49,
          bentSeed: (side === 1 ? 51 : 61) + idx * 17 + damage.seed,
          yawOffset: 0.22 + idx * 0.45,
          bladeStyle: 'scimitar',
          chordMul: 0.215,
          maxBent: side === 1 && idx === 1 ? 1 : 0,
        });
      }
      if (side === 1) {
        addDanglingCable(b, v3(nx, ey - 0.88, ez - 0.8), v3(nx + 1.9, ey - 2.9, ez - 1.6), 0.68, 0.030);
      }
    }
  }

  // Towering beefy swept T-tail (FIXED OUTWARD WINDING!) with huge dorsal fillet, torpedo bullet fairing & dangling cables (Ref 5!)
  addTailFin(b, v3(0, 4.95, -14.8), 8.25, 6.65, 3.05, -4.15, pal.skinA, pal.rib, {
    dorsalFillet: true,
    roundedTip: false,
    bulletFairing: true,
    beacon: true,
    leadingEdgeMat: 'air_deice_black',
  });
  for (const side of [-1, 1] as const) {
    addAirfoilWing(b, {
      side,
      root: v3(side * 0.22, 13.15, -19.0),
      span: 9.8,
      rootChord: 3.15,
      tipChord: 1.55,
      sweepZ: -2.45,
      dihedralY: 0,
      thickness: 0.095,
      camber: 0,
      skinMat: pal.skinA,
      ribMat: pal.rib,
      leadingEdgeMat: 'air_deice_black',
      snapFrac: 0.88,
      exposedRibs: true,
    });
    addDanglingCable(b, v3(side * 2.4, 12.95, -19.6), v3(side * 7.8, 12.55, -21.2), 1.45, 0.032);
    addDanglingCable(b, v3(side * 8.4, 12.45, -21.4), v3(side * 8.9, 9.8, -21.8), 0.45, 0.026);
  }

  // Flush wide-body drive-through cargo bay floor slab & breakable cargo-deck hatch
  b.addBox('air_alu_dark', 4.85, 0.16, tun.ru * LEN * 1.95, 0, 1.02, tunZ);
  root.add(b.build(`${root.name}_Mesh`, mats));
  root.add(
    createBreakableDeckGap(
      mats,
      `cargo_floor_${damage.seed}`,
      root.name,
      new THREE.Vector3(0, 1.08, (0.63 - 0.5) * LEN),
      3.65,
      2.85,
      'steel-grate',
      variant === 'ocean' ? 'ocean' : 'desert',
      damage.seed + 73
    )
  );
  root.userData.tunnelPortal = {
    id: `cargo_tunnel_${damage.seed}`,
    ship: root.name,
    kind: 'tunnel' as const,
    entry: [5.4, 1.08, tunZ] as [number, number, number],
    center: [0, 1.08, tunZ] as [number, number, number],
    exit: [-5.4, 1.08, tunZ] as [number, number, number],
    width: Math.max(5.2, tun.ru * LEN * 2.0),
    height: 3.85,
  };
  return root;
}
