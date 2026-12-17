import * as THREE from 'three';
import {
  addAirfoilWing,
  addDanglingCable,
  addLandingGear,
  addLoftedFuselage,
  addPropeller,
  addSurfaceWindshield,
  addTailFin,
  addTurbofanNacelle,
  getAircraftPalette,
  type FuselageStation,
} from './aircraftCommon';
import { createBreakableDeckGap, generateShipDamage } from './damage';
import { MeshBatcher, v3 } from './geom';
import type { MaterialLibrary } from './materials';
import { DEFAULT_DAMAGE, type AircraftVariant, type DamageConfig } from './types';

/**
 * Current Modern 5th-Gen Twin-Tail Stealth Fighter Jet (F-22 / F-35 hybrid, 18.4 m long, 13.4 m span).
 * Crisp chined blended-wing-body fuselage, sharp radar nose cone, gold-tinted frameless bubble
 * canopy (cracked open showing ejection seat), twin diverterless side intakes, clipped-diamond
 * wings (one wingtip snapped showing internal spars!), canted twin vertical fins (one broken!),
 * all-moving stabilators, twin serrated thrust-vectoring exhaust nozzles, & wing pylons.
 */
export function buildFighterJet(
  mats: MaterialLibrary,
  variant: AircraftVariant,
  damage: DamageConfig = DEFAULT_DAMAGE
): THREE.Group {
  const b = new MeshBatcher();
  const pal = getAircraftPalette(variant, 'stealth');
  const root = new THREE.Group();
  root.name = `Aircraft_Military_FighterJet_${variant}`;

  const stations: FuselageStation[] = [
    { u: 0.00, z: -8.6, cy: 0.92, rx: 1.18, ryTop: 0.56, ryBot: 0.42, chine: 0.72, flatBot: 0.35 },
    { u: 0.28, z: -3.5, cy: 0.94, rx: 1.56, ryTop: 0.72, ryBot: 0.52, chine: 0.85, flatBot: 0.35 },
    { u: 0.56, z: 1.6,  cy: 0.94, rx: 1.48, ryTop: 0.74, ryBot: 0.54, chine: 0.88, flatBot: 0.32 },
    { u: 0.76, z: 5.2,  cy: 0.92, rx: 0.98, ryTop: 0.62, ryBot: 0.48, chine: 0.82, flatBot: 0.25 },
    { u: 0.92, z: 8.1,  cy: 0.90, rx: 0.44, ryTop: 0.34, ryBot: 0.30, chine: 0.72 },
    { u: 1.00, z: 9.8,  cy: 0.88, rx: 0.04, ryTop: 0.04, ryBot: 0.04, chine: 0.5 },
  ];
  const zones = generateShipDamage('fighter-jet', damage, undefined, 2, [0.16, 0.76], [0.42, 0.88], 0.85);
  addLoftedFuselage(b, stations, zones, pal, {
    nu: 26,
    nv: 14,
    thickness: 0.06,
    stripeV: null,
    bellyV: 0.30,
    ringCount: 12,
    stringerCount: 4,
    floorV: 0.34,
    camoScale: 3.8,
    weatherAmount: 0.28,
    severity: damage.severity * 0.85,
    weatherSeed: 220 + damage.seed,
  });

  // Gold-tinted frameless stealth bubble canopy (partially cracked/open!) + ejection seat headrest
  b.pushTransform([0, 1.56, 3.65], [Math.PI * 0.5 - 0.14, 0, 0]);
  b.addLathe(
    pal.glass,
    [
      [0.02, -1.95],
      [0.36, -1.35],
      [0.54, -0.35],
      [0.52, 0.65],
      [0.34, 1.45],
      [0.02, 2.05],
    ],
    14,
    false,
    false
  );
  b.popMatrix();
  b.addBox('air_prop_black', 0.46, 0.72, 0.42, 0, 1.52, 3.75);
  b.addBox('cone_orange', 0.42, 0.12, 0.32, 0, 1.92, 3.72); // ejection headrest

  // Twin side DSI intakes, clipped-diamond wings, canted twin vertical fins, stabilators & nozzles!
  for (const side of [-1, 1] as const) {
    // Sleek angled caretaker air intake duct
    b.pushTransform([side * 1.18, 0.90, 2.45], [0, -side * 0.12, side * 0.28]);
    b.addBox(pal.skinB, 0.78, 0.68, 2.85);
    b.addBox('interior_void', 0.62, 0.52, 0.18, 0, 0, 1.40);
    b.popMatrix();

    // Clipped-diamond trapezoidal stealth wing (starboard snapped at 0.74!)
    addAirfoilWing(b, {
      side,
      root: v3(side * 1.38, 0.94, 0.85),
      span: 5.45,
      rootChord: 5.85,
      tipChord: 1.55,
      sweepZ: -2.45,
      dihedralY: -0.16,
      thickness: 0.06,
      camber: 0.01,
      skinMat: pal.skinA,
      ribMat: pal.rib,
      snapFrac: side === -1 ? 0.74 : 1.0,
      droopY: side === -1 ? -0.45 : -0.04,
      flapDeflect: true,
    });
    // Underwing weapon pylon + slim inert missile rail
    b.addBox(pal.skinB, 0.14, 0.36, 1.45, side * 3.25, 0.62, -0.45);
    b.pushTransform([side * 3.25, 0.38, -0.15], [Math.PI * 0.5, 0, 0]);
    b.addCylinder('air_white_dirty', 0.085, 0.085, 2.65, 8);
    b.popMatrix();

    // Canted twin vertical tail fin (port snapped cleanly at 0.68!)
    addTailFin(b, v3(side * 1.12, 1.42, -5.65), 2.85, 3.05, 0.95, -1.75, pal.skinA, pal.rib, {
      cantRad: side * 0.44,
      snapFrac: side === 1 ? 0.68 : 1.0,
    });

    // All-moving horizontal stabilator
    addAirfoilWing(b, {
      side,
      root: v3(side * 1.12, 0.92, -6.85),
      span: 2.95,
      rootChord: 2.65,
      tipChord: 0.88,
      sweepZ: -1.45,
      dihedralY: -0.08,
      thickness: 0.055,
      camber: 0,
      skinMat: pal.skinB,
      ribMat: pal.rib,
    });

    // Twin thrust-vectoring serrated/titanium afterburner exhaust nozzles!
    b.pushTransform([side * 0.64, 0.92, -8.85], [Math.PI * 0.5, 0, 0]);
    b.addCylinder('air_exhaust_hot', 0.42, 0.52, 0.92, 12);
    b.addCylinder('interior_void', 0.36, 0.36, 0.95, 10, 0, -0.04, 0);
    b.popMatrix();
  }

  // Collapsed tricycle landing gear
  addLandingGear(b, v3(0, 0.42, 6.2), 0.72, 0.28, 0.14, 1, pal.belly, pal.tire, pal.dull, [0.48, 0, 0]);
  addLandingGear(b, v3(-1.35, 0.46, -1.2), 0.78, 0.38, 0.18, 1, pal.belly, pal.tire, pal.dull, [-0.15, 0, 0.38]);
  addLandingGear(b, v3(1.35, 0.46, -1.2), 0.62, 0.38, 0.18, 1, pal.belly, pal.tire, pal.dull, [0.22, 0, -0.78]);

  root.add(b.build('Military_FighterJet_Mesh', mats));
  root.userData.tunnelPortal = null;
  return root;
}

