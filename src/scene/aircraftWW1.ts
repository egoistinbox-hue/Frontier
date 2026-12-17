import * as THREE from 'three';
import {
  addAirfoilWing,
  addDanglingCable,
  addLandingGear,
  addLoftedFuselage,
  addPropeller,
  addRadialEngine,
  addRoundel,
  addTailFin,
  getAircraftPalette,
  type FuselageStation,
} from './aircraftCommon';
import { createBreakableDeckGap, generateShipDamage } from './damage';
import { MeshBatcher, v3 } from './geom';
import type { MaterialLibrary } from './materials';
import { DEFAULT_DAMAGE, type AircraftVariant, type DamageConfig } from './types';

/**
 * WW1 Single-Seat Fighter Biplane (Sopwith Camel / Fokker-inspired, 6.0 m long, 8.5 m span).
 * Tapered linen-over-spruce fuselage with torn fabric revealing wooden longeron truss,
 * staggered cambered double wings (one snapped showing exposed wooden ribs), N-struts,
 * catenary bracing wires, rotary radial engine cowling, bent 2-blade wooden prop, & roundels.
 */
export function buildBiplane(
  mats: MaterialLibrary,
  variant: AircraftVariant,
  damage: DamageConfig = DEFAULT_DAMAGE
): THREE.Group {
  const b = new MeshBatcher();
  const pal = getAircraftPalette(variant, 'ww1');
  const root = new THREE.Group();
  root.name = `Aircraft_WW1_Biplane_${variant}`;

  const stations: FuselageStation[] = [
    { u: 0.00, z: -3.2, cy: 0.72, rx: 0.06, ryTop: 0.24, ryBot: 0.14 },
    { u: 0.25, z: -1.7, cy: 0.72, rx: 0.24, ryTop: 0.34, ryBot: 0.28 },
    { u: 0.55, z: 0.1,  cy: 0.76, rx: 0.44, ryTop: 0.48, ryBot: 0.42 },
    { u: 0.78, z: 1.5,  cy: 0.78, rx: 0.48, ryTop: 0.52, ryBot: 0.46 },
    { u: 0.96, z: 2.55, cy: 0.78, rx: 0.49, ryTop: 0.50, ryBot: 0.48 },
    { u: 1.00, z: 2.75, cy: 0.78, rx: 0.44, ryTop: 0.44, ryBot: 0.44 },
  ];
  const zones = generateShipDamage('ww1-biplane', damage, undefined, 3, [0.16, 0.74], [0.28, 0.85], 1.05);
  // Open cockpit cutout
  zones.push({ u: 0.56, v: 0.96, ru: 0.075, rv: 0.18, side: 0, seed: 41, jag: 0.06, isTunnel: false });

  addLoftedFuselage(b, stations, zones, pal, {
    nu: 24,
    nv: 12,
    thickness: 0.04,
    stripeV: [0.58, 0.74],
    bellyV: 0.22,
    ringCount: 11,
    stringerCount: 4,
    floorV: 0.24,
    petals: false,
    weatherSeed: 101 + damage.seed,
  });

  // Aluminum nose cowling + rotary radial engine + bent 2-blade wooden laminated propeller
  addRadialEngine(b, v3(0, 0.78, 2.86), 0.50, 0.54, 'air_alu_dull', 'iron_rusted', 7);
  addPropeller(b, v3(0, 0.78, 2.98), 1.28, 2, 'air_wood_spruce', 'air_alu_bare', 'brass_tarnished', {
    spinnerLen: 0.18,
    spinnerR: 0.13,
    bentSeed: 12 + damage.seed,
    yawOffset: 0.62,
  });

  // Leather cockpit coaming, small windscreen, twin Vickers machine gun barrels, & headrest
  b.pushTransform([0, 1.22, 0.15], [0.12, 0, 0]);
  b.addTorus('oak_dark', 0.34, 0.065, 14, 7);
  b.popMatrix();
  b.pushTransform([0, 1.32, 0.48], [0.55, 0, 0]);
  b.addBox('glass_dark', 0.34, 0.02, 0.18);
  b.popMatrix();
  for (const s of [-0.12, 0.12]) {
    b.pushTransform([s, 1.29, 1.32], [Math.PI * 0.5, 0, 0]);
    b.addCylinder('air_prop_black', 0.032, 0.038, 1.05, 7);
    b.popMatrix();
  }

  // Twin staggered cambered biplane wings (starboard upper snapped at 0.72 showing spruce ribs!)
  for (const side of [-1, 1] as const) {
    // Upper wing
    addAirfoilWing(b, {
      side,
      root: v3(0, 1.98, 1.48),
      span: 4.25,
      rootChord: 1.32,
      tipChord: 1.24,
      sweepZ: -0.08,
      dihedralY: 0.14,
      thickness: 0.10,
      camber: 0.045,
      skinMat: pal.stripe,
      ribMat: pal.wood,
      snapFrac: side === -1 ? 0.74 : 1.0,
      droopY: side === -1 ? -0.45 : -0.06,
      exposedRibs: true,
    });
    // Lower wing
    addAirfoilWing(b, {
      side,
      root: v3(side * 0.42, 0.46, 1.08),
      span: 3.65,
      rootChord: 1.24,
      tipChord: 1.14,
      sweepZ: -0.06,
      dihedralY: 0.24,
      thickness: 0.10,
      camber: 0.045,
      skinMat: pal.skinA,
      ribMat: pal.wood,
      snapFrac: side === -1 ? 0.68 : 1.0,
      droopY: side === -1 ? -0.35 : -0.04,
      exposedRibs: true,
    });
    // Roundels on intact upper wing & lower fuselage sides
    if (side === 1) {
      addRoundel(b, v3(3.15, 2.22, 1.32), [0, 0, -0.03], 0.56);
    }
    addRoundel(b, v3(side * 0.34, 0.74, -0.95), [0, side * 0.12, -side * Math.PI * 0.5], 0.24);

    // Interplane spruce struts (inner & outer pair) + cabane struts + crossed catenary bracing wires!
    const strutXs = side === 1 ? [1.75, 3.35] : [1.75];
    for (const sx of strutXs) {
      const lx = side * sx;
      const ly = 0.46 + 0.24 * (sx / 3.65);
      const uy = 1.98 + 0.14 * (sx / 4.25) + (side === -1 ? -0.14 : 0);
      for (const dz of [0.24, -0.36]) {
        b.addTube(pal.wood, [v3(lx, ly, 1.08 + dz), v3(lx, uy, 1.48 + dz)], 0.028, 5, true, true);
      }
      // Diagonal bracing wire from strut top back to fuselage/inner wing root
      addDanglingCable(b, v3(lx, uy, 1.52), v3(side * (sx - 1.3), ly + 0.02, 1.15), 0.08, 0.009);
      addDanglingCable(b, v3(lx, ly + 0.02, 1.15), v3(side * (sx - 1.3), uy - 0.02, 1.52), 0.08, 0.009);
    }
    // Cabane struts from cockpit cowling to upper wing center
    b.addTube(pal.wood, [v3(side * 0.38, 1.18, 1.65), v3(side * 0.46, 1.96, 1.68)], 0.024, 5);
    b.addTube(pal.wood, [v3(side * 0.38, 1.18, 0.92), v3(side * 0.46, 1.96, 1.12)], 0.024, 5);
  }

  // Horizontal tailplane, curved vertical fin, & snapped tail skid
  for (const side of [-1, 1] as const) {
    addAirfoilWing(b, {
      side,
      root: v3(0, 0.78, -2.82),
      span: 1.28,
      rootChord: 0.78,
      tipChord: 0.52,
      sweepZ: -0.18,
      dihedralY: 0,
      thickness: 0.08,
      camber: 0,
      skinMat: pal.stripe,
      ribMat: pal.wood,
    });
  }
  addTailFin(b, v3(0, 0.82, -2.85), 1.05, 0.92, 0.46, -0.28, pal.skinA, pal.wood);
  b.addTube(pal.wood, [v3(0, 0.55, -2.8), v3(0, 0.08, -3.18)], 0.028, 5);

  // Fixed V-strut undercarriage (one strut bent/collapsed)
  addLandingGear(b, v3(0.46, 0.36, 1.48), 0.78, 0.34, 0.11, 1, pal.wood, pal.tire, pal.linen, [0.18, 0, -0.28]);
  addLandingGear(b, v3(-0.46, 0.36, 1.48), 0.62, 0.34, 0.11, 1, pal.wood, pal.tire, pal.linen, [-0.22, 0, 0.68]);

  root.add(b.build('WW1_Biplane_Mesh', mats));
  root.userData.tunnelPortal = null;
  return root;
}

