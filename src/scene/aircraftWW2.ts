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
  addRadialEngine,
  addRoundel,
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
import { clamp, lerp } from './rng';
import { DEFAULT_DAMAGE, type AircraftVariant, type DamageConfig } from './types';

/**
 * WW2 Single-Engine Prop Fighter (North American P-51D Mustang — 9.83 m long, 11.28 m span).
 * - Razor-sleek monotone-Hermite compound fuselage (no blocky voxel camo — smooth sweeping RAF/USAAF olive/ochre pattern!)
 * - Iconic chin air intake scoop + deep ventral Meredith-effect radiator scoop with splitter lip & hinged exit flap
 * - 6-per-side shrouded Merlin exhaust stacks mounted in recessed stainless heat-shield panels
 * - Smooth lofted blown teardrop bubble canopy on sliding rails over armored headrest, leather seat, gunsight & dash!
 * - Huge parabolic spinner + 4 wide-chord twisted Hamilton Standard paddle blades with yellow tips
 * - Laminar-flow wings with curved Karman root fillets, rounded tips, 6 protruding .50-cal muzzles, & battered drop tank
 * - Signature P-51D swept dorsal fin fillet, fixed-winding tailfin, rounded rudder & tailwheel!
 */
export function buildWW2Fighter(mats: MaterialLibrary, variant: AircraftVariant, damage: DamageConfig = DEFAULT_DAMAGE): THREE.Group {
  const pal = getAircraftPalette(variant, 'olive');
  const root = new THREE.Group();
  root.name = `Aircraft_WW2_Fighter_${variant}`;
  const b = new MeshBatcher();

  const stations: FuselageStation[] = [
    { u: 0.00, z: -4.90, cy: 1.24, rx: 0.08, ryTop: 0.24, ryBot: 0.18 },
    { u: 0.16, z: -3.32, cy: 1.24, rx: 0.24, ryTop: 0.44, ryBot: 0.34 },
    { u: 0.36, z: -1.36, cy: 1.22, rx: 0.42, ryTop: 0.54, ryBot: 0.48 }, // crisp cut-down razorback for bubble canopy!
    { u: 0.56, z: 0.60,  cy: 1.22, rx: 0.50, ryTop: 0.58, ryBot: 0.56, shoulder: -0.05 },
    { u: 0.76, z: 2.55,  cy: 1.22, rx: 0.46, ryTop: 0.60, ryBot: 0.56 }, // sleek Packard Merlin V-12 cowling
    { u: 0.90, z: 3.92,  cy: 1.20, rx: 0.38, ryTop: 0.50, ryBot: 0.48 },
    { u: 0.97, z: 4.62,  cy: 1.18, rx: 0.32, ryTop: 0.34, ryBot: 0.34 }, // matches 0.34 m spinner base!
    { u: 1.00, z: 4.90,  cy: 1.18, rx: 0.24, ryTop: 0.24, ryBot: 0.24 },
  ];

  const zones = generateShipDamage('ww2-fighter', damage, undefined, 2, [0.18, 0.76], [0.34, 0.80], 0.65);
  addLoftedFuselage(b, stations, zones, pal, {
    nu: 96,
    nv: 38,
    thickness: 0.048,
    stripeV: null,
    bellyV: 0.36,
    panelRingCount: 0,
    ringCount: 20,
    stringerCount: 8,
    stringerUMax: 0.86,
    floorV: null,
    panelVariation: false,
    severity: damage.severity,
    capNose: true,
    // Iconic P-51D yellow theater nose band + crisp contour-aligned black/white D-Day invasion stripes (ZERO stair-steps!)
    customMat: (u, v) => {
      if (u > 0.90 && u < 0.975) return 'air_prop_yellow';
      if (u > 0.21 && u < 0.36) {
        const idx = Math.floor(((u - 0.21) / 0.15) * 5);
        return idx % 2 === 0 ? 'air_white' : 'air_prop_black';
      }
      if (v > 0.72 && u > 0.68 && u <= 0.90) return 'air_alu_dark'; // matte anti-glare nose panel
      return null;
    },
  });

  // Smooth lofted chin carburetor intake scoop beneath spinner + deep ventral Meredith-effect radiator belly scoop!
  addScoopFairing(b, v3(0, 0.72, 4.56), 0.36, 0.26, 1.18, pal.belly, 'air_alu_dull');
  // Smooth lofted P-51D ventral radiator scoop with rounded boundary-layer splitter intake & hinged exit door!
  b.pushTransform([0, 0.42, -0.35]);
  addKarmanFairing(b, v3(0, 0.18, -0.25), 0.44, 0.64, 3.05, pal.belly);
  addScoopFairing(b, v3(0, 0.14, 1.24), 0.68, 0.44, 1.15, pal.belly, 'air_alu_dull');
  b.pushTransform([0, -0.02, -1.45], [-0.32, 0, 0]); // hinged cooling flap
  b.addBox(pal.dull, 0.54, 0.045, 0.48);
  b.popMatrix();
  b.popMatrix();

  // 6-per-side shrouded Packard Merlin V-12 exhaust stacks in recessed stainless heat-shield panel!
  for (const side of [-1, 1] as const) {
    b.addBox('air_alu_polished', 0.03, 0.18, 1.68, side * 0.44, 1.38, 3.12);
    for (let k = 0; k < 6; k++) {
      const ez = 3.78 - k * 0.255;
      b.pushTransform([side * 0.48, 1.38, ez], [0, -side * 0.42, 0]);
      b.addCylinder('air_exhaust_hot', 0.042, 0.048, 0.16, 7);
      b.popMatrix();
    }
    // Fuselage RAF/Allied roundel
    addRoundel(b, v3(side * 0.475, 1.24, -1.02), [0, -side * 0.08, -side * Math.PI * 0.5], 0.34);
  }

  // Smooth lofted blown teardrop bubble canopy on sleek recessed rails + cockpit interior (seat, headrest, gunsight!)
  b.pushTransform([0, 1.56, 0.25]);
  b.addBox('interior_void', 0.52, 0.24, 1.62, 0, -0.02, 0);
  b.addBox('air_cockpit_dash', 0.48, 0.22, 0.36, 0, 0.10, 0.68);
  // Armored steel headrest & padded leather seatback tucked cleanly INSIDE the bubble canopy!
  b.pushTransform([0, 0.24, -0.26], [-0.18, 0, 0]);
  b.addBox('air_leather', 0.34, 0.42, 0.11);
  b.addBox('air_gunmetal', 0.24, 0.16, 0.06, 0, 0.26, -0.02);
  b.popMatrix();
  // K-14 reflector gunsight + slim sliding canopy rails
  b.addBox('air_gunmetal', 0.08, 0.11, 0.11, 0, 0.26, 0.62);
  for (const s of [-1, 1]) b.addBox('air_gunmetal', 0.035, 0.04, 1.88, s * 0.34, 0.08, -0.08);
  // Convex outward-wound blown teardrop bubble canopy arch!
  const canRings: Vec3[][] = [];
  const cSegs = 20;
  for (let i = 0; i <= 10; i++) {
    const t = i / 10;
    const z = lerp(-1.32, 1.08, t);
    const rx = Math.max(0.03, 0.36 * Math.pow(Math.sin(t * Math.PI), 0.48));
    const ry = Math.max(0.03, 0.56 * Math.pow(Math.sin(Math.pow(t, 0.72) * Math.PI), 0.55));
    const pts: Vec3[] = [];
    for (let k = 0; k < cSegs; k++) {
      const a = (k / cSegs) * Math.PI * 2;
      const py = Math.sin(a) >= 0 ? Math.sin(a) * ry : Math.sin(a) * ry * 0.14;
      pts.push({ x: Math.cos(a) * rx, y: 0.08 + py, z });
    }
    canRings.push(pts);
  }
  b.addLoftRings('air_cockpit_glass', canRings, true, true, true, true, 'air_gunmetal', 'air_gunmetal');
  // Painted windshield bow arch fitted mathematically skin-tight to the P-51D blown bubble at z=0.48!
  b.pushTransform([0, 0.08, 0.48], [-Math.PI * 0.5 - 0.18, 0, 0], [0.905, 1.0, 1.18]);
  b.addTorus(pal.skinA, 0.34, 0.025, 22, 8, Math.PI);
  b.popMatrix();
  b.popMatrix();
  // Dorsal whip radio mast behind canopy
  b.addTube('air_gunmetal', [v3(0, 1.72, -1.35), v3(0, 2.38, -1.62)], 0.018, 5, true, true);

  // Huge sleek tapered P-51D parabolic spinner + 4 wide-chord rubber-cuffed Hamilton Standard paddle blades!
  addPropeller(b, v3(0, 1.18, 4.92), 1.70, 4, pal.prop, 'air_prop_yellow', pal.propTip, {
    spinnerLen: 0.86,
    spinnerR: 0.37,
    bentSeed: 34 + damage.seed,
    yawOffset: 0.78,
    bladeStyle: 'cuffed',
    chordMul: 0.195,
    maxBent: 2,
  });

  // Smooth Karman wing-root fillets + laminar-flow wings with 6 protruding .50-cal Browning muzzles & drop tank!
  addKarmanFairing(b, v3(0, 0.92, 0.75), 0.78, 0.58, 3.25, pal.skinA);
  for (const side of [-1, 1] as const) {
    addAirfoilWing(b, {
      side,
      root: v3(side * 0.44, 0.96, 1.05),
      span: 5.25,
      rootChord: 2.52,
      tipChord: 1.18,
      sweepZ: -0.42,
      dihedralY: 0.48,
      thickness: 0.12,
      camber: 0.022,
      skinMat: pal.skinA,
      ribMat: pal.rib,
      leadingEdgeMat: pal.polished,
      snapFrac: side === 1 ? 0.78 : 1.0,
      droopY: side === 1 ? -0.18 : 0,
      roundedTip: true,
      flapDeflect: true,
      controlStyle: 'ww2',
      airfoilSegs: 22,
    });
    if (side === -1) {
      addRoundel(b, v3(-3.65, 1.38, 0.68), [0, 0, -0.09], 0.58);
      // 75-gallon battered teardrop aluminum underwing drop tank on sleek pylon!
      b.addBox(pal.dull, 0.12, 0.32, 0.78, -2.15, 0.88, 0.82);
      b.pushTransform([-2.15, 0.56, 0.82], [Math.PI * 0.5, 0, 0]);
      b.addLathe(
        pal.belly,
        [
          [0.02, -0.98],
          [0.20, -0.48],
          [0.26, 0.10],
          [0.22, 0.62],
          [0.02, 0.96],
        ],
        14,
        false,
        false
      );
      b.popMatrix();
    }
    // 3 staggered protruding .50-cal M2 Browning machine-gun barrels per wing!
    for (let g = 0; g < 3; g++) {
      const gx = side * (2.25 + g * 0.24);
      const gz = 1.62 - g * 0.04;
      b.pushTransform([gx, 1.14 + g * 0.02, gz], [Math.PI * 0.5, 0, 0]);
      b.addCylinder('air_gunmetal', 0.022, 0.028, 0.42, 6);
      b.popMatrix();
    }
  }
  // Collapsed main gear tire poking slightly from belly + steerable tailwheel
  addLandingGear(b, v3(-1.35, 0.92, 1.05), 0.72, 0.32, 0.16, 1, pal.belly, pal.tire, 'air_alu_bare', [0.42, 0, -0.82], {
    style: 'fighter',
    sideBraceDir: 1,
    doorSide: -1,
    doorMat: pal.belly,
  });
  addLandingGear(b, v3(0, 0.98, -4.15), 0.32, 0.14, 0.08, 1, pal.dull, pal.tire, 'air_alu_bare', [-0.12, 0, 0], {
    style: 'tailwheel',
  });

  // Iconic P-51D vertical fin with sweeping dorsal fillet & rounded tip (FIXED OUTWARD WINDING!)
  addTailFin(b, v3(0, 1.32, -4.15), 1.88, 1.82, 0.78, -0.42, pal.skinA, pal.rib, {
    dorsalFillet: true,
    roundedTip: true,
  });
  for (const side of [-1, 1] as const) {
    addAirfoilWing(b, {
      side,
      root: v3(side * 0.10, 1.38, -4.15),
      span: 1.98,
      rootChord: 1.08,
      tipChord: 0.58,
      sweepZ: -0.20,
      dihedralY: 0,
      thickness: 0.085,
      camber: 0,
      skinMat: pal.skinA,
      ribMat: pal.rib,
      roundedTip: true,
      airfoilSegs: 14,
    });
  }

  root.add(b.build(`${root.name}_Mesh`, mats));
  return root;
}

