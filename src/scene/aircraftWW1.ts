import * as THREE from 'three';
import {
  addAirfoilWing,
  addDanglingCable,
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
import { clamp } from './rng';
import { DEFAULT_DAMAGE, type AircraftVariant, type DamageConfig } from './types';

/**
 * WW1 Single-Seat Fighter Biplane (Sopwith F.1 Camel — matching the Smithsonian NASM reference!).
 * 5.72 m long, 8.53 m wingspan.
 * - Authentic round-to-square transition fuselage: fat polished spun-aluminum rotary engine cowling,
 *   warm varnished mahogany plywood forward cheek panels, oval riveted access hatch & PC10 olive over doped cream linen!
 * - Clerget 9B 9-cylinder finned rotary engine with twin silver pushrods & ignition ring
 * - Thick curved mahogany paddle propeller with exposed 8-bolt steel boss hub!
 * - Twin synchronized black Vickers .303 machine guns with corrugated cooling jackets & blast rings atop the "camel" hump!
 * - Padded brown leather horseshoe cockpit coaming, small angled laminated windscreen, control stick & leather seat
 * - Scalloped fabric-over-ribs wings (embossed rib ridges every 0.36 m!) with rounded raked tips, upper dihedral=0° / lower=5°!
 * - Streamlined airfoil spruce interplane & cabane struts with metal socket cuffs + taut crossed wire rigging + turnbuckles
 * - Conical linen-doped disc undercarriage wheels on V-strut bungee spreader axle + wooden tail skid!
 */
export function buildBiplane(mats: MaterialLibrary, variant: AircraftVariant, damage: DamageConfig = DEFAULT_DAMAGE): THREE.Group {
  const pal = getAircraftPalette(variant, 'ww1');
  const root = new THREE.Group();
  root.name = `Aircraft_WW1_Biplane_${variant}`;
  const b = new MeshBatcher();

  const stations: FuselageStation[] = [
    { u: 0.00, z: -2.86, cy: 0.88, rx: 0.04, ryTop: 0.24, ryBot: 0.16, boxy: 0.85 }, // crisp knife-edge WW1 tailpost!
    { u: 0.24, z: -1.48, cy: 0.84, rx: 0.26, ryTop: 0.32, ryBot: 0.28, boxy: 0.72 },
    { u: 0.56, z: 0.34,  cy: 0.82, rx: 0.42, ryTop: 0.46, ryBot: 0.38, boxy: 0.58 }, // cockpit coaming bay
    { u: 0.74, z: 1.38,  cy: 0.84, rx: 0.46, ryTop: 0.52, ryBot: 0.42, boxy: 0.35 }, // iconic "camel" twin-gun hump!
    { u: 0.86, z: 2.06,  cy: 0.84, rx: 0.50, ryTop: 0.50, ryBot: 0.48, boxy: 0.06 }, // round aluminum firewall
    { u: 1.00, z: 2.84,  cy: 0.84, rx: 0.48, ryTop: 0.48, ryBot: 0.48, boxy: 0.0 },
  ];

  const zones = generateShipDamage('ww1-biplane', damage, undefined, 2, [0.16, 0.58], [0.30, 0.82], 0.78);
  addLoftedFuselage(b, stations, zones, pal, {
    nu: 72,
    nv: 34,
    uMin: 0.0,
    uMax: 0.86,
    thickness: 0.036,
    stripeV: null,
    bellyV: 0.32,
    panelRingCount: 0,
    ringCount: 14,
    stringerCount: 8,
    stringerUMax: 0.78,
    floorV: null,
    panelVariation: false,
    severity: damage.severity,
    capNose: true,
    // Authentic Sopwith Camel: warm varnished mahogany plywood cheek panels + PC10 olive top over cream doped linen!
    customMat: (u, v) => {
      if (u > 0.68 && u <= 0.86 && v > 0.25 && v < 0.82) return 'air_mahogany';
      if (u > 0.78 && v >= 0.82) return 'air_alu_polished';
      if (v > 0.42) return 'air_olive';
      return pal.linen;
    },
  });

  // Fat smooth spun-aluminum rotary engine cowling + Clerget 9B 9-cylinder finned rotary! (Smithsonian photo!)
  addRadialEngine(b, v3(0, 0.84, 2.88), 0.52, 0.84, 'air_alu_polished', 'air_alu_polished', 9, {
    lipMat: 'air_alu_polished',
    scoops: false,
    cowlFlaps: false,
  });
  // Riveted oval side inspection hatch + square aluminum cooling vent scoop on both cowl flanks!
  for (const side of [-1, 1] as const) {
    b.pushTransform([side * 0.51, 0.90, 2.28], [0, 0, Math.PI * 0.5], [1.15, 1, 0.78]);
    b.addCylinder('air_alu_seam', 0.16, 0.16, 0.02, 14);
    b.addCylinder('air_alu_polished', 0.145, 0.145, 0.032, 14);
    b.popMatrix();
    b.addBox('air_alu_dull', 0.09, 0.10, 0.12, side * 0.54, 0.92, 2.28);
    b.addBox('interior_void', 0.06, 0.07, 0.06, side * 0.56, 0.92, 2.32);
    // Fuselage RAF roundel + clean spruce wooden longeron stringer truss visible inside torn aft tail!
    addRoundel(b, v3(side * 0.34, 0.84, -0.78), [0, side * 0.12, -side * Math.PI * 0.5], 0.25);
  }

  // Thick asymmetric laminated mahogany 2-blade WW1 propeller with carved hub boss, 8-bolt flange & copper sheathing!
  addPropeller(b, v3(0, 0.84, 2.98), 1.32, 2, 'air_mahogany', 'air_alu_polished', 'air_copper', {
    spinnerR: 0.15,
    bentSeed: 19 + damage.seed,
    yawOffset: 0.55,
    bladeStyle: 'ww1',
    chordMul: 0.188,
    maxBent: 1,
  });

  // Iconic twin synchronized black Vickers .303 machine guns atop the forward "camel" cowl hump!
  for (const side of [-1, 1] as const) {
    b.pushTransform([side * 0.135, 1.39, 1.92], [Math.PI * 0.5, 0, 0]);
    b.addCylinder('air_gunmetal', 0.056, 0.056, 0.96, 12); // corrugated cooling jacket
    for (let f = -0.36; f <= 0.36; f += 0.12) {
      b.addCylinder('air_alu_seam', 0.062, 0.062, 0.02, 10, 0, f, 0);
    }
    b.addCylinder('air_alu_polished', 0.032, 0.044, 0.12, 10, 0, 0.52, 0); // recoil booster muzzle!
    b.addCylinder('interior_void', 0.018, 0.018, 0.14, 8, 0, 0.53, 0);
    b.popMatrix();
  }
  // Open cockpit with plump padded brown leather horseshoe coaming, small windscreen, & control stick!
  b.pushTransform([0, 1.24, 0.56]);
  b.addCylinder('interior_void', 0.34, 0.30, 0.22, 14);
  // Leather cockpit coaming sits flat in local XZ plane (addTorus axis is already +Y!)
  b.pushTransform([0, 0.10, 0], [0, 0, 0]);
  b.addTorus('air_leather', 0.34, 0.052, 22, 8);
  b.popMatrix();
  b.addBox('air_leather', 0.36, 0.32, 0.08, 0, 0.06, -0.22); // pilot backrest
  b.pushTransform([0, 0.24, 0.30], [-0.48, 0, 0]); // angled Triplex windscreen
  b.addBox('air_alu_polished', 0.34, 0.18, 0.02);
  b.addBox('air_cockpit_glass', 0.28, 0.13, 0.03);
  b.popMatrix();
  b.popMatrix();

  // Iconic Sopwith Camel scalloped fabric-over-ribs biplane wings (flat upper wing, 5° upward dihedral lower wing!)
  for (const side of [-1, 1] as const) {
    // Upper wing (PC10 olive, scalloped every 0.34 m, rounded tips!)
    addAirfoilWing(b, {
      side,
      root: v3(0, 2.04, 1.48),
      span: 4.26,
      rootChord: 1.38,
      tipChord: 1.34,
      sweepZ: 0,
      dihedralY: 0,
      thickness: 0.082,
      camber: 0.048,
      skinMat: 'air_olive',
      ribMat: pal.wood,
      snapFrac: side === -1 ? 0.72 : 1.0,
      droopY: side === -1 ? -0.28 : 0,
      roundedTip: true,
      scallopRibs: 12,
      exposedRibs: true,
      detailLines: false,
      airfoilSegs: 16,
    });
    // Lower wing (warm cream doped linen underside/pc10 top, classic 5° Camel dihedral!)
    addAirfoilWing(b, {
      side,
      root: v3(side * 0.42, 0.56, 1.12),
      span: 3.84,
      rootChord: 1.36,
      tipChord: 1.32,
      sweepZ: 0,
      dihedralY: 0.36,
      thickness: 0.082,
      camber: 0.048,
      skinMat: pal.linen,
      ribMat: pal.wood,
      snapFrac: side === -1 ? 0.68 : 1.0,
      roundedTip: true,
      scallopRibs: 11,
      exposedRibs: true,
      detailLines: false,
      airfoilSegs: 16,
    });
    if (side === 1) {
      addRoundel(b, v3(3.12, 2.19, 1.38), [0, 0, 0], 0.58);
    }

    // Streamlined varnished spruce interplane struts with dark metal socket cuffs + crossed flying/landing bracing wires!
    const strutXs = side === 1 ? [1.92, 3.42] : [1.92];
    for (const sx of strutXs) {
      const lx = side * sx;
      const ly = 0.56 + 0.36 * ((sx - 0.42) / 3.84);
      const uy = 2.02 + (side === -1 ? -0.06 : 0);
      for (const dz of [0.24, -0.34]) {
        b.addTube('air_mahogany', [v3(lx, ly, 1.12 + dz), v3(lx, uy, 1.48 + dz)], 0.026, 6, true, true);
        // Steel mounting socket cuffs at strut top & bottom!
        b.addCylinder('air_gunmetal', 0.036, 0.036, 0.08, 6, lx, ly + 0.04, 1.12 + dz);
        b.addCylinder('air_gunmetal', 0.036, 0.036, 0.08, 6, lx, uy - 0.04, 1.48 + dz);
      }
      // Crossed tension bracing wires with tiny brass turnbuckles
      addDanglingCable(b, v3(lx, uy, 1.54), v3(side * (sx - 1.45), ly + 0.04, 1.18), 0.06, 0.008);
      addDanglingCable(b, v3(lx, ly + 0.04, 1.18), v3(side * (sx - 1.45), uy - 0.04, 1.54), 0.06, 0.008);
    }
    // Outward-splayed cabane struts from nose deck to upper center-section
    b.addTube('air_mahogany', [v3(side * 0.36, 1.24, 1.82), v3(side * 0.46, 2.02, 1.86)], 0.024, 5);
    b.addTube('air_mahogany', [v3(side * 0.36, 1.24, 1.06), v3(side * 0.46, 2.02, 1.18)], 0.024, 5);
  }

  // Classic Sopwith rounded curved vertical fin & tailplane (with iconic red/white/blue rudder stripe!) + tail skid
  for (const side of [-1, 1] as const) {
    addAirfoilWing(b, {
      side,
      root: v3(side * 0.04, 0.94, -2.55),
      span: 1.28,
      rootChord: 0.92,
      tipChord: 0.72,
      sweepZ: -0.18,
      dihedralY: 0,
      thickness: 0.055,
      camber: 0,
      skinMat: 'air_olive',
      ribMat: pal.wood,
      roundedTip: true,
      scallopRibs: 4,
      detailLines: false,
      airfoilSegs: 12,
    });
  }
  addTailFin(b, v3(0, 0.96, -2.58), 1.04, 1.02, 0.56, -0.24, pal.linen, pal.wood, {
    dorsalFillet: true,
    roundedTip: true,
  });
  b.addTube('air_mahogany', [v3(0, 0.74, -2.55), v3(0, 0.16, -2.88)], 0.024, 5); // ash tail skid

  // Iconic WW1 V-strut cross-axle undercarriage with conical doped-linen wheel discs (one crumpled!)
  b.addTube('air_gunmetal', [v3(-0.78, 0.14, 1.78), v3(0.76, 0.02, 1.74)], 0.024, 8); // twin-bar spreader axle
  b.addTube('air_alu_dull', [v3(-0.70, 0.16, 1.84), v3(0.68, 0.04, 1.80)], 0.014, 6); // faired spreader tie-bar
  // Crossed diagonal tension bracing wires across the WW1 V-strut undercarriage!
  addDanglingCable(b, v3(0.44, 0.56, 2.08), v3(-0.66, 0.14, 1.78), 0.02, 0.008);
  addDanglingCable(b, v3(-0.44, 0.56, 2.08), v3(0.66, 0.02, 1.74), 0.02, 0.008);
  for (const side of [-1, 1] as const) {
    const wy = side === 1 ? 0.02 : 0.14;
    b.addTube('air_mahogany', [v3(side * 0.44, 0.56, 2.08), v3(side * 0.66, wy, 1.76)], 0.024, 6);
    b.addTube('air_mahogany', [v3(side * 0.44, 0.56, 1.28), v3(side * 0.66, wy, 1.76)], 0.024, 6);
    // Steel fuselage & V-apex socket ferrules + wrapped rubber bungee-cord shock absorber drum!
    b.addCylinder('air_gunmetal', 0.032, 0.032, 0.06, 6, side * 0.44, 0.54, 2.06);
    b.addCylinder('air_gunmetal', 0.032, 0.032, 0.06, 6, side * 0.44, 0.54, 1.30);
    b.addSphere('air_rubber_seal', 0.056, 10, 8, side * 0.65, wy, 1.76);
    b.pushTransform([side * 0.74, wy, 1.76], [0, 0, Math.PI * 0.5]);
    // Plump 22-seg rounded pneumatic tire + authentic convex conical doped-linen wheel disc cover!
    b.addLathe(pal.tire, [[0.23, -0.052], [0.27, -0.062], [0.31, -0.048], [0.33, -0.018], [0.33, 0.018], [0.31, 0.048], [0.27, 0.062], [0.23, 0.052]], 22, false, false);
    b.addLathe('air_olive', [[0.03, -0.072], [0.16, -0.052], [0.24, -0.032], [0.24, 0.032], [0.16, 0.052], [0.03, 0.072]], 20, true, true);
    b.addCylinder('air_alu_polished', 0.048, 0.048, 0.14, 10);
    b.addCylinder('air_gunmetal', 0.026, 0.026, 0.16, 6);
    b.popMatrix();
  }

  root.add(b.build(`${root.name}_Mesh`, mats));
  return root;
}

/**
 * WW1 Twin-Engine Heavy Biplane Bomber (Gotha G.IV / Handley Page O/400 — 12.2 m long, 23.4 m span).
 * - Long slab-sided plywood & doped-linen fuselage with open nose gunner pulpit (Scarff ring + Lewis gun!) & dorsal turret
 * - Sculpted curved-hood inline Mercedes D.IVa engine nacelles (NO blocky gray cubes!) with glowing copper honeycomb
 *   front radiators, vertical swept exhaust chimney stacks, bolted mahogany pusher/tractor 2-blade paddle props!
 * - Massive double-bay scalloped fabric-over-ribs biplane wings (23.4 m span!) with twin tandem undercarriage bogies
 * - Iconic box-kite biplane tail unit with twin vertical fins, dorsal fillets & breakable wooden dorsal decking!
 */
export function buildWW1Bomber(mats: MaterialLibrary, variant: AircraftVariant, damage: DamageConfig = DEFAULT_DAMAGE): THREE.Group {
  const pal = getAircraftPalette(variant, 'ww1');
  const root = new THREE.Group();
  root.name = `Aircraft_WW1_Bomber_${variant}`;
  const b = new MeshBatcher();

  const LEN = 12.2;
  const stations: FuselageStation[] = [
    { u: 0.00, z: -6.10, cy: 1.56, rx: 0.24, ryTop: 0.34, ryBot: 0.26, boxy: 0.85 },
    { u: 0.30, z: -2.44, cy: 1.54, rx: 0.62, ryTop: 0.64, ryBot: 0.56, boxy: 0.78 },
    { u: 0.62, z: 1.46,  cy: 1.56, rx: 0.86, ryTop: 0.86, ryBot: 0.76, boxy: 0.72 },
    { u: 0.88, z: 4.64,  cy: 1.58, rx: 0.82, ryTop: 0.82, ryBot: 0.74, boxy: 0.68 },
    { u: 0.96, z: 5.62,  cy: 1.58, rx: 0.56, ryTop: 0.54, ryBot: 0.54, boxy: 0.38 },
    { u: 1.00, z: 6.10,  cy: 1.58, rx: 0.14, ryTop: 0.14, ryBot: 0.14, boxy: 0.1 },
  ];

  const zones = generateShipDamage('ww1-bomber', damage, undefined, 2, [0.22, 0.72], [0.34, 0.84], 0.75);
  addLoftedFuselage(b, stations, zones, pal, {
    nu: 84,
    nv: 36,
    thickness: 0.055,
    stripeV: null,
    bellyV: 0.32,
    panelRingCount: 0,
    ringCount: 22,
    stringerCount: 8,
    stringerUMax: 0.90,
    floorV: 0.24,
    floorHoleU: [0.46, 0.56],
    panelVariation: false,
    severity: damage.severity,
    customMat: (u, v) => {
      if (u > 0.78 && v > 0.28 && v < 0.82) return 'air_mahogany';
      if (v > 0.44) return pal.linen;
      return pal.linenDark;
    },
  });

  // Open nose gunner cockpit + dorsal gunner pulpit with brass Scarff rings & Lewis drum-mag machine guns!
  for (const [gz, gy] of [[4.75, 2.38], [1.95, 2.42], [-0.45, 2.34]] as const) {
    b.pushTransform([0, gy, gz]);
    b.addCylinder('interior_void', 0.48, 0.44, 0.24, 16);
    // Scarff gun rings & pilot coaming sit flat & flush in local XZ plane (addTorus axis is already +Y!)
    b.pushTransform([0, 0.10, 0], [0, 0, 0]);
    b.addTorus(gz === 1.95 ? 'air_leather' : 'air_copper', 0.48, 0.048, 22, 8);
    b.popMatrix();
    if (gz !== 1.95) {
      b.pushTransform([0.12, 0.28, gz > 0 ? 0.32 : -0.32], [Math.PI * 0.5, gz > 0 ? 0.2 : Math.PI - 0.2, 0]);
      b.addCylinder('air_gunmetal', 0.048, 0.048, 0.92, 8);
      b.addCylinder('air_gunmetal', 0.16, 0.16, 0.08, 12, 0, -0.22, 0.12); // iconic Lewis pan magazine!
      b.popMatrix();
    }
    b.popMatrix();
  }

  // Massive 23.4 m double-bay scalloped biplane wings!
  for (const side of [-1, 1] as const) {
    for (const [wy, wz, mat, span, snap] of [
      [3.56, 2.05, 'air_olive' as const, 11.6, side === -1 ? 0.78 : 0.92],
      [1.06, 1.85, pal.linen, 10.6, side === -1 ? 0.74 : 0.90],
    ] as const) {
      addAirfoilWing(b, {
        side,
        root: v3(wy > 2 ? 0 : side * 0.78, wy, wz),
        span,
        rootChord: 2.38,
        tipChord: 2.08,
        sweepZ: -0.35,
        dihedralY: wy > 2 ? 0.05 : 0.22,
        thickness: 0.092,
        camber: 0.045,
        skinMat: mat,
        ribMat: pal.wood,
        snapFrac: snap,
        droopY: side === -1 ? -0.45 : -0.18,
        roundedTip: true,
        scallopRibs: 16,
        exposedRibs: true,
        detailLines: false,
        airfoilSegs: 16,
      });
    }
    if (side === 1) addRoundel(b, v3(7.4, 3.82, 1.72), [0, 0, 0], 1.05);

    // Sculpted streamlined Mercedes D.IVa inline engine nacelle (NO blocky cubes!) with copper honeycomb radiator & chimney exhaust!
    const ex = side * 2.95;
    b.pushTransform([ex, 2.18, 2.25], [Math.PI * 0.5, 0, 0], [0.76, 1, 1.05]);
    b.addLathe(
      'air_alu_polished',
      [
        [0.14, -1.75],
        [0.54, -0.95],
        [0.64, 0.25],
        [0.62, 1.25],
        [0.52, 1.56],
      ],
      18,
      true,
      true
    );
    b.popMatrix();
    // Recessed copper honeycomb front radiator grille + louvered nose framing
    b.addBox('air_alu_seam', 0.84, 0.96, 0.12, ex, 2.18, 3.82);
    b.addBox('air_copper', 0.72, 0.82, 0.14, ex, 2.18, 3.84);
    for (let r = -0.32; r <= 0.32; r += 0.10) {
      b.addBox('air_gunmetal', 0.68, 0.025, 0.16, ex, 2.18 + r, 3.85);
    }
    // Exposed inline 6-cyl overhead valve-cover hump & sweeping aft exhaust manifold staying strictly BELOW the upper wing!
    b.addBox('air_gunmetal', 0.30, 0.22, 1.85, ex, 2.82, 2.55);
    b.addTube('air_exhaust_hot', [v3(ex, 2.90, 3.25), v3(ex + side * 0.34, 3.04, 1.95), v3(ex + side * 0.42, 3.12, 0.55)], 0.072, 10, true, true);
    // Strut cradle holding nacelle cleanly between lower & upper wings!
    for (const dx of [-0.36, 0.36]) {
      for (const dz of [-0.65, 0.65]) {
        b.addTube('air_mahogany', [v3(ex + dx, 1.12, 1.95 + dz), v3(ex + dx, 3.56, 2.05 + dz)], 0.042, 5);
      }
    }
    // 2-blade wide asymmetric laminated mahogany WW1 propeller with carved boss, 8-bolt hub & copper sheathing!
    addPropeller(b, v3(ex, 2.26, 3.96), 1.68, 2, 'air_mahogany', 'air_alu_polished', 'air_copper', {
      spinnerR: 0.18,
      bentSeed: (side === 1 ? 77 : 88) + damage.seed,
      yawOffset: side === 1 ? 0.38 : 1.12,
      bladeStyle: 'ww1',
      chordMul: 0.182,
      maxBent: side === -1 ? 1 : 0,
    });
    // Twin-wheel undercarriage directly beneath each nacelle (with conical linen wheel discs, bungee drums & cross-wires!)
    b.addTube('air_gunmetal', [v3(ex - 0.56, 0.08, 2.15), v3(ex + 0.56, 0.08, 2.15)], 0.036, 8);
    addDanglingCable(b, v3(ex + 0.28, 1.10, 2.65), v3(ex - 0.42, 0.08, 2.15), 0.03, 0.010);
    addDanglingCable(b, v3(ex - 0.28, 1.10, 2.65), v3(ex + 0.42, 0.08, 2.15), 0.03, 0.010);
    for (const wx of [-0.46, 0.46]) {
      b.addTube('air_mahogany', [v3(ex + wx * 0.6, 1.10, 2.65), v3(ex + wx, 0.08, 2.15)], 0.036, 6);
      b.addTube('air_mahogany', [v3(ex + wx * 0.6, 1.10, 1.55), v3(ex + wx, 0.08, 2.15)], 0.036, 6);
      b.addSphere('air_rubber_seal', 0.072, 10, 8, ex + wx * 0.86, 0.08, 2.15);
      b.pushTransform([ex + wx, 0.08, 2.15], [0, 0, Math.PI * 0.5]);
      b.addLathe(pal.tire, [[0.31, -0.072], [0.37, -0.086], [0.42, -0.066], [0.45, -0.024], [0.45, 0.024], [0.42, 0.066], [0.37, 0.086], [0.31, 0.072]], 22, false, false);
      b.addLathe('air_olive', [[0.04, -0.095], [0.20, -0.068], [0.32, -0.042], [0.32, 0.042], [0.20, 0.068], [0.04, 0.095]], 20, true, true);
      b.addCylinder('air_alu_polished', 0.065, 0.065, 0.19, 10);
      b.popMatrix();
    }

    // Outer double-bay spruce struts & crossed wire rigging anchored to exact drooped wing elevations!
    const gDroop = side === -1 ? -0.45 : -0.18;
    const gWingY = (xAbs: number, upper: boolean) => {
      const f = clamp((xAbs - (upper ? 0 : 0.78)) / (upper ? 11.6 : 10.6), 0, 1);
      return (upper ? 3.56 : 1.06) + (upper ? 0.05 : 0.22) * f + gDroop * f * f;
    };
    const gWingZ = (xAbs: number, upper: boolean) => {
      const f = clamp((xAbs - (upper ? 0 : 0.78)) / (upper ? 11.6 : 10.6), 0, 1);
      return (upper ? 2.05 : 1.85) - 0.35 * f;
    };
    for (const sx of [5.85, 8.65]) {
      if (side === -1 && sx > 7.5) continue;
      const lx = side * sx;
      const yLo = gWingY(sx, false), yHi = gWingY(sx, true);
      const zLo = gWingZ(sx, false), zHi = gWingZ(sx, true);
      for (const dz of [0.35, -0.45]) {
        b.addTube('air_mahogany', [v3(lx, yLo, zLo + dz), v3(lx, yHi, zHi + dz)], 0.042, 6);
      }
      addDanglingCable(b, v3(lx, yHi - 0.04, zHi), v3(side * (sx - 2.6), gWingY(sx - 2.6, false) + 0.04, gWingZ(sx - 2.6, false)), 0.06, 0.011);
    }

    // Box-kite biplane tailplane & twin vertical fins (FIXED OUTWARD WINDING!)
    for (const ty of [1.56, 3.02]) {
      addAirfoilWing(b, {
        side,
        root: v3(0, ty, -5.65),
        span: 2.55,
        rootChord: 1.28,
        tipChord: 1.12,
        sweepZ: -0.10,
        dihedralY: 0,
        thickness: 0.065,
        camber: 0,
        skinMat: ty > 2 ? 'air_olive' : pal.linen,
        ribMat: pal.wood,
        roundedTip: true,
        detailLines: false,
        controlStyle: 'elevator',
        airfoilSegs: 14,
      });
    }
    addTailFin(b, v3(side * 1.72, 1.48, -5.58), 2.08, 1.42, 1.12, -0.18, pal.linen, pal.wood, {
      dorsalFillet: true,
      roundedTip: true,
    });
  }

  root.add(b.build(`${root.name}_Mesh`, mats));
  root.add(
    createBreakableDeckGap(
      mats,
      `ww1_bomber_floor_${damage.seed}`,
      root.name,
      new THREE.Vector3(0, 1.12, (0.51 - 0.5) * LEN),
      1.25,
      1.25,
      'wood-planks',
      variant === 'ocean' ? 'ocean' : 'desert',
      damage.seed + 22
    )
  );
  return root;
}
