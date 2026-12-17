import * as THREE from 'three';
import {
  addAirfoilWing,
  addCabinSeats,
  addDanglingCable,
  addExposedRadome,
  addLandingGear,
  addLoftedFuselage,
  addPropeller,
  addSurfaceWindshield,
  addTailFin,
  addTurbofanNacelle,
  addWindowRow,
  getAircraftPalette,
  type FuselageStation,
} from './aircraftCommon';
import { createBreakableDeckGap, evalDamageSDF, generateShipDamage } from './damage';
import { MeshBatcher, v3 } from './geom';
import type { MaterialLibrary } from './materials';
import { DEFAULT_DAMAGE, type AircraftVariant, type DamageConfig } from './types';

export interface BuiltAirliner {
  group: THREE.Group;
  foreGroup: THREE.Group;
  aftGroup: THREE.Group;
  detachedEngine: THREE.Group | null;
  detachedWing: THREE.Group | null;
  detachedGear: THREE.Group | null;
}

/**
 * Commercial Narrowbody Twin-Jet Airliner (Boeing 737 / Airbus A320 — inspired by Refs 3, 4 & 6!).
 * 36.5 m long, 34.0 m wingspan. Smooth double-bubble pressurized fuselage, exposed geodesic
 * ribbed radar-cone radome (Ref 3), 6-pane angular cockpit windshield, 20-per-side oval
 * passenger windows, airline livery stripe, curved internal ring-frames & cabin seat rows,
 * optional mid-fuselage split (`foreGroup` + `aftGroup`) for city/jungle crashes, high-bypass
 * turbofans with 16 twisted fan blades (optional detached engine!), swept wings with flaps &
 * winglets (optional detached arched wing bridge for Ref 6!), & wide raceable through-cabin breach!
 */