/**
 * WW2 Twin-Engine Transport (Douglas C-47 Skytrain / DC-3 — matching Reference Image 1!).
 * 19.66 m long, 29.11 m wingspan.
 * - Plump bulbous rounded DC-3 snout (ZERO pointy cone!) with smooth monotone-Hermite compound fuselage
 * - Iconic flat-stepped 4-pane deeply-recessed V-windshield with thick olive pillars, silver trim, wipers & dark cockpit!
 * - Signature glossy dorsal glass astrodome bubble + chin ADF blade antenna (Ref 1!)
 * - Smooth sweeping olive-drab & ochre desert/Mediterranean camo over crisp bare-aluminum belly (ZERO jagged voxel blocks!)
 * - Twin plump 26-seg NACA radial cowlings with 14-cyl finned Pratt & Whitney Twin Wasp stars, pushrods, cowl flaps & scoops
 * - Wide-chord 3-blade twisted Hamilton Standard paddle props with yellow safety tips (bent from belly landing!)
 * - Iconic deeply-swept low DC-3 wings with 6° dihedral, black rubber de-icer boots, Karman fillets & tall rounded vertical fin!
 */
export function buildWW2Transport(mats: MaterialLibrary, variant: AircraftVariant, damage: DamageConfig = DEFAULT_DAMAGE): THREE.Group {
  const pal = getAircraftPalette(variant, 'olive');
  const root = new THREE.Group();
  root.name = `Aircraft_WW2_C47_${variant}`;
  const b = new MeshBatcher();

  const LEN = 19.66;
  const stations: FuselageStation[] = [
    { u: 0.00, z: -9.83, cy: 1.62, rx: 0.14, ryTop: 0.42, ryBot: 0.30 },
    { u: 0.16, z: -6.68, cy: 1.60, rx: 0.68, ryTop: 0.96, ryBot: 0.72 },
    { u: 0.36, z: -2.75, cy: 1.62, rx: 1.16, ryTop: 1.44, ryBot: 1.22 },
    { u: 0.72, z: 4.32,  cy: 1.62, rx: 1.26, ryTop: 1.52, ryBot: 1.28, shoulder: 0.04 },
    { u: 0.80, z: 5.90,  cy: 1.58, rx: 1.22, ryTop: 1.46, ryBot: 1.24 }, // cockpit rear shoulder
    { u: 0.855, z: 6.98, cy: 1.50, rx: 1.10, ryTop: 1.18, ryBot: 1.16 }, // crisp stepped DC-3 brow!
    { u: 0.905, z: 7.96, cy: 1.38, rx: 0.94, ryTop: 0.78, ryBot: 0.98 }, // flat lower nose shelf ahead of windshield!
    { u: 0.948, z: 8.80, cy: 1.33, rx: 0.78, ryTop: 0.70, ryBot: 0.78 }, // classic plump rounded DC-3 hemisphere snout!
    { u: 0.978, z: 9.40, cy: 1.31, rx: 0.52, ryTop: 0.48, ryBot: 0.52 },
    { u: 0.994, z: 9.71, cy: 1.30, rx: 0.26, ryTop: 0.24, ryBot: 0.26 },
    { u: 1.00,  z: 9.83, cy: 1.30, rx: 0.02, ryTop: 0.02, ryBot: 0.02 },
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

  // Iconic deeply-recessed 6-pane flat-stepped DC-3 V-windshield + wipers + full cockpit (Ref 1!)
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
    // Crisp contour-aligned olive-drab over bare-aluminum belly + matte anti-glare nose + subtle ochre aft band (ZERO stair-steps!)
    customMat: (u, v) => {
      if (v > 0.36) {
        if (u > 0.89 && u < 0.96 && v > 0.72) return 'air_alu_dark'; // anti-glare panel ahead of windshield
        if (u > 0.67 && u < 0.73) return 'air_ochre'; // crisp fuselage ID band
        if (u > 0.16 && u < 0.21) return 'air_prop_yellow'; // classic theater tail stripe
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

  // Signature glossy dorsal glass astrodome bubble + aluminum collar ring (Ref 1!)
  b.pushTransform([0, 3.06, 5.15]);
  b.addCylinder('air_alu_polished', 0.36, 0.40, 0.09, 18);
  b.addSphere('air_cockpit_glass', 0.31, 14, 10, 0, 0.05, 0);
  b.popMatrix();
  // Iconic chin ADF/Pitot mast hanging beneath the bulbous nose (Ref 1!)
  b.addTube('air_alu_polished', [v3(0.28, 0.56, 8.15), v3(0.28, 0.02, 8.05), v3(0.28, 0.02, 7.72)], 0.028, 6, true, true);
  // Classic DC-3/C-47 rounded-corner horizontal cabin windows + curved double paratroop cargo door (Ref 1!)
  addWindowRow(b, ev, zones, 0.28, 0.77, 0.58, 7, 0.46, 0.36, pal.glass, false, 47 + damage.seed, {
    shape: 'rounded-rect',
    shades: false,
    cornerRatio: 0.44,
    bezelMat: 'air_alu_dull',
  });
  addCabinDoor(b, ev, zones, 0.24, 0.48, 1, 1.24, 1.04, pal, { doorStyle: 'cargo', cornerRatio: 0.22 });
  addAirframeAvionics(b, ev, zones, pal, { pitotU: 0.90, vhfUs: [0.76, 0.30], beaconU: 0.70 });

  // Smooth polished-aluminum Karman belly/wing-root fairing!
  addKarmanFairing(b, v3(0, 0.78, 1.15), 1.62, 0.88, 6.4, pal.belly);

  // Iconic DC-3 strongly-swept-leading-edge low wings with 6° dihedral, black rubber de-icer boots, & Twin Wasp radials!
  for (const side of [-1, 1] as const) {
    addAirfoilWing(b, {
      side,
      root: v3(side * 1.12, 0.96, 1.55),
      span: 13.4,
      rootChord: 4.35,
      tipChord: 1.58,
      sweepZ: -2.45,
      dihedralY: 1.48,
      thickness: 0.145,
      camber: 0.028,
      skinMat: side === 1 ? pal.skinA : pal.skinB,
      ribMat: pal.rib,
      leadingEdgeMat: 'air_deice_black',
      snapFrac: side === 1 ? 0.76 : 1.0,
      droopY: side === 1 ? -0.35 : -0.10,
      roundedTip: true,
      flapDeflect: true,
      controlStyle: 'ww2',
    });
    if (side === 1) {
      addDanglingCable(b, v3(11.1, 1.88, -0.55), v3(12.2, 0.35, -0.85), 0.38, 0.024);
    }

    // Plump 26-seg NACA radial engine nacelle (14-cyl finned Pratt & Whitney R-1830 Twin Wasp — Ref 1!)
    const ex = side * 3.05;
    addRadialEngine(b, v3(ex, 1.12, 5.95), 0.74, 3.65, pal.skinA, 'air_alu_polished', 14, {
      lipMat: pal.belly,
      scoops: true,
      cowlFlaps: true,
      bellyMat: pal.belly,
    });
    // Authentic 3-blade Hamilton Standard Hydromatic prop: exposed 3-way spider hub, pitch dome, ribbed clamps & broad paddle blades!
    addPropeller(b, v3(ex, 1.12, 6.22), 2.00, 3, pal.prop, 'air_alu_polished', pal.propTip, {
      spinnerLen: 0.56,
      spinnerR: 0.28,
      bentSeed: (side === 1 ? 47 : 58) + damage.seed,
      yawOffset: side === 1 ? 0.32 : 0.88,
      bladeStyle: 'hydromatic',
      chordMul: 0.184,
      maxBent: 1,
    });
    // Signature C-47 half-exposed dual-oleo twin-fork main landing gear straddling huge grooved balloon tire!
    addLandingGear(b, v3(ex, 0.68, 2.75), 1.06, 0.56, 0.32, 1, pal.belly, pal.tire, 'air_alu_bare', [0.35, 0, side * 0.10], {
      style: 'twin-fork',
    });
  }
  // Classic non-retractable C-47 tailwheel under the aft empennage
  addLandingGear(b, v3(0, 1.26, -8.35), 0.48, 0.20, 0.12, 1, pal.dull, pal.tire, 'air_alu_bare', [-0.14, 0, 0], {
    style: 'tailwheel',
  });

  // Tall rounded DC-3 vertical fin & sweeping dorsal fillet (FIXED OUTWARD WINDING!) + red beacon (Ref 1!)
  addTailFin(b, v3(0, 1.92, -7.65), 3.45, 3.55, 1.28, -0.92, pal.skinA, pal.rib, {
    snapFrac: 0.94,
    dorsalFillet: true,
    roundedTip: true,
    beacon: true,
    leadingEdgeMat: 'air_deice_black',
  });
  for (const side of [-1, 1] as const) {
    addAirfoilWing(b, {
      side,
      root: v3(side * 0.28, 1.85, -8.15),
      span: 4.55,
      rootChord: 1.88,
      tipChord: 0.84,
      sweepZ: -0.78,
      dihedralY: 0,
      thickness: 0.09,
      camber: 0,
      skinMat: pal.skinA,
      ribMat: pal.rib,
      leadingEdgeMat: 'air_deice_black',
      roundedTip: true,
    });
  }

  b.addBox('air_alu_dark', 2.25, 0.12, tun.ru * LEN * 1.9, 0, 0.72, tunZ);
  root.add(b.build(`${root.name}_Mesh`, mats));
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
