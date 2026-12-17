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
  addScoopFairing,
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
  const ev = addLoftedFuselage(b, stations, zones, pal, {
    nu: 96,
    nv: 36,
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
    addKarmanFairing(b, v3(side * 0.68, 1.56, -4.6), 0.72, 0.74, 8.8, pal.skinA);
  }
  // Flush centerline dorsal aerial refueling slipway hatch nestled cleanly into upper fuselage spine
  const refPt = ev.evalPt(0.49, 1.0, 1);
  b.addBox('air_stealth_ram', 0.34, 0.014, 1.18, 0, refPt.y + 0.005, refPt.z);
  b.addBox('air_stealth_dark', 0.26, 0.018, 1.06, 0, refPt.y + 0.006, refPt.z);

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

  // Sleek blended outward-canted caret DSI engine intakes tucked seamlessly into the F-22 wing-root chine!
  for (const side of [-1, 1] as const) {
    const makeIntakeRing = (z: number, xIn: number, xOut: number, yBot: number, yTop: number, cant: number): Vec3[] => {
      const raw: Array<[number, number]> = [
        [side * xIn, yBot],
        [side * xOut, yBot + 0.12],
        [side * (xOut + cant), yTop],
        [side * (xIn + cant * 0.32), yTop + 0.04],
      ];
      if (side < 0) raw.reverse();
      return raw.map(([px, py]) => ({ x: px, y: py, z }));
    };
    const rAft = makeIntakeRing(-4.6, 0.62, 1.24, 0.80, 1.46, 0.12);
    const rMid = makeIntakeRing(0.45, 0.68, 1.68, 0.68, 1.50, 0.28);
    const rFwd = makeIntakeRing(2.95, 0.68, 1.52, 0.66, 1.44, 0.32);
    const lipFwd = makeIntakeRing(3.38, 0.72, 1.54, 0.68, 1.48, 0.34);
    b.addLoftRings(pal.skinA, [rAft, rMid, rFwd], false, true, true, false, pal.skinA, 'interior_void');
    b.addLoftRings('air_stealth_ram', [rFwd, lipFwd], false, true, false, false);
    const voidRing = makeIntakeRing(2.88, 0.74, 1.46, 0.72, 1.40, 0.30);
    b.addFlatQuad('interior_void', voidRing[0], voidRing[1], voidRing[2], voidRing[3]);
    // Flush boundary-layer diverter splitter tucked against fuselage flank
    b.addBox('air_stealth_dark', 0.10, 0.72, 0.52, side * 0.68, 1.06, 2.86);

    // 42° swept clipped-diamond Raptor main wings with flush tapered inline flaperons & ailerons!
    addAirfoilWing(b, {
      side,
      root: v3(side * 1.38, 1.24, 0.35),
      span: 5.42,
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
      controlStyle: 'fighter',
      airfoilSegs: 18,
    });

    // Iconic outward-canted (28° = 0.49 rad) F-22 twin vertical fins with articulated rudders & flush beacon!
    addTailFin(b, v3(side * 1.16, 1.48, -5.65), 3.18, 3.35, 1.02, -1.92, pal.skinA, pal.rib, {
      cantRad: side * 0.49,
      snapFrac: side === 1 ? 0.64 : 1.0,
      dorsalFillet: true,
      roundedTip: false,
      leadingEdgeMat: 'air_stealth_ram',
      beacon: side === -1,
      rudderFrac: 0.28,
      rudderAngle: side * 0.09,
    });

    // All-moving canted diamond stabilators (single-piece pivoting slab, controlStyle: 'none')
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
      controlStyle: 'none',
      airfoilSegs: 16,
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
    nu: 108,
    nv: 42,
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
    maxU: 0.937,
  });

  // Lower tactical rounded-rect navigator chin observation windows + dorsal refueling probe (A400M!)
  addWindowRow(b, ev, zones, 0.935, 0.958, 0.36, 1, 0.62, 0.34, pal.glass, false, 0, {
    shape: 'rounded-rect',
    shades: false,
    cornerRatio: 0.48,
  });
  // Smooth tapered dorsal refueling probe fairing pod + boom anchored visibly on exact A400M forehead crown!
  const pProbe = ev.evalPt(0.862, 0.955, 1);
  addKarmanFairing(b, v3(pProbe.x + 0.02, pProbe.y + 0.05, pProbe.z + 0.15), 0.16, 0.22, 1.55, pal.skinA);
  b.addTube('air_gunmetal', [v3(pProbe.x + 0.02, pProbe.y + 0.08, pProbe.z + 0.55), v3(0.56, 5.26, 17.8), v3(0.60, 5.32, 19.25)], 0.066, 10, true, true);
  b.pushTransform([0.60, 5.32, 19.33], [Math.PI * 0.5, 0, 0]);
  b.addCylinder('air_alu_polished', 0.08, 0.13, 0.24, 12);
  b.popMatrix();

  // Sleek smoothly lofted dorsal wing-box blister fairing + external crew/paratroop doors & portholes!
  addKarmanFairing(b, v3(0, 5.58, 1.8), 2.52, 1.28, 14.0, pal.skinA);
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

  // Lowered hydraulic rear cargo ramp with tread ribs & twin chrome actuator rams tucked cleanly inside ramp cavity!
  b.pushTransform([0, 0.78, -12.6], [-0.26, 0, 0]);
  b.addBox('air_alu_dark', 3.45, 0.20, 6.15);
  for (let r = -2.4; r <= 2.4; r += 0.6) {
    b.addBox('air_alu_seam', 3.24, 0.055, 0.13, 0, 0.11, r);
  }
  b.addBox(pal.rib, 3.62, 0.26, 0.26, 0, 0.04, -3.00);
  b.popMatrix();
  for (const s of [-1, 1]) {
    b.addTube('air_alu_polished', [v3(s * 1.44, 2.38, -10.85), v3(s * 1.44, 0.86, -13.65)], 0.072, 8, true, true);
  }

  // Broad high-mounted A400M/C-17 wings with signature slight anhedral (-3.2°), 5 flap-track canoes, & 4 huge 8-blade scimitar props!
  const wRootX = 1.95;
  const wRootY = 5.45;
  const wRootZ = 2.35;
  const wSpan = 19.6;
  const wRootC = 6.15;
  const wTipC = 2.15;
  const wSweepZ = -5.25;
  const wDihY = -1.18;
  for (const side of [-1, 1] as const) {
    const droop = side === 1 ? -0.45 : -0.18;
    addAirfoilWing(b, {
      side,
      root: v3(side * wRootX, wRootY, wRootZ),
      span: wSpan,
      rootChord: wRootC,
      tipChord: wTipC,
      sweepZ: wSweepZ,
      dihedralY: wDihY,
      thickness: 0.135,
      skinMat: pal.skinA,
      ribMat: pal.rib,
      leadingEdgeMat: 'air_deice_black',
      snapFrac: side === 1 ? 0.84 : 1.0,
      droopY: droop,
      wingletH: 0,
      roundedTip: true,
      flapTracks: 5,
      flapDeflect: true,
      controlStyle: 'cargo',
      flapSplits: [0.219, 0.510],
    });
    if (side === 1) {
      const fS = 0.84;
      const sx = side * (wRootX + wSpan * fS);
      const sy = wRootY + wDihY * fS + droop * fS * fS;
      const sz = wRootZ + wSweepZ * fS;
      addDanglingCable(b, v3(sx, sy - 0.15, sz), v3(sx + 0.9, sy - 2.4, sz - 0.4), 0.45, 0.026);
    }

    // 4 massive TP400-D6 turboprop nacelles computed directly from exact wingAt(ex) (ZERO floating/detached engines!)
    for (const [idx, exAbs] of [
      [0, 6.25],
      [1, 11.95],
    ] as const) {
      const fEng = (exAbs - wRootX) / wSpan;
      const wy = wRootY + wDihY * fEng + droop * fEng * fEng;
      const wz = wRootZ + wSweepZ * fEng;
      const wc = lerp(wRootC, wTipC, fEng);
      const wLE = wz + 0.25 * wc;
      const nx = side * exAbs;
      const ey = wy - 0.68;
      const ez = wLE + 0.20;
      b.pushTransform([nx, ey, ez], [Math.PI * 0.5, 0, 0]);
      b.addLathe(
        pal.skinA,
        [
          [0.18, -3.15],
          [0.62, -2.05],
          [0.88, -0.75],
          [0.94, 0.45],
          [0.92, 1.35],
          [0.82, 2.08],
          [0.64, 2.44],
          [0.52, 2.30],
        ],
        26,
        false,
        true
      );
      b.addCylinder('air_alu_dark', 0.66, 0.72, 0.16, 24, 0, 2.38, 0);
      b.addCylinder('interior_void', 0.52, 0.52, 0.14, 20, 0, 2.34, 0);
      b.popMatrix();
      // Full solid sculpted under-wing nacelle saddle & pylon fusing seamlessly into exact wing underside!
      addKarmanFairing(b, v3(nx, (ey + wy) * 0.5 + 0.08, wz + 0.08), 0.72, Math.max(0.76, wy - ey + 0.36), wc * 0.92, pal.skinA);
      // Smooth lofted rounded chin turbine air intake scoop (NOT a blocky box!) + dorsal jet exhaust stub
      addScoopFairing(b, v3(nx, ey - 0.80, ez + 1.98), 0.78, 0.52, 2.15, pal.skinB, 'air_alu_dull');
      b.addTube('air_exhaust_hot', [v3(nx, ey - 0.15, wz - wc * 0.28), v3(nx + side * 0.36, ey - 0.32, wz - wc * 0.58)], 0.20, 10, true, true);

      // Iconic A400M TP400 plump dark bullet spinner + 8 broad swept scimitar blades on ALL 4 nacelles!
      addPropeller(b, v3(nx, ey + 0.06, ez + 2.50), 2.48, 8, pal.prop, 'air_stealth_dark', pal.propTip, {
        spinnerLen: 1.04,
        spinnerR: 0.48,
        bentSeed: (side === 1 ? 51 : 61) + idx * 17 + damage.seed,
        yawOffset: 0.22 + idx * 0.45 + (side === -1 ? 0.18 : 0),
        bladeStyle: 'scimitar',
        chordMul: 0.215,
        maxBent: side === 1 && idx === 1 ? 1 : 0,
      });
    }
  }

  // Towering beefy swept T-tail with dorsal fillet, smooth torpedo bullet fairing & articulated rudder!
  addTailFin(b, v3(0, 4.95, -14.8), 8.25, 6.65, 3.05, -4.15, pal.skinA, pal.rib, {
    dorsalFillet: true,
    roundedTip: false,
    bulletFairing: true,
    beacon: true,
    leadingEdgeMat: 'air_deice_black',
    rudderFrac: 0.28,
    rudderAngle: 0.10,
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
      snapFrac: side === 1 ? 0.88 : 1.0,
      exposedRibs: side === 1,
      controlStyle: 'elevator',
    });
    if (side === 1) {
      addDanglingCable(b, v3(8.8, 13.05, -21.2), v3(9.1, 11.4, -21.5), 0.28, 0.024);
    }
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
