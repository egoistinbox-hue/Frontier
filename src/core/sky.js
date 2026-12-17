import * as THREE from 'three';
import { makeGradientTexture } from './materials.js';
import { clamp, lerp } from './math.js';

// ---------------------------------------------------------------------------
// Atmos — a compact procedural environment rig shared by both scenes.
// Provides: gradient sky dome, IBL via PMREM of a second gradient dome,
// sun / moon directional light with a shadow frustum that follows the camera
// target, hemisphere bounce, and distance fog. No HDRIs, no image files.
// ---------------------------------------------------------------------------

const SKY_VERT = /* glsl */ `
varying vec3 vDir;
void main() {
  vDir = normalize( position );
  vec4 mv = modelViewMatrix * vec4( position, 1.0 );
  gl_Position = projectionMatrix * mv;
  gl_Position.z = gl_Position.w; // push to far plane
}`;

const SKY_FRAG = /* glsl */ `
uniform vec3 uZenith;
uniform vec3 uHorizon;
uniform vec3 uGround;
uniform vec3 uSunColor;
uniform vec3 uSunDir;
uniform float uSunSize;
uniform float uHaze;
uniform float uTime;
uniform float uExposure;
uniform float uUnderwater;
uniform float uStars;
varying vec3 vDir;

float h21( vec2 p ) { return fract( sin( dot( p, vec2( 127.1, 311.7 ) ) ) * 43758.5453 ); }
float n21( vec2 p ) {
  vec2 i = floor( p ), f = fract( p );
  f = f * f * ( 3.0 - 2.0 * f );
  return mix( mix( h21( i ), h21( i + vec2( 0, 1 ) ), f.y ), mix( h21( i + vec2( 1, 0 ) ), h21( i + vec2( 1, 1 ) ), f.y ), f.x );
}
float fbm2( vec2 p ) {
  float s = 0.0, a = 0.5;
  for ( int i = 0; i < 5; i ++ ) { s += a * n21( p ); p = p * 2.03 + 17.0; a *= 0.5; }
  return s;
}

void main() {
  vec3 d = normalize( vDir );
  float y = d.y;

  // base vertical gradient
  float t = clamp( y, 0.0, 1.0 );
  vec3 col = mix( uHorizon, uZenith, pow( t, 0.62 ) );
  col = mix( col, uGround, smoothstep( 0.0, -0.22, y ) );

  // sun / moon glow + disc (only above the horizon)
  float sd = max( dot( d, normalize( uSunDir ) ), 0.0 );
  float halo = pow( sd, 8.0 ) * 0.35 + pow( sd, 64.0 ) * 0.45;
  float disc = smoothstep( 1.0 - uSunSize, 1.0 - uSunSize * 0.55, sd );
  col += uSunColor * ( halo * ( 1.0 - uUnderwater ) + disc * 3.0 );

  // horizon haze band
  float haze = exp( -abs( y ) * 9.0 ) * uHaze;
  col = mix( col, uHorizon * 1.06 + uSunColor * pow( sd, 3.0 ) * 0.35, haze * 0.55 );

  // stars
  if ( uStars > 0.0 && y > 0.0 ) {
    vec2 sp = d.xz / ( y + 0.35 ) * 60.0;
    vec2 ci = floor( sp );
    float st = h21( ci );
    float tw = 0.6 + 0.4 * sin( uTime * 2.0 + st * 40.0 );
    vec2 cf = fract( sp ) - 0.5;
    float star = smoothstep( 0.055, 0.0, length( cf ) ) * step( 0.985, st );
    col += vec3( 0.9, 0.95, 1.0 ) * star * tw * uStars * smoothstep( 0.0, 0.25, y );
  }

  // desert cirrus — only when not underwater
  if ( uUnderwater < 0.5 && y > 0.02 ) {
    vec2 cp = d.xz / ( y + 0.12 ) * 1.35;
    float c = fbm2( cp * vec2( 0.6, 1.7 ) + vec2( uTime * 0.008, 0.0 ) );
    float c2 = fbm2( cp * vec2( 1.8, 0.9 ) + 31.0 );
    float cover = smoothstep( 0.52, 0.86, c * 0.72 + c2 * 0.38 );
    float lit = smoothstep( 0.35, 0.9, c * 0.9 + 0.1 );
    vec3 cloudCol = mix( uHorizon * 0.92, vec3( 1.0, 0.97, 0.92 ), lit ) + uSunColor * pow( sd, 10.0 ) * 0.4;
    col = mix( col, cloudCol, cover * smoothstep( 0.02, 0.16, y ) * 0.72 );
  }

  // underwater surface shimmer viewed from below: bright rippled ceiling
  if ( uUnderwater > 0.5 ) {
    float up = smoothstep( 0.15, 0.85, y );
    vec2 rp = d.xz / ( abs( y ) + 0.25 ) * 3.0;
    float r1 = fbm2( rp + vec2( uTime * 0.12, 0.0 ) );
    float r2 = fbm2( rp * 1.7 - vec2( 0.0, uTime * 0.09 ) + 9.0 );
    float caust = smoothstep( 0.42, 0.78, r1 * 0.55 + r2 * 0.45 );
    col += uSunColor * caust * up * 0.55;
  }

  gl_FragColor = vec4( col * uExposure, 1.0 );
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

export class Atmos {
  constructor(renderer, scene, cfg = {}) {
    this.renderer = renderer;
    this.scene = scene;
    this.cfg = cfg;

    const uniforms = {
      uZenith: { value: new THREE.Color(cfg.zenith ?? 0x2f6cb5) },
      uHorizon: { value: new THREE.Color(cfg.horizon ?? 0xd7d9d2) },
      uGround: { value: new THREE.Color(cfg.ground ?? 0xb98f5e) },
      uSunColor: { value: new THREE.Color(cfg.sunColor ?? 0xfff0d0) },
      uSunDir: { value: new THREE.Vector3(...(cfg.sunDir ?? [-0.5, 0.36, 0.6])).normalize() },
      uSunSize: { value: cfg.sunSize ?? 0.0016 },
      uHaze: { value: cfg.haze ?? 1.0 },
      uTime: { value: 0 },
      uExposure: { value: cfg.skyExposure ?? 1.0 },
      uUnderwater: { value: cfg.underwater ? 1 : 0 },
      uStars: { value: cfg.stars ?? 0 },
    };
    this.uniforms = uniforms;

    const skyMat = new THREE.ShaderMaterial({
      uniforms,
      vertexShader: SKY_VERT,
      fragmentShader: SKY_FRAG,
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
      toneMapped: true,
    });
    this.sky = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 20), skyMat);
    this.sky.scale.setScalar(1200);
    this.sky.frustumCulled = false;
    this.sky.renderOrder = -10;
    scene.add(this.sky);

    // ---- lights -----------------------------------------------------------------
    const sun = new THREE.DirectionalLight(cfg.sunColor ?? 0xfff0d0, cfg.sunIntensity ?? 3.4);
    this.sun = sun;
    sun.castShadow = true;
    const S = cfg.shadowSize ?? 85;
    sun.shadow.mapSize.set(cfg.shadowMap ?? 4096, cfg.shadowMap ?? 4096);
    sun.shadow.camera.left = -S; sun.shadow.camera.right = S;
    sun.shadow.camera.top = S; sun.shadow.camera.bottom = -S;
    sun.shadow.camera.near = 1; sun.shadow.camera.far = 420;
    sun.shadow.bias = cfg.shadowBias ?? -0.00035;
    sun.shadow.normalBias = cfg.shadowNormalBias ?? 0.06;
    sun.shadow.radius = cfg.shadowRadius ?? 2.2;
    sun.shadow.blurSamples = 12;
    scene.add(sun);
    scene.add(sun.target);

    const hemi = new THREE.HemisphereLight(cfg.skyLight ?? 0xbfd4e8, cfg.bounceLight ?? 0xc79a63, cfg.hemiIntensity ?? 0.55);
    this.hemi = hemi;
    scene.add(hemi);

    // ---- fog ---------------------------------------------------------------------
    scene.fog = new THREE.FogExp2(cfg.fogColor ?? 0xd7d4ca, cfg.fogDensity ?? 0.0028);
    this.fogBase = scene.fog.color.clone();

    // ---- IBL from a gradient cube (PMREM) ------------------------------------------
    this.buildEnvironment(renderer, cfg);
  }

  buildEnvironment(renderer, cfg) {
    const pm = new THREE.PMREMGenerator(renderer);
    pm.compileEquirectangularShader();
    // Build a small scene of flat-coloured panels: bright sky dome, sun blob,
    // warm ground. PMREM of that is our soft procedural IBL.
    const envScene = new THREE.Scene();
    const geo = new THREE.SphereGeometry(50, 24, 16);
    const cols = [];
    const P = geo.attributes.position;
    const zen = new THREE.Color(cfg.zenith ?? 0x2f6cb5);
    const hor = new THREE.Color(cfg.horizon ?? 0xd7d9d2);
    const grd = new THREE.Color(cfg.ground ?? 0xb98f5e);
    const tmp = new THREE.Color();
    for (let i = 0; i < P.count; i++) {
      const y = P.getY(i) / 50;
      if (y > 0) tmp.copy(hor).lerp(zen, Math.pow(y, 0.6));
      else tmp.copy(hor).lerp(grd, Math.pow(-y, 0.5));
      cols.push(tmp.r, tmp.g, tmp.b);
    }
    geo.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
    const dome = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide }));
    envScene.add(dome);
    const sunDir = this.uniforms.uSunDir.value;
    const sunGeo = new THREE.SphereGeometry(6, 12, 8);
    const sunBall = new THREE.Mesh(sunGeo, new THREE.MeshBasicMaterial({ color: new THREE.Color(cfg.sunColor ?? 0xfff0d0).multiplyScalar(cfg.envSunBoost ?? 7) }));
    sunBall.position.copy(sunDir).multiplyScalar(38);
    envScene.add(sunBall);
    // axis-aligned bounce cards so metals pick up directional highlights
    const cardCol = new THREE.Color(cfg.cardColor ?? 0xffe6bd);
    for (let i = 0; i < 3; i++) {
      const card = new THREE.Mesh(new THREE.PlaneGeometry(18, 10), new THREE.MeshBasicMaterial({ color: cardCol.clone().multiplyScalar(0.55 + i * 0.3), side: THREE.DoubleSide }));
      card.position.set(Math.cos(i * 2.1) * 30, 9 + i * 5, Math.sin(i * 2.1) * 30);
      card.lookAt(0, 0, 0);
      envScene.add(card);
    }
    const envRT = pm.fromScene(envScene, 0.035);
    this.envRT = envRT;
    this.scene.environment = envRT.texture;
    this.scene.environmentIntensity = cfg.envIntensity ?? 0.85;
    pm.dispose();
    geo.dispose(); sunGeo.dispose();
  }

  // Keep the shadow frustum centred ahead of the camera for crisp shadows.
  updateShadow(target, camForward) {
    const d = this.uniforms.uSunDir.value;
    const t = target;
    this.sun.target.position.set(t.x, t.y, t.z);
    this.sun.position.set(t.x + d.x * 160, t.y + d.y * 160, t.z + d.z * 160);
    this.sun.target.updateMatrixWorld();
    void camForward;
  }

  update(dt, camera) {
    this.uniforms.uTime.value += dt;
    if (camera) this.sky.position.copy(camera.position);
  }
}
