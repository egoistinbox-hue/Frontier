/**
 * 36-bone bison rig. Model space: +Z forward, +Y up, +X the animal's left. One unit ≈ body length.
 * All rest rotations are identity, so a skin matrix is simply [R | p - R·rest].
 *
 * Compared to the original 28-bone rig this adds: scapulae that slide with the stride, a two-part
 * loin/pelvis chain so the back can gather and extend, and soft-tissue bones (hump, belly, haunches,
 * brisket mane, beard) that are driven by hoof impacts.
 */
export const NB = 36;

export const B = {
  root: 0, loin: 1, pelvis: 2, chest: 3, hump: 4, neck: 5, head: 6, jaw: 7, beard: 8, earL: 9, earR: 10,
  belly: 11, mane: 12, tail1: 13, tail2: 14, tail3: 15, haunchL: 16, haunchR: 17,
} as const;

const REST_LIST: [number, number, number][] = [
  [0, 0.42, 0], [0, 0.47, -0.1], [0, 0.465, -0.23], [0, 0.42, 0.06], [0, 0.5, 0.11], [0, 0.42, 0.185],
  [0, 0.47, 0.275], [0, 0.34, 0.345], [0, 0.305, 0.385], [0.1, 0.468, 0.3], [-0.1, 0.468, 0.3],
  [0, 0.33, -0.11], [0, 0.34, 0.17], [0, 0.487, -0.447], [0, 0.42, -0.476], [0, 0.335, -0.476],
  [0.11, 0.42, -0.34], [-0.11, 0.42, -0.34],
  // front left: scapula, humerus, radius, cannon, hoof
  [0.105, 0.51, 0.085], [0.125, 0.355, 0.125], [0.112, 0.232, 0.045], [0.086, 0.122, 0.075], [0.081, 0.048, 0.068],
  [-0.105, 0.51, 0.085], [-0.125, 0.355, 0.125], [-0.112, 0.232, 0.045], [-0.086, 0.122, 0.075], [-0.081, 0.048, 0.068],
  // hind left: femur, tibia, cannon, hoof
  [0.115, 0.395, -0.335], [0.135, 0.29, -0.285], [0.112, 0.187, -0.407], [0.11, 0.05, -0.367],
  [-0.115, 0.395, -0.335], [-0.135, 0.29, -0.285], [-0.112, 0.187, -0.407], [-0.11, 0.05, -0.367],
];
export const REST = new Float64Array(NB * 3);
REST_LIST.forEach((p, i) => REST.set(p, i * 3));

export interface Leg {
  front: boolean;
  side: 1 | -1;
  parent: number;
  scap: number;
  upper: number;
  lower: number;
  cannon: number;
  hoof: number;
  l1: number; l2: number; l3: number;
  /** rest angles from vertical, + is forward */
  r1: number; r2: number; r3: number;
  sx: number;
  /** toe contact point at rest */
  cx: number; cz: number;
  /** fetlock relative to the toe */
  fx: number; fy: number; fz: number;
}

function leg(front: boolean, side: 1 | -1, base: number): Leg {
  const [scap, upper, lower, cannon, hoof] = front ? [base, base + 1, base + 2, base + 3, base + 4] : [-1, base, base + 1, base + 2, base + 3];
  const seg = (a: number, b: number) => {
    const dy = REST[b * 3 + 1] - REST[a * 3 + 1], dz = REST[b * 3 + 2] - REST[a * 3 + 2];
    return [Math.hypot(dy, dz), Math.atan2(dz, -dy)];
  };
  const [l1, r1] = seg(upper, lower), [l2, r2] = seg(lower, cannon), [l3, r3] = seg(cannon, hoof);
  const cz = front ? 0.095 : -0.332, cx = REST[hoof * 3];
  return {
    front, side, parent: front ? B.chest : B.pelvis, scap, upper, lower, cannon, hoof, l1, l2, l3, r1, r2, r3,
    sx: REST[hoof * 3] - REST[upper * 3], cx, cz, fx: 0, fy: REST[hoof * 3 + 1], fz: REST[hoof * 3 + 2] - cz,
  };
}
/** Order: front-left, front-right, hind-left, hind-right. */
export const LEGS: Leg[] = [leg(true, 1, 18), leg(true, -1, 23), leg(false, 1, 28), leg(false, -1, 32)];
