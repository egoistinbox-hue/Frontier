import * as THREE from 'three';
import {
  addAirfoilWing,
  addAirframeAvionics,
  addCabinDoor,
  addCabinSeats,
  addDanglingCable,
  addExposedRadome,
  addKarmanFairing,
  addLandingGear,
  addLoftedFuselage,
  addPropeller,
  addScoopFairing,
  addSculptedCockpit,
  addTailFin,
  addTurbofanNacelle,
  addWindowRow,
  cockpitHoleFromPanes,
  getAircraftPalette,
  type CockpitPaneSpec,
  type FuselageStation,
} from './aircraftCommon';
import { createBreakableDeckGap, generateShipDamage } from './damage';
import { MeshBatcher, v3 } from './geom';
import type { MaterialLibrary } from './materials';
import { lerp } from './rng';
import { DEFAULT_DAMAGE, type AircraftVariant, type DamageConfig } from './types';

export interface BuiltAirliner {
  group: THREE.Group;
  foreGroup: THREE.Group;
  aftGroup: THREE.Group;
  detachedEngine?: THREE.Group;
  detachedWing?: THREE.Group;
  detachedGear?: THREE.Group;
}

/**
 * Commercial Narrowbody Twin-Jet Airliner (Boeing 737-800 / Airbus A320 — Refs 3, 4 & 6!).
 * 36.4 m long, 34.8 m wingspan, 3.84 m double-bubble cabin diameter.
 * - Silky monotone-Hermite compound fuselage (plump egg-shaped nose, swept cockpit brow step, upswept APU tailcone)
 * - True deeply-recessed 6-pane Boeing 737 V-chevron cockpit windshield + eyebrow windows + wipers + full flight deck
 * - 16-rib geodesic exposed nose radome with flat-plate radar dish, avionics & curved half-peeled fiberglass shell (Ref 3)
 * - Dense closely-spaced C-channel ring-frames, Z-stringers, overhead luggage bins, individual 3+3 contoured seats
 * - High-bypass CFM56 "hamster-pouch" turbofans with 24 twisted titanium blades, polished lip, vortex strake & torn top cowl
 * - 20-seg NACA swept wings with Karman belly fairing, 4 flap-track canoes, leading-edge aluminum slats & blended sharklets
 * - Cleanly supports intact-or-split crash configs + drive-through cabin breach tunnel + breakable cabin floor!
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
  // Authentic Boeing 737-800 cross-section profile (plump egg nose -> clear flat brow -> full 3.84 m barrel -> upswept tail)
  const stations: FuselageStation[] = [
    { u: 0.00, z: -18.2, cy: 3.10, rx: 0.20, ryTop: 0.24, ryBot: 0.20 },
    { u: 0.08, z: -15.3, cy: 2.82, rx: 0.86, ryTop: 0.96, ryBot: 0.82 },
    { u: 0.16, z: -12.4, cy: 2.48, rx: 1.48, ryTop: 1.62, ryBot: 1.42 },
    { u: 0.25, z: -9.1,  cy: 2.16, rx: 1.88, ryTop: 2.02, ryBot: 1.88, shoulder: 0.06 },
    { u: 0.52, z: 0.7,   cy: 2.16, rx: 1.92, ryTop: 2.06, ryBot: 1.92, shoulder: 0.06 },
    { u: 0.80, z: 10.9,  cy: 2.16, rx: 1.92, ryTop: 2.06, ryBot: 1.92, shoulder: 0.06 },
    { u: 0.855, z: 12.9, cy: 2.12, rx: 1.78, ryTop: 1.92, ryBot: 1.84 }, // cockpit rear shoulder
    { u: 0.892, z: 14.3, cy: 2.02, rx: 1.54, ryTop: 1.52, ryBot: 1.70 }, // upper brow step
    { u: 0.925, z: 15.5, cy: 1.78, rx: 1.24, ryTop: 0.94, ryBot: 1.38 }, // windshield lower sill / radome flange!
    { u: 0.958, z: 16.7, cy: 1.62, rx: 0.92, ryTop: 0.78, ryBot: 1.00 }, // plump nose curve
    { u: 0.985, z: 17.65, cy: 1.54, rx: 0.48, ryTop: 0.44, ryBot: 0.50 }, // rounded dome tip
    { u: 1.00, z: 18.2,  cy: 1.52, rx: 0.04, ryTop: 0.04, ryBot: 0.04 },
  ];

  // Well-proportioned drive-through cabin breach (keeps strong recognizable curved 737 barrel!) + narrow ripped ring-frame gash (Ref 3!)
  const zones = generateShipDamage(
    'airliner-jet',
    damage,
    { u: 0.65, v: 0.50, ru: 0.056, rv: 0.36, uJitter: 0.01 },
    2,
    [0.24, 0.56],
    [0.40, 0.80],
    0.72
  );
  // Signature Ref 3 dramatic narrow vertical ring-frame gash right behind the cockpit door!
  zones.push({ u: 0.785, v: 0.62, ru: 0.032, rv: 0.28, side: 0, seed: 737, jag: 0.24, isTunnel: false });
  const tun = zones[0];
  const tunZ = (tun.u - 0.5) * LEN;
  const splitU = 0.54;
  const noseUMax = exposedRadome ? 0.926 : 1.0;

  // Classic Boeing 737 6-pane sweeping V-chevron wraparound cockpit windshield!
  const cockpitPanes: CockpitPaneSpec[] = [
    { bl: [0.920, 0.97], br: [0.902, 0.78], tr: [0.878, 0.83], tl: [0.888, 0.97], wiper: true, brokenPort: exposedRadome && !split },
    { bl: [0.902, 0.78], br: [0.878, 0.64], tr: [0.862, 0.76], tl: [0.878, 0.83], wiper: false },
    { bl: [0.878, 0.64], br: [0.854, 0.68], tr: [0.850, 0.78], tl: [0.862, 0.76], wiper: false },
  ];

  const fb = new MeshBatcher();
  const evFore = addLoftedFuselage(fb, stations, zones, pal, {
    nu: 108,
    nv: 42,
    uMin: split ? splitU : 0.0,
    uMax: noseUMax,
    thickness: 0.105,
    stripeV: [0.46, 0.53],
    stripeU: [0.10, 0.88],
    bellyV: 0.34,
    cockpitHole: cockpitHoleFromPanes(cockpitPanes),
    radomeSeamU: exposedRadome ? null : 0.926,
    panelRingCount: 0,
    panelVariation: false,
    ringCount: 38,
    stringerCount: 12,
    stringerUMax: 0.85,
    floorV: 0.30,
    floorHoleU: [0.71, 0.76],
    overheadBins: true,
    severity: damage.severity,
    capNose: exposedRadome,
    fractureAtUMin: split,
  });

  // Sculpted deeply-recessed rounded-corner 6-pane windshield + smooth pill eyebrow windows + full dark flight deck!
  addSculptedCockpit(fb, evFore, cockpitPanes, pal, {
    depth: 0.24,
    collarWidth: 0.08,
    interiorU: 0.875,
    floorY: 2.08,
    eyebrows: true,
    cornerFrac: 0.24,
    maxU: exposedRadome ? 0.925 : 0.935,
  });

  // Exposed geodesic 16-rib radar cone & slotted-array weather radar dish matching exact asymmetric station 0.926!
  if (exposedRadome) {
    const radSt = evFore.sampleStation(0.926);
    addExposedRadome(fb, v3(0, radSt.cy, radSt.z - 0.02), radSt.rx * 0.995, radSt.ryBot * 0.99, 2.32, pal.rib, pal.dull, pal.skinA, radSt.ryTop * 0.99);
  }

  // Fuselage-conforming curved rounded-rect boarding doors (L1/R1) + overwing exits + squircle windows!
  for (const side of [-1, 1] as const) {
    addCabinDoor(fb, evFore, zones, 0.834, 0.54, side, 0.88, 1.82, pal, { doorStyle: 'plug', cornerRatio: 0.48 });
    if (!split) {
      addCabinDoor(fb, evFore, zones, 0.495, 0.59, side, 0.56, 1.08, pal, { doorStyle: 'overwing', cornerRatio: 0.46 });
      addCabinDoor(fb, evFore, zones, 0.468, 0.59, side, 0.56, 1.08, pal, { doorStyle: 'overwing', cornerRatio: 0.46 });
      addCabinDoor(fb, evFore, zones, 0.228, 0.55, side, 0.82, 1.72, pal, { doorStyle: 'plug', cornerRatio: 0.48 });
    }
  }
  addWindowRow(fb, evFore, zones, split ? splitU + 0.04 : 0.255, 0.79, 0.59, split ? 10 : 24, 0.30, 0.40, pal.glass, true, 73 + damage.seed);
  addCabinSeats(fb, evFore, zones, split ? splitU + 0.05 : 0.27, 0.78, 0.30, split ? 9 : 18, 'air_seat_blue', pal.dull, 3);
  addAirframeAvionics(fb, evFore, zones, pal, {
    pitotU: 0.892,
    vhfUs: split ? [0.73] : [0.73, 0.42, 0.26],
    satcomU: split ? null : 0.35,
    beaconU: 0.57,
    apu: !split,
  });

  // Collapsed twin-tire nose landing gear (grooved tires, forged torque link, steering rams & dual strut taxi lamps!) + ribbed doors!
  addLandingGear(fb, v3(0, 0.86, 13.85), 1.08, 0.42, 0.22, 2, 'air_white', pal.tire, 'air_alu_bare', [0.46, 0.14, 0.08], {
    style: 'nose',
    taxiLights: true,
  });
  for (const side of [-1, 1] as const) {
    fb.pushTransform([side * 0.62, 0.36, 13.8], [0, 0, side * 0.22]);
    fb.addBox(pal.belly, 0.055, 0.62, 1.48);
    fb.addBox('air_alu_rib', 0.036, 0.52, 1.34, -side * 0.02, 0, 0);
    for (const rz of [-0.42, 0, 0.42]) {
      fb.addBox('air_alu_dull', 0.05, 0.50, 0.04, -side * 0.03, 0, rz);
    }
    fb.popMatrix();
    fb.addTube('air_alu_polished', [v3(side * 0.22, 0.58, 13.6), v3(side * 0.52, 0.38, 13.6)], 0.018, 5, true, true);
  }

  const ab = new MeshBatcher();
  if (split) {
    const evAft = addLoftedFuselage(ab, stations, zones, pal, {
      nu: 108,
      nv: 42,
      uMin: 0.0,
      uMax: splitU - 0.02,
      thickness: 0.105,
      stripeV: [0.46, 0.53],
      stripeU: [0.10, 0.88],
      bellyV: 0.34,
      panelRingCount: 0,
      panelVariation: false,
      ringCount: 38,
      stringerCount: 12,
      floorV: 0.30,
      overheadBins: true,
      severity: damage.severity,
      fractureAtUMax: true,
    });
    for (const side of [-1, 1] as const) {
      addCabinDoor(ab, evAft, zones, 0.48, 0.59, side, 0.56, 1.08, pal);
      addCabinDoor(ab, evAft, zones, 0.228, 0.55, side, 0.82, 1.72, pal);
    }
    addWindowRow(ab, evAft, zones, 0.255, splitU - 0.06, 0.59, 12, 0.30, 0.40, pal.glass, true, 79 + damage.seed);
    addCabinSeats(ab, evAft, zones, 0.27, splitU - 0.07, 0.30, 9, 'air_seat_blue', pal.dull, 3);
    addAirframeAvionics(ab, evAft, zones, pal, { vhfUs: [0.42, 0.26], satcomU: 0.35, apu: true });
  }

  const wingB = split ? ab : fb;
  const tailB = split ? ab : fb;

  // Smooth bulging aerodynamic Karman wing-to-body belly saddle fairing!
  addKarmanFairing(wingB, v3(0, 0.86, 0.45), 2.18, 1.38, 11.4, pal.panel);

  // Swept low-mounted 737-800 wings (20-seg NACA, polished aluminum LE slats, 4 flap-track canoes, blended sharklet!)
  let detachedWing: THREE.Group | undefined;
  let detachedEngine: THREE.Group | undefined;
  let detachedGear: THREE.Group | undefined;

  for (const side of [-1, 1] as const) {
    if (detachStarboardWing && side === -1) {
      const wb = new MeshBatcher();
      addAirfoilWing(wb, {
        side: -1,
        root: v3(0, 0, 0),
        span: 14.8,
        rootChord: 5.05,
        tipChord: 1.55,
        sweepZ: -5.8,
        dihedralY: 1.25,
        thickness: 0.125,
        skinMat: pal.panel,
        ribMat: pal.rib,
        leadingEdgeMat: pal.polished,
        snapFrac: 0.78,
        flapTracks: 4,
        flapDeflect: true,
        exposedRibs: true,
      });
      detachedWing = wb.build(`${group.name}_DetachedWing`, mats);
      group.add(detachedWing);
      continue;
    }
    const snap = side === 1 ? 0.72 : 1.0;
    const droop = side === 1 ? -0.45 : -0.14;
    addAirfoilWing(wingB, {
      side,
      root: v3(side * 1.72, 1.12, 1.25),
      span: 15.6,
      rootChord: 5.55,
      tipChord: 1.48,
      sweepZ: -6.4,
      dihedralY: 1.55,
      thickness: 0.125,
      skinMat: pal.panel,
      ribMat: pal.rib,
      leadingEdgeMat: pal.polished,
      snapFrac: snap,
      droopY: droop,
      wingletH: side === -1 ? 2.15 : 0,
      flapTracks: 4,
      flapDeflect: true,
      controlStyle: 'airliner',
      flapSplits: [0.226],
    });
    if (snap < 0.98) {
      addDanglingCable(wingB, v3(side * 12.6, 1.85, -3.4), v3(side * 13.8, 0.25, -3.8), 0.35, 0.028);
    }

    // Iconic CFM56-7B "hamster-pouch" high-bypass turbofan anchored directly to exact wing chord/elevation (ZERO poke-through!)
    const exAbs = 5.25;
    const fEng = (exAbs - 1.72) / 15.6;
    const wyEng = 1.12 + 1.55 * fEng + droop * fEng * fEng;
    const wzEng = 1.25 - 6.4 * fEng;
    const wcEng = lerp(5.55, 1.48, fEng);
    const wLeEng = wzEng + 0.25 * wcEng;
    const engPos = v3(side * exAbs, 0.48, wLeEng + 1.32);
    if (detachPortEngine && side === 1) {
      const eb = new MeshBatcher();
      addTurbofanNacelle(eb, v3(0, 1.05, 0), 1.16, 4.15, pal.skinA, pal.polished, 'air_titanium', {
        bladeCount: 24,
        hamsterPouch: true,
        tornTop: true,
        strakeSide: -1,
      });
      detachedEngine = eb.build(`${group.name}_DetachedEngine`, mats);
      detachedEngine.position.set(6.8, -0.35, 4.6);
      detachedEngine.rotation.set(0.14, 0.28, 0.26);
      group.add(detachedEngine);
    } else {
      addTurbofanNacelle(wingB, engPos, 1.16, 4.15, pal.skinA, pal.polished, 'air_titanium', {
        bladeCount: 24,
        hamsterPouch: true,
        pylon: { topY: wyEng - engPos.y + 0.04, shiftZ: wzEng - engPos.z - 0.12, mat: pal.skinA },
        strakeSide: -side as 1 | -1,
      });
    }
  }

  // Main twin-tire landing gear bogie (collapsed or detached in jungle creek — Ref 6 & 737 NG ref!)
  if (detachGear) {
    const gb = new MeshBatcher();
    addLandingGear(gb, v3(0, 1.85, 0), 1.65, 0.64, 0.36, 2, 'air_white', pal.tire, 'air_alu_bare', [0.35, 0.25, -0.22], {
      style: 'main',
      detached: true,
      sideBraceDir: 1,
      doorSide: -1,
      doorMat: pal.belly,
    });
    detachedGear = gb.build(`${group.name}_DetachedGear`, mats);
    group.add(detachedGear);
  } else {
    addLandingGear(wingB, v3(2.85, 1.05, -0.85), 1.12, 0.56, 0.32, 2, 'air_white', pal.tire, 'air_alu_bare', [0.68, 0, -0.45], {
      style: 'main',
      sideBraceDir: -1,
      doorSide: 1,
      doorMat: pal.belly,
    });
  }

  // Sleek tall 737-800 vertical tailfin (FIXED OUTWARD WINDING!) with curved dorsal strake fillet & beacon!
  addTailFin(tailB, v3(0, 3.25, -13.6), 6.55, 5.45, 1.72, -3.75, pal.stripe, pal.rib, {
    snapFrac: 0.96,
    dorsalFillet: true,
    roundedTip: true,
    beacon: true,
    leadingEdgeMat: pal.polished,
  });
  for (const side of [-1, 1] as const) {
    addAirfoilWing(tailB, {
      side,
      root: v3(side * 0.42, 3.12, -14.8),
      span: 6.45,
      rootChord: 2.95,
      tipChord: 0.98,
      sweepZ: -2.45,
      dihedralY: 0.52,
      thickness: 0.09,
      camber: 0,
      skinMat: pal.panel,
      ribMat: pal.rib,
      leadingEdgeMat: pal.polished,
      snapFrac: side === 1 ? 0.88 : 1.0,
    });
  }

  // Flush tunnel floor slab & breakable cabin-floor hatch
  fb.addBox('air_alu_dark', 3.45, 0.14, tun.ru * LEN * 1.9, 0, 1.18, tunZ);
  foreGroup.add(fb.build(`${group.name}_ForeMesh`, mats));
  foreGroup.add(
    createBreakableDeckGap(
      mats,
      `airliner_floor_${damage.seed}`,
      group.name,
      new THREE.Vector3(0, 1.24, (0.735 - 0.5) * LEN),
      2.85,
      2.25,
      'steel-grate',
      variant === 'ocean' ? 'ocean' : 'desert',
      damage.seed + 71
    )
  );
  if (split) {
    aftGroup.add(ab.build(`${group.name}_AftMesh`, mats));
  }

  const portal = {
    id: `airliner_tunnel_${damage.seed}`,
    ship: group.name,
    kind: 'tunnel' as const,
    entry: [4.2, 1.24, tunZ] as [number, number, number],
    center: [0, 1.24, tunZ] as [number, number, number],
    exit: [-4.2, 1.24, tunZ] as [number, number, number],
    width: Math.max(4.4, tun.ru * LEN * 2.0),
    height: 3.15,
  };
  foreGroup.userData.tunnelPortal = portal;
  group.userData.tunnelPortal = portal;
  return { group, foreGroup, aftGroup, detachedEngine, detachedWing, detachedGear };
}

/**
 * Regional Twin-Turboprop Airliner (ATR-72 / Convair / SAIR — matching Reference Image 2!).
 * 25.8 m long, 27.0 m wingspan. Plump rounded egg nose (NOT a pointy dart!), deeply-recessed
 * 6-pane wraparound cockpit windshield + eyebrow windows, crisp row of 16 beveled oval cabin
 * windows, sleek rounded-tip swept tailfin with dorsal fillet (and optional T-tail!), high/mid
 * wing-mounted chunky circular turboprop nacelles with huge wide-chord 4-blade yellow-tipped
 * paddle propellers, Karman fairing, gear blister sponsons, & open nose-gear well!
 */
