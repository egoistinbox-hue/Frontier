/** Bilinear terrain lookup used by terrain, particles and light beams. */
export const GROUND = /* glsl */ `
uniform highp sampler2D uHeight;
float groundY(vec2 p){
  vec2 g = clamp((p + 240.) * .5, 0., 239.999); ivec2 i = ivec2(g); vec2 f = g - vec2(i);
  float a = texelFetch(uHeight, i, 0).r, b = texelFetch(uHeight, i + ivec2(1, 0), 0).r;
  float c = texelFetch(uHeight, i + ivec2(0, 1), 0).r, d = texelFetch(uHeight, i + ivec2(1, 1), 0).r;
  return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
}
`;