/**
 * WW1 Twin-Engine Heavy Biplane Bomber (Gotha / Handley-Page inspired, 12.2 m long, 20.4 m span).
 * Iconic huge double-winged WW1 bomber with nose gunner turret ring & twin machine guns,
 * twin strut-mounted engine nacelles, torn linen fuselage exposing wooden truss,
 * box-tail twin fins, and a snapped drooping outer wing!
 */
export function buildWW1Bomber(
  mats: MaterialLibrary,
  variant: AircraftVariant,
  damage: DamageConfig = DEFAULT_DAMAGE
): THREE.Group {
  const b = new MeshBatcher();
  const pal = getAircraftPalette(variant, 'ww1');
  const root = new THREE.Group();
  root.name = `Aircraft_WW1_Bomber_${variant}`;

  const stations: FuselageStation[] = [
    { u: 0.00, z: -6.4, cy: 1.45, rx: 0.18, ryTop: 0.32, ryBot: 0.24, flatBot: 0.35 },
    { u: 0.30, z: -2.7, cy: 1.42, rx: 0.48, ryTop: 0.56, ryBot: 0.48, flatBot: 0.35 },
    { u: 0.60, z: 1.0,  cy: 1.42, rx: 0.68, ryTop: 0.72, ryBot: 0.62, flatBot: 0.35 },
    { u: 0.86, z: 4.2,  cy: 1.42, rx: 0.72, ryTop: 0.74, ryBot: 0.64, flatBot: 0.35 },
    { u: 0.98, z: 5.55, cy: 1.40, rx: 0.56, ryTop: 0.58, ryBot: 0.50, flatBot: 0.25 },
    { u: 1.00, z: 5.75, cy: 1.40, rx: 0.28, ryTop: 0.30, ryBot: 0.26 },
  ];
  const zones = generateShipDamage('ww1-bomber', damage, { u: 0.42, v: 0.52, ru: 0.11, rv: 0.34, uJitter: 0.015 }, 3, [0.14, 0.84], [0.25, 0.86]);
  // Open nose gunner + dual pilot cockpit cutouts
  zones.push({ u: 0.90, v: 0.98, ru: 0.055, rv: 0.18, side: 0, seed: 71, jag: 0.05, isTunnel: false });
  zones.push({ u: 0.74, v: 0.98, ru: 0.06, rv: 0.18, side: 0, seed: 72, jag: 0.05, isTunnel: false });

  addLoftedFuselage(b, stations, zones, pal, {
    nu: 28,
    nv: 12,
    thickness: 0.055,
    stripeV: [0.62, 0.78],
    bellyV: 0.18,
    ringCount: 14,
    stringerCount: 4,
    floorV: 0.20,
    petals: false,
    weatherSeed: 202 + damage.seed,
  });

  // Nose gunner Scarff ring + twin machine guns + pilot cockpit windscreen
  b.pushTransform([0, 2.02, 4.75]);
  b.addTorus('iron_rusted', 0.46, 0.055, 14, 6);
  for (const s of [-0.09, 0.09]) {
    b.addTube('air_prop_black', [v3(s, 0.08, 0.05), v3(s, 0.28, 1.05)], 0.032, 6);
  }
  b.popMatrix();
  b.pushTransform([0, 2.22, 2.95], [0.45, 0, 0]);
  b.addBox('glass_dark', 0.86, 0.03, 0.26);
  b.popMatrix();

  // Massive twin biplane wings + twin between-wing engine nacelles!
  for (const side of [-1, 1] as const) {
    addAirfoilWing(b, {
      side,
      root: v3(0, 3.65, 2.45),
      span: 10.2,
      rootChord: 2.35,
      tipChord: 1.95,
      sweepZ: -0.95,
      dihedralY: 0.35,
      thickness: 0.10,
      camber: 0.045,
      skinMat: pal.stripe,
      ribMat: pal.wood,
      snapFrac: side === 1 ? 0.66 : 1.0,
      droopY: side === 1 ? -1.45 : -0.25,
      exposedRibs: true,
    });
    addAirfoilWing(b, {
      side,
      root: v3(side * 0.68, 1.02, 2.05),
      span: 9.2,
      rootChord: 2.20,
      tipChord: 1.82,
      sweepZ: -0.85,
      dihedralY: 0.48,
      thickness: 0.10,
      camber: 0.045,
      skinMat: pal.skinA,
      ribMat: pal.wood,
      snapFrac: side === 1 ? 0.62 : 1.0,
      droopY: side === 1 ? -1.15 : -0.18,
      exposedRibs: true,
    });
    if (side === -1) {
      addRoundel(b, v3(-7.6, 3.72, 1.55), [0, 0, 0.04], 0.92);
    }
    // Engine nacelle suspended between wings at |x| = 2.65
    const ex = side * 2.65;
    b.addBox('air_alu_dull', 0.92, 0.98, 2.25, ex, 2.25, 2.45);
    addRadialEngine(b, v3(ex, 2.25, 3.65), 0.56, 0.48, 'air_olive_dark', 'iron_rusted', 7);
    addPropeller(b, v3(ex, 2.25, 3.82), 1.65, 2, 'air_wood_spruce', 'air_alu_dull', 'brass_tarnished', {
      bentSeed: 55 + side * 7 + damage.seed,
      yawOffset: side * 0.4 + 0.3,
    });
    // Exhaust pipe
    b.addTube('air_exhaust_hot', [v3(ex, 2.76, 3.2), v3(ex, 3.05, 1.65)], 0.055, 5);
    // Struts & bracing wires
    const sxs = side === -1 ? [2.65, 5.2, 7.8] : [2.65, 4.9];
    for (const sx of sxs) {
      const f = sx / 10.2;
      const ly = 1.02 + 0.48 * f;
      const uy = 3.65 + 0.35 * f + (side === 1 ? -0.35 * f : 0);
      const lz = 2.05 - 0.85 * f;
      const uz = 2.45 - 0.95 * f;
      for (const dz of [0.42, -0.58]) {
        b.addTube(pal.wood, [v3(side * sx, ly, lz + dz), v3(side * sx, uy, uz + dz)], 0.042, 5);
      }
      addDanglingCable(b, v3(side * sx, uy, uz), v3(side * (sx - 2.2), ly, lz), 0.16, 0.012);
    }
    // Dual-wheel fixed landing gear beneath each nacelle
    addLandingGear(
      b,
      v3(ex, 1.05, 2.45),
      1.15,
      0.52,
      0.16,
      2,
      pal.wood,
      pal.tire,
      pal.linen,
      [side * 0.12, 0, side === 1 ? -0.52 : 0.12]
    );
  }

  // Biplane box tail (twin horizontal decks + twin vertical fins!)
  for (const ty of [1.62, 2.95]) {
    for (const side of [-1, 1] as const) {
      addAirfoilWing(b, {
        side,
        root: v3(0, ty, -5.85),
        span: 2.35,
        rootChord: 1.35,
        tipChord: 1.15,
        sweepZ: -0.18,
        dihedralY: 0,
        thickness: 0.08,
        camber: 0,
        skinMat: pal.stripe,
        ribMat: pal.wood,
      });
    }
  }
  for (const side of [-1, 1] as const) {
    addTailFin(b, v3(side * 1.65, 1.35, -5.85), 1.95, 1.35, 1.05, -0.22, pal.skinA, pal.wood);
  }

  // Small breakable bomb-bay hatch under nose-mid
  const gap = createBreakableDeckGap(
    mats,
    `ww1_bomber_bay_${damage.seed}`,
    root.name,
    v3(0, 0.92, 0.8),
    1.05,
    1.9,
    'wood-planks',
    variant === 'ocean' ? 'ocean' : 'desert',
    4100 + damage.seed
  );
  root.add(gap);
  root.add(b.build('WW1_Bomber_Mesh', mats));
  root.userData.tunnelPortal = null;
  return root;
}