export function buildAirlinerJet(
  mats: MaterialLibrary,
  variant: AircraftVariant,
  damage: DamageConfig = DEFAULT_DAMAGE,
  opts: {
    split?: boolean;
    exposedRadome?: boolean;
    detachPortEngine?: boolean;
    detachStarboardWing?: boolean;
    detachGear?: boolean;
  } = {}
): BuiltAirliner {
  const {
    split = false,
    exposedRadome = true,
    detachPortEngine = false,
    detachStarboardWing = false,
    detachGear = false,
  } = opts;
  const pal = getAircraftPalette(variant, 'commercial');
  const group = new THREE.Group();
  group.name = `Aircraft_Airliner_Jet_${variant}`;
  const foreGroup = new THREE.Group();
  foreGroup.name = `${group.name}_Fore`;
  const aftGroup = new THREE.Group();
  aftGroup.name = `${group.name}_Aft`;
  group.add(foreGroup, aftGroup);

  const LEN = 36.4;
  const stations: FuselageStation[] = [
    { u: 0.00, z: -18.2, cy: 2.85, rx: 0.24, ryTop: 0.30, ryBot: 0.24 }, // APU exhaust tailcone
    { u: 0.14, z: -13.1, cy: 2.42, rx: 1.25, ryTop: 1.38, ryBot: 1.18 },
    { u: 0.24, z: -9.5,  cy: 2.08, rx: 1.88, ryTop: 2.02, ryBot: 1.86 },
    { u: 0.78, z: 10.2,  cy: 2.08, rx: 1.92, ryTop: 2.04, ryBot: 1.88 }, // constant cylinder cabin
    { u: 0.87, z: 13.5,  cy: 1.98, rx: 1.66, ryTop: 1.72, ryBot: 1.66 }, // cockpit shoulder
    { u: 0.94, z: 16.0,  cy: 1.66, rx: 1.12, ryTop: 1.02, ryBot: 1.14 }, // nose taper
    { u: 1.00, z: 18.2,  cy: 1.56, rx: 0.12, ryTop: 0.12, ryBot: 0.12 }, // radome tip
  ];

  // Wide drive-through / walk-through breach tunnel right ahead of the wing (u=0.66) + secondary rips
  const zones = generateShipDamage(
    'airliner-jet',
    damage,
    { u: 0.68, v: 0.50, ru: 0.068, rv: 0.39, uJitter: 0.012 },
    3,
    [0.18, 0.84],
    [0.36, 0.88],
    1.05
  );
  // Dramatic forward fuselage rip just behind cockpit (Ref 3!)
  zones.push({ u: 0.81, v: 0.54, ru: 0.042, rv: 0.34, side: 1, seed: 737 + damage.seed, jag: 0.28, isTunnel: false });
  const tun = zones[0];
  const tunZ = (tun.u - 0.5) * LEN;

  const splitU = 0.48;
  const noseEndU = exposedRadome ? 0.942 : 1.0;

  const fb = new MeshBatcher();
  const ab = new MeshBatcher();

  // Build fore fuselage (u = splitU..noseEndU) & aft fuselage (u = 0..splitU)
  const evFore = addLoftedFuselage(fb, stations, zones, pal, {
    nu: 40,
    nv: 18,
    uMin: split ? splitU + 0.015 : 0.0,
    uMax: noseEndU,
    thickness: 0.095,
    stripeV: [0.46, 0.53],
    bellyV: 0.34,
    ringCount: split ? 13 : 24,
    stringerCount: 8,
    floorV: 0.36,
    floorHoleU: [0.56, 0.64],
    camoScale: 5.0,
    weatherAmount: 0.36,
    severity: damage.severity,
    weatherSeed: 737 + damage.seed,
    capTail: !split,
    capNose: !exposedRadome,
  });

  if (split) {
    const evAft = addLoftedFuselage(ab, stations, zones, pal, {
      nu: 40,
      nv: 18,
      uMin: 0.0,
      uMax: splitU - 0.015,
      thickness: 0.095,
      stripeV: [0.46, 0.53],
      bellyV: 0.34,
      ringCount: 12,
      stringerCount: 8,
      floorV: 0.36,
      camoScale: 5.0,
      weatherAmount: 0.36,
      severity: damage.severity,
      weatherSeed: 738 + damage.seed,
      capTail: true,
      capNose: false,
    });
    addWindowRow(ab, evAft.evalPt, zones, 0.24, splitU - 0.04, 0.58, 7, 0.34, 0.44, 'glass_dark', 0.045);
    addCabinSeats(ab, evAft.evalPt, zones, 0.24, splitU - 0.04, 0.36, 7, 'air_seat_blue', pal.dull, 3);
    // Dangling broken wiring harnesses at both snapped break edges!
    for (let k = 0; k < 6; k++) {
      const a = (k / 6) * Math.PI * 2;
      addDanglingCable(
        fb,
        v3(Math.cos(a) * 1.65, 2.08 + Math.sin(a) * 1.65, (splitU + 0.015 - 0.5) * LEN),
        v3(Math.cos(a) * 1.25, 0.8 + Math.sin(a) * 0.4, (splitU - 0.025 - 0.5) * LEN),
        0.65,
        0.026
      );
      addDanglingCable(
        ab,
        v3(Math.cos(a) * 1.65, 2.08 + Math.sin(a) * 1.65, (splitU - 0.015 - 0.5) * LEN),
        v3(Math.cos(a) * 1.35, 0.7 + Math.sin(a) * 0.5, (splitU + 0.02 - 0.5) * LEN),
        0.65,
        0.026
      );
    }
  }

  // Exposed geodesic radar cone & weather dish at nose (Ref 3!)
  if (exposedRadome) {
    addExposedRadome(fb, v3(0, 1.66, 15.95), 1.08, 2.25, pal.rib, pal.dull, 'air_radome_tan');
  }

  // Crisp 6-pane angular 737/A320 cockpit windshield wraparound (strictly outside lofted nose skin!)
  addSurfaceWindshield(
    fb,
    evFore.evalPt,
    [
      { u: 0.905, v: 0.84, w: 0.62, h: 0.44 },
      { u: 0.892, v: 0.72, w: 0.64, h: 0.42 },
      { u: 0.872, v: 0.64, w: 0.56, h: 0.40 },
    ],
    'glass_dark',
    pal.dull,
    0.04
  );
  for (const side of [-1, 1] as const) {
    if (evalDamageSDF(0.81, 0.54, side, zones) < 0.16) continue;
    fb.addBox(pal.dull, 0.06, 1.68, 0.88, side * 1.88, 2.18, 11.4);
    fb.addBox(pal.interior, 0.04, 1.48, 0.70, side * 1.91, 2.18, 11.4);
  }

  // Oval passenger window row & cabin seats
  addWindowRow(fb, evFore.evalPt, zones, split ? splitU + 0.04 : 0.24, 0.79, 0.58, split ? 10 : 18, 0.34, 0.44, 'glass_dark', 0.045);
  addCabinSeats(fb, evFore.evalPt, zones, split ? splitU + 0.05 : 0.26, 0.78, 0.36, split ? 8 : 14, 'air_seat_blue', pal.dull, 3);

  // Dorsal VHF sharkfin antennas & anti-collision beacon
  for (const az of [8.2, -3.5]) {
    const targetB = split && az < 0 ? ab : fb;
    targetB.pushTransform([0, 4.18, az]);
    targetB.addBox(pal.skinA, 0.06, 0.42, 0.56);
    targetB.popMatrix();
  }

  // Wing target batcher (attached to fore when intact, aft when split so fore nose rests freely in Ref 4/6!)
  const wb = split ? ab : fb;
  const tailB = split ? ab : fb;

  // Port (+1) & Starboard (-1) swept supercritical wings + underslung turbofans
  for (const side of [-1, 1] as const) {
    const isDetachedWing = side === -1 && detachStarboardWing;
    if (!isDetachedWing) {
      addAirfoilWing(wb, {
        side,
        root: v3(side * 1.72, 1.12, 1.25),
        span: 15.2,
        rootChord: 5.25,
        tipChord: 1.38,
        sweepZ: -6.45,
        dihedralY: 1.45,
        thickness: 0.125,
        camber: 0.022,
        skinMat: pal.dull,
        ribMat: pal.rib,
        snapFrac: side === 1 ? 0.56 : 0.92,
        droopY: side === 1 ? -1.45 : -0.35,
        wingletH: side === -1 ? 1.65 : 0,
        flapDeflect: true,
      });
    } else {
      // Short torn wing-root stub with jagged ribs & spars!
      addAirfoilWing(wb, {
        side,
        root: v3(side * 1.72, 1.12, 1.25),
        span: 15.2,
        rootChord: 5.25,
        tipChord: 1.38,
        sweepZ: -6.45,
        dihedralY: 1.45,
        thickness: 0.125,
        camber: 0.022,
        skinMat: pal.dull,
        ribMat: pal.rib,
        snapFrac: 0.18,
        droopY: -0.25,
        exposedRibs: true,
      });
    }

    // Turbofan engine nacelle & pylon (skip if detached into independent group for Ref 3/6!)
    const isDetachedEng = (side === 1 && detachPortEngine) || isDetachedWing;
    if (!isDetachedEng) {
      const ex = side * 4.85;
      addTurbofanNacelle(wb, v3(ex, 0.35, 1.65), 1.02, 3.65, pal.skinA, 'air_alu_bare', 'air_exhaust_hot', 16);
      // Aerodynamic engine pylon
      wb.addBox(pal.dull, 0.42, 1.15, 2.85, ex, 1.02, 0.95);
    }

    // Horizontal stabilizer
    addAirfoilWing(tailB, {
      side,
      root: v3(0, 2.55, -15.65),
      span: 5.85,
      rootChord: 2.85,
      tipChord: 1.05,
      sweepZ: -2.45,
      dihedralY: 0.48,
      thickness: 0.09,
      camber: 0,
      skinMat: pal.dull,
      ribMat: pal.rib,
      snapFrac: side === 1 ? 0.72 : 1.0,
    });
  }

  // Towering swept vertical stabilizer (livery stripe accent!) + APU exhaust cone
  addTailFin(tailB, v3(0, 3.45, -14.2), 6.25, 5.15, 1.85, -3.65, pal.stripe, pal.rib, { snapFrac: 0.94 });
  tailB.pushTransform([0, 2.85, -18.25], [Math.PI * 0.5, 0, 0]);
  tailB.addCylinder('air_exhaust_hot', 0.22, 0.30, 0.52, 10);
  tailB.popMatrix();

  // Collapsed dual-wheel nose & main landing gear (unless detached for Ref 6!)
  if (!detachGear) {
    addLandingGear(fb, v3(0, 0.38, 12.8), 0.78, 0.38, 0.22, 2, pal.belly, pal.tire, pal.dull, [0.42, 0, 0.12]);
    addLandingGear(wb, v3(-2.85, 0.65, -0.45), 0.95, 0.56, 0.34, 2, pal.belly, pal.tire, pal.dull, [-0.15, 0, 0.48]);
    addLandingGear(wb, v3(2.85, 0.65, -0.45), 0.95, 0.56, 0.34, 2, pal.belly, pal.tire, pal.dull, [0.18, 0, -0.52]);
  }

  // Flush interior tunnel floor slab & breakable cabin-floor hatch
  fb.addBox('air_alu_dark', 3.1, 0.16, tun.ru * LEN * 1.8, 0, 1.18, tunZ);
  foreGroup.add(
    createBreakableDeckGap(
      mats,
      `airliner_floor_${damage.seed}`,
      group.name,
      v3(0, 1.24, 3.65),
      2.2,
      2.8,
      'steel-grate',
      variant === 'ocean' ? 'ocean' : 'desert',
      7370 + damage.seed
    )
  );
  foreGroup.add(fb.build(`${group.name}_ForeMesh`, mats));
  if (split) aftGroup.add(ab.build(`${group.name}_AftMesh`, mats));

  // Optional detached turbofan engine, detached wing bridge, & detached landing gear bogie!
  let detachedEngine: THREE.Group | null = null;
  if (detachPortEngine) {
    const eb = new MeshBatcher();
    addTurbofanNacelle(eb, v3(0, 0, 0), 1.06, 3.75, pal.skinA, 'air_alu_bare', 'air_exhaust_hot', 18);
    // Torn pylon stub & dangling hydraulic hoses
    eb.addBox(pal.rib, 0.38, 0.55, 1.9, 0, 1.08, -0.35);
    addDanglingCable(eb, v3(0.2, 0.8, -1.6), v3(0.9, -0.5, -2.5), 0.4, 0.03);
    addDanglingCable(eb, v3(-0.3, 0.5, -1.7), v3(-1.1, -0.4, -2.3), 0.45, 0.025);
    detachedEngine = eb.build(`${group.name}_DetachedEngine`, mats);
    detachedEngine.position.set(7.6, 0.15, 4.2);
    detachedEngine.rotation.set(0.18, 0.38, -0.42);
    group.add(detachedEngine);
  }

  let detachedWing: THREE.Group | null = null;
  if (detachStarboardWing) {
    const dwb = new MeshBatcher();
    addAirfoilWing(dwb, {
      side: -1,
      root: v3(0, 0, 0),
      span: 13.0,
      rootChord: 4.55,
      tipChord: 1.45,
      sweepZ: -5.2,
      dihedralY: 0.65,
      thickness: 0.125,
      camber: 0.022,
      skinMat: pal.dull,
      ribMat: pal.rib,
      snapFrac: 0.88,
      droopY: -0.45,
      flapDeflect: true,
      exposedRibs: true,
    });
    detachedWing = dwb.build(`${group.name}_DetachedWing`, mats);
    detachedWing.position.set(-4.5, 0.85, -1.2);
    group.add(detachedWing);
  }

  let detachedGear: THREE.Group | null = null;
  if (detachGear) {
    const gb = new MeshBatcher();
    addLandingGear(gb, v3(0, 1.65, 0), 1.65, 0.68, 0.42, 2, pal.belly, pal.tire, pal.dull, [0.32, 0.2, 0.18]);
    detachedGear = gb.build(`${group.name}_DetachedGear`, mats);
    detachedGear.position.set(5.4, 0.0, 9.2);
    group.add(detachedGear);
  }

  const portal = {
    id: `airliner_tunnel_${damage.seed}`,
    ship: group.name,
    kind: 'tunnel' as const,
    entry: [4.2, 1.45, tunZ],
    center: [0, 1.45, tunZ],
    exit: [-4.2, 1.45, tunZ],
    width: tun.ru * LEN * 1.75,
    height: 2.75,
  };
  foreGroup.userData.tunnelPortal = portal;
  group.userData.tunnelPortal = portal;

  return { group, foreGroup, aftGroup, detachedEngine, detachedWing, detachedGear };
}

