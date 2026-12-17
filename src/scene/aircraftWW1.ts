import * as THREE from 'three';
import { getAircraftPalette } from './aircraftCommon';
import { createBreakableDeckGap } from './damage';
import type { MaterialLibrary } from './materials';
import { instantiateSolidArcGroup } from './solidArcLoader';
import { DEFAULT_DAMAGE, type AircraftVariant, type DamageConfig } from './types';

/**
 * WW1 Single-Seat Fighter Biplane (Sopwith F.1 Camel — 5.72 m long, 8.53 m span).
 * Authored parametrically in SolidArc CAD (`cad/planes/sopwith_camel.py` -> `public/cad/sopwith_camel.glb`)
 * with spun-aluminum Clerget 9B 9-cylinder rotary cowling, mahogany forward cheeks, doped-linen wings
 * with cleaved ailerons, laminated mahogany propeller, twin Vickers .303 guns, flat padded leather
 * cockpit coaming, interplane spruce struts with ferrules, crossed rigging, cleaved rudder/elevators,
 * plane-fitted roundels, and V-strut conical-disc undercarriage.
 */
export function buildBiplane(
  mats: MaterialLibrary,
  variant: AircraftVariant,
  _damage: DamageConfig = DEFAULT_DAMAGE
): THREE.Group {
  const pal = getAircraftPalette(variant, 'ww1');
  const root = new THREE.Group();
  root.name = `Aircraft_WW1_Biplane_${variant}`;
  root.add(instantiateSolidArcGroup('sopwith_camel', ['Body'], mats, pal, `${root.name}_CAD`));
  return root;
}

/**
 * WW1 Twin-Engine Heavy Biplane Bomber (Gotha G.IV / O/400 — 12.2 m long, 23.4 m span).
 * Authored parametrically in SolidArc CAD (`cad/planes/gotha_giv.py` -> `public/cad/gotha_giv.glb`)
 * with 3 flush open cockpits (brass Scarff rings, leather pilot coaming, Lewis pan-mag guns),
 * twin streamlined Mercedes D.IVa inline engine nacelles with recessed copper radiators & swept
 * exhaust pipes, 2-blade laminated mahogany props, double-bay cleaved biplane wings, twin-fin
 * biplane tail, quad conical-disc main gear, and a breakable waist deck hatch.
 */
export function buildWW1Bomber(
  mats: MaterialLibrary,
  variant: AircraftVariant,
  damage: DamageConfig = DEFAULT_DAMAGE
): THREE.Group {
  const pal = getAircraftPalette(variant, 'ww1');
  const root = new THREE.Group();
  root.name = `Aircraft_WW1_Bomber_${variant}`;
  const LEN = 12.2;

  root.add(instantiateSolidArcGroup('gotha_giv', ['Body'], mats, pal, `${root.name}_CAD`));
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
