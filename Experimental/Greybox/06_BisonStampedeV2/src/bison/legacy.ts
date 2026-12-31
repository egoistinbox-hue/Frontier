// The R65 motion curves from the original Frontier project, kept only so the Motion
// Lab can show the old and new systems side by side on the same mesh.
import { TAU, clamp, smooth, type Foot, type Gait, type Trunk } from './gait';

const U = 2.75;

export function legacyTrunk(p: number, g: Gait, t: Trunk) {
  const G = g.gallop, T = g.trot, W = g.walk * (1 - g.idle), ph = p * TAU;
  const spine = 0.38 * Math.sin(ph - 0.3) * G + 0.14 * Math.sin(ph) * T + 0.04 * Math.sin(2 * ph) * W;
  const sp = spine * 0.075, cp = G * (spine * 0.03 + 0.02 * Math.cos(ph - TAU * 0.6));
  t.y = U * (G * 0.016 * (1 + Math.cos(ph * 2 - Math.PI * 1.4)) * 0.5 + T * 0.009 * (1 + Math.cos(ph * 2)) * 0.5 + W * 0.004 * (1 + Math.cos(ph * 2)) * 0.5);
  t.pitch = G * (0.02 + 0.035 * Math.cos(ph - TAU * 0.6)) + T * 0.016 * Math.sin(ph + 0.3) + sp + cp;
  t.pelvis = -spine * 0.05 + 0.018 * Math.sin(ph + 0.7) * G - sp - cp;
  t.lumbar = 0; t.surge = 0.012 * U * Math.sin(ph - 0.45) * G; t.sway = 0.009 * U * Math.sin(ph + 0.3) * G;
  t.roll = 0.016 * Math.sin(ph + 0.15) * G + 0.012 * Math.sin(ph + 0.15) * T;
  t.yaw = 0; t.bend = 0; t.pelvisRoll = 0; t.flex = 0;
  t.nod = 0.018 * Math.cos(ph - TAU * 0.68) * G - 0.8 * (t.pitch);
  return t;
}

export function legacyFoot(q: number, g: Gait, fore: boolean, f: Foot): Foot {
  const fast = g.gallop > 0.5, stance = fast ? 0.25 : g.trot > 0.5 ? 0.46 : 0.64;
  const stride = (fast ? 0.28 : g.trot > 0.5 ? 0.19 : 0.22) * U * (1 - g.idle), lift = (fast ? 0.08 : 0.065) * U;
  f.load = 0;
  if (q < stance) { f.ground = true; f.z = stride * (0.5 - q / stance); f.y = 0; f.pitch = 0; f.swing = 0; return f; }
  const u = (q - stance) / (1 - stance), slope = (1 - stance) / stance;
  const h = 0.5 - u + (1 + slope) * (u * (1 - u) ** 8 - (1 - u) * u ** 8);
  const arc = fast ? smooth(0, 0.18, u) * (1 - smooth(0.82, 1, u)) : Math.sin(Math.PI * u) ** 2;
  f.ground = false; f.z = -stride * h - (fast && !fore ? -0.026 * U * arc : 0); f.y = lift * arc * (1 - g.idle); f.pitch = clamp(arc) * 0.2; f.swing = arc;
  return f;
}