function bPane(b: MeshBatcher, pos: THREE.Vector3, rot: [number, number, number], w: number, h: number): void {
  b.pushTransform([pos.x, pos.y, pos.z], rot);
  b.addBox('air_alu_dark', w + 0.10, h + 0.09, 0.06);
  b.addBox('glass_dark', w, h, 0.08);
  b.popMatrix();
}

/**
 * Commercial Regional Twin-Turboprop Airliner (ATR-72 / Dash-8 — inspired by Reference Image 2!).
 * 25.8 m long, 26.5 m wingspan. Sun-bleached cream/white fuselage, pointed tapered nose cone,
 * open nose-gear well with twin doors, 6-pane wraparound windshield, crisp oval passenger
 * window row, high-mounted straight-tapered wings (one snapped!), twin underslung turboprop
 * nacelles with 4-blade yellow-tipped bent propellers, tall swept T-tail, & through-cabin tunnel!
 */
export function buildTurboprop(
  mats: MaterialLibrary,
  variant: AircraftVariant,
  damage: DamageConfig = DEFAULT_DAMAGE
): THREE.Group {
  const b = new MeshBatcher();
  const pal = getAircraftPalette(variant, 'commercial');
  pal.stripe = variant === 'desert' ? 'air_crimson' : pal.stripe;
  const root = new THREE.Group();
  root.name = `Aircraft_Turboprop_${variant}`;
  const LEN = 25.8;

  const stations: FuselageStation[] = [
    { u: 0.00, z: -12.9, cy: 1.98, rx: 0.16, ryTop: 0.24, ryBot: 0.18 },
    { u: 0.18, z: -8.25, cy: 1.56, rx: 0.96, ryTop: 1.08, ryBot: 0.94 },
    { u: 0.30, z: -5.15, cy: 1.42, rx: 1.38, ryTop: 1.48, ryBot: 1.34 },
    { u: 0.78, z: 7.22,  cy: 1.42, rx: 1.40, ryTop: 1.48, ryBot: 1.36 },
    { u: 0.90, z: 10.3,  cy: 1.32, rx: 0.98, ryTop: 1.06, ryBot: 0.98 },
    { u: 0.97, z: 12.1,  cy: 1.15, rx: 0.44, ryTop: 0.46, ryBot: 0.44 },
    { u: 1.00, z: 12.9,  cy: 1.12, rx: 0.06, ryTop: 0.06, ryBot: 0.06 },
  ];

  const zones = generateShipDamage(
    'turboprop',
    damage,
    { u: 0.38, v: 0.50, ru: 0.075, rv: 0.39, uJitter: 0.014 },
    3,
    [0.18, 0.84],
    [0.34, 0.86],
    0.85
  );
  const tun = zones[0];
  const tunZ = (tun.u - 0.5) * LEN;

  const ev = addLoftedFuselage(b, stations, zones, pal, {
    nu: 34,
    nv: 16,
    thickness: 0.075,
    stripeV: [0.46, 0.52],
    bellyV: 0.30,
    ringCount: 18,
    stringerCount: 6,
    floorV: 0.28,
    floorHoleU: [0.62, 0.70],
    camoScale: 5.5,
    weatherAmount: 0.42,
    severity: damage.severity,
    weatherSeed: 720 + damage.seed,
  });

  // Wraparound cockpit windshield panes (strictly outside lofted nose!) + open dark nose-gear well doors (Ref 2!)
  addSurfaceWindshield(
    b,
    ev.evalPt,
    [
      { u: 0.905, v: 0.82, w: 0.48, h: 0.34 },
      { u: 0.888, v: 0.70, w: 0.48, h: 0.32 },
      { u: 0.866, v: 0.62, w: 0.40, h: 0.30 },
    ],
    'glass_dark',
    pal.dull,
    0.035
  );
  for (const side of [-1, 1] as const) {
    b.addBox(pal.skinB, 0.06, 0.38, 0.95, side * 0.38, 0.28, 9.6);
  }
  b.addBox('interior_void', 0.62, 0.34, 0.95, 0, 0.26, 9.6);
  // Subtle lower fuselage landing-gear blister sponson (iconic ATR-72 detail in Ref 2!)
  for (const side of [-1, 1] as const) {
    b.pushTransform([side * 1.42, 0.78, -0.35], [Math.PI * 0.5, 0, 0]);
    b.addCylinder(pal.skinB, 0.46, 0.42, 4.4, 10);
    b.popMatrix();
  }

  // Row of oval passenger windows (Ref 2!) & cabin seats
  addWindowRow(b, ev.evalPt, zones, 0.26, 0.78, 0.58, 13, 0.30, 0.38, 'glass_dark', 0.04);
  addCabinSeats(b, ev.evalPt, zones, 0.28, 0.76, 0.28, 10, 'air_seat_blue', pal.dull, 2);

  // High-mounted straight-tapered wings + twin turboprop nacelles & 4-blade yellow-tipped props!
  for (const side of [-1, 1] as const) {
    addAirfoilWing(b, {
      side,
      root: v3(side * 1.15, 2.72, 0.85),
      span: 12.1,
      rootChord: 2.85,
      tipChord: 1.25,
      sweepZ: -0.65,
      dihedralY: 0.15,
      thickness: 0.13,
      camber: 0.025,
      skinMat: pal.skinA,
      ribMat: pal.rib,
      snapFrac: side === 1 ? 0.64 : 1.0,
      droopY: side === 1 ? -1.45 : -0.18,
      flapDeflect: true,
    });
    const ex = side * 3.85;
    addTurbofanNacelle(b, v3(ex, 2.15, 1.95), 0.72, 2.95, pal.skinA, 'air_alu_bare', 'air_exhaust_hot', 10);
    addPropeller(b, v3(ex, 2.15, 3.55), 1.98, 4, pal.prop, pal.skinA, pal.propTip, {
      spinnerLen: 0.48,
      spinnerR: 0.28,
      bentSeed: 72 + side * 19 + damage.seed,
      yawOffset: side === -1 ? 0.78 : 0.18,
    });
    // Torn exposed APU/access hatch near wing root (Ref 2!)
    if (side === -1) {
      b.pushTransform([side * 1.55, 2.75, -0.85], [0.42, 0.28, -0.65]);
      b.addBox('air_scorch', 0.95, 0.12, 1.15);
      b.popMatrix();
    }
    // High T-tail horizontal stabilizer
    addAirfoilWing(b, {
      side,
      root: v3(0, 6.72, -12.65),
      span: 3.45,
      rootChord: 1.55,
      tipChord: 0.78,
      sweepZ: -0.58,
      dihedralY: 0.0,
      thickness: 0.09,
      camber: 0,
      skinMat: pal.skinA,
      ribMat: pal.rib,
    });
  }
  // Tall swept vertical T-tail fin (merged cleanly into tapered tailcone!)
  addTailFin(b, v3(0, 1.92, -10.35), 4.95, 3.65, 1.48, -2.25, pal.stripe, pal.rib);

  // Flush tunnel floor slab & breakable cabin-floor hatch
  b.addBox('air_alu_dark', 2.35, 0.14, tun.ru * LEN * 1.8, 0, 0.62, tunZ);
  root.add(
    createBreakableDeckGap(
      mats,
      `turboprop_floor_${damage.seed}`,
      root.name,
      v3(0, 0.68, 4.1),
      1.65,
      2.1,
      'steel-grate',
      variant === 'ocean' ? 'ocean' : 'desert',
      7200 + damage.seed
    )
  );
  root.add(b.build('Commercial_Turboprop_Mesh', mats));
  root.userData.tunnelPortal = {
    id: `turboprop_tunnel_${damage.seed}`,
    ship: root.name,
    kind: 'tunnel' as const,
    entry: [3.4, 0.85, tunZ],
    center: [0, 0.85, tunZ],
    exit: [-3.4, 0.85, tunZ],
    width: tun.ru * LEN * 1.7,
    height: 2.35,
  };
  return root;
}