export function buildTurboprop(mats: MaterialLibrary, variant: AircraftVariant, damage: DamageConfig = DEFAULT_DAMAGE): THREE.Group {
  const pal = getAircraftPalette(variant, 'commercial');
  const root = new THREE.Group();
  root.name = `Aircraft_Turboprop_${variant}`;
  const b = new MeshBatcher();

  const LEN = 25.8;
  // Plump rounded egg-nosed cylindrical regional airliner profile (matching Ref 2!)
  const stations: FuselageStation[] = [
    { u: 0.00, z: -12.9, cy: 2.38, rx: 0.16, ryTop: 0.22, ryBot: 0.16 },
    { u: 0.12, z: -9.8,  cy: 2.02, rx: 0.92, ryTop: 1.06, ryBot: 0.88 },
    { u: 0.22, z: -7.2,  cy: 1.66, rx: 1.44, ryTop: 1.56, ryBot: 1.42 },
    { u: 0.78, z: 7.2,   cy: 1.66, rx: 1.48, ryTop: 1.60, ryBot: 1.46 },
    { u: 0.85, z: 9.0,   cy: 1.62, rx: 1.38, ryTop: 1.46, ryBot: 1.38 }, // cockpit shoulder
    { u: 0.895, z: 10.2, cy: 1.52, rx: 1.22, ryTop: 1.18, ryBot: 1.26 }, // cockpit brow step
    { u: 0.935, z: 11.2,  cy: 1.38, rx: 0.98, ryTop: 0.84, ryBot: 1.02 }, // radome collar
    { u: 0.962, z: 11.92, cy: 1.32, rx: 0.84, ryTop: 0.74, ryBot: 0.84 }, // plump rounded hemisphere!
    { u: 0.984, z: 12.48, cy: 1.30, rx: 0.56, ryTop: 0.50, ryBot: 0.56 },
    { u: 0.996, z: 12.79, cy: 1.29, rx: 0.28, ryTop: 0.26, ryBot: 0.28 },
    { u: 1.00,  z: 12.9,  cy: 1.29, rx: 0.02, ryTop: 0.02, ryBot: 0.02 },
  ];

  const zones = generateShipDamage(
    'turboprop',
    damage,
    { u: 0.37, v: 0.50, ru: 0.068, rv: 0.36, uJitter: 0.012 },
    2,
    [0.20, 0.74],
    [0.40, 0.84],
    0.72
  );
  const tun = zones[0];
  const tunZ = (tun.u - 0.5) * LEN;

  const tpPanes: CockpitPaneSpec[] = [
    { bl: [0.928, 0.97], br: [0.908, 0.76], tr: [0.880, 0.82], tl: [0.892, 0.97], wiper: true, brokenPort: true },
    { bl: [0.908, 0.76], br: [0.880, 0.62], tr: [0.862, 0.76], tl: [0.880, 0.82], brokenStbd: true },
    { bl: [0.880, 0.62], br: [0.854, 0.66], tr: [0.850, 0.77], tl: [0.862, 0.76] },
  ];

  const ev = addLoftedFuselage(b, stations, zones, pal, {
    nu: 100,
    nv: 40,
    thickness: 0.085,
    stripeV: [0.46, 0.51],
    stripeU: [0.12, 0.88],
    bellyV: 0.28,
    cockpitHole: cockpitHoleFromPanes(tpPanes),
    radomeSeamU: 0.935,
    panelRingCount: 0,
    panelVariation: false,
    ringCount: 30,
    stringerCount: 10,
    stringerUMax: 0.84,
    floorV: 0.28,
    floorHoleU: [0.62, 0.68],
    overheadBins: true,
    severity: damage.severity,
    radomeMat: pal.skinB,
  });

  // Deeply-recessed rounded-corner 6-pane wraparound cockpit windshield + pill eyebrow windows + wipers (Ref 2!)
  addSculptedCockpit(b, ev, tpPanes, pal, { depth: 0.20, collarWidth: 0.072, interiorU: 0.88, floorY: 1.55, eyebrows: true, cornerFrac: 0.24, maxU: 0.934 });

  // Open dark nose-gear well with twin ribbed hinged doors & collapsed twin-wheel nose bogie (Ref 2!)
  for (const side of [-1, 1] as const) {
    b.pushTransform([side * 0.46, 0.34, 9.8], [0, 0, side * 0.34]);
    b.addBox(pal.skinB, 0.05, 0.46, 1.18);
    for (const rz of [-0.34, 0, 0.34]) b.addBox('air_alu_dull', 0.045, 0.38, 0.036, -side * 0.025, 0, rz);
    b.popMatrix();
    addCabinDoor(b, ev, zones, 0.81, 0.52, side, 0.78, 1.62, pal, { doorStyle: 'plug', cornerRatio: 0.48 });
    addCabinDoor(b, ev, zones, 0.25, 0.54, side, 0.76, 1.58, pal, { doorStyle: 'plug', cornerRatio: 0.48 });
    // Smooth lofted lower fuselage main-gear blister sponson + peeking collapsed twin-wheel main bogie!
    addKarmanFairing(b, v3(side * 1.38, 0.82, -0.25), 0.56, 1.05, 5.6, pal.skinB);
    addLandingGear(b, v3(side * 1.55, 0.78, -0.15), 0.72, 0.38, 0.20, 2, 'air_white', pal.tire, 'air_alu_bare', [0.55, 0, -side * 0.32], {
      style: 'main',
      sideBraceDir: 0,
    });
  }
  b.addBox('interior_void', 0.68, 0.38, 1.15, 0, 0.34, 9.8);
  addLandingGear(b, v3(0, 0.56, 9.85), 0.68, 0.26, 0.14, 2, 'air_white', pal.tire, 'air_alu_bare', [0.72, -0.10, 0.08], {
    style: 'nose',
    taxiLights: true,
  });
  addDanglingCable(b, v3(0.1, 0.32, 10.1), v3(-0.22, -0.18, 9.6), 0.22, 0.022);

  // Crisp tight row of 16 beveled vertical oval passenger windows (Ref 2!) + seats + avionics
  addWindowRow(b, ev, zones, 0.275, 0.775, 0.58, 16, 0.28, 0.38, pal.glass, true, 55 + damage.seed);
  addCabinSeats(b, ev, zones, 0.29, 0.75, 0.28, 12, 'air_seat_blue', pal.dull, 2);
  addAirframeAvionics(b, ev, zones, pal, { pitotU: 0.90, vhfUs: [0.70, 0.28], beaconU: 0.77, apu: true });

  // Sleek smooth dorsal wing-box saddle fairing (Ref 2!)
  addKarmanFairing(b, v3(0, 3.06, 0.45), 1.42, 0.48, 6.2, pal.skinA);

  // High-mounted straight-tapered ATR-72 wings (black rubber de-icer boots, 3 flap tracks, rounded tips!)
  for (const side of [-1, 1] as const) {
    const droop = side === 1 ? -0.32 : -0.10;
    addAirfoilWing(b, {
      side,
      root: v3(side * 0.98, 2.98, 0.55),
      span: 12.6,
      rootChord: 2.75,
      tipChord: 1.28,
      sweepZ: -0.75,
      dihedralY: 0.18,
      thickness: 0.145,
      skinMat: pal.skinA,
      ribMat: pal.rib,
      leadingEdgeMat: 'air_deice_black',
      snapFrac: side === 1 ? 0.80 : 1.0,
      droopY: droop,
      roundedTip: true,
      flapTracks: 3,
      flapDeflect: true,
      controlStyle: 'airliner',
      flapSplits: [0.267],
    });
    // Sculpted turboprop nacelle locked directly to exact wing geometry + smooth chin scoop + 4-blade paddle prop!
    const exAbs = 4.35;
    const fEng = (exAbs - 0.98) / 12.6;
    const wyEng = 2.98 + 0.18 * fEng + droop * fEng * fEng;
    const wzEng = 0.55 - 0.75 * fEng;
    const wcEng = lerp(2.75, 1.28, fEng);
    const wLeEng = wzEng + 0.25 * wcEng;
    const ex = side * exAbs;
    const ey = wyEng - 0.50;
    const ez = wLeEng + 0.28;
    b.pushTransform([ex, ey, ez], [Math.PI * 0.5, 0, 0]);
    b.addLathe(
      pal.skinA,
      [
        [0.14, -2.55],
        [0.48, -1.65],
        [0.72, -0.45],
        [0.76, 0.88],
        [0.68, 1.92],
        [0.54, 2.28],
        [0.44, 2.15],
      ],
      26,
      false,
      true
    );
    b.addCylinder('air_alu_polished', 0.56, 0.62, 0.14, 24, 0, 2.22, 0);
    b.addCylinder('interior_void', 0.44, 0.44, 0.12, 20, 0, 2.18, 0);
    b.popMatrix();
    // Smooth faired upper nacelle-to-wing saddle blending directly into wing underside!
    addKarmanFairing(b, v3(ex, (ey + wyEng) * 0.5 + 0.08, wzEng - 0.15), 0.56, Math.max(0.46, wyEng - ey + 0.24), wcEng * 1.38, pal.skinA);
    // Smooth lofted rounded chin turbine air intake scoop (NOT a blocky box!) + side titanium exhaust stub
    addScoopFairing(b, v3(ex, ey - 0.62, ez + 1.82), 0.64, 0.42, 1.65, pal.skinB, 'air_alu_dull');
    b.addTube('air_exhaust_hot', [v3(ex + side * 0.66, ey - 0.14, ez + 0.20), v3(ex + side * 0.92, ey - 0.26, ez - 0.50)], 0.16, 12, true, true);
    // Huge wide straight-edged 4-blade black Hamilton Standard clipped-square paddle prop with white+yellow tips (Ref 2!)
    addPropeller(b, v3(ex, ey + 0.04, ez + 2.33), 2.06, 4, pal.prop, pal.polished, pal.propTip, {
      spinnerLen: 0.74,
      spinnerR: 0.36,
      bentSeed: (side === 1 ? 81 : 92) + damage.seed,
      yawOffset: side === 1 ? 0.42 : 0.78,
      bladeStyle: 'paddle',
      chordMul: 0.198,
      stripeMat: 'air_white',
      maxBent: side === 1 ? 1 : 0,
    });
  }

  // Tall swept T-tail vertical fin (FIXED OUTWARD WINDING!) with curved dorsal fillet, bullet fairing & beacon!
  addTailFin(b, v3(0, 2.02, -9.95), 5.05, 3.85, 1.55, -2.35, pal.stripe, pal.rib, {
    dorsalFillet: true,
    roundedTip: false,
    bulletFairing: true,
    beacon: true,
    leadingEdgeMat: 'air_deice_black',
  });
  for (const side of [-1, 1] as const) {
    addAirfoilWing(b, {
      side,
      root: v3(side * 0.12, 7.02, -12.35),
      span: 4.15,
      rootChord: 1.58,
      tipChord: 0.86,
      sweepZ: -0.68,
      dihedralY: 0,
      thickness: 0.09,
      camber: 0,
      skinMat: pal.skinA,
      ribMat: pal.rib,
      leadingEdgeMat: 'air_deice_black',
      roundedTip: true,
    });
  }

  b.addBox('air_alu_dark', 2.65, 0.14, tun.ru * LEN * 1.9, 0, 0.76, tunZ);
  root.add(b.build(`${root.name}_Mesh`, mats));
  root.add(
    createBreakableDeckGap(
      mats,
      `turboprop_floor_${damage.seed}`,
      root.name,
      new THREE.Vector3(0, 0.82, (0.65 - 0.5) * LEN),
      2.15,
      2.05,
      'steel-grate',
      variant === 'ocean' ? 'ocean' : 'desert',
      damage.seed + 72
    )
  );
  root.userData.tunnelPortal = {
    id: `turboprop_tunnel_${damage.seed}`,
    ship: root.name,
    kind: 'tunnel' as const,
    entry: [3.4, 0.82, tunZ] as [number, number, number],
    center: [0, 0.82, tunZ] as [number, number, number],
    exit: [-3.4, 0.82, tunZ] as [number, number, number],
    width: Math.max(4.0, tun.ru * LEN * 2.0),
    height: 2.65,
  };
  return root;
}