/**
 * Current Modern Heavy Tactical T-Tail Cargo Transport (C-17 / A400M hybrid — inspired by Ref 5!).
 * 38.0 m long, 39.5 m wingspan. Massive wide-body tactical-grey fuselage (r = 2.65 m!),
 * multi-pane greenhouse cockpit nose with lower observation windows, bulging tandem main
 * landing-gear sponsons, wide-open lowered rear hydraulic cargo ramp, huge high-mounted
 * anhedral swept wings with 4 turboprop/turbofan pods (6-blade scimitar props, two bent/snapped,
 * dangling cables hanging from the wing underside just like Ref 5!), towering iconic swept
 * T-tail (one tip ripped showing spars!), dense curved cargo-bay ribs, & massive raceable tunnel!
 */
export function buildMilitaryCargo(
  mats: MaterialLibrary,
  variant: AircraftVariant,
  damage: DamageConfig = DEFAULT_DAMAGE
): THREE.Group {
  const b = new MeshBatcher();
  const pal = getAircraftPalette(variant, 'cargo');
  const root = new THREE.Group();
  root.name = `Aircraft_Military_Cargo_${variant}`;
  const LEN = 38.0;

  const stations: FuselageStation[] = [
    { u: 0.00, z: -19.0, cy: 4.55, rx: 0.42, ryTop: 0.56, ryBot: 0.36, flatBot: 0.25 }, // upswept tailcone
    { u: 0.18, z: -12.1, cy: 3.42, rx: 1.95, ryTop: 2.05, ryBot: 1.55, flatBot: 0.42 }, // rear cargo ramp upsweep
    { u: 0.32, z: -6.8,  cy: 2.75, rx: 2.62, ryTop: 2.78, ryBot: 2.45, flatBot: 0.48 },
    { u: 0.78, z: 10.6,  cy: 2.75, rx: 2.65, ryTop: 2.80, ryBot: 2.45, flatBot: 0.48 }, // wide cargo bay
    { u: 0.87, z: 14.1,  cy: 2.62, rx: 2.25, ryTop: 2.38, ryBot: 2.22, flatBot: 0.35 }, // bulbous cockpit brow
    { u: 0.95, z: 17.1,  cy: 2.15, rx: 1.38, ryTop: 1.28, ryBot: 1.42, flatBot: 0.22 },
    { u: 1.00, z: 19.0,  cy: 2.02, rx: 0.18, ryTop: 0.18, ryBot: 0.18 }, // blunt radar nose
  ];

  // Massive wide-body drive-through breach tunnel right across the aft-mid cargo bay (u=0.40) + rear ramp opening!
  const zones = generateShipDamage(
    'military-cargo',
    damage,
    { u: 0.40, v: 0.48, ru: 0.082, rv: 0.39, uJitter: 0.012 },
    3,
    [0.24, 0.84],
    [0.36, 0.86],
    0.85
  );
  // Open upswept rear cargo ramp belly cutout so you can see/drive right inside the hold!
  zones.push({ u: 0.16, v: 0.14, ru: 0.085, rv: 0.26, side: 0, seed: 400, jag: 0.06, isTunnel: false });
  const tun = zones[0];
  const tunZ = (tun.u - 0.5) * LEN;

  const ev = addLoftedFuselage(b, stations, zones, pal, {
    nu: 40,
    nv: 18,
    thickness: 0.11,
    stripeV: null,
    bellyV: 0.24,
    ringCount: 24,
    stringerCount: 8,
    floorV: 0.22,
    floorHoleU: [0.60, 0.68],
    camoScale: 4.5,
    weatherAmount: 0.34,
    severity: damage.severity,
    weatherSeed: 400 + damage.seed,
  });

  // Lowered hydraulic rear cargo ramp resting onto the runway/ground!
  b.pushTransform([0, 0.68, -11.45], [-0.28, 0, 0]);
  b.addBox('air_alu_dark', 3.45, 0.18, 5.25);
  b.addBox(pal.rib, 3.62, 0.24, 0.22, 0, 0.04, -2.55);
  b.popMatrix();

  // Blended streamlined dorsal wing-box fairing matching skin tone
  const fairPoly = MeshBatcher.roundedSuperstructurePoly(1.85, 1.45, -3.8, 6.4, 1.6, 1.6, 5);
  b.addExtrudedPoly(pal.skinA, fairPoly, 4.92, 5.42, true, true, true);

  // Iconic multi-pane greenhouse tactical cockpit nose (upper 6 panes + lower chin nav windows, strictly outside skin!)
  addSurfaceWindshield(
    b,
    ev.evalPt,
    [
      { u: 0.915, v: 0.84, w: 0.72, h: 0.52 },
      { u: 0.902, v: 0.72, w: 0.70, h: 0.48 },
      { u: 0.882, v: 0.62, w: 0.62, h: 0.46 },
      { u: 0.942, v: 0.42, w: 0.58, h: 0.34 },
    ],
    'glass_dark',
    pal.skinB,
    0.05
  );
  for (const side of [-1, 1] as const) {
    // Twin bulging main landing-gear fuselage sponsons with tandem 3-pair wheel bogies!
    b.pushTransform([side * 2.58, 1.32, 0.35], [Math.PI * 0.5, 0, 0]);
    b.addCylinder(pal.skinB, 0.88, 0.84, 10.8, 12);
    b.addSphere(pal.skinB, 0.86, 10, 7, 0, 5.3, 0);
    b.addSphere(pal.skinB, 0.84, 10, 7, 0, -5.3, 0);
    b.popMatrix();
    for (const wz of [-2.4, -0.6, 1.2]) {
      addLandingGear(b, v3(side * 2.48, 0.85, wz), 0.78, 0.56, 0.32, 2, pal.dull, pal.tire, pal.skinB);
    }

    // Huge high-mounted anhedral swept wings!
    addAirfoilWing(b, {
      side,
      root: v3(side * 2.15, 5.18, 2.85),
      span: 17.8,
      rootChord: 5.45,
      tipChord: 2.15,
      sweepZ: -3.25,
      dihedralY: -0.95, // signature high-wing military anhedral droop!
      thickness: 0.13,
      camber: 0.025,
      skinMat: pal.skinA,
      ribMat: pal.rib,
      snapFrac: side === 1 ? 0.94 : 0.88,
      droopY: side === 1 ? -0.35 : -0.65,
      flapDeflect: true,
    });

    // 2 underslung turboprop/turbofan pods per wing (4 engines total, A400M/C-130 style, Ref 5!)
    for (const [idx, ex, ey, ez] of [
      [0, 6.2, 4.18, 4.15],
      [1, 11.4, 3.65, 2.85],
    ] as const) {
      addTurbofanNacelle(b, v3(side * ex, ey, ez), 0.78, 3.45, pal.skinB, 'air_alu_bare', 'air_exhaust_hot', 10);
      b.addBox(pal.dull, 0.44, 0.92, 2.45, side * ex, ey + 0.62, ez - 0.65);
      // 6-blade scimitar propeller (one outer pod snapped/bent!)
      if (!(side === -1 && idx === 1)) {
        addPropeller(b, v3(side * ex, ey, ez + 1.88), 2.15, 6, pal.prop, pal.skinB, pal.propTip, {
          spinnerLen: 0.56,
          spinnerR: 0.30,
          bentSeed: 400 + side * 17 + idx * 9 + damage.seed,
          yawOffset: idx * 0.5 + side * 0.3,
        });
      }
    }

    // Dangling sagging cables beneath the battered high wings (exact silhouette detail from Ref 5!)
    addDanglingCable(b, v3(side * 6.5, 4.2, 2.2), v3(side * 12.2, 3.4, 1.4), 1.45, 0.032);
    addDanglingCable(b, v3(side * 11.8, 3.5, 0.8), v3(side * 15.8, 2.2, 0.2), 1.15, 0.026);
    addDanglingCable(b, v3(side * 2.2, 11.4, -18.5), v3(side * 6.4, 11.0, -19.8), 1.25, 0.026);

    // Towering T-tail horizontal stabilizer (port tip ripped showing spars, Ref 5!)
    addAirfoilWing(b, {
      side,
      root: v3(0, 12.15, -18.65),
      span: 7.45,
      rootChord: 2.95,
      tipChord: 1.45,
      sweepZ: -1.85,
      dihedralY: -0.18,
      thickness: 0.09,
      camber: 0,
      skinMat: pal.skinA,
      ribMat: pal.rib,
      snapFrac: side === 1 ? 0.78 : 0.96,
      droopY: side === 1 ? -0.45 : -0.08,
    });
  }

  // Iconic massive towering swept vertical T-tail fin!
  addTailFin(b, v3(0, 4.75, -15.2), 7.65, 5.95, 2.85, -3.65, pal.skinA, pal.rib);

  // Dark blunt nose radome cap
  b.pushTransform([0, 2.02, 18.05], [Math.PI * 0.5, 0, 0]);
  b.addCylinder('air_stealth_dark', 0.25, 1.22, 1.65, 14);
  b.popMatrix();

  // Flush reinforced cargo-bay tunnel floor slab + breakable cargo-bay floor hatch!
  b.addBox('air_alu_dark', 4.35, 0.18, tun.ru * LEN * 1.85, 0, 1.05, tunZ);
  root.add(
    createBreakableDeckGap(
      mats,
      `cargo_floor_${damage.seed}`,
      root.name,
      v3(0, 1.12, 5.3),
      2.6,
      3.1,
      'steel-grate',
      variant === 'ocean' ? 'ocean' : 'desert',
      4000 + damage.seed
    )
  );
  root.add(b.build('Military_Cargo_Mesh', mats));
  root.userData.tunnelPortal = {
    id: `cargo_tunnel_${damage.seed}`,
    ship: root.name,
    kind: 'tunnel' as const,
    entry: [5.2, 1.45, tunZ],
    center: [0, 1.45, tunZ],
    exit: [-5.2, 1.45, tunZ],
    width: tun.ru * LEN * 1.75,
    height: 3.45,
  };
  return root;
}
