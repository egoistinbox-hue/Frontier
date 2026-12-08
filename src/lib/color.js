// Colour helpers — hex ⇄ rgb, mixing, alpha.
export function hexToRgb(hex) {
  let h = hex.replace('#', '');
  if (h.length === 3) h = h.split('').map((c) => c + c).join('');
  const n = parseInt(h, 16);
  return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 };
}
export function rgba(hex, a = 1) {
  const { r, g, b } = hexToRgb(hex);
  return `rgba(${r},${g},${b},${a})`;
}
export function mix(c1, c2, t) {
  const a = hexToRgb(c1);
  const b = hexToRgb(c2);
  const r = Math.round(a.r + (b.r - a.r) * t);
  const g = Math.round(a.g + (b.g - a.g) * t);
  const bl = Math.round(a.b + (b.b - a.b) * t);
  return `#${((1 << 24) | (r << 16) | (g << 8) | bl).toString(16).slice(1)}`;
}
export function shade(hex, t) {
  // t < 0 darker, t > 0 lighter
  return t < 0 ? mix(hex, '#000000', -t) : mix(hex, '#ffffff', t);
}
export function lighten(hex, t) {
  return mix(hex, '#ffffff', t);
}
export function darken(hex, t) {
  return mix(hex, '#000000', t);
}
export function hsl(h, s, l) {
  return `hsl(${h},${s}%,${l}%)`;
}
