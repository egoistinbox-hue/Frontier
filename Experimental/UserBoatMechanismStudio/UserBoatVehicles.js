import * as THREE from '../CityBlockStudio/Vendor/three.module.min.js';

// Pickup Truck FIRST so the user immediately sees the exact snug "barely free room" fit!
export const VEHICLE_PRESETS = ['PICKUP_TRUCK', 'HYPERCAR', 'RECON_SUV'];

/**
 * Exact real-world vehicles sized cleanly to match the snug Boat.blend interior bay (2.64m W x 2.05m H x 6.85m L):
 *   1. PICKUP_TRUCK — 2.36m W × 1.94m H × 5.88m L (ONLY ~14cm per side & ~11cm over roof — barely fits!)
 *   2. HYPERCAR     — 2.14m W × 1.16m H × 4.72m L (ultra-low 0.13m splitter clearance)
 *   3. RECON_SUV    — 2.24m W × 1.74m H × 5.02m L (armored tactical SUV)
 */
export function buildVehicleByPreset(preset = 'PICKUP_TRUCK') {
  const root = new THREE.Group();
  root.name = `Vehicle_${preset}`;
  const bodyPivot = new THREE.Group();
  root.add(bodyPivot);

  const tireMat  = new THREE.MeshStandardMaterial({ color: 0x16181a, roughness: 0.90 });
  const rimMat   = new THREE.MeshStandardMaterial({ color: 0xbac4cf, roughness: 0.22, metalness: 0.88 });
  const glassMat = new THREE.MeshStandardMaterial({ color: 0x0c1926, roughness: 0.08, metalness: 0.94 });
  const darkTrim = new THREE.MeshStandardMaterial({ color: 0x1c2026, roughness: 0.45, metalness: 0.55 });
  const headMat  = new THREE.MeshBasicMaterial({ color: 0xf4fcff });
  const tailMat  = new THREE.MeshBasicMaterial({ color: 0xff2c24 });

  const wheels = [];
  const frontPivots = [];
  let dims = { width: 2.36, height: 1.94, length: 5.88, clearance: 0.34, label: 'Full-Size 4x4 Pickup Truck' };

  function addWheels(wheelPositions, wheelRadius, wheelWidth) {
    const tGeo = new THREE.CylinderGeometry(wheelRadius, wheelRadius, wheelWidth, 18);
    tGeo.rotateZ(Math.PI * 0.5);
    const rGeo = new THREE.CylinderGeometry(wheelRadius * 0.62, wheelRadius * 0.62, wheelWidth + 0.02, 12);
    rGeo.rotateZ(Math.PI * 0.5);
    const spokeGeo = new THREE.BoxGeometry(wheelWidth + 0.03, wheelRadius * 1.15, 0.06);

    for (const [wx, wz, isFront] of wheelPositions) {
      const piv = new THREE.Group();
      piv.position.set(wx, wheelRadius, wz);
      const wg = new THREE.Group();
      const t = new THREE.Mesh(tGeo, tireMat);
      t.castShadow = true;
      wg.add(t);
      wg.add(new THREE.Mesh(rGeo, rimMat));
      wg.add(new THREE.Mesh(spokeGeo, darkTrim));
      piv.add(wg);
      root.add(piv);
      wheels.push(wg);
      if (isFront) frontPivots.push(piv);
    }
  }

  if (preset === 'PICKUP_TRUCK') {
    // FULL-SIZE HEAVY 4x4 PICKUP TRUCK — SNUG FIT inside 2.64m W × 2.05m H × 6.85m L boat bay!
    dims = { width: 2.36, height: 1.94, length: 5.88, clearance: 0.34, label: 'Full-Size Pickup (2.36m W × 1.94m H × 5.88m L)' };
    const paint = new THREE.MeshStandardMaterial({ color: 0x244c78, roughness: 0.28, metalness: 0.58 });
    const bedMat = new THREE.MeshStandardMaterial({ color: 0x1b1e22, roughness: 0.85, metalness: 0.25 });

    const chassis = new THREE.Mesh(new THREE.BoxGeometry(1.90, 0.26, 5.55), darkTrim);
    chassis.position.set(0, 0.48, 0);
    bodyPivot.add(chassis);

    const bullbar = new THREE.Mesh(new THREE.BoxGeometry(2.20, 0.50, 0.22), darkTrim);
    bullbar.position.set(0, 0.86, 2.86);
    bodyPivot.add(bullbar);

    const hood = new THREE.Mesh(new THREE.BoxGeometry(2.26, 0.56, 1.85), paint);
    hood.position.set(0, 0.96, 1.82);
    hood.castShadow = true;
    bodyPivot.add(hood);

    const cabLower = new THREE.Mesh(new THREE.BoxGeometry(2.24, 0.62, 2.05), paint);
    cabLower.position.set(0, 0.96, 0.08);
    cabLower.castShadow = true;
    bodyPivot.add(cabLower);

    const cabUpper = new THREE.Mesh(new THREE.BoxGeometry(2.04, 0.62, 1.85), paint);
    cabUpper.position.set(0, 1.58, 0.02);
    cabUpper.castShadow = true;
    bodyPivot.add(cabUpper);

    // Side mirrors (total span = 2.36m — barely clears the 2.64m bay!)
    for (const side of [-1, 1]) {
      const m = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.16, 0.14), darkTrim);
      m.position.set(side * 1.12, 1.38, 0.72);
      bodyPivot.add(m);
    }

    const wind = new THREE.Mesh(new THREE.BoxGeometry(1.88, 0.54, 0.08), glassMat);
    wind.position.set(0, 1.56, 0.98);
    wind.rotation.x = -0.32;
    bodyPivot.add(wind);

    const bedFloor = new THREE.Mesh(new THREE.BoxGeometry(2.20, 0.14, 2.05), bedMat);
    bedFloor.position.set(0, 0.78, -1.85);
    bodyPivot.add(bedFloor);
    for (const side of [-1, 1]) {
      const wall = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.54, 2.08), paint);
      wall.position.set(side * 1.04, 1.04, -1.85);
      wall.castShadow = true;
      bodyPivot.add(wall);
    }
    const tailgate = new THREE.Mesh(new THREE.BoxGeometry(2.20, 0.54, 0.14), paint);
    tailgate.position.set(0, 1.04, -2.84);
    bodyPivot.add(tailgate);

    const rollBar = new THREE.Mesh(new THREE.TorusGeometry(0.68, 0.055, 8, 16, Math.PI), darkTrim);
    rollBar.position.set(0, 1.24, -1.05);
    bodyPivot.add(rollBar);

    for (const sx of [-0.82, 0.82]) {
      const hl = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.18, 0.10), headMat);
      hl.position.set(sx, 1.02, 2.76);
      bodyPivot.add(hl);
      const tl = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.34, 0.10), tailMat);
      tl.position.set(sx * 1.16, 1.06, -2.90);
      bodyPivot.add(tl);
    }

    addWheels([[-0.99, 1.78, true], [0.99, 1.78, true], [-0.99, -1.78, false], [0.99, -1.78, false]], 0.46, 0.36);

  } else if (preset === 'HYPERCAR') {
    dims = { width: 2.14, height: 1.16, length: 4.72, clearance: 0.13, label: 'Hypercar (2.14m W × 1.16m H × 4.72m L)' };
    const paint = new THREE.MeshStandardMaterial({ color: 0xd92626, roughness: 0.18, metalness: 0.72 });
    const carbon = new THREE.MeshStandardMaterial({ color: 0x1a1d22, roughness: 0.35, metalness: 0.55 });

    const splitter = new THREE.Mesh(new THREE.BoxGeometry(2.08, 0.08, 4.68), carbon);
    splitter.position.set(0, 0.17, 0); splitter.castShadow = true; bodyPivot.add(splitter);

    const lowerBody = new THREE.Mesh(new THREE.BoxGeometry(2.06, 0.44, 4.48), paint);
    lowerBody.position.set(0, 0.43, -0.02); lowerBody.castShadow = true; bodyPivot.add(lowerBody);

    const nose = new THREE.Mesh(new THREE.BoxGeometry(1.94, 0.24, 1.55), paint);
    nose.position.set(0, 0.62, 1.48); nose.rotation.x = 0.18; bodyPivot.add(nose);

    const canopy = new THREE.Mesh(new THREE.BoxGeometry(1.44, 0.44, 1.85), glassMat);
    canopy.position.set(0, 0.90, 0.05); canopy.castShadow = true; bodyPivot.add(canopy);

    const roofCap = new THREE.Mesh(new THREE.BoxGeometry(1.38, 0.10, 1.15), paint);
    roofCap.position.set(0, 1.11, -0.08); bodyPivot.add(roofCap);

    const deck = new THREE.Mesh(new THREE.BoxGeometry(1.80, 0.22, 1.35), carbon);
    deck.position.set(0, 0.72, -1.42); bodyPivot.add(deck);

    const wing = new THREE.Mesh(new THREE.BoxGeometry(2.04, 0.06, 0.34), carbon);
    wing.position.set(0, 1.06, -2.08); wing.rotation.x = 0.14; bodyPivot.add(wing);
    for (const sx of [-0.62, 0.62]) {
      const pylon = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.38, 0.22), carbon);
      pylon.position.set(sx, 0.86, -2.04); bodyPivot.add(pylon);
    }

    for (const sx of [-0.74, 0.74]) {
      const hl = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.07, 0.12), headMat);
      hl.position.set(sx, 0.56, 2.26); bodyPivot.add(hl);
    }
    const rearBar = new THREE.Mesh(new THREE.BoxGeometry(1.88, 0.08, 0.08), tailMat);
    rearBar.position.set(0, 0.62, -2.28); bodyPivot.add(rearBar);

    addWheels([[-0.91, 1.42, true], [0.91, 1.42, true], [-0.91, -1.38, false], [0.91, -1.38, false]], 0.35, 0.32);

  } else {
    dims = { width: 2.24, height: 1.74, length: 5.02, clearance: 0.28, label: 'Armored Recon SUV (2.24m W × 1.74m H × 5.02m L)' };
    const paint = new THREE.MeshStandardMaterial({ color: 0x4d5646, roughness: 0.48, metalness: 0.42 });

    const tub = new THREE.Mesh(new THREE.BoxGeometry(2.14, 0.62, 4.92), paint);
    tub.position.set(0, 0.82, 0); tub.castShadow = true; bodyPivot.add(tub);

    const cab = new THREE.Mesh(new THREE.BoxGeometry(1.96, 0.64, 2.50), paint);
    cab.position.set(0, 1.42, -0.35); cab.castShadow = true; bodyPivot.add(cab);

    const wind = new THREE.Mesh(new THREE.BoxGeometry(1.80, 0.54, 0.08), glassMat);
    wind.position.set(0, 1.42, 0.94); wind.rotation.x = -0.38; bodyPivot.add(wind);

    for (const sx of [-0.74, 0.74]) {
      const hl = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.16, 0.10), headMat);
      hl.position.set(sx, 0.94, 2.48); bodyPivot.add(hl);
      const tl = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.16, 0.10), tailMat);
      tl.position.set(sx, 0.94, -2.48); bodyPivot.add(tl);
    }

    addWheels([[-0.95, 1.56, true], [0.95, 1.56, true], [-0.95, -1.56, false], [0.95, -1.56, false]], 0.44, 0.34);
  }

  return { root, bodyPivot, wheels, frontPivots, dims, preset };
}
