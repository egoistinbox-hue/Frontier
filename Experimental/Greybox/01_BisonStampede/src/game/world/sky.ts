import * as THREE from 'three';

/** Direction towards the sun: low, ahead and to the left, so dust and fur are back-lit. */
export const SUN = new THREE.Vector3(0.56, 0.44, 0.7).normalize();
export const FOG_COLOR = new THREE.Color(0.78, 0.58, 0.39);
const v3 = (v: { x: number; y: number; z: number }) => `vec3(${v.x.toFixed(5)}, ${v.y.toFixed(5)}, ${v.z.toFixed(5)})`;

/** Replaces three's distance fog with sun-aware dust haze that thickens near the ground. */
export function installHaze() {
  const C = THREE.ShaderChunk as unknown as Record<string, string>;
  C.fog_pars_vertex = '#ifdef USE_FOG\nvarying vec3 vFogDir;\n#endif';
  C.fog_vertex = '#ifdef USE_FOG\nvFogDir = mvPosition.xyz * mat3(viewMatrix);\n#endif';
  C.fog_pars_fragment = `#ifdef USE_FOG
uniform vec3 fogColor; varying vec3 vFogDir; uniform float fogDensity;
#endif`;
  C.fog_fragment = `#ifdef USE_FOG
{
  float fd = length(vFogDir); vec3 fv = vFogDir / max(fd, 0.001);
  float up = cameraPosition.y + vFogDir.y;
  float thin = exp(-max(0.0, up * 0.5 + 2.0) * 0.012);
  float ff = 1.0 - exp(-fogDensity * fd * (0.45 + 0.55 * thin));
  float sc = pow(max(dot(fv, ${v3(SUN)}), 0.0), 5.0);
  vec3 fc = mix(fogColor, vec3(1.45, 0.95, 0.5), sc * 0.7);
  fc = mix(fc, vec3(0.55, 0.56, 0.6), 0.22 * smoothstep(0.2, -0.6, fv.z));
  gl_FragColor.rgb = mix(gl_FragColor.rgb, fc, ff);
}
#endif`;
}

export function createSky() {
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, depthTest: true, fog: false,
    uniforms: { uTime: { value: 0 }, uFog: { value: FOG_COLOR } },
    vertexShader: 'varying vec3 vD; void main(){ vD = position; vec4 p = projectionMatrix * mat4(mat3(viewMatrix)) * vec4(position, 1.0); gl_Position = p.xyww; }',
    fragmentShader: `
varying vec3 vD; uniform float uTime; uniform vec3 uFog;
float h(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); }
float fbm(vec2 p){ float s = 0., a = .5; for (int i = 0; i < 5; i++) { s += a * n(p); p = mat2(1.62, 1.18, -1.18, 1.62) * p + 11.; a *= .5; } return s; }
void main(){
  vec3 d = normalize(vD); float y = max(d.y, 0.0);
  vec3 S = ${v3(SUN)}; float mu = max(dot(d, S), 0.0);
  vec3 top = vec3(0.10, 0.22, 0.42), mid = vec3(0.42, 0.50, 0.56);
  vec3 col = mix(mid, top, smoothstep(0.06, 0.62, y));
  vec3 hor = mix(uFog, vec3(1.45, 0.95, 0.5), pow(mu, 5.0) * 0.7);
  hor = mix(hor, vec3(0.55, 0.56, 0.6), 0.22 * smoothstep(0.2, -0.6, d.z));
  col = mix(col, hor, exp(-y * 7.0));
  // long wind-torn cloud decks
  vec2 cp = d.xz / (y + 0.09); 
  float cl = fbm(cp * vec2(0.55, 1.15) + vec2(uTime * 0.006, 0.0)), wisps = fbm(cp * vec2(1.6, 0.5) - uTime * 0.004);
  float c = smoothstep(0.52, 0.86, cl) * 0.8 + smoothstep(0.55, 0.95, wisps) * 0.35;
  c *= smoothstep(0.02, 0.2, y);
  vec3 lit = mix(vec3(0.92, 0.78, 0.66), vec3(1.9, 1.35, 0.85), pow(mu, 3.0));
  vec3 shade = mix(vec3(0.42, 0.42, 0.48), vec3(0.8, 0.55, 0.42), pow(mu, 2.0));
  float dens = fbm(cp * 1.7 + 3.0);
  col = mix(col, mix(lit, shade, smoothstep(0.35, 0.8, dens) * 0.8), clamp(c, 0.0, 0.9));
  col += vec3(1.0, 0.62, 0.3) * pow(mu, 24.0) * 0.55 + vec3(1.0, 0.8, 0.55) * pow(mu, 300.0) * 1.8 + vec3(1.0, 0.92, 0.78) * smoothstep(0.9993, 0.9997, mu) * 14.0;
  gl_FragColor = vec4(col, 1.0);
}`,
  });
  const m = new THREE.Mesh(new THREE.SphereGeometry(10, 32, 20), mat);
  m.frustumCulled = false;
  m.renderOrder = 10; // after opaque: only fills what is left
  return { mesh: m, uniforms: mat.uniforms };
}

export function createLights() {
  const sun = new THREE.DirectionalLight(0xffdcae, 4.0);
  sun.castShadow = true;
  sun.shadow.bias = -0.0006;
  sun.shadow.normalBias = 0.07;
  sun.shadow.radius = 2.2;
  const hemi = new THREE.HemisphereLight(0xb4cbec, 0xb98a5a, 1.95);
  const fill = new THREE.DirectionalLight(0xffc795, 0.38);
  fill.position.set(-0.35, 0.3, -0.9);
  return { sun, hemi, fill };
}
